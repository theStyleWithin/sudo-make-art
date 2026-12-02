// Print options for Sudo Write Stuff, Sudo Make Art (Design), Sudo Make Manga and Sudo Make TCG. One dialog for all of them.
// Pictures (a design's pages, manga pages, trading-card sheets) are laid out on paper here: paper size, direction, margins, fit / fill / actual size,
// several to a sheet, a design repeated to fill a sheet (stickers, labels, business cards), a poster over several sheets, crop marks, black and white,
// mirrored for iron-on transfers. What the preview shows is what is printed or saved. "Print…" opens the computer's own print dialog (desktop app);
// "Save PDF" works everywhere. A document (Sudo Write) is printed with its own page settings. Original code for this project.
(() => {
'use strict';
const SMA = window.SMA;
const el = (tag, attrs = {}, ...kids) => { const e = Object.assign(document.createElement(tag), attrs); for (const k of kids) if (k != null && k !== false) e.append(k); return e; };
const PAPERS = { a4: ['A4 (210 × 297 mm)', 210, 297], letter: ['US Letter (8.5 × 11 in)', 215.9, 279.4], a3: ['A3 (297 × 420 mm)', 297, 420], a5: ['A5 (148 × 210 mm)', 148, 210], legal: ['US Legal (8.5 × 14 in)', 215.9, 355.6], tabloid: ['Tabloid (11 × 17 in)', 279.4, 431.8], p4x6: ['Photo 4 × 6 in', 101.6, 152.4], p5x7: ['Photo 5 × 7 in', 127, 177.8] };
const num = (v, lo, hi, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
const KEY = 'sma-print';
const DEF = { paper: 'a4', orient: 'auto', margin: 10, layout: 'fit', nup: 1, dpi: 200, actualDpi: 0, gw: 60, gh: 0, gap: 3, fillSheet: true, repeat: 1, posterW: 2, overlap: 6, marks: false, bw: false, mirror: false, copies: 1, range: '' };
let opts = { ...DEF }; try { Object.assign(opts, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* defaults */ }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(opts)); } catch (e) { /* not remembered */ } };

// ---------- which items: "1-3, 5" ----------
function pick(range, n) { const t = String(range || '').trim(); if (!t) return Array.from({ length: n }, (_, i) => i); const out = new Set(); for (const part of t.split(/[,\s]+/)) { const m = /^(\d+)(?:-(\d+))?$/.exec(part); if (!m) continue; const a = +m[1], b = m[2] ? +m[2] : a; for (let i = Math.max(1, Math.min(a, b)); i <= Math.min(n, Math.max(a, b)); i++) out.add(i - 1); } return [...out].sort((a, b) => a - b); }

// ---------- the layout: where every picture goes on every sheet, in millimetres ----------
const natural = (it, o) => { const d = o.actualDpi > 0 ? o.actualDpi : it.dpi || 96; return [it.w * 25.4 / d, it.h * 25.4 / d]; };
function layout(items, o) {
  const sel = pick(o.range, items.length), base = PAPERS[o.paper] || PAPERS.a4; let W = base[1], H = base[2];
  const wide = sel.filter(i => items[i].w > items[i].h).length > sel.length / 2, mm0 = num(o.margin, 0, 40, 10), ov0 = num(o.overlap, 0, 40, 10);
  const sheetsFor = (pw, ph) => sel.reduce((n, i) => { const it = items[i], tw = it.w * 25.4 / (it.dpi || 96), th = it.h * 25.4 / (it.dpi || 96), aw0 = Math.max(10, pw - 2 * mm0), ah0 = Math.max(10, ph - 2 * mm0); return n + Math.max(1, Math.ceil((tw - ov0) / (aw0 - ov0) - 1e-6)) * Math.max(1, Math.ceil((th - ov0) / (ah0 - ov0) - 1e-6)); }, 0);
  const land = o.orient === 'land' || (o.orient === 'auto' && (o.layout === 'tiles' ? sheetsFor(base[2], base[1]) < sheetsFor(base[1], base[2]) : wide && o.layout !== 'grid'));
  if (land) [W, H] = [H, W];
  const m = num(o.margin, 0, 40, 10), aw = Math.max(10, W - 2 * m), ah = Math.max(10, H - 2 * m), sheets = [], put = (sh, p) => sh.put.push(p);
  const fresh = () => { const s = { put: [], marks: [] }; sheets.push(s); return s; };
  const cross = (s, x, y, w, h) => { if (o.marks) s.marks.push([x, y, w, h]); };
  if (o.layout === 'fit' || o.layout === 'fill' || o.layout === 'actual') {
    const nup = o.layout === 'fit' ? [1, 2, 4, 6, 9].includes(+o.nup) ? +o.nup : 1 : 1, grid = { 1: [1, 1], 2: land ? [2, 1] : [1, 2], 4: [2, 2], 6: land ? [3, 2] : [2, 3], 9: [3, 3] }[nup], gap = nup > 1 ? Math.max(o.marks ? 4 : 2, 2) : 0;
    const cw = (aw - gap * (grid[0] - 1)) / grid[0], ch = (ah - gap * (grid[1] - 1)) / grid[1];
    sel.forEach((idx, n) => {
      if (n % nup === 0) fresh(); const s = sheets[sheets.length - 1], cell = n % nup, cx = m + (cell % grid[0]) * (cw + gap), cy = m + Math.floor(cell / grid[0]) * (ch + gap), it = items[idx];
      if (o.layout === 'fill') put(s, { i: idx, x: cx, y: cy, w: cw, h: ch, crop: true });
      else { const [nw, nh] = o.layout === 'actual' ? natural(it, o) : [it.w, it.h], k = Math.min(cw / nw, ch / nh, o.layout === 'actual' ? 1 : Infinity), w = nw * k, h = nh * k, x = cx + (cw - w) / 2, y = cy + (ch - h) / 2; put(s, { i: idx, x, y, w, h }); cross(s, x, y, w, h); }
    });
  } else if (o.layout === 'grid') { // each picture repeated to fill a sheet: stickers, labels, business cards, tickets
    const gap = Math.max(o.marks ? 4 : 0, num(o.gap, 0, 40, 3));
    for (const idx of sel) {
      const it = items[idx], gw = num(o.gw, 5, 1000, 60), gh = num(o.gh, 0, 1000, 0) || gw * it.h / it.w, cols = Math.max(1, Math.floor((aw + gap) / (gw + gap))), rows = Math.max(1, Math.floor((ah + gap) / (gh + gap))), per = cols * rows, total = o.fillSheet ? per : Math.max(1, Math.round(num(o.repeat, 1, 5000, 1)));
      const ox = m + (aw - (cols * gw + (cols - 1) * gap)) / 2, oy = m + (ah - (rows * gh + (rows - 1) * gap)) / 2;
      for (let n = 0; n < total; n++) { if (n % per === 0) fresh(); const s = sheets[sheets.length - 1], c = n % per, x = ox + (c % cols) * (gw + gap), y = oy + Math.floor(c / cols) * (gh + gap); put(s, { i: idx, x, y, w: gw, h: gh, crop: Math.abs(gw / gh - it.w / it.h) > 0.01 }); cross(s, x, y, gw, gh); }
    }
  } else if (o.layout === 'tiles') { // a picture at its real size (a plan at 1:50 and so on), cut across as many sheets as it needs, overlapping a little, each sheet numbered
    const ov = num(o.overlap, 0, 40, 10);
    for (const idx of sel) {
      const it = items[idx], tw = it.w * 25.4 / (it.dpi || 96), th = it.h * 25.4 / (it.dpi || 96), cols = Math.max(1, Math.ceil((tw - ov) / (aw - ov) - 1e-6)), rows = Math.max(1, Math.ceil((th - ov) / (ah - ov) - 1e-6));
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const s = fresh(); put(s, { i: idx, x: m, y: m, w: aw, h: ah, tile: { fx: c * (aw - ov), fy: r * (ah - ov), tw, th } }); s.marks.push([m, m, aw, ah]); s.label = `${it.name ? it.name + ' · ' : ''}sheet ${r * cols + c + 1} of ${cols * rows} (row ${r + 1}, column ${c + 1}) · overlap ${ov} mm`; }
    }
  } else if (o.layout === 'poster') { // one picture enlarged over several sheets, with an overlap to glue or tape
    const ov = num(o.overlap, 0, 30, 6), n = Math.round(num(o.posterW, 1, 10, 2));
    for (const idx of sel) {
      const it = items[idx], tw = n * aw - (n - 1) * ov, th = tw * it.h / it.w, rows = Math.max(1, Math.ceil((th - ov) / (ah - ov) - 1e-6));
      for (let r = 0; r < rows; r++) for (let c = 0; c < n; c++) { const s = fresh(); put(s, { i: idx, x: m, y: m, w: aw, h: ah, tile: { fx: c * (aw - ov), fy: r * (ah - ov), tw, th } }); s.marks.push([m, m, aw, ah]); }
    }
  }
  return { W, H, sheets, items };
}

// ---------- drawing a sheet ----------
function drawSheet(L, sheet, o, dpi) {
  const k = dpi / 25.4, cv = document.createElement('canvas'); cv.width = Math.round(L.W * k); cv.height = Math.round(L.H * k); const x = cv.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); if (o.mirror) { x.translate(cv.width, 0); x.scale(-1, 1); } x.imageSmoothingQuality = 'high';
  for (const p of sheet.put) {
    const it = L.items[p.i], src = it.img; x.save(); if (o.bw) x.filter = 'grayscale(1)';
    if (p.tile) { x.beginPath(); x.rect(p.x * k, p.y * k, p.w * k, p.h * k); x.clip(); x.drawImage(src, (p.x - p.tile.fx) * k, (p.y - p.tile.fy) * k, p.tile.tw * k, p.tile.th * k); }
    else if (p.crop) { const r = Math.max(p.w / it.w, p.h / it.h), sw = p.w / r, sh = p.h / r; x.drawImage(src, (it.w - sw) / 2, (it.h - sh) / 2, sw, sh, p.x * k, p.y * k, p.w * k, p.h * k); }
    else x.drawImage(src, p.x * k, p.y * k, p.w * k, p.h * k);
    x.restore();
  }
  if (sheet.label && !o.mirror) { x.fillStyle = '#000'; x.font = (3 * k) + 'px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillText(sheet.label, L.W / 2 * k, (L.H - 2.5) * k); }
  if (sheet.marks.length) { x.strokeStyle = '#000'; x.lineWidth = Math.max(1, k * 0.15); const Lm = 3 * k, off = 1 * k; for (const [bx, by, bw, bh] of sheet.marks) for (const [cx, cy] of [[bx, by], [bx + bw, by], [bx, by + bh], [bx + bw, by + bh]]) { const sx = cx === bx ? -1 : 1, sy = cy === by ? -1 : 1, px = cx * k, py = cy * k; x.beginPath(); x.moveTo(px + sx * off, py); x.lineTo(px + sx * (off + Lm), py); x.moveTo(px, py + sy * off); x.lineTo(px, py + sy * (off + Lm)); x.stroke(); } }
  return cv;
}

// ---------- the dialog ----------
const download = (blob, name) => { const a = el('a', { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1500); };
const pt = mm => +(mm * 72 / 25.4).toFixed(2);
const safe = t => String(t || 'print').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 60) || 'print';
const bridge = () => window.sma && window.sma.printer;
function shell(title, body, foot) {
  document.getElementById('pr-dlg') && document.getElementById('pr-dlg').remove();
  const dlg = el('dialog', { id: 'pr-dlg' }, el('div', { className: 'pr-head' }, el('h3', {}, 'Print · ' + title), el('button', { type: 'button', class: 'pr-x', 'aria-label': 'Close', onclick: () => dlg.close() }, '✕')), body, foot);
  dlg.classList.add('pr-dlg'); dlg.addEventListener('close', () => dlg.remove()); document.body.append(dlg); dlg.showModal(); return dlg;
}
const field = (label, ctl, cls) => el('label', { className: 'pr-f ' + (cls || '') }, el('span', {}, label), ctl);
const sel = (list, v, on) => { const s = el('select'); for (const [k, t] of list) s.append(el('option', { value: k }, t)); s.value = String(v); s.onchange = () => on(s.value); return s; };
const inp = (v, on, a = {}) => { const i = el('input', { type: 'number', value: v, ...a }); i.oninput = () => on(i.value); return i; };
const chk = (label, v, on) => { const c = el('input', { type: 'checkbox', checked: !!v }); c.onchange = () => on(c.checked); return el('label', { className: 'pr-c' }, c, ' ' + label); };

// items: [{ img: canvas or image, w, h (pixels), dpi (the size it is meant to print at) }]
function openImages({ title, items, locked, note }) {
  if (!items || !items.length) return;
  const o = locked ? { ...opts, ...locked } : opts; // a locked layout (a plan at true scale) is for this print only, not remembered for the next dialog
  const status = el('div', { className: 'pr-status', role: 'status' }), prev = el('div', { className: 'pr-prev' }), ctl = el('div', { className: 'pr-ctl' }); let tm = 0, busy = false;
  const redraw = () => { clearTimeout(tm); tm = setTimeout(() => { keep(); const L = layout(items, o); prev.replaceChildren(...L.sheets.slice(0, 6).map((s, i) => { const c = drawSheet(L, s, o, 36), im = el('img', { src: c.toDataURL('image/jpeg', 0.7), alt: 'Sheet ' + (i + 1) }); im.style.aspectRatio = L.W + '/' + L.H; return el('figure', {}, im, el('figcaption', {}, 'Sheet ' + (i + 1))); }));
    status.textContent = L.sheets.length ? `${L.sheets.length} sheet${L.sheets.length === 1 ? '' : 's'} of ${PAPERS[o.paper] ? PAPERS[o.paper][0].split(' (')[0] : ''}, ${Math.round(L.W)} × ${Math.round(L.H)} mm${L.sheets.length > 6 ? ' (showing the first 6)' : ''}` : 'Nothing to print. Check the page range.'; }, 120); };
  const paint = () => {
    const set = (k, f) => v => { o[k] = f ? f(v) : v; if (['layout'].includes(k)) paint(); redraw(); };
    ctl.replaceChildren(...[
      field('Paper', sel(Object.entries(PAPERS).map(([k, v]) => [k, v[0]]), o.paper, set('paper'))), field('Paper direction', sel([['auto', 'Automatic'], ['port', 'Upright'], ['land', 'On its side']], o.orient, set('orient'))),
      field('Margins (mm, 0 = edge to edge)', inp(o.margin, set('margin', v => num(v, 0, 40, 10)), { min: 0, max: 40, step: 1 })),
      locked ? el('p', { className: 'pr-note' }, note || '') : field('Layout', sel([['fit', 'Fit each picture on a page'], ['fill', 'Fill the page (crops the edges)'], ['actual', 'Actual size'], ['grid', 'Repeat to fill the sheet (stickers, labels, cards)'], ['poster', 'Poster over several sheets'], ['tiles', 'Real size across several sheets (plans)']], o.layout, set('layout'))),
      !locked && o.layout === 'fit' ? field('Pictures per sheet', sel([[1, '1'], [2, '2'], [4, '4'], [6, '6'], [9, '9']], o.nup, set('nup', Number))) : null,
      !locked && o.layout === 'actual' ? field('Print resolution (dots per inch, 0 = as made)', inp(o.actualDpi, set('actualDpi', v => num(v, 0, 1200, 0)), { min: 0, max: 1200 })) : null,
      !locked && o.layout === 'grid' ? el('div', { className: 'pr-row' }, field('Each one: width (mm)', inp(o.gw, set('gw', v => num(v, 5, 1000, 60)), { min: 5 })), field('height (mm, 0 = keep shape)', inp(o.gh, set('gh', v => num(v, 0, 1000, 0)), { min: 0 })), field('gap (mm)', inp(o.gap, set('gap', v => num(v, 0, 40, 3)), { min: 0 }))) : null,
      !locked && o.layout === 'grid' ? el('div', { className: 'pr-row' }, chk('Fill every sheet', o.fillSheet, v => { o.fillSheet = v; paint(); redraw(); }), o.fillSheet ? null : field('How many of each', inp(o.repeat, set('repeat', v => num(v, 1, 5000, 1)), { min: 1 }))) : null,
      o.layout === 'tiles' ? field('Overlap between sheets (mm)', inp(o.overlap, set('overlap', v => num(v, 0, 40, 10)), { min: 0, max: 40 })) : null,
      !locked && o.layout === 'poster' ? el('div', { className: 'pr-row' }, field('Sheets across', inp(o.posterW, set('posterW', v => Math.round(num(v, 1, 10, 2))), { min: 1, max: 10 })), field('Overlap to tape (mm)', inp(o.overlap, set('overlap', v => num(v, 0, 30, 6)), { min: 0 }))) : null,
      items.length > 1 && !locked ? field(`Which of the ${items.length} (like 1-3, 5; empty = all)`, Object.assign(el('input', { type: 'text', value: o.range, placeholder: 'all' }), { oninput: ev => { o.range = ev.target.value; redraw(); } })) : null,
      el('div', { className: 'pr-row' }, chk('Crop marks', o.marks, v => { o.marks = v; redraw(); }), chk('Black and white', o.bw, v => { o.bw = v; redraw(); }), chk('Mirror (for iron-on transfers)', o.mirror, v => { o.mirror = v; redraw(); })),
      field('Quality', sel([[150, 'Draft (150 dpi)'], [200, 'Normal (200 dpi)'], [300, 'High (300 dpi)']], o.dpi, set('dpi', Number)))].filter(Boolean));
  };
  const jobPages = async (asUrl) => { const L = layout(items, o), out = []; for (let i = 0; i < L.sheets.length; i++) { const cv = drawSheet(L, L.sheets[i], o, o.dpi); if (asUrl) out.push(cv.toDataURL('image/jpeg', 0.93)); else out.push({ w: cv.width, h: cv.height, pw: pt(L.W), ph: pt(L.H), jpeg: new Uint8Array(await (await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.93))).arrayBuffer()) }); await new Promise(r => setTimeout(r)); } return { L, out }; };
  const work = async fn => { if (busy) return; busy = true; status.textContent = 'Working…'; try { await fn(); } catch (e) { status.textContent = 'Could not do that: ' + (e && e.message || e); } busy = false; };
  const savePdf = el('button', { type: 'button', onclick: () => work(async () => { const { L, out } = await jobPages(false); if (!out.length) { status.textContent = 'Nothing to print. Check the page range.'; return; } download(SMA.buildPDF(out), safe(title) + '-print.pdf'); status.textContent = `Saved a PDF of ${out.length} sheet${out.length === 1 ? '' : 's'}, ready to print (${Math.round(L.W)} × ${Math.round(L.H)} mm).`; }) }, 'Save PDF');
  const printBtn = bridge() ? el('button', { type: 'button', className: 'pri', onclick: () => work(async () => { const { L, out } = await jobPages(true); if (!out.length) { status.textContent = 'Nothing to print.'; return; } const html = `<!doctype html><meta charset="utf-8"><style>@page{size:${L.W}mm ${L.H}mm;margin:0}html,body{margin:0;padding:0;background:#fff}.s{width:${L.W}mm;height:${L.H}mm;break-after:page;overflow:hidden}.s:last-child{break-after:auto}.s img{width:100%;height:100%;display:block}</style>${out.map(u => `<div class="s"><img src="${u}"></div>`).join('')}`; status.textContent = 'Opening the print dialog…'; const r = await bridge().job(html, { mode: 'print', wmm: L.W, hmm: L.H, color: !o.bw, copies: 1 }); status.textContent = r && r.ok ? 'Sent to the printer.' : (r && r.why === 'cancelled' ? 'Cancelled.' : 'The printer did not take it: ' + (r && r.why || 'unknown') + '. You can still Save PDF and print that.'); }) }, 'Print…') : null;
  paint(); const dlg = shell(title, el('div', { className: 'pr-body' }, ctl, prev), el('div', { className: 'pr-foot' }, status, el('span', { className: 'pr-grow' }), el('button', { type: 'button', onclick: () => dlg.close() }, 'Close'), savePdf, printBtn)); redraw();
}

// a document: its own page settings; copies, black and white
function openDoc({ title, html, wmm, hmm, margin, saveWith }) {
  const o = { bw: false, copies: 1 }, status = el('div', { className: 'pr-status', role: 'status' });
  const page = bw => `<style>@page{size:${wmm}mm ${hmm}mm}${bw ? 'html{filter:grayscale(1)}' : ''}</style>`;
  const build = () => html.replace('</head>', page(o.bw) + '</head>');
  const body = el('div', { className: 'pr-body one' }, el('div', { className: 'pr-ctl' }, el('p', { className: 'pr-note' }, `Printed on ${Math.round(wmm)} × ${Math.round(hmm)} mm paper with the margins set in Page & text… Change those there first. Page numbers are included in the PDF; the system print dialog lets you choose the printer, copies and double-sided.`), chk('Black and white', false, v => { o.bw = v; }), el('p', { className: 'pr-note' }, 'The document’s own look (fonts, colours, tables) is printed as it is on the page.')));
  const pdf = saveWith ? el('button', { type: 'button', onclick: async () => { status.textContent = 'Working…'; try { await saveWith(o.bw); status.textContent = 'Saved a PDF.'; } catch (e) { status.textContent = 'Could not save: ' + (e && e.message || e); } } }, 'Save PDF') : null;
  const pr = bridge() ? el('button', { type: 'button', className: 'pri', onclick: async () => { status.textContent = 'Opening the print dialog…'; try { const r = await bridge().job(build(), { mode: 'print', wmm, hmm, margin, color: !o.bw, copies: 1 }); status.textContent = r && r.ok ? 'Sent to the printer.' : (r && r.why === 'cancelled' ? 'Cancelled.' : 'The printer did not take it: ' + (r && r.why || 'unknown') + '. Try Save PDF.'); } catch (e) { status.textContent = 'Could not print: ' + (e && e.message || e); } } }, 'Print…') : null;
  const dlg = shell(title, body, el('div', { className: 'pr-foot' }, status, el('span', { className: 'pr-grow' }), el('button', { type: 'button', onclick: () => dlg.close() }, 'Close'), pdf, pr));
  if (!pr) status.textContent = 'Printing from here needs the desktop app. Save a PDF and print that.';
}
window.SMA_PRINT = { openImages, openDoc, layout, drawSheet, pick, PAPERS };
})();
