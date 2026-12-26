'use strict';
// Saves a batch of files (every card of a deck, picture sheets) into a folder you choose. Original code for this project.
// The file names are cleaned, existing files are never overwritten (a number is added instead), and nothing leaves your computer.
const { ipcMain, dialog, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const clean = n => String(n || 'file').normalize('NFKC').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '').replace(/^\.+/, '').trim().slice(0, 100) || 'file';
function unique(dir, name) { const ext = path.extname(name), base = path.basename(name, ext); let n = name, i = 1; while (fs.existsSync(path.join(dir, n))) n = `${base} (${++i})${ext}`; return n; }
const cleanFolder = n => clean(n).replace(/\s+/g, ' ').slice(0, 60);
function register() {
  ipcMain.handle('savefiles:save', async (e, files, title, folder) => { // folder (optional): a new folder, named by you, is made inside the one you choose; a file name may hold one sub-folder (112x112/pog.png)
    if (!Array.isArray(files) || !files.length || files.length > 2000) throw new Error('Nothing to save');
    let total = 0; for (const f of files) { if (!f || !(f.data instanceof Uint8Array)) throw new Error('Bad file data'); total += f.data.length; } if (total > 1.5e9) throw new Error('That is too much to save at once.');
    const win = BrowserWindow.fromWebContents(e.sender);
    const dir = process.env.SMA_SAVE_DIR || (await dialog.showOpenDialog(win, { title: String(title || 'Choose where to save the files').slice(0, 80), properties: ['openDirectory', 'createDirectory'] })).filePaths[0];
    if (!dir) return { cancelled: true };
    let root = dir; if (folder) { const fn = unique(dir, cleanFolder(folder)); root = path.join(dir, fn); fs.mkdirSync(root, { recursive: true }); }
    const out = []; for (const f of files) {
      const parts = String(f.name || 'file').split('/').filter(Boolean).slice(-2), leaf = parts.pop(), sub = parts.length ? cleanFolder(parts[0]) : '', where = sub ? path.join(root, sub) : root; if (sub) fs.mkdirSync(where, { recursive: true });
      const name = unique(where, clean(leaf)); fs.writeFileSync(path.join(where, name), Buffer.from(f.data.buffer, f.data.byteOffset, f.data.byteLength)); out.push((sub ? sub + '/' : '') + name); }
    return { dir: root, count: out.length, names: out };
  });
}
module.exports = { register };
