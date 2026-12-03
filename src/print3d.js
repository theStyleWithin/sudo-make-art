// 3D printing (BETA) for Sudo Make CAD and Sudo Make House. Checks a model for printing, scales it (a house becomes a scale model), splits what is too big
// for the printer's bed into pieces that fit, and saves STL files for a slicer. Everything is done here, offline. Original code for this project.
// BETA: made without a 3D printer to test on. The numbers are honest geometry (sizes, volumes, open edges), but weights and times are rough guesses,
// and nobody has yet printed what this makes. Slicers (Cura, PrusaSlicer, Bambu Studio, OrcaSlicer) do the final check. Please report what you find.
(() => {
'use strict';
const T = window.SMA_3D, SMA = window.SMA; if (!T) return;
const el = (tag, attrs = {}, ...kids) => { const e = Object.assign(document.createElement(tag), attrs); for (const k of kids.flat()) if (k != null && k !== false) e.append(k); return e; };
const BEDS = [['Ender 3 (220 × 220 × 250)', 220, 220, 250], ['Prusa MK4 (250 × 210 × 220)', 250, 210, 220], ['Prusa MINI (180 × 180 × 180)', 180, 180, 180], ['Bambu Lab 256 mm printers', 256, 256, 256], ['Bambu Lab A1 mini (180 × 180 × 180)', 180, 180, 180], ['Custom size', 0, 0, 0]];
const MARGIN = 2; // mm kept free round a piece
const num = (v, lo, hi, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
const fmt = v => (Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(1));

// ---------- the model ----------
const scaled = (m, k) => T.transform(m, T.m4.trs([0, 0, 0], [0, 0, 0], [k, k, k]));
const toOrigin = m => { const b = T.bounds(m); return { mesh: T.transform(m, T.m4.trs([-b.lo[0], -b.lo[1], -b.lo[2]], [0, 0, 0], [1, 1, 1])), size: [0, 1, 2].map(i => b.hi[i] - b.lo[i]) }; };
function stl(m, label) { const n = m.pos.length / 9, buf = new ArrayBuffer(84 + n * 50), dv = new DataView(buf), hd = (label || 'Sudo Make Art (millimetres)').slice(0, 79); for (let i = 0; i < hd.length; i++) dv.setUint8(i, hd.charCodeAt(i) & 127); dv.setUint32(80, n, true); let o = 84; const p = m.pos, v3 = T.v3;
  for (let i = 0; i < p.length; i += 9) { const a = [p[i], p[i + 1], p[i + 2]], b = [p[i + 3], p[i + 4], p[i + 5]], c = [p[i + 6], p[i + 7], p[i + 8]], nr = v3.norm(v3.cross(v3.sub(b, a), v3.sub(c, a))); for (const v of [nr, a, b, c]) for (let k = 0; k < 3; k++) { dv.setFloat32(o, v[k], true); o += 4; } dv.setUint16(o, 0, true); o += 2; } return new Uint8Array(buf); }

// is the surface closed? (every edge shared by exactly two triangles, running opposite ways). Points within 0.01 mm count as the same point.
function health(m) {
  const p = m.pos, ids = new Map(), vid = (x, y, z) => { const k = Math.round(x * 100) + ',' + Math.round(y * 100) + ',' + Math.round(z * 100); let i = ids.get(k); if (i === undefined) { i = ids.size; ids.set(k, i); } return i; };
  const edges = new Map(); let degenerate = 0, tris = p.length / 9;
  for (let i = 0; i < p.length; i += 9) {
    const a = vid(p[i], p[i + 1], p[i + 2]), b = vid(p[i + 3], p[i + 4], p[i + 5]), c = vid(p[i + 6], p[i + 7], p[i + 8]); if (a === b || b === c || a === c) { degenerate++; continue; }
    for (const [u, v] of [[a, b], [b, c], [c, a]]) { const k = u < v ? u + '_' + v : v + '_' + u, e = edges.get(k) || [0, 0]; e[u < v ? 0 : 1]++; edges.set(k, e); }
  }
  let open = 0, nonManifold = 0, flipped = 0; for (const [f, r] of edges.values()) { if (f + r === 1) open++; else if (f + r > 2) nonManifold++; else if (f === 2 || r === 2) flipped++; }
  return { tris, degenerate, open, nonManifold, flipped, volume: T.volume(m), closed: open === 0 && flipped === 0, overlap: nonManifold };
}

// cut a model into pieces no bigger than the bed (equal pieces along each side that is too long). Cuts are flat, so the pieces glue together.
function splitToFit(m, bed) {
  const b = T.bounds(m), size = [0, 1, 2].map(i => b.hi[i] - b.lo[i]), n = size.map((s, i) => Math.max(1, Math.ceil(s / Math.max(5, bed[i] - 2 * MARGIN) - 1e-9))), out = [];
  if (n.every(v => v === 1)) return [m];
  const cell = size.map((s, i) => s / n[i]);
  for (let i = 0; i < n[0]; i++) for (let j = 0; j < n[1]; j++) for (let k = 0; k < n[2]; k++) {
    const c = [b.lo[0] + (i + 0.5) * cell[0], b.lo[1] + (j + 0.5) * cell[1], b.lo[2] + (k + 0.5) * cell[2]], box = T.transform(T.box(cell[0], cell[1], cell[2]), T.m4.trs(c, [0, 0, 0], [1, 1, 1])), piece = T.csg.intersect(m, box);
    if (piece.pos.length >= 27 && Math.abs(T.volume(piece)) > 1e-3) out.push(piece);
  }
  return out;
}

// ---------- looking at what will be printed ----------
// parts: [{ name, mesh }] in model units; o: { unitMm, factor, bed:[x,y,z], split, infill, thinnest (model units, optional) }
function analyze(parts, o) {
  const out = [], notes = [], bed = o.bed;
  for (const p of parts) {
    let m = scaled(p.mesh, o.unitMm * o.factor); const pieces = o.split ? splitToFit(m, bed) : [m], vol0 = Math.abs(T.volume(m));
    let sum = 0; pieces.forEach((pc, i) => { const { mesh, size } = toOrigin(pc), h = health(mesh), fits = size.every((s, k) => s <= bed[k] + 1e-6); sum += Math.abs(h.volume); out.push({ name: pieces.length > 1 ? `${p.name} ${i + 1} of ${pieces.length}` : p.name, mesh, size, fits, h }); });
    if (pieces.length > 1) { const drift = vol0 ? Math.abs(sum - vol0) / vol0 : 0; notes.push(`${p.name} was cut into ${pieces.length} pieces to fit the bed (flat cuts, no pegs: glue them).` + (drift > 0.02 ? ` The pieces' volume differs from the whole by ${(drift * 100).toFixed(1)}%: check them in your slicer.` : '')); }
  }
  if (o.thinnest) { const mm = o.thinnest * o.unitMm * o.factor; if (mm < 0.8) notes.push(`The thinnest wall would be ${mm.toFixed(2)} mm, which most printers cannot make. Use a bigger scale or thicker walls.`); else if (mm < 1.6) notes.push(`The thinnest wall would be ${mm.toFixed(2)} mm: printable on a 0.4 mm nozzle, but fragile.`); }
  const vol = out.reduce((n, x) => n + Math.abs(x.h.volume), 0) / 1000, solid = vol * 1.24, eff = Math.min(1, 0.35 + 0.65 * num(o.infill, 0, 100, 15) / 100);
  return { pieces: out, notes, volumeCm3: vol, grams: solid * eff, hours: (vol * 1000 * eff) / 12 / 3600 };
}

// ---------- the window ----------
const download = (name, blob) => (SMA && SMA.download ? SMA.download(name, blob) : (() => { const a = el('a', { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1500); })());
const safe = t => String(t || 'model').replace(/[^\w .-]+/g, '_').trim().slice(0, 60) || 'model';
const field = (label, ctl) => el('label', { className: 'p3-f' }, el('span', {}, label), ctl);
// spec: { title, kind: 'cad'|'house', unitMm, bed:[x,y,z] (the current plate), build(extra) -> { parts, thinnest }, extras: [{ key, label, options:[[value,label]] | check }] }
function open(spec) {
  document.getElementById('p3-dlg') && document.getElementById('p3-dlg').remove();
  const house = spec.kind === 'house', st = { bedIdx: -1, bed: spec.bed.slice(), pct: 100, den: 100, denCustom: 100, split: true, infill: 15, extra: {} };
  for (const x of spec.extras || []) st.extra[x.key] = x.value;
  const body = el('div', { className: 'p3-body' }), ctl = el('div', { className: 'p3-ctl' }), rep = el('div', { className: 'p3-rep' }), status = el('div', { className: 'p3-status', role: 'status' }); let last = null, tm = 0;
  const factor = () => (house ? 1 / (st.den === 0 ? st.denCustom : st.den) : st.pct / 100);
  const run = () => { clearTimeout(tm); tm = setTimeout(() => { status.textContent = 'Checking…'; setTimeout(() => { try {
    const b = spec.build(st.extra), o = { unitMm: spec.unitMm, factor: factor(), bed: st.bed, split: st.split, infill: st.infill, thinnest: b.thinnest }; last = analyze(b.parts, o); last.o = o; show(); status.textContent = '';
  } catch (e) { last = null; rep.replaceChildren(el('p', { className: 'p3-bad' }, String(e && e.message || e))); status.textContent = ''; } }, 20); }, 150); };
  const row = r => el('tr', {}, ...r.map(c => (c instanceof Node ? el('td', {}, c) : el('td', {}, String(c)))));
  const show = () => {
    const A = last, bedTxt = `${fmt(st.bed[0])} × ${fmt(st.bed[1])} × ${fmt(st.bed[2])} mm`, bad = A.pieces.filter(p => !p.fits).length, open = A.pieces.filter(p => !p.h.closed).length;
    const tbl = el('table', { className: 'p3-t' }, el('thead', {}, row(['Part', 'Size (mm)', 'Fits the bed', 'Surface'])), el('tbody', {}, ...A.pieces.slice(0, 60).map(p => row([p.name, `${fmt(p.size[0])} × ${fmt(p.size[1])} × ${fmt(p.size[2])}`, p.fits ? 'yes' : 'NO: too big', p.h.closed ? (p.h.overlap ? 'closed (shapes overlap, which slicers join)' : 'closed') : `${p.h.open} open edge${p.h.open === 1 ? '' : 's'}${p.h.flipped ? `, ${p.h.flipped} turned the wrong way` : ''}`]))));
    rep.replaceChildren(...[el('p', {}, `Bed: ${bedTxt}. ${A.pieces.length} part${A.pieces.length === 1 ? '' : 's'}. ${bad ? `${bad} too big for the bed (turn on “cut to fit”, or lower the scale).` : 'Everything fits.'}`), tbl, A.pieces.length > 60 ? el('p', { className: 'p3-note' }, `Showing the first 60 of ${A.pieces.length}.`) : null,
      open ? el('p', { className: 'p3-warn' }, `${open} part${open === 1 ? '' : 's'} may have gaps in the surface. This can be a false alarm where shapes were combined; slicers usually repair it. If a print looks wrong, remake the shape.`) : el('p', { className: 'p3-ok' }, 'The surfaces are closed (watertight).'),
      ...A.notes.map(n => el('p', { className: 'p3-warn' }, n)),
      el('p', { className: 'p3-note' }, `Volume ${A.volumeCm3.toFixed(1)} cm³. Rough guess at ${st.infill}% infill: about ${A.grams.toFixed(0)} g of PLA and ${A.hours < 1 ? Math.round(A.hours * 60) + ' minutes' : A.hours.toFixed(1) + ' hours'} (very rough: your slicer knows better).`)].filter(Boolean));
    for (const b of dlg.querySelectorAll('.p3-save')) b.disabled = !A.pieces.length;
  };
  const paint = () => {
    const bedSel = el('select', {}, BEDS.map((b, i) => el('option', { value: i }, b[0]))); const cur = BEDS.findIndex(b => b[1] === st.bed[0] && b[2] === st.bed[1] && b[3] === st.bed[2]); bedSel.value = String(st.bedIdx >= 0 ? st.bedIdx : (cur >= 0 ? cur : BEDS.length - 1));
    bedSel.onchange = () => { st.bedIdx = +bedSel.value; if (BEDS[st.bedIdx][1]) st.bed = BEDS[st.bedIdx].slice(1); paint(); run(); };
    const custom = BEDS[+bedSel.value][1] ? null : el('div', { className: 'p3-row' }, ...['Width', 'Depth', 'Height'].map((l, i) => field(l + ' (mm)', Object.assign(el('input', { type: 'number', min: 20, max: 2000, value: st.bed[i] }), { oninput: ev => { st.bed[i] = num(ev.target.value, 20, 2000, 200); run(); } }))));
    const scale = house ? field('Scale of the model', Object.assign(el('select', {}, [[50, '1:50 (1 m = 20 mm)'], [75, '1:75'], [87, '1:87 (HO train)'], [100, '1:100 (1 m = 10 mm)'], [150, '1:150'], [200, '1:200'], [0, 'Custom 1: …']].map(([v, t]) => el('option', { value: v }, t))), { value: String(st.den), onchange: ev => { st.den = +ev.target.value; paint(); run(); } }))
      : field('Size (percent of the model)', Object.assign(el('input', { type: 'number', min: 1, max: 2000, value: st.pct }), { oninput: ev => { st.pct = num(ev.target.value, 1, 2000, 100); run(); } }));
    ctl.replaceChildren(...[
      el('p', { className: 'p3-beta' }, 'BETA: made without a 3D printer to test on. Check everything in your slicer and tell us what you find.'),
      field('Your printer', bedSel), custom, scale, house && st.den === 0 ? field('1 :', Object.assign(el('input', { type: 'number', min: 5, max: 5000, value: st.denCustom }), { oninput: ev => { st.denCustom = num(ev.target.value, 5, 5000, 100); run(); } })) : null,
      ...(spec.extras || []).map(x => x.options ? field(x.label, Object.assign(el('select', {}, x.options.map(([v, t]) => el('option', { value: v }, t))), { value: String(st.extra[x.key]), onchange: ev => { st.extra[x.key] = ev.target.value; run(); } })) : el('label', { className: 'p3-c' }, Object.assign(el('input', { type: 'checkbox', checked: !!st.extra[x.key] }), { onchange: ev => { st.extra[x.key] = ev.target.checked; run(); } }), ' ' + x.label)),
      el('label', { className: 'p3-c' }, Object.assign(el('input', { type: 'checkbox', checked: st.split }), { onchange: ev => { st.split = ev.target.checked; run(); } }), ' Cut what is too big into pieces that fit the bed'),
      field('Infill for the estimate (percent)', Object.assign(el('input', { type: 'number', min: 0, max: 100, value: st.infill }), { oninput: ev => { st.infill = num(ev.target.value, 0, 100, 15); run(); } }))].flat().filter(Boolean));
  };
  const save = () => { if (!last || !last.pieces.length) return; const base = safe(spec.title), P = last.pieces;
    if (P.length === 1) { download(safe(P[0].name) + '.stl', new Blob([stl(P[0].mesh, 'Sudo Make Art (millimetres)')], { type: 'model/stl' })); status.textContent = `Saved ${safe(P[0].name)}.stl in millimetres.`; return; }
    if (!SMA || !SMA.makeZip) { for (const p of P) download(safe(p.name) + '.stl', new Blob([stl(p.mesh)], { type: 'model/stl' })); return; }
    download(base + '-stl-parts.zip', SMA.makeZip(P.map((p, i) => ({ name: `${String(i + 1).padStart(2, '0')}-${safe(p.name)}.stl`, data: stl(p.mesh) })))); status.textContent = `Saved ${P.length} STL files (millimetres) in one zip.`; };
  const dlg = el('dialog', { id: 'p3-dlg', className: 'p3-dlg' }, el('div', { className: 'p3-head' }, el('h3', {}, '3D print (beta) · ' + spec.title), el('button', { type: 'button', className: 'p3-x', 'aria-label': 'Close', onclick: () => dlg.close() }, '✕')), body,
    el('div', { className: 'p3-foot' }, status, el('span', { className: 'p3-grow' }), el('button', { type: 'button', onclick: () => dlg.close() }, 'Close'), el('button', { type: 'button', className: 'pri p3-save', onclick: save }, 'Save STL for my slicer')));
  body.append(ctl, rep); dlg.addEventListener('close', () => dlg.remove()); document.body.append(dlg); paint(); dlg.showModal(); run();
}
window.SMA_PRINT3D = { open, analyze, health, splitToFit, stl, BEDS };
})();
