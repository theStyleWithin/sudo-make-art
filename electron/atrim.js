'use strict';
// Trim audio: the page cuts the sound itself (Web Audio) and hands the trimmed WAV here only when the person wants another format
// (MP3, OGG, FLAC, M4A); this turns it into that format with the bundled FFmpeg and gives the bytes straight back. Nothing is uploaded.
const { ipcMain } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { ff, fail } = require('./vconvert');

const FORMATS = {
  mp3: ['-codec:a', 'libmp3lame', '-q:a', '2'],
  ogg: ['-codec:a', 'libvorbis', '-q:a', '5'],
  flac: ['-codec:a', 'flac'],
  m4a: ['-codec:a', 'aac', '-b:a', '192k', '-movflags', '+faststart'],
};
async function encode(bytes, fmt) {
  const args = FORMATS[fmt]; if (!args) throw new Error('That format is not available.');
  const buf = Buffer.from(bytes); if (buf.length < 44 || buf.slice(0, 4).toString() !== 'RIFF' || buf.length > 1.5e9) throw new Error('That is not a usable sound.');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sma-atrim-')), inp = path.join(dir, 'in.wav'), out = path.join(dir, 'out.' + fmt);
  try {
    fs.writeFileSync(inp, buf);
    const r = await ff(['-hide_banner', '-y', '-i', inp, '-vn', ...args, out], null);
    if (r.code !== 0 || !fs.existsSync(out)) throw fail(r);
    return fs.readFileSync(out);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
function register() { ipcMain.handle('atrim:encode', (e, bytes, fmt) => encode(bytes, String(fmt))); }
module.exports = { register, encode, FORMATS };
