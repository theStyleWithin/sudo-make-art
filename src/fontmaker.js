// Make a font: give Sudo Make Art a picture for each letter, number and mark, and it builds a real TrueType font (.ttf) from them.
// The pictures are traced into outlines by src/fontbuild.js, on this computer. Pictures are remembered (per account) in small copies.
// Original code.
(() => {
'use strict';
const $ = s => document.querySelector(s), SMA = window.SMA, FB = window.SMA_FONTBUILD;
if (!SMA || !FB || !$('#mkdlg')) return;
const dlg = $('#mkdlg'), KEY = 'sma-fontmaker', MAXPX = 360;
const GROUPS = [['Capitals', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'], ['Small letters', 'abcdefghijklmnopqrstuvwxyz'], ['Numbers', '0123456789'], ['Marks', '.,!?\'":;-()&@#$%+=/_*']];
const ALL = GROUPS.map(g => g[1]).join('');
const DEF = { ink: 'auto', bold: 50, smooth: 2, spacing: 0, mode: 'fit', base: 80, fill: true, space: 300 };
const say = t => { $('#mk-stat').textContent = t; };
let st = { name: 'My Font', s: { ...DEF }, slots: {} };
try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && typeof o === 'object') { st.name = String(o.name || st.name).slice(0, 40); Object.assign(st.s, o.s || {}); for (const c of ALL) if (o.slots && /^data:image\/png;base64,[A-Za-z0-9+\/=]+$/.test(o.slots[c] || '')) st.slots[c] = o.slots[c]; } } catch (e) { /* start fresh */ }
let warned = false;
function persist() { try { localStorage.setItem(KEY, JSON.stringify(st)); warned = false; } catch (e) { if (!warned) { warned = true; say('The browser has no more room to remember your pictures. Save your font file as you go.'); } } }

// ---------- pictures ----------
const loadImg = url => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('not a picture')); i.src = url; });
async function normalise(file) { // a smaller PNG copy (long side at most MAXPX) keeps the library light and the tracing quick
  const url = URL.createObjectURL(file);
  try { const im = await loadImg(url), k = Math.min(1, MAXPX / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/png'); }
  finally { URL.revokeObjectURL(url); }
}
const cache = new Map(); // character -> { key, w, h, ink }
async function inkOf(c) {
  const url = st.slots[c], key = url + '|' + st.s.ink, hit = cache.get(c); if (hit && hit.key === key) return hit.v;
  const im = await loadImg(url), w = im.naturalWidth, h = im.naturalHeight, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(im, 0, 0); const d = cx.getImageData(0, 0, w, h).data, n = w * h;
  let clear = 0; for (let i = 0; i < n; i++) if (d[i * 4 + 3] < 200) clear++;
  const ink = new Float32Array(n);
  if (st.s.ink === 'auto' && clear > n * 0.02) { for (let i = 0; i < n; i++) ink[i] = d[i * 4 + 3] / 255; } // a cut-out picture: the see-through part is the paper
  else {
    const lum = new Float32Array(n); for (let i = 0; i < n; i++) { const a = d[i * 4 + 3] / 255; lum[i] = (0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) / 255 * a + (1 - a); }
    let edge = 0, ec = 0; for (let x = 0; x < w; x++) { edge += lum[x] + lum[(h - 1) * w + x]; ec += 2; } for (let y = 1; y < h - 1; y++) { edge += lum[y * w] + lum[y * w + w - 1]; ec += 2; }
    const darkPaper = st.s.ink === 'light' ? true : st.s.ink === 'dark' ? false : edge / ec < 0.5;
    for (let i = 0; i < n; i++) ink[i] = darkPaper ? lum[i] : 1 - lum[i];
    const sorted = Float32Array.from(ink).sort(), lo = sorted[Math.floor(n * 0.02)], hi = sorted[Math.min(n - 1, Math.floor(n * 0.999))]; // stretch faint pencil and grey scans to the full range (the top end is nearly the darkest pixel, so a tiny dot or comma still counts)
    if (hi - lo < 0.15) ink.fill(0); else for (let i = 0; i < n; i++) ink[i] = Math.min(1, Math.max(0, (ink[i] - lo) / (hi - lo)));
  }
  const v = { w, h, ink }; cache.set(c, { key, v }); return v;
}

// ---------- which file is which character ----------
const WORDS = { period: '.', dot: '.', fullstop: '.', comma: ',', exclamation: '!', exclaim: '!', bang: '!', question: '?', questionmark: '?', qmark: '?', apostrophe: "'", quote: "'", doublequote: '"', quotes: '"', colon: ':', semicolon: ';', dash: '-', hyphen: '-', minus: '-', plus: '+', equals: '=', equal: '=', slash: '/', underscore: '_', asterisk: '*', star: '*', and: '&', ampersand: '&', at: '@', hash: '#', pound: '#', dollar: '$', percent: '%', lparen: '(', openparen: '(', parenleft: '(', rparen: ')', closeparen: ')', parenright: ')', zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9' };
function charFromName(name) {
  const base = name.replace(/\.[^.]+$/, '').trim(); if (base.length === 1) return ALL.includes(base) ? base : null;
  const key = base.toLowerCase().replace(/[\s_.-]+/g, ''); if (WORDS[key]) return WORDS[key];
  const up = '(?:upper|capital|cap|big)(?:case)?', lo = '(?:lower|small|little)(?:case)?', sep = '[ _.-]*';
  let m = base.match(new RegExp('^(?:' + up + sep + '([a-z])|([a-z])' + sep + up + ')$', 'i')); if (m) return (m[1] || m[2]).toUpperCase();
  m = base.match(new RegExp('^(?:' + lo + sep + '([a-z])|([a-z])' + sep + lo + ')$', 'i')); if (m) return (m[1] || m[2]).toLowerCase();
  return null;
}

// ---------- the grid ----------
const tiles = new Map();
function drawGrid() {
  const g = $('#mk-grid'); g.textContent = '';
  for (const [title, chars] of GROUPS) {
    const h = document.createElement('h3'); h.textContent = title; g.append(h); const row = document.createElement('div'); row.className = 'mk-row';
    for (const c of chars) {
      const t = document.createElement('div'); t.className = 'mk-slot'; t.tabIndex = 0; t.dataset.c = c; t.title = 'Click to pick a picture for “' + c + '”, or drop one here';
      const l = document.createElement('span'); l.className = 'mk-ch'; l.textContent = c; const im = document.createElement('img'); im.alt = ''; im.draggable = false;
      const x = document.createElement('button'); x.type = 'button'; x.className = 'mk-x'; x.textContent = '×'; x.title = 'Remove this picture';
      x.onclick = e => { e.stopPropagation(); delete st.slots[c]; cache.delete(c); paintTile(c); changed(); };
      t.onclick = () => pick(c); t.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(c); } };
      t.ondragover = e => { e.preventDefault(); t.classList.add('over'); }; t.ondragleave = () => t.classList.remove('over');
      t.ondrop = async e => { e.preventDefault(); e.stopPropagation(); t.classList.remove('over'); const f = [...e.dataTransfer.files].find(f => f.type.startsWith('image/')); if (f) await setSlot(c, f); };
      t.append(l, im, x); row.append(t); tiles.set(c, t); paintTile(c);
    }
    g.append(row);
  }
}
function paintTile(c) { const t = tiles.get(c); if (!t) return; const u = st.slots[c]; t.classList.toggle('on', !!u); t.querySelector('img').src = u || ''; }
async function setSlot(c, file) { try { st.slots[c] = await normalise(file); cache.delete(c); paintTile(c); changed(); } catch (e) { say('“' + file.name + '” did not open as a picture.'); } }
function chooser(multiple, fn) { const f = $('#mk-file'); f.multiple = multiple; f.value = ''; f.onchange = () => { const files = [...f.files]; f.value = ''; if (files.length) fn(files); }; f.click(); }
const pick = c => chooser(false, files => setSlot(c, files[0]));
async function many(files) {
  const miss = []; let n = 0;
  for (const f of files) { if (!f.type.startsWith('image/')) continue; const c = charFromName(f.name); if (!c) { miss.push(f.name); continue; } try { st.slots[c] = await normalise(f); cache.delete(c); paintTile(c); n++; } catch (e) { miss.push(f.name); } }
  changed(); say(n + ' picture' + (n === 1 ? '' : 's') + ' placed.' + (miss.length ? ' Could not tell which character these are for: ' + miss.slice(0, 6).join(', ') + (miss.length > 6 ? '…' : '') + '. Name files after the character (A.png, b.png, 1.png) or click a slot.' : ''));
}

// ---------- building ----------
let timer = 0, serial = 0, bytes = null, built = null, famN = 0, face = null;
const changed = () => { $('#mk-ask').hidden = true; persist(); clearTimeout(timer); timer = setTimeout(rebuild, 260); };
const safeName = () => (st.name.replace(/[^\w \-]+/g, '').trim() || 'My Font').slice(0, 40);
async function make() {
  const gl = []; for (const c of ALL) { if (!st.slots[c]) continue; const k = await inkOf(c); if (!k) continue; const s = st.s;
    gl.push({ ch: c, trace: FB.trace(k.ink, k.w, k.h, { level: 1 - s.bold / 100, blur: s.smooth, tol: 0.5 + s.smooth * 0.35, speck: k.w * k.h * 0.0003 }) }); }
  const placed = FB.place(gl, { spacing: +st.s.spacing, spaceWidth: +st.s.space, mode: st.s.mode, baseline: st.s.base / 100 });
  const have = new Map(placed.map(p => [p.ch, p]));
  if (st.s.fill) for (const c of 'abcdefghijklmnopqrstuvwxyz') { const U = c.toUpperCase(); if (!have.has(c) && have.has(U)) placed.push({ ...have.get(U), ch: c, cp: c.codePointAt(0) }); else if (!have.has(U) && have.has(c)) placed.push({ ...have.get(c), ch: U, cp: U.codePointAt(0) }); }
  const drawn = placed.filter(p => p.contours.length).length; if (!drawn) return null;
  const info = { family: safeName(), style: 'Regular' }; return { bytes: FB.buildTTF(placed, info), drawn, placed, info };
}
async function rebuild() {
  const me = ++serial; const n = Object.keys(st.slots).length; let miss = [...GROUPS[0][1] + GROUPS[1][1]].filter(c => !st.slots[c]);
  try {
    const r = await make(); if (me !== serial) return;
    for (const b of ['#mk-save', '#mk-add']) $(b).disabled = !r; bytes = r ? r.bytes : null; built = r;
    say(!n ? 'Pick a picture for each letter to begin. Even a few will do.' : n + ' of ' + ALL.length + ' drawn.' + (miss.length && miss.length < 52 ? ' Not drawn yet: ' + miss.slice(0, 20).join(' ') + (miss.length > 20 ? ' …' : '') : ''));
    if (!r) { $('#mk-prev').style.fontFamily = ''; return; }
    const fam = 'SMAMade' + (++famN), ff = new FontFace(fam, bytes.slice().buffer); await ff.load(); if (me !== serial) return;
    document.fonts.add(ff); if (face) document.fonts.delete(face); face = ff; $('#mk-prev').style.fontFamily = '"' + fam + '", sans-serif';
  } catch (e) { say('Could not build the font: ' + (e && e.message || e)); }
}

// ---------- the controls ----------
const bind = (id, key, num, after) => { const el = $(id); el.onchange = el.oninput = () => { st.s[key] = el.type === 'checkbox' ? el.checked : num ? +el.value : el.value; if (key === 'ink') cache.clear(); if (after) after(); $(id + '-v') && ($(id + '-v').textContent = el.value); changed(); }; };
function sync() {
  $('#mk-name').value = st.name;
  for (const [id, key] of [['#mk-ink', 'ink'], ['#mk-bold', 'bold'], ['#mk-smooth', 'smooth'], ['#mk-spacing', 'spacing'], ['#mk-mode', 'mode'], ['#mk-base', 'base'], ['#mk-fill', 'fill'], ['#mk-space', 'space']]) { const el = $(id); if (el.type === 'checkbox') el.checked = !!st.s[key]; else el.value = st.s[key]; const v = $(id + '-v'); if (v) v.textContent = el.value; }
  $('#mk-base-row').hidden = st.s.mode !== 'keep';
}
bind('#mk-ink', 'ink'); bind('#mk-bold', 'bold', true); bind('#mk-smooth', 'smooth', true); bind('#mk-spacing', 'spacing', true); bind('#mk-mode', 'mode', false, () => { $('#mk-base-row').hidden = st.s.mode !== 'keep'; }); bind('#mk-base', 'base', true); bind('#mk-fill', 'fill'); bind('#mk-space', 'space', true);
$('#mk-name').oninput = () => { st.name = $('#mk-name').value.slice(0, 40); changed(); };
$('#mk-sample').oninput = () => { $('#mk-prev').textContent = $('#mk-sample').value || ' '; };
$('#mk-pickmany').onclick = () => chooser(true, many);
$('#mk-clear').onclick = () => { if (!Object.keys(st.slots).length || !confirm('Remove all the pictures from the font maker?')) return; st.slots = {}; cache.clear(); for (const c of ALL) paintTile(c); changed(); };
const FORMATS = { ttf: ['.ttf', 'font/ttf'], otf: ['.otf', 'font/otf'], woff: ['.woff', 'font/woff'], woff2: ['.woff2', 'font/woff2'], eot: ['.eot', 'application/vnd.ms-fontobject'], svg: ['.svg', 'image/svg+xml'], css: ['.css', 'text/css'], zip: ['.zip', 'application/zip'] };
async function exportAs(fmt) { // returns the bytes of one format
  const { placed, info } = built, ttf = built.bytes;
  switch (fmt) {
    case 'ttf': return ttf; case 'otf': return FB.buildOTF(placed, info); case 'woff': return FB.toWOFF(ttf); case 'woff2': return FB.toWOFF2(ttf);
    case 'eot': return FB.toEOT(ttf); case 'svg': return FB.buildSVGFont(placed, info); case 'css': return FB.buildCSS(info.family, { woff2: await FB.toWOFF2(ttf), woff: await FB.toWOFF(ttf), ttf });
  }
}
$('#mk-save').onclick = async () => {
  if (!built) return; const fmt = $('#mk-fmt').value, base = safeName();
  try {
    say('Making the file…');
    if (fmt === 'zip') { const files = []; for (const f of ['ttf', 'otf', 'woff2', 'woff', 'eot', 'svg', 'css']) files.push({ name: base + FORMATS[f][0], data: await exportAs(f) }); const data = FB.zip(files); await SMA.download(base + '.zip', new Blob([data], { type: FORMATS.zip[1] })); say('Saved ' + base + '.zip with ' + files.length + ' font files.'); askDelete(); return; }
    const data = await exportAs(fmt), name = base + FORMATS[fmt][0]; await SMA.download(name, new Blob([data], { type: FORMATS[fmt][1] })); say('Saved ' + name + '.'); askDelete();
  } catch (e) { say('Could not save: ' + (e && e.message || e)); }
};
$('#mk-add').onclick = async () => {
  if (!bytes) return; try { await SMA.addFiles([new File([bytes], safeName() + '.ttf', { type: 'font/ttf' })]); say('Added “' + safeName() + '” to your fonts. Pick it in Text styles, Design text or Sudo Write.'); askDelete(); } catch (e) { say(String(e.message || e)); } };
// once the font is saved, offer to clear the letter pictures (they are only kept so you can keep editing the font)
const NOASK = 'sma-fontmaker-noask';
function askDelete() {
  const n = Object.keys(st.slots).length; let never = false; try { never = localStorage.getItem(NOASK) === '1'; } catch (e) { /* ask */ }
  if (!n || never) return; $('#mk-ask-t').textContent = 'Your font is ready. Do you want to delete the ' + n + ' letter picture' + (n === 1 ? '' : 's') + ' from the font maker? (The font file you saved stays. Without the pictures you cannot change the font here later.)'; $('#mk-ask-never').checked = false; $('#mk-ask').hidden = false; $('#mk-ask').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
const closeAsk = () => { try { if ($('#mk-ask-never').checked) localStorage.setItem(NOASK, '1'); } catch (e) { /* ignore */ } $('#mk-ask').hidden = true; };
$('#mk-ask-no').onclick = closeAsk;
$('#mk-ask-yes').onclick = () => { closeAsk(); const n = Object.keys(st.slots).length; st.slots = {}; cache.clear(); for (const c of ALL) paintTile(c); changed(); setTimeout(() => say('Deleted ' + n + ' picture' + (n === 1 ? '' : 's') + '. Your saved font files are not touched.'), 450); };
$('#mk-close').onclick = () => dlg.close();
dlg.addEventListener('close', () => cache.clear()); // the traced-ink copies are big; they are rebuilt when it opens again
$('#mk-grid').addEventListener('dragover', e => e.preventDefault());
$('#mk-grid').addEventListener('drop', e => { e.preventDefault(); const files = [...e.dataTransfer.files].filter(f => f.type.startsWith('image/')); if (files.length) many(files); });
function open() { if (!tiles.size) drawGrid(); sync(); $('#mk-prev').textContent = $('#mk-sample').value || ' '; if (!dlg.open) dlg.showModal(); rebuild(); }
const hb = $('#h-fontmaker'); if (hb) hb.onclick = open;
window.SMA_fontmaker = { open };
})();
