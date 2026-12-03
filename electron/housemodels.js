'use strict';
// Optional smart cut-out models for Sudo Make House (desktop). Nothing is downloaded until the person clicks Download; nothing is sent anywhere.
// Three small data files, each pinned by size and SHA-256, only from GitHub's own hosts, kept under a temporary name until every check passes.
// ONNX files are plain data (numbers and operator names); they are read by src/onnx.js on the CPU, never run as code, never on the graphics card.
const { app, BrowserWindow, ipcMain, net, shell } = require('electron');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const TEST_BASE = process.env.SMA_HM_BASE ? process.env.SMA_HM_BASE.replace(/\/$/, '') : '';          // tests only
const PACK = [
  { pack: 'depth', name: 'midas-small.onnx', what: 'MiDaS small: guesses how far away each part of a photo is, to give cut-outs a 3D shape', licence: 'MIT (MiDaS, Intel ISL)', size: 66764249, sha256: '2d8c6cb8f415229daf1eb041024208e2608c9f98e17c81cc7c6ecb449c56fd58', url: 'https://github.com/isl-org/MiDaS/releases/download/v2_1/model-small.onnx' },
  { pack: 'smart', name: 'u2netp.onnx', what: 'U²-Net-P: finds the main object in a photo', licence: 'Apache-2.0 (U²-Net, Qin et al.)', size: 4574861, sha256: '309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8', url: 'https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx' },
  { pack: 'smart', name: 'squeezenet1.1-7.onnx', what: 'SqueezeNet 1.1: names what the object is (1000 everyday things)', licence: 'Apache-2.0 (ONNX Model Zoo)', size: 4956208, sha256: '1eeff551a67ae8d565ca33b572fc4b66e3ef357b0eb2863bb9ff47a918cc4088', url: 'https://media.githubusercontent.com/media/onnx/models/main/validated/vision/classification/squeezenet/model/squeezenet1.1-7.onnx' },
  { pack: 'smart', name: 'synset.txt', what: 'The 1000 object names', licence: 'Apache-2.0 (ONNX Model Zoo)', size: 31675, sha256: 'acf75ef0abe89694b19056e0796401068b459c457baa30335f240c7692857355', url: 'https://raw.githubusercontent.com/onnx/models/main/validated/vision/classification/synset.txt' },
];
const HOSTS = new Set(['github.com', 'objects.githubusercontent.com', 'release-assets.githubusercontent.com', 'github-releases.githubusercontent.com', 'media.githubusercontent.com', 'raw.githubusercontent.com']);
const hostOk = h => TEST_BASE ? h === new URL(TEST_BASE).host : HOSTS.has(h);
const dir = () => { const d = path.join(app.getPath('userData'), 'house-models'); fs.mkdirSync(d, { recursive: true }); return d; };
const NAMES = new Set(PACK.map(f => f.name));
let job = null;

function fetchChecked(url, signal) {
  return new Promise((resolve, reject) => {
    const bad = h => new Error('The download was redirected to an unexpected host (' + h + '), so it was stopped.'); let hops = 0;
    const go = u0 => { let u; try { u = new URL(u0); } catch (e) { return reject(e); } if (!hostOk(u.host) || (u.protocol !== 'https:' && !TEST_BASE)) return reject(bad(u.host));
      const req = net.request({ url: u0, redirect: 'manual' }); signal.addEventListener('abort', () => { req.abort(); reject(new Error('Cancelled')); }, { once: true });
      req.on('redirect', (s, m, loc) => { let n; try { n = new URL(loc, u0); } catch (e) { req.abort(); return reject(new Error('Bad redirect')); } if (++hops > 5 || !hostOk(n.host) || (n.protocol !== 'https:' && !TEST_BASE)) { req.abort(); return reject(bad(n.host)); } req.abort(); go(n.href); });
      req.on('response', resolve); req.on('error', reject); req.end(); };
    go(url);
  });
}
const installed = () => Object.fromEntries(PACK.map(f => { const p = path.join(dir(), f.name); let ok = false; try { ok = fs.statSync(p).size === f.size; } catch (e) { /* missing */ } return [f.name, ok]; }));

async function download(win, packId) {
  if (job) throw new Error('A download is already running.'); const ctl = new AbortController(); job = ctl;
  try {
    const have = installed(), todo = PACK.filter(f => f.pack === packId && !have[f.name]), total = todo.reduce((s, f) => s + f.size, 0); let done = 0;
    for (const f of todo) {
      const url = TEST_BASE ? TEST_BASE + '/' + f.name : f.url, tmp = path.join(dir(), f.name + '.part'), res = await fetchChecked(url, ctl.signal);
      if (res.statusCode < 200 || res.statusCode >= 300) throw new Error('The server answered ' + res.statusCode + ' for ' + f.name);
      const hash = crypto.createHash('sha256'), out = fs.createWriteStream(tmp); let got = 0;
      await new Promise((resolve, reject) => {
        res.on('data', ch => { got += ch.length; if (got > f.size) { ctl.abort(); return; } hash.update(ch); out.write(ch); done += ch.length; if (win && !win.isDestroyed()) win.webContents.send('housemodels:progress', done / total); });
        res.on('end', () => out.end(resolve)); res.on('error', reject); res.on('aborted', () => reject(new Error('Cancelled or too large')));
      });
      if (got !== f.size || hash.digest('hex') !== f.sha256) { fs.rmSync(tmp, { force: true }); throw new Error(f.name + ' did not match the expected size and checksum, so it was thrown away.'); }
      fs.renameSync(tmp, path.join(dir(), f.name));
    }
    return { installed: installed() };
  } catch (e) { for (const f of PACK) fs.rmSync(path.join(dir(), f.name + '.part'), { force: true }); throw e; } finally { job = null; }
}
function register() { const getWin = () => BrowserWindow.getAllWindows()[0];
  ipcMain.handle('housemodels:status', () => ({ dir: dir(), files: PACK.map(({ pack, name, what, licence, size }) => ({ pack, name, what, licence, size })), installed: installed(), totals: Object.fromEntries(['smart', 'depth'].map(k => [k, PACK.filter(f => f.pack === k).reduce((s, f) => s + f.size, 0)])) }));
  ipcMain.handle('housemodels:download', (e, packId) => { if (packId !== 'smart' && packId !== 'depth') throw new Error('Unknown pack'); return download(getWin(), packId); });
  ipcMain.handle('housemodels:cancel', () => { if (job) job.abort(); });
  ipcMain.handle('housemodels:read', (e, name) => { if (!NAMES.has(name)) throw new Error('Unknown file'); const b = fs.readFileSync(path.join(dir(), name)); return new Uint8Array(b.buffer, b.byteOffset, b.byteLength); });
  ipcMain.handle('housemodels:remove', (e, packId) => { for (const f of PACK.filter(f => !packId || f.pack === packId)) fs.rmSync(path.join(dir(), f.name), { force: true }); return installed(); });
  ipcMain.handle('housemodels:folder', () => shell.openPath(dir()));
}
module.exports = { register, PACK };
