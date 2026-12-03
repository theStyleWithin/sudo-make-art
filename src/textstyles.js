// Text styles: type some words, pick a ready-made look (neon sign, 3D block letters, chrome, comic, graffiti, fire, gold and more), and
// the styled words are dropped into your design as a picture (or saved as a PNG). It works the way online "text effect" generators do, but
// here, offline, with original designs. Each look is a stack of layers (outline, shadow, glow, depth) drawn behind the same text. Original code.
(() => {
'use strict';
const $ = s => document.querySelector(s), SMA = window.SMA;
if (!SMA) return;
const FS = 200;
const IMPACT = 'Impact, "Anton", "Arial Black", "Liberation Sans Narrow", "DejaVu Sans", sans-serif', ROUND = '"Arial Rounded MT Bold", "Nunito", "DejaVu Sans", "Liberation Sans", sans-serif';
const SCRIPT = '"Brush Script MT", "Segoe Script", "URW Chancery L", "Z003", "Apple Chancery", "Comic Sans MS", cursive', SERIF = 'Georgia, "Rockwell", "DejaVu Serif", "Liberation Serif", serif', HAND = '"Comic Sans MS", "Chalkboard SE", "Comic Neue", "DejaVu Sans", cursive';
const stack = (n, i = 0, step = 1, make) => Array.from({ length: n }, (_, k) => make(i + k * step, k));
const grad = (id, stops, vertical = true) => `<linearGradient id="${id}" x1="0" y1="${vertical ? 0 : 0}" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;
// a look: font, weight, italic, spacing, upper (force capitals), defs (gradients and patterns), layers (bottom first), skew, extra (more drawing)
const STYLES = [
  { name: 'Neon sign', font: ROUND, w: 800, layers: () => [{ stroke: '#ff2d95', sw: 26, blur: 16, op: 0.9 }, { stroke: '#ff2d95', sw: 12, blur: 6 }, { fill: '#fff0fa', stroke: '#ff7ac8', sw: 3 }] },
  { name: '3D block', font: IMPACT, w: 900, spacing: 4, defs: grad('g', [[0, '#ffe45c'], [1, '#ff7a1a']]), layers: () => [...stack(16, 16, -1, i => ({ dx: i, dy: i, fill: '#1c2f86', stroke: '#1c2f86', sw: 6 })), { fill: 'url(#g)', stroke: '#fff', sw: 5 }] },
  { name: 'Chrome 80s', font: IMPACT, w: 900, italic: true, spacing: 3, defs: grad('g', [[0, '#ffffff'], [0.42, '#7fb7ff'], [0.5, '#1a2a6c'], [0.54, '#ffb347'], [1, '#fff6d8']]), layers: () => [{ dx: 6, dy: 9, fill: '#000', stroke: '#000', sw: 10, blur: 5, op: 0.5 }, { fill: 'url(#g)', stroke: '#1a1030', sw: 7 }] },
  { name: 'Comic pop', font: IMPACT, w: 900, italic: true, upper: true, layers: () => [{ dx: 9, dy: 9, fill: '#000', stroke: '#000', sw: 18 }, { fill: '#000', stroke: '#000', sw: 18 }, { fill: '#ffe14a', stroke: '#ff3b3b', sw: 3 }] },
  { name: 'Bubble gum', font: ROUND, w: 900, layers: () => [{ dx: 0, dy: 8, fill: '#8a2a66', stroke: '#8a2a66', sw: 42 }, { fill: '#ff6bb5', stroke: '#ff6bb5', sw: 36 }, { fill: '#ffb3dc', stroke: '#fff', sw: 8 }] },
  { name: 'Sticker', font: ROUND, w: 900, layers: () => [{ dy: 9, fill: '#000', stroke: '#000', sw: 40, blur: 7, op: 0.4 }, { fill: '#fff', stroke: '#fff', sw: 34 }, { fill: '#232323' }] },
  { name: 'Sports script', font: SCRIPT, w: 700, italic: true, layers: () => [{ dx: 5, dy: 7, fill: '#000', stroke: '#000', sw: 26, blur: 4, op: 0.4 }, { fill: '#0b2a6b', stroke: '#0b2a6b', sw: 26 }, { fill: '#fff', stroke: '#c8102e', sw: 9 }], extra: (W, H, pad) => `<path d="M${pad} ${H - pad * 0.55} Q ${W / 2} ${H - pad * 1.35} ${W - pad} ${H - pad * 0.7}" fill="none" stroke="#c8102e" stroke-width="12" stroke-linecap="round"/>` },
  { name: 'Retro diner', font: SCRIPT, w: 800, layers: () => [{ dx: 6, dy: 9, fill: '#000', stroke: '#000', sw: 22, op: 0.35, blur: 2 }, { fill: '#1e3a8a', stroke: '#1e3a8a', sw: 22 }, { fill: '#fff', stroke: '#d62839', sw: 8 }] },
  { name: 'Graffiti', font: IMPACT, w: 900, skew: -8, defs: grad('g', [[0, '#00e5ff'], [0.5, '#7c4dff'], [1, '#ff2d95']], false), layers: () => [{ dx: 8, dy: 8, fill: '#000', stroke: '#000', sw: 18, op: 0.5 }, { fill: '#000', stroke: '#000', sw: 18 }, { fill: 'url(#g)', stroke: '#fff', sw: 3 }] },
  { name: 'Fire', font: IMPACT, w: 900, defs: grad('g', [[0, '#fff3a0'], [0.4, '#ffb300'], [0.75, '#ff3d00'], [1, '#7a0a00']]), layers: () => [{ stroke: '#ff4500', sw: 30, blur: 14, op: 0.85 }, { stroke: '#ff9d00', sw: 12, blur: 5 }, { fill: 'url(#g)', stroke: '#3a0500', sw: 4 }] },
  { name: 'Ice', font: IMPACT, w: 900, defs: grad('g', [[0, '#ffffff'], [0.5, '#9be7ff'], [1, '#2b8cff']]), layers: () => [{ stroke: '#7fe3ff', sw: 24, blur: 10, op: 0.8 }, { fill: 'url(#g)', stroke: '#0a3b78', sw: 6 }, { stroke: '#fff', sw: 1.5, fill: 'none', op: 0.8 }] },
  { name: 'Gold', font: SERIF, w: 900, spacing: 2, defs: grad('g', [[0, '#fff3b0'], [0.35, '#e6b422'], [0.55, '#8a5a00'], [0.75, '#ffe08a'], [1, '#c98a10']]), layers: () => [{ dx: 4, dy: 6, fill: '#000', stroke: '#000', sw: 8, blur: 3, op: 0.5 }, { fill: 'url(#g)', stroke: '#4b2e00', sw: 4 }] },
  { name: 'Western poster', font: SERIF, w: 900, upper: true, spacing: 6, layers: () => [...stack(9, 9, -1, i => ({ dx: i * 0.8, dy: i, fill: '#3a1d0a', stroke: '#3a1d0a', sw: 4 })), { fill: '#f3d9a4', stroke: '#3a1d0a', sw: 4 }] },
  { name: 'Horror', font: SERIF, w: 900, italic: true, layers: () => [{ stroke: '#ff0000', sw: 20, blur: 14, op: 0.6 }, { fill: '#7d0000', stroke: '#1a0000', sw: 6 }, { fill: 'none', stroke: '#ff5a5a', sw: 1.5, op: 0.7 }] },
  { name: 'Vaporwave', font: IMPACT, w: 900, italic: true, spacing: 6, defs: grad('g', [[0, '#ff71ce'], [0.5, '#b967ff'], [1, '#01cdfe']]), layers: () => [{ dx: -7, fill: '#ff71ce', stroke: '#ff71ce', sw: 3 }, { dx: 7, fill: '#01cdfe', stroke: '#01cdfe', sw: 3 }, { fill: 'url(#g)', stroke: '#05ffa1', sw: 3 }] },
  { name: 'Candy cane', font: ROUND, w: 900, defs: '<pattern id="p" width="36" height="36" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="36" height="36" fill="#fff"/><rect width="18" height="36" fill="#e5383b"/></pattern>', layers: () => [{ dy: 6, fill: '#000', stroke: '#000', sw: 20, blur: 3, op: 0.3 }, { fill: '#7a1010', stroke: '#7a1010', sw: 16 }, { fill: 'url(#p)', stroke: 'none', sw: 0 }] },
  { name: 'Chalkboard', font: HAND, w: 700, filter: '<filter id="rough" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="3" seed="3" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="5"/></filter>', layers: () => [{ fill: '#f6f6ee', stroke: '#f6f6ee', sw: 2, filt: 'rough', op: 0.95 }] },
  { name: 'Stitched patch', font: IMPACT, w: 900, upper: true, spacing: 3, layers: () => [{ dy: 4, fill: '#000', stroke: '#000', sw: 26, blur: 3, op: 0.35 }, { fill: '#1d4ed8', stroke: '#1d4ed8', sw: 24 }, { fill: '#ef4444', stroke: '#fff', sw: 3, dash: '7 6' }] },
  { name: 'Clean outline', font: IMPACT, w: 900, layers: () => [{ fill: '#fff', stroke: '#111', sw: 14 }, { fill: '#fff' }] },
  { name: '8-bit pixels', font: '"Courier New", "DejaVu Sans Mono", monospace', w: 900, pixel: true },
];
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const mctx = document.createElement('canvas').getContext('2d');
const measure = (txt, st, font) => { mctx.font = `${st.italic ? 'italic ' : ''}${st.w || 700} ${FS}px ${font}`; if ('letterSpacing' in mctx) mctx.letterSpacing = (st.spacing || 0) + 'px'; return mctx.measureText(txt).width; };
// -> { svg, w, h } (a picture with a see-through background)
function render(st, text, fontOverride, upper) {
  let lines = String(text).replace(/\r/g, '').split('\n').filter((l, i, a) => l.trim() || a.length === 1).slice(0, 4); if (!lines.length) lines = [' ']; if (upper || st.upper) lines = lines.map(l => l.toUpperCase());
  const font = fontOverride || st.font, layers = (st.layers ? st.layers() : []), lh = FS * 1.12;
  const reach = Math.max(10, ...layers.map(l => Math.max(Math.abs(l.dx || 0), Math.abs(l.dy || 0)) + (l.sw || 0) / 2 + (l.blur || 0) * 2.5)) + 8, pad = Math.ceil(reach + (st.skew ? FS * 0.15 : 0));
  const widths = lines.map(l => measure(l, st, font)), W = Math.ceil(Math.max(...widths) + pad * 2), H = Math.ceil(lines.length * lh + pad * 2 + (st.extra ? FS * 0.25 : 0));
  const filters = layers.filter(l => l.blur).map((l, i) => { l.fid = 'b' + i; return `<filter id="b${i}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${l.blur}"/></filter>`; }).join('');
  const embed = window.SMA_FONTS && fontOverride ? window.SMA_FONTS.embedCSS([fontOverride.replace(/^"|"(?:,.*)?$/g, '')]) : '';
  let body = '';
  lines.forEach((ln, li) => {
    const y = pad + li * lh + FS * 0.82, cx = W / 2;
    for (const l of layers) body += `<text x="${cx + (l.dx || 0)}" y="${y + (l.dy || 0)}" text-anchor="middle" font-family='${font.replace(/'/g, '')}' font-size="${FS}" font-weight="${st.w || 700}" font-style="${st.italic ? 'italic' : 'normal'}" letter-spacing="${st.spacing || 0}" fill="${l.fill || 'none'}" stroke="${l.stroke || 'none'}" stroke-width="${l.sw || 0}" stroke-linejoin="round" paint-order="stroke fill"${l.dash ? ` stroke-dasharray="${l.dash}"` : ''}${l.op != null ? ` opacity="${l.op}"` : ''}${l.fid ? ` filter="url(#${l.fid})"` : l.filt ? ` filter="url(#${l.filt})"` : ''}>${esc(ln)}</text>`;
  });
  const inner = st.skew ? `<g transform="translate(${W / 2} 0) skewX(${st.skew}) translate(${-W / 2} 0)">${body}</g>` : body;
  return { w: W, h: H, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${st.defs || ''}${st.filter || ''}${filters}${embed ? `<style>${embed}</style>` : ''}</defs>${inner}${st.extra ? st.extra(W, H, pad) : ''}</svg>` };
}
// the 8-bit look is drawn on a small canvas and enlarged without smoothing
function pixelCanvas(st, text, fontOverride, upper) {
  const lines = String(text).split('\n').slice(0, 4).map(l => l.toUpperCase()), px = 8, fs = 16, font = fontOverride || st.font;
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); x.font = `bold ${fs}px ${font}`; const w = Math.max(8, Math.ceil(Math.max(...lines.map(l => x.measureText(l).width))) + 6), h = lines.length * (fs + 2) + 6;
  c.width = w; c.height = h; x.font = `bold ${fs}px ${font}`; x.textBaseline = 'top'; x.fillStyle = '#fff';
  lines.forEach((l, i) => x.fillText(l, 3, 3 + i * (fs + 2)));
  const d = x.getImageData(0, 0, w, h); for (let i = 0; i < d.data.length; i += 4) { const on = d.data[i + 3] > 120; d.data[i] = on ? 255 : 0; d.data[i + 1] = on ? 240 : 0; d.data[i + 2] = on ? 120 : 0; d.data[i + 3] = on ? 255 : 0; } x.putImageData(d, 0, 0);
  const out = document.createElement('canvas'); out.width = w * px; out.height = h * px; const o = out.getContext('2d'); o.imageSmoothingEnabled = false;
  const sh = document.createElement('canvas'); sh.width = w; sh.height = h; const s = sh.getContext('2d'); s.drawImage(c, 0, 0); s.globalCompositeOperation = 'source-in'; s.fillStyle = '#d2461e'; s.fillRect(0, 0, w, h);
  o.drawImage(sh, 0, 0, w, h, px, px, w * px, h * px); o.drawImage(c, 0, 0, w, h, 0, 0, w * px, h * px); return out;
}
const toImg = url => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('The styled text could not be drawn.')); i.src = url; });
const svgUrl = svg => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
// -> a canvas with the styled text at `scale` times its drawing size
async function draw(st, text, fontOverride, upper, scale) {
  if (st.pixel) return pixelCanvas(st, text, fontOverride, upper);
  const r = render(st, text, fontOverride, upper), img = await toImg(svgUrl(r.svg)), c = document.createElement('canvas'); c.width = Math.round(r.w * scale); c.height = Math.round(r.h * scale); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c;
}
const blobOf = c => new Promise(res => c.toBlob(res, 'image/png'));

// ---------- the window ----------
const dlg = $('#tsdlg'); if (!dlg) return;
let chosen = 0, timer = 0, seq = 0;
const inputs = () => ({ text: $('#ts-text').value || 'Hello', font: $('#ts-font').value || '', upper: $('#ts-upper').checked });
function fillFonts() {
  const sel = $('#ts-font'), keep = sel.value; sel.textContent = ''; sel.add(new Option("Each look's own font", ''));
  const f = window.SMA_FONTS ? window.SMA_FONTS.families() : { mine: [], system: [] };
  if (f.mine.length) { const g = document.createElement('optgroup'); g.label = 'My fonts'; f.mine.forEach(n => g.append(new Option(n, '"' + n + '"'))); sel.append(g); }
  if (f.system && f.system.length) { const g = document.createElement('optgroup'); g.label = 'Installed on this computer'; f.system.forEach(n => g.append(new Option(n, '"' + n + '"'))); sel.append(g); }
  [['Sans', 'sans-serif'], ['Serif', 'serif'], ['Monospace', 'monospace'], ['Cursive', 'cursive']].forEach(([l, v]) => sel.add(new Option(l, v)));
  sel.value = keep && [...sel.options].some(o => o.value === keep) ? keep : '';
}
async function paintCards() {
  const my = ++seq, { text, font, upper } = inputs(), grid = $('#ts-grid'); grid.textContent = '';
  for (let i = 0; i < STYLES.length; i++) {
    const st = STYLES[i], card = document.createElement('button'); card.type = 'button'; card.className = 'ts-card' + (i === chosen ? ' on' : ''); card.title = 'Add "' + st.name + '" to the design';
    const box = document.createElement('div'); box.className = 'ts-prev'; const nm = document.createElement('b'); nm.textContent = st.name; card.append(box, nm); grid.append(card);
    card.onclick = () => { chosen = i; grid.querySelectorAll('.ts-card').forEach((c, k) => c.classList.toggle('on', k === i)); };
    card.ondblclick = () => add();
    draw(st, text, font, upper, 0.5).then(c => { if (my !== seq) return; c.style.maxWidth = '100%'; c.style.maxHeight = '100%'; box.append(c); }).catch(() => { box.textContent = '—'; });
  }
}
const later = () => { clearTimeout(timer); timer = setTimeout(paintCards, 220); };
async function make(scale) { const { text, font, upper } = inputs(); return blobOf(await draw(STYLES[chosen], text, font, upper, scale)); }
const say = t => { $('#ts-stat').textContent = t; };
async function add() {
  try { say('Drawing…'); const blob = await make(2); dlg.close(); SMA.setMode('design'); SMA.addImageBlob(blob); }
  catch (e) { say(String(e.message || e)); }
}
async function save() { try { say('Drawing…'); const blob = await make(2); const name = (inputs().text.split('\n')[0].replace(/[^\w ]+/g, '').trim().slice(0, 30) || 'text') + ' - ' + STYLES[chosen].name + '.png'; await SMA.download(name, blob); say('Saved ' + name + '.'); } catch (e) { say(String(e.message || e)); } }
$('#ts-text').addEventListener('input', later); $('#ts-font').onchange = later; $('#ts-upper').onchange = later;
$('#ts-addfont').onclick = () => { const f = $('#ts-fontfile'); f.removeAttribute('accept'); f.value = ''; f.click(); }; // no type filter: some Linux file dialogs hide font files when given one; the app checks the files itself
$('#ts-fontfile').onchange = async ev => {
  const files = [...ev.target.files]; if (!files.length) return; const before = new Set((window.SMA_FONTS ? window.SMA_FONTS.families().mine : []));
  say('Adding the font…'); try { await SMA.addFiles(files); } catch (e) { say(String(e.message || e)); return; }
  for (let i = 0; i < 20 && !(window.SMA_FONTS && window.SMA_FONTS.families().mine.some(n => !before.has(n))); i++) await new Promise(r => setTimeout(r, 150)); // the font is read and registered a moment after it is added
  const now = window.SMA_FONTS ? window.SMA_FONTS.families().mine : [], fresh = now.find(n => !before.has(n)); fillFonts();
  if (fresh) { $('#ts-font').value = '"' + fresh + '"'; say('Added “' + fresh + '”. It is kept in your Sources.'); paintCards(); } else say('That did not look like a font file I can read (.ttf .otf .woff .woff2).');
};
$('#ts-add').onclick = add; $('#ts-save').onclick = save; $('#ts-close').onclick = () => dlg.close();
function open() { fillFonts(); say('Pick a look, then Add to design or Save as PNG. Double-click a look to add it.'); if (!dlg.open) dlg.showModal(); paintCards(); $('#ts-text').focus(); $('#ts-text').select(); }
document.addEventListener('sma-fonts', () => { if (dlg.open) fillFonts(); });
const rail = $('#tool-tstyle'); if (rail) rail.onclick = open; const hb = $('#h-tstyle'); if (hb) hb.onclick = open;
window.SMA_TSTYLES = { open, styles: () => STYLES.map(s => s.name), render, draw, choose: i => { chosen = i; } };
})();
