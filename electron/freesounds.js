'use strict';
// Free sounds (desktop): search royalty-free music and sound effects on Openverse and download one on request, keeping its licence.
// Openverse (api.openverse.org) is an index run by WordPress that lists openly licensed audio from Freesound, Jamendo, Wikimedia Commons and more.
//
// Rules this module enforces, in order:
//  - nothing is contacted until the user presses Search, and nothing is downloaded until they press Download on one track
//  - only the most permissive licences: CC0 and Public Domain Mark always; CC BY only if the user ticks the box (it needs a credit, which is kept)
//  - never share-alike, non-commercial or no-derivatives licences, even if the index returns one
//  - files come only from a short list of hosts, every redirect hop is checked first, and the size is capped
//  - the licence, author and source page are saved next to every file, and credits can be copied for the project
const { app, ipcMain, net, shell } = require('electron');
const fs = require('fs');
const path = require('path');

const API = (process.env.SMA_FS_BASE || 'https://api.openverse.org').replace(/\/$/, '');   // overridable by environment variable only (tests)
const TEST = !!process.env.SMA_FS_BASE;
const SITES = ['freesound.org', 'wikimedia.org', 'archive.org', 'jamendo.com', 'ccmixter.org'];
const suffix = (h, d) => h === d || h.endsWith('.' + d);
const fileHostOk = h => TEST ? h === new URL(API).host : SITES.some(d => suffix(h, d));
const apiHostOk = h => TEST ? h === new URL(API).host : h === 'api.openverse.org';
const FREE = new Set(['cc0', 'pdm']), CREDIT = new Set(['by']);
const EXT = new Set(['mp3', 'ogg', 'oga', 'wav', 'flac', 'opus', 'm4a', 'aac']);
const MAX_BYTES = 60 * 1024 * 1024;
const dirOf = () => { const d = path.join(app.getPath('userData'), 'free-sounds'); fs.mkdirSync(d, { recursive: true }); return d; };
const licLabel = (l, v) => String(l || '').toUpperCase() === 'CC0' ? 'CC0' : l === 'pdm' ? 'Public Domain Mark' : 'CC ' + String(l).toUpperCase() + (v ? ' ' + v : '');

async function getJson(url) {
  const u = new URL(url); if (!apiHostOk(u.host) || (u.protocol !== 'https:' && !TEST)) throw new Error('Blocked: ' + u.host);
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 30000);
  try {
    const r = await net.fetch(url, { signal: ctl.signal });
    if (r.status === 429) throw new Error('Openverse is asking us to slow down. Try again in a minute.');
    if (!r.ok) throw new Error('Openverse answered ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}
const extOf = r => { let e = String(r.filetype || '').toLowerCase().replace(/^\./, ''); if (!EXT.has(e)) { try { const u = new URL(r.url); e = path.extname(u.pathname).slice(1).toLowerCase(); if (!EXT.has(e) && /^mp3/.test(u.searchParams.get('format') || '')) e = 'mp3'; /* Jamendo's links end in ?format=mp32 */ } catch (x) { e = ''; } } return EXT.has(e) ? e : ''; };
const clean = (s, n) => String(s || '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);

// kind: 'music' (Openverse's music category) or 'sfx' (Freesound; Openverse gives its items no category). withCredit: also allow CC BY.
async function search(query, kind, withCredit, page) {
  const q = clean(query, 80), allowed = withCredit ? new Set([...FREE, ...CREDIT]) : FREE;
  const url = `${API}/v1/audio/?q=${encodeURIComponent(q)}&license=${[...allowed].join(',')}${kind === 'music' ? '&category=music' : '&source=freesound'}&page_size=20&page=${Math.max(1, Math.min(20, +page || 1))}&mature=false`;
  const d = await getJson(url);
  const out = (d.results || []).filter(r => allowed.has(String(r.license || '').toLowerCase()) && r.id && r.url).map(r => {
    let host = ''; try { const u = new URL(r.url); host = u.protocol === 'https:' || TEST ? u.host : ''; } catch (x) { /* no usable address */ }
    return { id: clean(r.id, 80), title: clean(r.title, 120) || 'Untitled', creator: clean(r.creator, 80), license: String(r.license).toLowerCase(), version: clean(r.license_version, 8), licenseLabel: licLabel(String(r.license).toLowerCase(), r.license_version),
      licenseUrl: clean(r.license_url, 200), source: clean(r.source || r.provider, 40), page: clean(r.foreign_landing_url, 300), seconds: Math.round((+r.duration || 0) / 1000), ext: extOf(r), size: +r.filesize || 0,
      credit: CREDIT.has(String(r.license).toLowerCase()), downloadable: !!(host && fileHostOk(host) && extOf(r)) };
  });
  return { total: d.result_count || out.length, pages: d.page_count || 1, results: out };
}

// Request with redirects followed one at a time: each hop's host is checked BEFORE any request is sent to it.
function fetchChecked(url, signal, hops) {
  return new Promise((resolve, reject) => {
    const bad = h => new Error('The download was redirected to an unexpected host (' + h + '), so it was stopped.');
    let u; try { u = new URL(url); } catch (e) { return reject(e); }
    if (!fileHostOk(u.host) || (u.protocol !== 'https:' && !TEST)) return reject(bad(u.host));
    hops.push(u.host);
    const req = net.request({ url, redirect: 'manual' });
    signal.addEventListener('abort', () => { req.abort(); reject(new Error('Cancelled')); }, { once: true });
    req.on('redirect', (status, method, loc) => {
      let n; try { n = new URL(loc, url); } catch (e) { req.abort(); return reject(new Error('Bad redirect')); }
      if (hops.length > 5 || !fileHostOk(n.host) || (n.protocol !== 'https:' && !TEST)) { req.abort(); return reject(bad(n.host)); }
      hops.push(n.host); req.followRedirect();
    });
    req.on('response', res => resolve(res)); req.on('error', reject); req.end();
  });
}

const active = new Set();
async function download(item) {
  // the renderer only sends back an item it got from search(), but everything is checked again here
  const lic = String(item && item.license || '').toLowerCase(); if (!FREE.has(lic) && !CREDIT.has(lic)) throw new Error('That licence is not one this app downloads.');
  const ext = String(item.ext || '').toLowerCase(); if (!EXT.has(ext)) throw new Error('Unsupported audio type.');
  const real = await getJson(`${API}/v1/audio/${encodeURIComponent(clean(item.id, 80))}/`); // ask Openverse again for the address and licence rather than trusting the renderer
  const rl = String(real.license || '').toLowerCase(); if (!FREE.has(rl) && !CREDIT.has(rl)) throw new Error('Openverse now lists this under a licence this app does not download.');
  if (!real.url) throw new Error('No file address for this sound.');
  const dir = dirOf(), id = Date.now() + Math.random().toString(36).slice(2, 6), part = path.join(dir, `.download-${id}.part`), ctl = new AbortController(); active.add(ctl);
  try {
    const hops = [], r = await fetchChecked(real.url, ctl.signal, hops); if (r.statusCode < 200 || r.statusCode >= 300) throw new Error('The file server answered ' + r.statusCode);
    const len = +(r.headers['content-length'] || 0); if (len > MAX_BYTES) throw new Error('That file is larger than this app will download (60 MB).');
    const type = String([].concat(r.headers['content-type'] || [])[0] || '').toLowerCase(); if (type && !/^(audio\/|application\/ogg|application\/octet-stream|video\/ogg)/.test(type)) throw new Error('The server sent something that is not audio (' + type + ').');
    const out = fs.createWriteStream(part, { flags: 'wx' }); let got = 0;
    for await (const v of r) { got += v.length; if (got > MAX_BYTES) throw new Error('That file is larger than this app will download (60 MB).'); if (!out.write(v)) await new Promise(res => out.once('drain', res)); }
    await new Promise((res, rej) => out.end(e => (e ? rej(e) : res())));
    if (!got) throw new Error('The file was empty.');
    const base = clean(real.title, 60).replace(/[^\w .()-]/g, '').trim().replace(/\s+/g, '-') || 'sound', short = clean(real.id, 80).replace(/[^\w]/g, '').slice(0, 8) || 'x';
    let name = `${base}-${short}.${ext}`, final = path.join(dir, name), k = 1; while (fs.existsSync(final)) { name = `${base}-${short}-${k++}.${ext}`; final = path.join(dir, name); }
    fs.renameSync(part, final);
    const rec = { file: name, title: clean(real.title, 120), creator: clean(real.creator, 80), license: rl, licenseLabel: licLabel(rl, real.license_version), licenseUrl: clean(real.license_url, 200), page: clean(real.foreign_landing_url, 300), source: clean(real.source || real.provider, 40), credit: CREDIT.has(rl), saved: new Date().toISOString() };
    fs.writeFileSync(final + '.license.json', JSON.stringify(rec, null, 2));
    const idx = path.join(dir, 'credits.json'); let all = []; try { all = JSON.parse(fs.readFileSync(idx, 'utf8')); } catch (e) { /* first download */ } all.push(rec); fs.writeFileSync(idx, JSON.stringify(all, null, 2));
    return { name, mime: type.startsWith('audio/') ? type : 'audio/' + (ext === 'mp3' ? 'mpeg' : ext), bytes: fs.readFileSync(final), info: rec, hops: [...new Set(hops)] };
  } finally { active.delete(ctl); fs.rmSync(part, { force: true }); }
}

function credits() {
  let all = []; try { all = JSON.parse(fs.readFileSync(path.join(dirOf(), 'credits.json'), 'utf8')); } catch (e) { return ''; }
  const line = r => `"${r.title}"${r.creator ? ' by ' + r.creator : ''} (${r.licenseLabel})${r.licenseUrl ? ' ' + r.licenseUrl : ''}${r.page ? ' · ' + r.page : ''}`;
  const need = all.filter(r => r.credit), free = all.filter(r => !r.credit);
  return [need.length ? 'Credits required (CC BY):\n' + need.map(line).join('\n') : '', free.length ? 'No credit needed (CC0 or public domain), listed for your records:\n' + free.map(line).join('\n') : ''].filter(Boolean).join('\n\n');
}

function register() {
  ipcMain.handle('freesounds:search', (e, q, kind, withCredit, page) => search(q, kind, !!withCredit, page));
  ipcMain.handle('freesounds:download', (e, item) => download(item));
  ipcMain.handle('freesounds:cancel', () => { for (const c of active) c.abort(); });
  ipcMain.handle('freesounds:credits', () => credits());
  ipcMain.handle('freesounds:open', (e, url) => { let u; try { u = new URL(url); } catch (err) { return false; } if (u.protocol !== 'https:' || !SITES.some(d => suffix(u.host, d))) return false; shell.openExternal(u.href); return true; });
  ipcMain.handle('freesounds:folder', () => { shell.openPath(dirOf()); return true; });
}
module.exports = { register };
