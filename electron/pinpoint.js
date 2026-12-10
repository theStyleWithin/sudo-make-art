'use strict';
// Sudo Take Screenshot: take a picture of the screen, freeze it, and let the user
// point at one picture or block on it; the overlay page outlines it pixel exact. Click to save a PNG to
// <Pictures>/Sudo Make Art (it also goes on the clipboard and into the Sources library). Scroll picks a bigger or smaller
// box, dragging draws your own, Esc cancels. Only screen pixels are used; nothing is sent anywhere.
const { app, ipcMain, BrowserWindow, desktopCapturer, screen, clipboard, nativeImage } = require('electron');
const fs = require('fs');
const path = require('path');

let active = null;
const wait = ms => new Promise(r => setTimeout(r, ms));

async function start(sender, opts) {
  const textMode = !!(opts && opts.mode === 'text'); // Text Grab: hand back the picked region, save nothing
  if (active) throw new Error('A screenshot is already open. Press Esc in it first.');
  // started from the tray or a shortcut there may be no page to ask from: then the window given in opts (if any) is hidden, and the screen under the pointer is used
  const parent = sender ? BrowserWindow.fromWebContents(sender) : (opts && opts.parent) || null, disp = parent && !parent.isDestroyed() ? screen.getDisplayMatching(parent.getBounds()) : screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  active = true; const wasVisible = !!(parent && parent.isVisible());
  try {
    if (parent && wasVisible) { parent.hide(); await wait(450); } // out of the way, so the picture shows what is behind the app
    let img;
    if (process.env.SMA_PINPOINT_IMAGE) img = nativeImage.createFromPath(process.env.SMA_PINPOINT_IMAGE); // for tests
    else {
      img = await screenPicture(disp);
    }
    if (!img || img.isEmpty()) throw new Error('Could not take a picture of the screen. On Wayland your system may need to allow it.');
    const out = await overlay(disp, img, textMode);
    if (!out) return null;
    if (textMode) return { dataUrl: out };
    const dir = path.join(app.getPath('pictures'), 'Sudo Make Art'), t = new Date(), p2 = n => String(n).padStart(2, '0');
    const name = `Screenshot-${t.getFullYear()}${p2(t.getMonth() + 1)}${p2(t.getDate())}-${p2(t.getHours())}${p2(t.getMinutes())}${p2(t.getSeconds())}.png`;
    fs.mkdirSync(dir, { recursive: true }); const file = path.join(dir, name), png = Buffer.from(out.split(',')[1], 'base64'); fs.writeFileSync(file, png);
    try { clipboard.writeImage(nativeImage.createFromBuffer(png)); } catch (e) {}
    if (!wasVisible) { try { require('./tray').toast('Screenshot saved', file); } catch (e) {} }
    return { path: file, name, dataUrl: out };
  } finally { active = null; if (parent && !parent.isDestroyed() && wasVisible) { parent.show(); parent.focus(); } }
}


// A picture of one screen. On Wayland, Electron's own capture goes through the desktop's "share your screen" window (on KDE it lists only the
// screens and asks every time, and it can crash the app), so there the desktop's own screenshot tool is used first: it needs no picker.
const { execFile } = require('child_process');
const onWayland = () => process.platform === 'linux' && (process.env.XDG_SESSION_TYPE === 'wayland' || !!process.env.WAYLAND_DISPLAY);
function runTool(cmd, args) { return new Promise(res => { try { execFile(cmd, args, { timeout: 15000 }, err => res(!err)); } catch (e) { res(false); } }); }
async function nativeShot(disp) {
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'sma-shot-')), f = path.join(dir, 'screen.png'), many = screen.getAllDisplays().length > 1;
  try {
    const tools = [['spectacle', ['-b', '-n', ...(many ? ['-m'] : ['-f']), '-o', f]], ['grim', many ? ['-g', `${disp.bounds.x},${disp.bounds.y} ${disp.bounds.width}x${disp.bounds.height}`, f] : [f]], ['gnome-screenshot', ['-f', f]]];
    for (const [cmd, args] of tools) {
      if (!(await runTool(cmd, args)) || !fs.existsSync(f)) continue;
      const img = nativeImage.createFromPath(f); if (img.isEmpty()) continue;
      const s = img.getSize(), want = disp.size.width / disp.size.height; if (Math.abs(s.width / s.height - want) > 0.05) continue; // not the screen we wanted (several screens): use the other way
      return img;
    }
    return null;
  } finally { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* temp folder, harmless */ } }
}
async function screenPicture(disp) {
  if (onWayland()) { const img = await nativeShot(disp); if (img) return img; }
  const w = Math.round(disp.size.width * disp.scaleFactor), h = Math.round(disp.size.height * disp.scaleFactor);
  const list = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: w, height: h } });
  const src = list.find(s => s.display_id === String(disp.id)) || list[0]; return src && src.thumbnail;
}
function overlay(disp, img, textMode) {
  return new Promise(resolve => {
    const b = disp.bounds;
    const win = new BrowserWindow({ x: b.x, y: b.y, width: b.width, height: b.height, frame: false, resizable: false, movable: false, minimizable: false, skipTaskbar: true, fullscreenable: false, show: false, backgroundColor: '#000000', hasShadow: false,
      webPreferences: { preload: path.join(__dirname, 'pinpoint-preload.js'), sandbox: true, contextIsolation: true, nodeIntegration: false } });
    win.setAlwaysOnTop(true, 'screen-saver'); win.setMenuBarVisibility(false); let done = false;
    const finish = v => { if (done) return; done = true; ipcMain.removeHandler('pinpoint:image'); ipcMain.removeListener('pinpoint:done', onDone); resolve(v); if (!win.isDestroyed()) win.close(); };
    const onDone = (e, data) => { if (e.sender !== win.webContents) return; finish(typeof data === 'string' && /^data:image\/png;base64,/.test(data) && data.length < 80e6 ? data : null); };
    ipcMain.handle('pinpoint:image', e => { if (e.sender !== win.webContents) throw new Error('Not allowed'); return { dataUrl: img.toDataURL(), text: !!textMode }; });
    ipcMain.on('pinpoint:done', onDone); win.on('closed', () => finish(null));
    win.webContents.on('will-navigate', e => e.preventDefault()); win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.once('ready-to-show', () => { win.show(); win.focus(); }); win.loadFile(path.join(__dirname, '..', 'src', 'pinpoint.html'));
  });
}
const stamp = () => { const t = new Date(), p2 = n => String(n).padStart(2, '0'); return `${t.getFullYear()}${p2(t.getMonth() + 1)}${p2(t.getDate())}-${p2(t.getHours())}${p2(t.getMinutes())}${p2(t.getSeconds())}`; };
function writePng(png, prefix) { const dir = path.join(app.getPath('pictures'), 'Sudo Make Art'); fs.mkdirSync(dir, { recursive: true }); const file = path.join(dir, `${prefix}-${stamp()}.png`); fs.writeFileSync(file, png); try { clipboard.writeImage(nativeImage.createFromBuffer(png)); } catch (e) {} return file; }
// A picture of the whole screen the window is on (or the main screen), saved to Pictures/Sudo Make Art and put on the clipboard. The app's own window is moved out of the way first.
async function desktopShot(sender, hideFn, showFn) {
  const parent = sender ? BrowserWindow.fromWebContents(sender) : BrowserWindow.getAllWindows()[0], disp = parent && !parent.isDestroyed() ? screen.getDisplayMatching(parent.getBounds()) : screen.getPrimaryDisplay();
  const wasShown = parent && !parent.isDestroyed() && parent.isVisible() && !parent.isMinimized(); if (wasShown) { (hideFn || (() => parent.hide()))(); await wait(450); }
  try {
    const img = await screenPicture(disp);
    if (!img || img.isEmpty()) throw new Error('Could not take a picture of the screen. On Wayland your system may need to allow it.');
    return { path: writePng(img.toPNG(), 'Screen') };
  } finally { if (wasShown && parent && !parent.isDestroyed()) (showFn || (() => { parent.show(); }))(); }
}
function register() {
  ipcMain.handle('pinpoint:start', (e, opts) => start(e.sender, opts));
  ipcMain.handle('pinpoint:save', (e, dataUrl, prefix) => { const m = /^data:image\/png;base64,(.+)$/.exec(String(dataUrl || '')); if (!m || m[1].length > 80e6) throw new Error('No picture to save.'); return { path: writePng(Buffer.from(m[1], 'base64'), /^[A-Za-z]{2,12}$/.test(prefix) ? prefix : 'Picture') }; });
}
module.exports = { register, start, desktopShot, writePng, screenPicture };
