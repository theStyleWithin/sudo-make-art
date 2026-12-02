'use strict';
// Printing for the whole app. The page is laid out by src/printer.js (as pictures, so what you see in the preview is what comes out); this file hands it
// to the computer's own print dialog, or turns it into a PDF. The page is drawn in a hidden window that has no scripts and no network, from a temporary
// file that is deleted afterwards. Original code for this project.
const { ipcMain, BrowserWindow } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');

const inch = v => v / 25.4, px = v => Math.round(v * 96 / 25.4);
const mm = (v, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(2000, Math.max(20, v)) : d; };
function register() {
  ipcMain.handle('printer:job', async (e, html, o) => {
    if (typeof html !== 'string' || html.length < 20 || html.length > 600e6) throw new Error('Nothing to print.'); o = o || {};
    const w = mm(o.wmm, 210), h = mm(o.hmm, 297), mg = Math.min(60, Math.max(0, Number(o.margin) || 0)), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sma-print-')), file = path.join(dir, 'job.html'); fs.writeFileSync(file, html);
    const win = new BrowserWindow({ show: false, width: 900, height: 1200, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, javascript: false, partition: 'print-' + Date.now() } });
    try {
      win.webContents.session.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !d.url.startsWith('file:') && !d.url.startsWith('data:') }));
      win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); win.webContents.on('will-navigate', ev => ev.preventDefault());
      await win.loadFile(file);
      if (o.mode === 'pdf') return new Uint8Array(await win.webContents.printToPDF({ preferCSSPageSize: true, printBackground: true, margins: { top: inch(mg), bottom: inch(mg), left: inch(mg), right: inch(mg) } }));
      // the system's print dialog (printer, copies, double-sided and so on are chosen there)
      return await new Promise(res => win.webContents.print({ silent: false, printBackground: true, color: o.color !== false, copies: Math.min(99, Math.max(1, Math.round(+o.copies) || 1)), landscape: w > h, margins: mg ? { marginType: 'custom', top: px(mg), bottom: px(mg), left: px(mg), right: px(mg) } : { marginType: 'none' }, pageSize: { width: Math.round(Math.min(w, h) * 1000), height: Math.round(Math.max(w, h) * 1000) } }, (ok, why) => res({ ok, why: ok ? '' : String(why || 'cancelled') })));
    } finally { try { win.destroy(); } catch (err) { /* gone */ } fs.rmSync(dir, { recursive: true, force: true }); }
  });
}
module.exports = { register };
