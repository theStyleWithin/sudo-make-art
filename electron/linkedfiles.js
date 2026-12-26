'use strict';
// Linked assets: a file you drag or pick into Sudo Make Art is NOT copied. The app remembers where it is on your computer (its path)
// and reads it from there whenever it is needed. The page reaches those files only through a private "sma-file" address, and only
// for files it has registered here by id (the id comes from your own library record). Original code for this project.
const { app, ipcMain, protocol, shell } = require('electron');
const fs = require('fs');
const path = require('path');

// (the sma-file scheme is registered together with the others in main.js)
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.bmp': 'image/bmp', '.svg': 'image/svg+xml', '.avif': 'image/avif', '.jxl': 'image/jxl', '.heic': 'image/heic',
  '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.webm': 'video/webm', '.mkv': 'video/x-matroska', '.mov': 'video/quicktime', '.ogv': 'video/ogg', '.avi': 'video/x-msvideo',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.oga': 'audio/ogg', '.opus': 'audio/ogg', '.flac': 'audio/flac', '.m4a': 'audio/mp4', '.aac': 'audio/aac',
  '.ttf': 'font/ttf', '.otf': 'font/otf', '.ttc': 'font/collection', '.woff': 'font/woff', '.woff2': 'font/woff2', '.txt': 'text/plain', '.md': 'text/plain' };
const links = new Map(); // library id -> absolute path

const stat = p => { try { const s = fs.statSync(p); return s.isFile() ? { size: s.size, mtime: Math.round(s.mtimeMs) } : null; } catch (e) { return null; } };

function register() {
  app.whenReady().then(() => protocol.handle('sma-file', req => {
    const id = decodeURIComponent(new URL(req.url).pathname.replace(/^\//, '')), p = links.get(id);
    const cors = { 'Access-Control-Allow-Origin': '*', 'Cross-Origin-Resource-Policy': 'cross-origin', 'Cache-Control': 'no-store' };
    if (!p) return new Response('Not linked', { status: 404, headers: cors });
    const st = stat(p); if (!st) return new Response('The file is gone', { status: 404, headers: cors });
    const size = st.size, m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || ''); let a = 0, b = size - 1;
    if (m && (m[1] || m[2])) { if (m[1]) { a = +m[1]; if (m[2]) b = Math.min(+m[2], size - 1); } else { a = Math.max(0, size - +m[2]); } if (a > b || a >= size) return new Response('', { status: 416, headers: { ...cors, 'Content-Range': `bytes */${size}` } }); }
    const headers = { ...cors, 'Content-Type': MIME[path.extname(p).toLowerCase()] || 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Content-Length': String(size ? b - a + 1 : 0) };
    if (m) headers['Content-Range'] = `bytes ${a}-${b}/${size}`;
    if (!size) return new Response('', { status: 200, headers });
    return new Response(require('stream').Readable.toWeb(fs.createReadStream(p, { start: a, end: b })), { status: m ? 206 : 200, headers });
  }));
  // link(id, path): remember where a library file lives. Returns its size and modified time, or null if it is not a readable file.
  ipcMain.handle('files:link', (e, id, p) => {
    if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,60}$/.test(id) || typeof p !== 'string' || !path.isAbsolute(p)) return null;
    const st = stat(p); if (!st) { links.delete(id); return null; } links.set(id, p); return st;
  });
  ipcMain.handle('files:unlink', (e, id) => { links.delete(id); return true; });
  ipcMain.handle('files:reveal', (e, p) => { if (typeof p === 'string' && path.isAbsolute(p) && fs.existsSync(p)) shell.showItemInFolder(p); return true; });
}
module.exports = { register };
