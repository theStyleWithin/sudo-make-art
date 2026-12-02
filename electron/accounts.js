'use strict';
// Local accounts, the desktop side (the page side is src/accounts.js). The page tells this process which account is open (a "namespace"), and
// the files that belong to an account go in that account's own folders:
//   legacy owner (namespace ""): where things always were  ~/sudo-make-art/projects, <userData>/live-*.enc ...
//   other accounts:               ~/sudo-make-art/accounts/<id>/...  and  <userData>/accounts/<id>/...
//   guests and the picker:        a temporary folder that is emptied when they leave (and at the next start)
// Nothing is shared between accounts, and nothing here ever leaves the computer.
const { app, ipcMain } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');

let cur = { ns: '', temp: false };
const root = () => path.join(os.homedir(), 'sudo-make-art');
const tmpRoot = ns => path.join(os.tmpdir(), 'sma-account-' + ns);
const okNs = ns => typeof ns === 'string' && /^[A-Za-z0-9_-]{0,40}$/.test(ns);
const mk = d => { fs.mkdirSync(d, { recursive: true }); return d; };
// files the person can see (projects, the Text Grab queue)
function filesDir(sub) { const base = cur.temp ? tmpRoot(cur.ns) : cur.ns ? path.join(root(), 'accounts', cur.ns) : root(); return sub ? mk(path.join(base, sub)) : mk(base); }
// the app's private settings for this account (live-streaming channels and keys)
function dataDir() { return cur.temp ? mk(path.join(tmpRoot(cur.ns), 'data')) : cur.ns ? mk(path.join(app.getPath('userData'), 'accounts', cur.ns)) : app.getPath('userData'); }
function dropTemps(keep) { try { for (const n of fs.readdirSync(os.tmpdir())) if (n.startsWith('sma-account-') && n !== 'sma-account-' + keep) fs.rmSync(path.join(os.tmpdir(), n), { recursive: true, force: true }); } catch (e) { /* nothing to clean */ } }
function wipe(ns) {
  if (!okNs(ns)) return;
  if (ns === '') { // the places used before accounts: the projects and the live settings, never the other accounts
    try { fs.rmSync(path.join(root(), 'projects'), { recursive: true, force: true }); } catch (e) { /* gone */ }
    for (const f of ['live-channels.enc', 'live-prefs.json', 'secure-store.key', 'textgrab-queue.json']) { for (const d of [app.getPath('userData'), root()]) try { fs.rmSync(path.join(d, f), { force: true }); } catch (e) { /* gone */ } }
    try { fs.rmSync(path.join(app.getPath('userData'), 'live-backups'), { recursive: true, force: true }); } catch (e) { /* gone */ }
    return;
  }
  for (const d of [path.join(root(), 'accounts', ns), path.join(app.getPath('userData'), 'accounts', ns), tmpRoot(ns)]) try { fs.rmSync(d, { recursive: true, force: true }); } catch (e) { /* gone */ }
}
function register() {
  dropTemps('');
  // sync, so the page can tell us before it asks for anything
  ipcMain.on('accounts:set', (e, ns, temp) => { if (okNs(ns)) { cur = { ns, temp: !!temp }; if (cur.temp) dropTemps(ns); } e.returnValue = true; });
  ipcMain.handle('accounts:wipe', (e, ns) => { wipe(String(ns)); return true; });
  app.on('will-quit', () => { if (cur.temp) wipe(cur.ns); });
}
module.exports = { register, filesDir, dataDir, current: () => ({ ...cur }), wipe };
