'use strict';
// Text Grab from anywhere: draw a box around text on the screen (the same pinpoint overlay as the screenshot), read it offline, put it on
// the clipboard and keep it in a queue that survives closing the app, until it is pasted into something or deleted. Works from the app,
// from the tray menu and from a global shortcut, even while the app's window is hidden. Nothing is sent anywhere.
const { app, ipcMain, clipboard, globalShortcut, BrowserWindow } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');
const pinpoint = require('./pinpoint'), ocr = require('./ocr');

const MAX_ITEMS = 300, MAX_TEXT = 200000;
const file = () => { const d = path.join(os.homedir(), 'sudo-make-art'); fs.mkdirSync(d, { recursive: true }); return path.join(d, 'textgrab-queue.json'); };
let queue = null;
function load() {
  if (queue) return queue;
  try { const a = JSON.parse(fs.readFileSync(file(), 'utf8')); queue = Array.isArray(a) ? a.filter(x => x && typeof x.id === 'string' && typeof x.text === 'string').slice(0, MAX_ITEMS) : []; } catch (e) { queue = []; }
  return queue;
}
function save() { const f = file(), tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(queue)); fs.renameSync(tmp, f); }
const uid = () => 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
function add(text, confidence) {
  load(); const e = { id: uid(), t: Date.now(), text: String(text).slice(0, MAX_TEXT), confidence: confidence == null ? null : confidence };
  queue.unshift(e); queue.length = Math.min(queue.length, MAX_ITEMS); save(); return e;
}
const tell = (ev, data) => { for (const w of BrowserWindow.getAllWindows()) { try { if (!w.isDestroyed()) w.webContents.send(ev, data); } catch (e) { /* window gone */ } } };
const toast = (title, body) => { try { require('./tray').toast(title, body); } catch (e) { /* no tray */ } };

let running = false;
// parent: the app window (hidden while the screen is frozen). from: 'app' | 'tray'
async function grab(sender, parent, from) {
  if (running) throw new Error('Text Grab is already open. Press Esc in it first.');
  running = true;
  try {
    const r = await pinpoint.start(sender || null, { mode: 'text', parent });
    if (!r || !r.dataUrl) return null;
    const res = await ocr.read(r.dataUrl);
    if (!res.text) { if (from === 'tray') toast('Text Grab', 'No text was found in that area. Try again with a tighter box.'); return { empty: true }; }
    clipboard.writeText(res.text);
    const e = add(res.text, res.confidence);
    tell('textgrab:added', e);
    if (from === 'tray') toast('Text Grab: copied', res.text.replace(/\s+/g, ' ').slice(0, 140) + (res.text.length > 140 ? '…' : '') + ' (kept in your Text Grab queue)');
    return { entry: e };
  } finally { running = false; }
}
const mainWin = () => { try { return require('./tray').getWindow(); } catch (e) { return null; } };
function fromTray() { return grab(null, mainWin(), 'tray').catch(e => toast('Text Grab', String(e && e.message || e))); }

function register() {
  ipcMain.handle('textgrab:grab', e => grab(e.sender, null, 'app'));
  ipcMain.handle('textgrab:list', () => load());
  ipcMain.handle('textgrab:update', (e, id, text) => { load(); const x = queue.find(q => q.id === id); if (x) { x.text = String(text || '').slice(0, MAX_TEXT); save(); } return !!x; });
  ipcMain.handle('textgrab:remove', (e, id) => { load(); const n = queue.length; queue = queue.filter(q => q.id !== id); if (queue.length !== n) save(); return true; });
  ipcMain.handle('textgrab:clear', () => { queue = []; save(); return true; });
  // a global shortcut, where the system allows one (some Wayland desktops do not; the tray menu always works)
  app.whenReady().then(() => { try { globalShortcut.register('CommandOrControl+Alt+G', () => { fromTray(); }); } catch (err) { /* not available here */ } });
  app.on('will-quit', () => { try { globalShortcut.unregisterAll(); } catch (err) { /* nothing to do */ } });
}
module.exports = { register, fromTray, grab, list: () => load().slice() };
if (process.env.SMA_TEST) global.__smaTextgrab = { fromTray, raw: () => grab(null, mainWin(), "tray").then(r => "ok " + JSON.stringify(r && r.entry ? "entry" : r), e => "ERR " + e.message) };
