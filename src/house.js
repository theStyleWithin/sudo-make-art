// Sudo Make House: draw a floor plan (walls, rooms, doors, windows, furniture) on a grid, then look at it in 3D, orbit around it, or walk through it.
// Lengths are kept in centimetres and shown in metres or feet. Everything is drawn here, offline. Original code for this project.
(() => {
'use strict';
const $ = s => document.querySelector(s), T = window.SMA_3D, { m4 } = T;
const plan = $('#hs-plan'); if (!plan) return;
const pc = plan.getContext('2d'), cv3 = $('#hs-3d'), view = T.createView(cv3, { bg: [0.62, 0.78, 0.92] });
const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k.startsWith('on')) e[k] = v; else e.setAttribute(k, v === true ? '' : v); } kids.flat().forEach(c => { if (c != null) e.append(c.nodeType ? c : document.createTextNode(c)); }); return e; };
const hexc = c => { const n = parseInt(c.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const FLOORS = ['#c9a97a', '#e8e0d0', '#9aa7b5', '#b9d4b0', '#d9c3c3', '#a8896a'];
// furniture: name, width, depth, height (cm), colour
const LIB = {
  bed: ['Double bed', 160, 200, 55, '#8da9c4'], bedSingle: ['Single bed', 90, 200, 55, '#9db8a0'], sofa: ['Sofa', 200, 90, 85, '#7d8aa6'], armchair: ['Armchair', 85, 85, 85, '#b08968'], table: ['Dining table', 160, 90, 75, '#a67c52'], chair: ['Chair', 45, 45, 90, '#c0a080'],
  coffee: ['Coffee table', 100, 55, 42, '#8b6b4a'], desk: ['Desk', 140, 70, 75, '#b08d6a'], wardrobe: ['Wardrobe', 120, 60, 200, '#c9b79c'], shelf: ['Bookshelf', 80, 30, 180, '#8b6b4a'], tv: ['TV stand', 150, 40, 50, '#444b57'],
  fridge: ['Fridge', 70, 70, 180, '#d8dde3'], stove: ['Stove', 60, 60, 90, '#cfd3d8'], counter: ['Counter', 120, 60, 90, '#e6e1d6'], sink: ['Kitchen sink', 120, 60, 90, '#e6e1d6'], toilet: ['Toilet', 40, 70, 40, '#f3f3f3'], bath: ['Bathtub', 170, 75, 55, '#f3f3f3'], shower: ['Shower', 90, 90, 200, '#cfe6f2'],
  vanity: ['Bathroom sink', 60, 50, 85, '#f3f3f3'], plant: ['Plant', 40, 40, 100, '#4f9d5d'], rug: ['Rug', 200, 140, 2, '#c97b7b'], washer: ['Washing machine', 60, 60, 85, '#e4e6ea'],
};
let H = fresh(); function fresh() { return { name: 'Untitled house', unit: 'm', wallH: 240, walls: [], rooms: [], openings: [], items: [], nextId: 1 }; }
let pid = null, tool = 'select', toolItem = 'bed', sel = null, undoS = [], redoS = [], mode = 'plan', low = false;
const P = { x: 0, y: 0, z: 0.6 }; // pan (screen px of the plan origin) and zoom (px per cm)
const nid = () => H.nextId++, byId = (list, id) => H[list].find(o => o.id === id);
const edited = () => document.dispatchEvent(new Event('sma-edit'));
const snapshot = () => JSON.stringify(H);
function pushUndo() { undoS.push(snapshot()); if (undoS.length > 80) undoS.shift(); redoS = []; }
function restore(s) { H = JSON.parse(s); if (sel && !byId(sel.l, sel.id)) sel = null; refresh(); edited(); }
const undo = () => { if (!undoS.length) return; redoS.push(snapshot()); restore(undoS.pop()); }, redo = () => { if (!redoS.length) return; undoS.push(snapshot()); restore(redoS.pop()); };
// ---------- lengths for people ----------
const len = cm => H.unit === 'ft' ? (() => { const inch = Math.round(cm / 2.54), f = Math.floor(inch / 12); return f + "′ " + (inch % 12) + "″"; })() : (cm >= 100 ? (Math.round(cm) / 100).toFixed(2).replace(/0$/, '') + ' m' : Math.round(cm) + ' cm');
const area = cm2 => H.unit === 'ft' ? Math.round(cm2 / 929.03) + ' ft²' : (Math.round(cm2 / 100) / 100).toFixed(1) + ' m²';
const polyArea = pts => { let a = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; }); return Math.abs(a) / 2; };
const centroid = pts => { let x = 0, y = 0; pts.forEach(p => { x += p[0]; y += p[1]; }); return [x / pts.length, y / pts.length]; };
// ---------- walls and the gaps in them ----------
const wlen = w => Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
function spans(w) { // the solid parts of a wall as [from, to] along its length (cm), and its openings
  const L = wlen(w), ops = H.openings.filter(o => o.wall === w.id).map(o => ({ o, s: Math.max(0, o.t * L - o.w / 2), e: Math.min(L, o.t * L + o.w / 2) })).sort((a, b) => a.s - b.s); const out = []; let at = 0; for (const x of ops) { if (x.s > at) out.push([at, x.s]); at = Math.max(at, x.e); } if (at < L) out.push([at, L]); return { solid: out, ops }; }
const wdir = w => { const L = wlen(w) || 1; return [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L]; };
// ---------- the plan on screen ----------
const X = x => P.x + x * P.z, Y = y => P.y + y * P.z, ix = px => (px - P.x) / P.z, iy = py => (py - P.y) / P.z;
const snapv = v => Math.round(v / 10) * 10;
let hover = null, drawing = null, drag = null;
function size() { const r = plan.parentElement.getBoundingClientRect(), d = window.devicePixelRatio || 1; const w = Math.max(10, Math.round(r.width * d)), h = Math.max(10, Math.round(r.height * d)); if (plan.width !== w || plan.height !== h) { plan.width = w; plan.height = h; } return d; }
function drawItem(c, it, selected) {
  c.save(); c.translate(X(it.x), Y(it.y)); c.rotate(it.rot * Math.PI / 180); const w = it.w * P.z, d = it.d * P.z; c.fillStyle = it.color; c.strokeStyle = selected ? '#ffd24a' : '#0006'; c.lineWidth = selected ? 3 : 1.2; const rr = (x, y, ww, hh, r) => { c.beginPath(); c.roundRect(x, y, ww, hh, r); };
  rr(-w / 2, -d / 2, w, d, Math.min(w, d) * 0.08); c.fill(); c.stroke(); c.fillStyle = '#0003'; c.strokeStyle = '#0004'; c.lineWidth = 1;
  const k = it.kind; if (k === 'bed' || k === 'bedSingle') { const pw = k === 'bed' ? w * 0.42 : w * 0.8; c.fillStyle = '#ffffffcc'; const pillows = k === 'bed' ? [-w / 4, w / 4] : [0]; pillows.forEach(px => { c.beginPath(); c.roundRect(px - pw / 2, -d / 2 + d * 0.04, pw, d * 0.16, 4); c.fill(); }); c.beginPath(); c.moveTo(-w / 2, -d / 2 + d * 0.3); c.lineTo(w / 2, -d / 2 + d * 0.3); c.stroke(); }
  else if (k === 'sofa' || k === 'armchair') { c.fillStyle = '#0003'; c.fillRect(-w / 2, -d / 2, w, d * 0.25); if (k === 'sofa') { c.fillRect(-w / 2, -d / 2, w * 0.08, d); c.fillRect(w / 2 - w * 0.08, -d / 2, w * 0.08, d); } }
  else if (k === 'stove') { [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { c.beginPath(); c.arc(a * w * 0.22, b * d * 0.22, Math.min(w, d) * 0.14, 0, 7); c.stroke(); }); }
  else if (k === 'sink' || k === 'vanity') { c.beginPath(); c.ellipse(0, 0, w * 0.28, d * 0.28, 0, 0, 7); c.stroke(); }
  else if (k === 'toilet') { c.beginPath(); c.ellipse(0, d * 0.1, w * 0.36, d * 0.32, 0, 0, 7); c.stroke(); c.strokeRect(-w * 0.34, -d / 2 + d * 0.05, w * 0.68, d * 0.2); }
  else if (k === 'bath') { c.beginPath(); c.roundRect(-w / 2 + w * 0.05, -d / 2 + d * 0.1, w * 0.9, d * 0.8, d * 0.3); c.stroke(); }
  else if (k === 'shower') { c.beginPath(); c.moveTo(-w / 2, -d / 2); c.lineTo(w / 2, d / 2); c.moveTo(w / 2, -d / 2); c.lineTo(-w / 2, d / 2); c.stroke(); }
  else if (k === 'plant') { c.fillStyle = '#2e7d3a'; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; c.beginPath(); c.ellipse(Math.cos(a) * w * 0.2, Math.sin(a) * d * 0.2, w * 0.16, d * 0.1, a, 0, 7); c.fill(); } }
  else if (k === 'chair') { c.fillRect(-w / 2, -d / 2, w, d * 0.2); } else if (k === 'fridge') { c.beginPath(); c.moveTo(-w / 2, 0); c.lineTo(w / 2, 0); c.stroke(); }
  if (Math.min(w, d) > 34 && !['bed', 'bedSingle', 'plant', 'toilet', 'sink', 'vanity', 'stove'].includes(k)) { c.rotate(-it.rot * Math.PI / 180); c.fillStyle = '#000a'; c.font = Math.max(10, Math.min(14, w / 8)) + 'px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(LIB[k] ? LIB[k][0] : k, 0, 0); }
  c.restore();
}
function drawPlan() {
  const d = size(), c = pc; c.setTransform(d, 0, 0, d, 0, 0); const W = plan.width / d, Hh = plan.height / d; c.fillStyle = '#1b1d25'; c.fillRect(0, 0, W, Hh);
  // grid: every 10 cm when zoomed in, every metre always
  const minor = P.z * 10 >= 8, x0 = Math.floor(ix(0) / 10) * 10, x1 = ix(W), y0 = Math.floor(iy(0) / 10) * 10, y1 = iy(Hh); c.lineWidth = 1;
  for (let x = x0; x <= x1; x += 10) { const major = x % 100 === 0; if (!major && !minor) continue; c.strokeStyle = major ? '#3a3e4d' : '#262935'; c.beginPath(); c.moveTo(Math.round(X(x)) + 0.5, 0); c.lineTo(Math.round(X(x)) + 0.5, Hh); c.stroke(); }
  for (let y = y0; y <= y1; y += 10) { const major = y % 100 === 0; if (!major && !minor) continue; c.strokeStyle = major ? '#3a3e4d' : '#262935'; c.beginPath(); c.moveTo(0, Math.round(Y(y)) + 0.5); c.lineTo(W, Math.round(Y(y)) + 0.5); c.stroke(); }
  c.strokeStyle = '#5b6076'; c.beginPath(); c.moveTo(X(0), 0); c.lineTo(X(0), Hh); c.moveTo(0, Y(0)); c.lineTo(W, Y(0)); c.stroke();
  for (const r of H.rooms) { const on = sel && sel.l === 'rooms' && sel.id === r.id; c.beginPath(); r.pts.forEach((p, i) => (i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1])))); c.closePath(); c.fillStyle = r.floor + (on ? 'cc' : '77'); c.fill(); if (on) { c.strokeStyle = '#ffd24a'; c.lineWidth = 2.5; c.stroke(); }
    const [cx, cy] = centroid(r.pts); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '600 13px system-ui'; c.fillText(r.name, X(cx), Y(cy) - 8); c.font = '12px system-ui'; c.fillStyle = '#ffffffbb'; c.fillText(area(polyArea(r.pts)), X(cx), Y(cy) + 9); }
  const rect = (w, a, b, t) => { const dir = wdir(w), nx = -dir[1], ny = dir[0], p0 = [w.a[0] + dir[0] * a, w.a[1] + dir[1] * a], p1 = [w.a[0] + dir[0] * b, w.a[1] + dir[1] * b], h = w.t / 2; c.beginPath(); c.moveTo(X(p0[0] + nx * h), Y(p0[1] + ny * h)); c.lineTo(X(p1[0] + nx * h), Y(p1[1] + ny * h)); c.lineTo(X(p1[0] - nx * h), Y(p1[1] - ny * h)); c.lineTo(X(p0[0] - nx * h), Y(p0[1] - ny * h)); c.closePath(); };
  for (const w of H.walls) { const on = sel && sel.l === 'walls' && sel.id === w.id, sp = spans(w), L = wlen(w), dir = wdir(w); c.fillStyle = on ? '#ffd24a' : '#d9dbe3';
    for (const [a, b] of sp.solid) { const ext = 0, aa = a === 0 ? -w.t / 2 : a, bb = b === L ? L + w.t / 2 : b; rect(w, aa + ext, bb, 0); c.fill(); }
    for (const { o } of sp.ops) { const mid = o.t * L, nx = -dir[1], ny = dir[0], cx = w.a[0] + dir[0] * mid, cy = w.a[1] + dir[1] * mid, hw = o.w / 2, on2 = sel && sel.l === 'openings' && sel.id === o.id; c.lineWidth = on2 ? 3 : 2; c.strokeStyle = on2 ? '#ffd24a' : (o.kind === 'window' ? '#6fc3ff' : '#e8c07a');
      if (o.kind === 'window') { for (const s of [-0.3, 0, 0.3]) { c.beginPath(); c.moveTo(X(cx - dir[0] * hw + nx * w.t * s), Y(cy - dir[1] * hw + ny * w.t * s)); c.lineTo(X(cx + dir[0] * hw + nx * w.t * s), Y(cy + dir[1] * hw + ny * w.t * s)); c.stroke(); } }
      else if (o.kind === 'door') { const hx = cx - dir[0] * hw * (o.flip ? -1 : 1), hy = cy - dir[1] * hw * (o.flip ? -1 : 1), side = o.side ? -1 : 1, lx = hx + nx * o.w * side, ly = hy + ny * o.w * side; c.beginPath(); c.moveTo(X(hx), Y(hy)); c.lineTo(X(lx), Y(ly)); c.stroke(); const a0 = Math.atan2(ly - hy, lx - hx), a1 = Math.atan2(dir[1] * (o.flip ? -1 : 1) * -1 * -1, dir[0] * (o.flip ? -1 : 1)); c.lineWidth = 1.2; c.setLineDash([4, 3]); c.beginPath(); c.arc(X(hx), Y(hy), o.w * P.z, a0, a0 + (side * (o.flip ? -1 : 1) > 0 ? -Math.PI / 2 : Math.PI / 2), side * (o.flip ? -1 : 1) > 0); c.stroke(); c.setLineDash([]); void a1; }
      else { c.setLineDash([5, 4]); c.beginPath(); c.moveTo(X(cx - dir[0] * hw), Y(cy - dir[1] * hw)); c.lineTo(X(cx + dir[0] * hw), Y(cy + dir[1] * hw)); c.stroke(); c.setLineDash([]); } }
    if (on || P.z > 0.5) { const m = [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2], nx = -dir[1], ny = dir[0]; c.fillStyle = on ? '#ffd24a' : '#8d93a8'; c.font = '11px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(len(L), X(m[0] + nx * (w.t / 2 + 14)), Y(m[1] + ny * (w.t / 2 + 14))); }
    if (on) { c.fillStyle = '#ffd24a'; for (const p of [w.a, w.b]) { c.beginPath(); c.arc(X(p[0]), Y(p[1]), 6, 0, 7); c.fill(); } } }
  for (const it of H.items) drawItem(c, it, sel && sel.l === 'items' && sel.id === it.id);
  // what the tool is about to do
  c.lineWidth = 2; if (drawing && drawing.k === 'wall' && drawing.pts.length) { c.strokeStyle = '#7dd3fc'; c.beginPath(); drawing.pts.forEach((p, i) => (i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1])))); if (hover) c.lineTo(X(hover.x), Y(hover.y)); c.stroke(); if (hover) { const l = drawing.pts[drawing.pts.length - 1]; c.fillStyle = '#7dd3fc'; c.font = '12px system-ui'; c.textAlign = 'left'; c.fillText(len(Math.hypot(hover.x - l[0], hover.y - l[1])), X(hover.x) + 10, Y(hover.y) - 10); } }
  if (drawing && drawing.k === 'room' && drawing.a && hover) { c.strokeStyle = '#7dd3fc'; c.strokeRect(X(drawing.a[0]), Y(drawing.a[1]), X(hover.x) - X(drawing.a[0]), Y(hover.y) - Y(drawing.a[1])); c.fillStyle = '#7dd3fc'; c.font = '12px system-ui'; c.fillText(len(Math.abs(hover.x - drawing.a[0])) + ' × ' + len(Math.abs(hover.y - drawing.a[1])), X(hover.x) + 10, Y(hover.y) - 10); }
  if (hover && (tool === 'wall' || tool === 'room')) { c.fillStyle = '#7dd3fc'; c.beginPath(); c.arc(X(hover.x), Y(hover.y), 4, 0, 7); c.fill(); }
  if (hover && hover.on && (tool === 'door' || tool === 'window' || tool === 'arch')) { const w = hover.on.w, dir = wdir(w), ww = tool === 'window' ? 120 : 90, mid = hover.on.t * wlen(w); c.strokeStyle = '#7dd3fc'; c.lineWidth = 5; c.beginPath(); c.moveTo(X(w.a[0] + dir[0] * (mid - ww / 2)), Y(w.a[1] + dir[1] * (mid - ww / 2))); c.lineTo(X(w.a[0] + dir[0] * (mid + ww / 2)), Y(w.a[1] + dir[1] * (mid + ww / 2))); c.stroke(); }
  if (hover && tool === 'item') { const L = LIB[toolItem]; c.globalAlpha = 0.6; drawItem(c, { kind: toolItem, x: hover.x, y: hover.y, rot: 0, w: L[1], d: L[2], color: L[4] }, false); c.globalAlpha = 1; }
  c.fillStyle = '#8d93a8'; c.font = '12px system-ui'; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; const bar = 100 * P.z; c.fillRect(14, Hh - 22, bar, 3); c.fillText(len(100), 14, Hh - 28); // a scale bar: one metre
}
// ---------- the 3D house ----------
function wallMeshes(w) {
  const sp = spans(w), L = wlen(w), dir = wdir(w), ang = Math.atan2(dir[1], dir[0]) * 180 / Math.PI, WH = low ? 100 : H.wallH, parts = [], glass = [];
  const seg = (a, b, z0, z1) => { if (b - a < 0.5 || z1 - z0 < 0.5) return; const cxm = w.a[0] + dir[0] * (a + b) / 2, cym = w.a[1] + dir[1] * (a + b) / 2; parts.push(T.transform(T.box(b - a, w.t, z1 - z0), m4.trs([cxm, cym, (z0 + z1) / 2], [0, 0, ang], [1, 1, 1]))); };
  for (const [a, b] of sp.solid) seg(a === 0 ? -w.t / 2 : a, b === L ? L + w.t / 2 : b, 0, WH);
  for (const { o, s, e } of sp.ops) { const top = Math.min(WH, o.sill + o.h); if (o.kind === 'window') { seg(s, e, 0, o.sill); seg(s, e, top, WH); const cxm = w.a[0] + dir[0] * (s + e) / 2, cym = w.a[1] + dir[1] * (s + e) / 2; glass.push(T.transform(T.box(e - s, 2, top - o.sill), m4.trs([cxm, cym, (o.sill + top) / 2], [0, 0, ang], [1, 1, 1]))); } else seg(s, e, top, WH); }
  return { wall: parts.length ? T.merge(parts) : null, glass: glass.length ? T.merge(glass) : null };
}
// furniture parts in the item's own space: x across, y front to back, z up, standing on the floor in the middle
function parts(it) {
  const { w, d, h, kind: k } = it, col = hexc(it.color), P2 = [], bx = (x0, y0, z0, x1, y1, z1, c) => P2.push({ m: T.transform(T.box(x1 - x0, y1 - y0, z1 - z0), m4.trs([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [0, 0, 0], [1, 1, 1])), c: c || col }), cy = (x, y, z0, z1, r, c) => P2.push({ m: T.transform(T.cylinder(r, r, z1 - z0, 20), m4.trs([x, y, (z0 + z1) / 2], [0, 0, 0], [1, 1, 1])), c: c || col });
  const x = w / 2, y = d / 2, dark = col.map(v => v * 0.6), light = [1, 1, 1], wood = [0.5, 0.36, 0.22];
  if (k === 'bed' || k === 'bedSingle') { bx(-x, -y, 0, x, y, 20, wood); bx(-x + 3, -y + 3, 20, x - 3, y - 3, h * 0.75, col); bx(-x, -y, 0, x, -y + 8, h * 1.5, wood); const n = k === 'bed' ? 2 : 1, pw = k === 'bed' ? w * 0.4 : w * 0.8; for (let i = 0; i < n; i++) { const px = n === 2 ? (i ? 1 : -1) * w * 0.23 : 0; bx(px - pw / 2, -y + 12, h * 0.75, px + pw / 2, -y + 12 + d * 0.16, h * 0.75 + 10, light); } }
  else if (k === 'sofa' || k === 'armchair') { bx(-x, -y, 15, x, y, h * 0.5, col); bx(-x, -y, 15, x, -y + d * 0.22, h, dark); const arm = Math.min(w * 0.1, 18); bx(-x, -y, 15, -x + arm, y, h * 0.7, dark); bx(x - arm, -y, 15, x, y, h * 0.7, dark); bx(-x + 4, -y + 4, 0, -x + 12, -y + 12, 15, wood); bx(x - 12, y - 12, 0, x - 4, y - 4, 15, wood); }
  else if (k === 'table' || k === 'coffee' || k === 'desk') { bx(-x, -y, h - 4, x, y, h, col); const lg = 4; for (const sx of [-1, 1]) for (const sy of [-1, 1]) bx(sx * (x - 6) - lg / 2, sy * (y - 6) - lg / 2, 0, sx * (x - 6) + lg / 2, sy * (y - 6) + lg / 2, h - 4, dark); if (k === 'desk') bx(x - 40, -y + 4, 0, x - 4, y - 4, h - 4, dark); }
  else if (k === 'chair') { bx(-x, -y, h * 0.45 - 4, x, y, h * 0.45, col); bx(-x, -y, h * 0.45, x, -y + 4, h, col); for (const sx of [-1, 1]) for (const sy of [-1, 1]) bx(sx * (x - 3) - 1.5, sy * (y - 3) - 1.5, 0, sx * (x - 3) + 1.5, sy * (y - 3) + 1.5, h * 0.45 - 4, dark); }
  else if (k === 'wardrobe' || k === 'shelf') { bx(-x, -y, 0, x, y, h, col); if (k === 'shelf') for (let i = 1; i < 6; i++) bx(-x + 2, -y - 0.5, h * i / 6 - 1, x - 2, y, h * i / 6 + 1, dark); else { bx(-1, -y - 1, 6, 1, -y, h - 6, dark); } }
  else if (k === 'tv') { bx(-x, -y, 0, x, y, h, col); bx(-x * 0.7, -2, h, x * 0.7, 3, h + 70, [0.07, 0.07, 0.09]); }
  else if (k === 'fridge' || k === 'washer') { bx(-x, -y, 0, x, y, h, col); bx(-x + 2, y - 1, h * 0.35, x - 2, y + 1, h * 0.37, dark); }
  else if (k === 'stove') { bx(-x, -y, 0, x, y, h, col); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cy(a * x * 0.45, b * y * 0.45, h, h + 1.5, Math.min(x, y) * 0.3, [0.1, 0.1, 0.1]); }
  else if (k === 'counter' || k === 'sink') { bx(-x, -y, 0, x, y, h - 4, [0.85, 0.82, 0.76]); bx(-x - 1, -y - 1, h - 4, x + 1, y + 1, h, [0.3, 0.3, 0.33]); if (k === 'sink') bx(-x * 0.55, -y * 0.5, h - 6, x * 0.55, y * 0.5, h + 0.5, [0.65, 0.7, 0.75]); }
  else if (k === 'toilet') { bx(-x * 0.6, y - 20, 0, x * 0.6, y, h + 20, col); cy(0, -2, 0, h - 5, Math.min(x, y * 0.55) * 0.85, col); bx(-x * 0.6, -y * 0.2, h - 6, x * 0.6, y - 18, h - 3, [0.9, 0.9, 0.9]); }
  else if (k === 'vanity') { bx(-x, -y, 0, x, y, h - 6, col); cy(0, 0, h - 6, h, Math.min(x, y) * 0.55, [0.8, 0.85, 0.9]); }
  else if (k === 'bath') { bx(-x, -y, 0, x, y, h, col); bx(-x + 6, -y + 6, h - 2, x - 6, y - 6, h + 0.5, [0.6, 0.78, 0.9]); }
  else if (k === 'shower') { bx(-x, -y, 0, x, y, 6, [0.85, 0.88, 0.9]); P2.push({ m: T.transform(T.box(w, 2, h), m4.trs([0, y, h / 2], [0, 0, 0], [1, 1, 1])), c: [0.75, 0.9, 1], a: 0.35 }); P2.push({ m: T.transform(T.box(2, d, h), m4.trs([x, 0, h / 2], [0, 0, 0], [1, 1, 1])), c: [0.75, 0.9, 1], a: 0.35 }); }
  else if (k === 'plant') { cy(0, 0, 0, 22, Math.min(x, y) * 0.55, [0.6, 0.35, 0.25]); P2.push({ m: T.transform(T.sphere(1, 16, 10), m4.trs([0, 0, 22 + h * 0.35], [0, 0, 0], [x, y, h * 0.35])), c: col }); }
  else if (k === 'rug') bx(-x, -y, 0, x, y, 2, col); else bx(-x, -y, 0, x, y, h, col);
  return P2;
}
function build3d() {
  view.objects = []; view.lines = []; const walls = [], glass = [];
  for (const w of H.walls) { const r = wallMeshes(w); if (r.wall) walls.push(r.wall); if (r.glass) glass.push(r.glass); }
  const lo = [Infinity, Infinity], hi = [-Infinity, -Infinity]; H.walls.forEach(w => [w.a, w.b].forEach(p => { lo[0] = Math.min(lo[0], p[0]); lo[1] = Math.min(lo[1], p[1]); hi[0] = Math.max(hi[0], p[0]); hi[1] = Math.max(hi[1], p[1]); })); H.rooms.forEach(r => r.pts.forEach(p => { lo[0] = Math.min(lo[0], p[0]); lo[1] = Math.min(lo[1], p[1]); hi[0] = Math.max(hi[0], p[0]); hi[1] = Math.max(hi[1], p[1]); }));
  if (!isFinite(lo[0])) { lo[0] = -300; lo[1] = -300; hi[0] = 300; hi[1] = 300; }
  const pad = 400; view.objects.push({ mesh: T.polygon([[lo[0] - pad, lo[1] - pad], [hi[0] + pad, lo[1] - pad], [hi[0] + pad, hi[1] + pad], [lo[0] - pad, hi[1] + pad]], -0.5), color: [0.55, 0.7, 0.45], nopick: true }); // the ground around the house
  for (const r of H.rooms) view.objects.push({ mesh: T.polygon(r.pts, 0.2), color: hexc(r.floor), nopick: true });
  if (walls.length) view.objects.push({ mesh: T.merge(walls), color: hexc('#f1eee8') }); if (glass.length) view.objects.push({ mesh: T.merge(glass), color: [0.6, 0.82, 0.95], alpha: 0.35, nopick: true });
  for (const it of H.items) { const model = m4.trs([it.x, it.y, 0], [0, 0, it.rot], [1, 1, 1]); for (const p of parts(it)) view.objects.push({ mesh: p.m, model, color: p.c, alpha: p.a || 1, nopick: true }); }
  view.bounds = { lo, hi };
}
function bounds2() { return view.bounds || { lo: [-300, -300], hi: [300, 300] }; }
function open3d(m) { mode = m; plan.hidden = m !== 'plan'; cv3.hidden = m === 'plan'; $('#hs-hud').hidden = m !== 'walk'; if (m !== 'plan') { build3d(); const b = bounds2(); if (m === 'walk') { const r = H.rooms[0], c = r ? centroid(r.pts) : [(b.lo[0] + b.hi[0]) / 2, (b.lo[1] + b.hi[1]) / 2]; view.walk = view.walk || { pos: [c[0], c[1], 160], yaw: 90, pitch: 0 }; view.walk.pos = [c[0], c[1], 160]; $('#hs-hud').textContent = 'W A S D to move · drag to look · Shift to run · Esc to leave'; loop(); } else { view.walk = null; view.cam.yaw = -60; view.cam.pitch = 45; view.fit([b.lo[0], b.lo[1], 0], [b.hi[0], b.hi[1], H.wallH]); } view.draw(); } else { view.walk = null; drawPlan(); } buildBar(); }
// ---------- walking ----------
const keys = new Set(); let last = 0, raf = 0;
function blocked(x, y) { for (const w of H.walls) { const L = wlen(w), dir = wdir(w), px = x - w.a[0], py = y - w.a[1], t = Math.max(0, Math.min(L, px * dir[0] + py * dir[1])), cx = w.a[0] + dir[0] * t, cy = w.a[1] + dir[1] * t; if (Math.hypot(x - cx, y - cy) < w.t / 2 + 16) { const sp = spans(w); const inGap = sp.ops.some(({ o, s, e }) => o.kind !== 'window' && t > s - 8 && t < e + 8); if (!inGap) return true; } } return false; }
function loop(now) { if (mode !== 'walk') return; cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); const dt = Math.min(0.05, ((now || performance.now()) - last) / 1000); last = now || performance.now(); const wk = view.walk; if (!wk) return; let f = 0, s = 0; if (keys.has('w') || keys.has('arrowup')) f += 1; if (keys.has('s') || keys.has('arrowdown')) f -= 1; if (keys.has('d')) s += 1; if (keys.has('a')) s -= 1; if (keys.has('arrowleft')) wk.yaw += 90 * dt; if (keys.has('arrowright')) wk.yaw -= 90 * dt;
  if (f || s) { const sp = (keys.has('shift') ? 320 : 150) * dt, yr = wk.yaw * Math.PI / 180, dx = (Math.cos(yr) * f + Math.sin(yr) * s) * sp, dy = (Math.sin(yr) * f - Math.cos(yr) * s) * sp; if (!blocked(wk.pos[0] + dx, wk.pos[1])) wk.pos[0] += dx; if (!blocked(wk.pos[0], wk.pos[1] + dy)) wk.pos[1] += dy; } view.draw(); }
document.addEventListener('keydown', ev => { if (!document.body.classList.contains('house-mode')) return; const t = ev.target; if (t && ['INPUT', 'SELECT', 'TEXTAREA'].includes(t.tagName)) return; const k = ev.key.toLowerCase();
  if (mode === 'walk') { keys.add(k); if (k === 'escape') open3d('3d'); if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) ev.preventDefault(); return; }
  if (mode !== 'plan') return; const ctrl = ev.ctrlKey || ev.metaKey;
  if (ctrl && k === 'z') { ev.preventDefault(); ev.shiftKey ? redo() : undo(); } else if (ctrl && k === 'y') { ev.preventDefault(); redo(); } else if (k === 'delete' || k === 'backspace') { ev.preventDefault(); delSel(); }
  else if (k === 'escape') { if (drawing) { finishWall(); } else { setTool('select'); sel = null; refresh(); } } else if (k === 'enter' && drawing) finishWall(); else if (k === 'r' && sel && sel.l === 'items') { pushUndo(); const it = byId('items', sel.id); it.rot = (it.rot + (ev.shiftKey ? -90 : 90) + 360) % 360; refresh(); edited(); }
  else if (ctrl && k === 'd' && sel && sel.l === 'items') { ev.preventDefault(); pushUndo(); const it = byId('items', sel.id), c = { ...it, id: nid(), x: it.x + 30, y: it.y + 30 }; H.items.push(c); sel = { l: 'items', id: c.id }; refresh(); edited(); }
  else if (['v', 'w', 'r', 'd', 'f'].includes(k) && !ctrl) { /* tool letters are shown on the buttons */ } });
document.addEventListener('keyup', ev => keys.delete(ev.key.toLowerCase()));
// ---------- finding what is under the pointer ----------
function wallAt(x, y, tol) { let best = null, bd = Infinity; for (const w of H.walls) { const L = wlen(w), dir = wdir(w), px = x - w.a[0], py = y - w.a[1], t = Math.max(0, Math.min(L, px * dir[0] + py * dir[1])), d = Math.hypot(x - (w.a[0] + dir[0] * t), y - (w.a[1] + dir[1] * t)); if (d < Math.max(w.t / 2, tol) && d < bd) { bd = d; best = { w, t: t / (L || 1), d }; } } return best; }
const inItem = (it, x, y) => { const a = -it.rot * Math.PI / 180, dx = x - it.x, dy = y - it.y, lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a); return Math.abs(lx) <= it.w / 2 && Math.abs(ly) <= it.d / 2; };
const inPoly = (pts, x, y) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) if ((pts[i][1] > y) !== (pts[j][1] > y) && x < (pts[j][0] - pts[i][0]) * (y - pts[i][1]) / (pts[j][1] - pts[i][1]) + pts[i][0]) c = !c; return c; };
function pickAt(x, y) { const tol = 8 / P.z;
  for (let i = H.items.length - 1; i >= 0; i--) if (inItem(H.items[i], x, y)) return { l: 'items', id: H.items[i].id };
  for (const w of H.walls) { const sp = spans(w), L = wlen(w), dir = wdir(w); for (const { o } of sp.ops) { const cx = w.a[0] + dir[0] * o.t * L, cy = w.a[1] + dir[1] * o.t * L; if (Math.hypot(x - cx, y - cy) < Math.max(o.w / 2, tol)) return { l: 'openings', id: o.id }; } }
  const wa = wallAt(x, y, tol); if (wa) return { l: 'walls', id: wa.w.id };
  for (let i = H.rooms.length - 1; i >= 0; i--) if (inPoly(H.rooms[i].pts, x, y)) return { l: 'rooms', id: H.rooms[i].id };
  return null; }
function snapPoint(x, y, shift) { // to a wall end close by, else to the grid; Shift keeps the line straight
  let best = null, bd = 14 / P.z; for (const w of H.walls) for (const p of [w.a, w.b]) { const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = p; } } if (best) return { x: best[0], y: best[1] };
  let sx = snapv(x), sy = snapv(y); if (shift && drawing && drawing.pts.length) { const l = drawing.pts[drawing.pts.length - 1]; if (Math.abs(x - l[0]) > Math.abs(y - l[1])) sy = l[1]; else sx = l[0]; } return { x: sx, y: sy }; }
// ---------- the mouse ----------
const pos = ev => { const r = plan.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
function finishWall() { if (drawing && drawing.k === 'wall' && drawing.pts.length > 1) { /* walls were added as they were clicked */ } drawing = null; hover = null; drawPlan(); }
plan.addEventListener('pointerdown', ev => { const [px, py] = pos(ev), x = ix(px), y = iy(py);
  if (ev.button === 1 || ev.button === 2 || (ev.button === 0 && ev.shiftKey && tool === 'select' && false)) { drag = { k: 'pan', px, py, ox: P.x, oy: P.y }; plan.setPointerCapture(ev.pointerId); ev.preventDefault(); return; }
  if (ev.button !== 0) return; plan.setPointerCapture(ev.pointerId);
  if (tool === 'wall') { const s = snapPoint(x, y, ev.shiftKey); if (!drawing) drawing = { k: 'wall', pts: [[s.x, s.y]] }; else { const l = drawing.pts[drawing.pts.length - 1]; if (Math.hypot(s.x - l[0], s.y - l[1]) >= 10) { pushUndo(); H.walls.push({ id: nid(), a: l.slice(), b: [s.x, s.y], t: 15 }); drawing.pts.push([s.x, s.y]); refresh(false); edited(); if (ev.detail > 1) finishWall(); } } drawPlan(); return; }
  if (tool === 'room') { const s = snapPoint(x, y, false); drawing = { k: 'room', a: [s.x, s.y] }; return; }
  if (tool === 'door' || tool === 'window' || tool === 'arch') { const wa = wallAt(x, y, 14 / P.z); if (wa) { pushUndo(); const w = wa.w, L = wlen(w), width = tool === 'window' ? 120 : tool === 'arch' ? 120 : 90, t = Math.max(width / 2 / L, Math.min(1 - width / 2 / L, wa.t)); const o = { id: nid(), wall: w.id, t, w: Math.min(width, L - 10), h: tool === 'window' ? 120 : 210, sill: tool === 'window' ? 90 : 0, kind: tool === 'arch' ? 'arch' : tool, flip: false, side: false }; H.openings.push(o); sel = { l: 'openings', id: o.id }; refresh(); edited(); } return; }
  if (tool === 'item') { pushUndo(); const L = LIB[toolItem], s = [snapv(x), snapv(y)], it = { id: nid(), kind: toolItem, x: s[0], y: s[1], rot: 0, w: L[1], d: L[2], h: L[3], color: L[4] }; H.items.push(it); sel = { l: 'items', id: it.id }; refresh(); edited(); return; }
  // select: pick, then drag to move
  const hit = pickAt(x, y); sel = hit; refresh(false); if (!hit) { drag = { k: 'pan', px, py, ox: P.x, oy: P.y }; return; }
  if (hit.l === 'items') { const it = byId('items', hit.id); drag = { k: 'item', it, dx: x - it.x, dy: y - it.y, moved: false, before: snapshot() }; }
  else if (hit.l === 'walls') { const w = byId('walls', hit.id), dA = Math.hypot(x - w.a[0], y - w.a[1]), dB = Math.hypot(x - w.b[0], y - w.b[1]); if (Math.min(dA, dB) < 14 / P.z) drag = { k: 'end', w, which: dA < dB ? 'a' : 'b', before: snapshot(), moved: false }; else drag = { k: 'wall', w, x, y, a: w.a.slice(), b: w.b.slice(), before: snapshot(), moved: false }; }
  else if (hit.l === 'openings') { const o = byId('openings', hit.id); drag = { k: 'opening', o, before: snapshot(), moved: false }; }
  refresh(); });
plan.addEventListener('pointermove', ev => { const [px, py] = pos(ev), x = ix(px), y = iy(py);
  if (drag && drag.k === 'pan') { P.x = drag.ox + px - drag.px; P.y = drag.oy + py - drag.py; drawPlan(); return; }
  if (drag && drag.k === 'item') { drag.moved = true; drag.it.x = snapv(x - drag.dx); drag.it.y = snapv(y - drag.dy); drawPlan(); return; }
  if (drag && drag.k === 'end') { drag.moved = true; const s = snapPoint(x, y, ev.shiftKey); drag.w[drag.which] = [s.x, s.y]; drawPlan(); return; }
  if (drag && drag.k === 'wall') { drag.moved = true; const dx = snapv(x - drag.x), dy = snapv(y - drag.y); drag.w.a = [drag.a[0] + dx, drag.a[1] + dy]; drag.w.b = [drag.b[0] + dx, drag.b[1] + dy]; drawPlan(); return; }
  if (drag && drag.k === 'opening') { const w = byId('walls', drag.o.wall), L = wlen(w), dir = wdir(w), t = Math.max(0, Math.min(1, ((x - w.a[0]) * dir[0] + (y - w.a[1]) * dir[1]) / L)); drag.moved = true; drag.o.t = Math.max(drag.o.w / 2 / L, Math.min(1 - drag.o.w / 2 / L, t)); drawPlan(); return; }
  const s = (tool === 'wall' || tool === 'room') ? snapPoint(x, y, ev.shiftKey) : { x: snapv(x), y: snapv(y) }; hover = { x: s.x, y: s.y, on: (tool === 'door' || tool === 'window' || tool === 'arch') ? wallAt(x, y, 14 / P.z) : null }; drawPlan(); const wa = hover.on; if (wa) hover.on = { w: wa.w, t: wa.t }; drawPlan(); });
plan.addEventListener('pointerup', ev => { try { plan.releasePointerCapture(ev.pointerId); } catch (e) { /* released */ } const d = drag; drag = null;
  if (d && d.moved && d.before) { undoS.push(d.before); redoS = []; refresh(); edited(); }
  if (drawing && drawing.k === 'room') { const [px, py] = pos(ev), s = snapPoint(ix(px), iy(py), false), a = drawing.a, x0 = Math.min(a[0], s.x), x1 = Math.max(a[0], s.x), y0 = Math.min(a[1], s.y), y1 = Math.max(a[1], s.y); drawing = null; if (x1 - x0 >= 60 && y1 - y0 >= 60) { pushUndo(); const n = H.rooms.length + 1, ids = []; const pts = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; for (let i = 0; i < 4; i++) { const a2 = pts[i], b2 = pts[(i + 1) % 4]; H.walls.push({ id: nid(), a: a2.slice(), b: b2.slice(), t: 15 }); } const r = { id: nid(), pts, name: 'Room ' + n, floor: FLOORS[(n - 1) % FLOORS.length] }; H.rooms.push(r); sel = { l: 'rooms', id: r.id }; ids.push(r.id); refresh(); edited(); } else drawPlan(); } });
plan.addEventListener('dblclick', ev => { if (tool === 'wall') finishWall(); });
plan.addEventListener('wheel', ev => { ev.preventDefault(); const [px, py] = pos(ev), x = ix(px), y = iy(py), z = Math.max(0.08, Math.min(6, P.z * (ev.deltaY < 0 ? 1.12 : 1 / 1.12))); P.z = z; P.x = px - x * z; P.y = py - y * z; drawPlan(); }, { passive: false });
plan.addEventListener('contextmenu', ev => ev.preventDefault());
plan.addEventListener('pointerleave', () => { hover = null; drawPlan(); });
window.addEventListener('resize', () => { if (document.body.classList.contains('house-mode')) { mode === 'plan' ? drawPlan() : view.draw(); } });
function delSel() { if (!sel) return; pushUndo(); if (sel.l === 'walls') { H.openings = H.openings.filter(o => o.wall !== sel.id); H.walls = H.walls.filter(w => w.id !== sel.id); } else H[sel.l] = H[sel.l].filter(o => o.id !== sel.id); sel = null; refresh(); edited(); }
// ---------- the panels ----------
const bar = $('#hs-bar'), tools = $('#hs-tools'), props = $('#hs-props'), foot = $('#hs-foot'), hudEl = $('#hs-hud');
const btn = (label, fn, title, on) => el('button', { type: 'button', class: on ? 'on' : '', title: title || '', onclick: fn }, label);
function setTool(t, item) { tool = t; if (item) toolItem = item; drawing = null; hover = null; buildTools(); drawPlan(); }
function buildBar() {
  bar.replaceChildren(btn('Plan', () => open3d('plan'), 'Draw the floor plan', mode === 'plan'), btn('3D view', () => open3d('3d'), 'See the house in 3D: drag to turn, wheel to zoom', mode === '3d'), btn('Walk through', () => open3d('walk'), 'Walk inside: W A S D to move, drag to look, Shift to run, Esc to leave', mode === 'walk'), el('span', { class: 'cad-sep' }),
    btn('↶', undo, 'Undo (Ctrl+Z)'), btn('↷', redo, 'Redo'), el('span', { class: 'cad-sep' }), btn(low ? 'Walls: low' : 'Walls: full', () => { low = !low; if (mode !== 'plan') { build3d(); view.draw(); } buildBar(); }, 'Show walls full height or cut low, so you can see inside'), btn('Units: ' + (H.unit === 'm' ? 'metres' : 'feet'), () => { H.unit = H.unit === 'm' ? 'ft' : 'm'; refresh(); edited(); buildBar(); }, 'Show lengths in metres or feet'),
    el('span', { class: 'sp' }), btn('Examples ▾', ev => exampleMenu(ev), 'Start from a ready-made plan'), btn('Save picture', savePicture, 'Save the plan or the 3D view as a PNG'));
}
function exampleMenu(ev) { const old = $('#hs-exm'); if (old) { old.remove(); return; } const m = el('div', { id: 'hs-exm' }, ...Object.entries(EXAMPLES).map(([k, [n]]) => el('button', { type: 'button', onclick: () => { m.remove(); if (H.walls.length && !confirm('Replace this plan with the example?')) return; pushUndo(); const keep = { name: H.name, unit: H.unit }; H = fresh(); Object.assign(H, keep); EXAMPLES[k][1](); sel = null; open3d('plan'); fitPlan(); refresh(); edited(); } }, n))); ev.target.after(m); setTimeout(() => document.addEventListener('click', () => m.remove(), { once: true }), 0); }
function buildTools() {
  const t = (id, label, title) => el('button', { type: 'button', class: 'hs-t' + (tool === id ? ' on' : ''), title, onclick: () => setTool(id) }, label);
  tools.replaceChildren(el('div', { class: 'cad-h' }, 'Draw'), t('select', '↖ Select / move', 'Click things to select them; drag to move; drag empty space to pan'), t('wall', '▭ Wall', 'Click to start, click to add walls, double-click or Enter to stop. Shift keeps it straight'), t('room', '⬚ Room (drag)', 'Drag a rectangle: it makes four walls and a floor'), t('door', '🚪 Door', 'Click a wall'), t('window', '🪟 Window', 'Click a wall'), t('arch', '⌓ Open doorway', 'An opening with no door'),
    el('div', { class: 'cad-h2' }, 'Furniture'), ...Object.entries(LIB).map(([k, v]) => el('button', { type: 'button', class: 'hs-t' + (tool === 'item' && toolItem === k ? ' on' : ''), title: `${v[0]}: ${len(v[1])} × ${len(v[2])}`, onclick: () => setTool('item', k) }, v[0])), el('p', { class: 'cad-hint' }, 'Right-drag or middle-drag to pan, wheel to zoom. R turns the selected furniture.'));
}
function num(label, get, set, step = 1, scale = 1) { const i = el('input', { type: 'number', step, value: Math.round(get() / scale * 100) / 100 }); i.onchange = () => { const v = parseFloat(i.value); if (Number.isFinite(v)) { pushUndo(); set(v * scale); refresh(); edited(); } }; i.onkeydown = ev => ev.stopPropagation(); return el('label', { class: 'cad-n' }, label, i); }
function buildProps() {
  if (!sel) { props.replaceChildren(el('div', { class: 'cad-h' }, 'House'), num('Wall height (cm)', () => H.wallH, v => { H.wallH = Math.max(150, Math.min(600, v)); }, 5), el('p', { class: 'cad-hint' }, H.walls.length ? `${H.walls.length} walls, ${H.rooms.length} rooms, ${H.items.length} pieces of furniture.` : 'Start with a Room (drag a rectangle), or draw Walls one by one. Then add doors, windows and furniture, and press 3D view.')); return; }
  const o = byId(sel.l, sel.id); if (!o) { sel = null; return buildProps(); }
  const del = btn('Delete', delSel, 'Delete (Delete key)');
  if (sel.l === 'walls') props.replaceChildren(el('div', { class: 'cad-h' }, 'Wall'), num('Length (cm)', () => wlen(o), v => { const d = wdir(o), L = Math.max(10, v); o.b = [o.a[0] + d[0] * L, o.a[1] + d[1] * L]; }, 10), num('Thickness (cm)', () => o.t, v => { o.t = Math.max(5, Math.min(60, v)); }, 1), del);
  else if (sel.l === 'openings') props.replaceChildren(el('div', { class: 'cad-h' }, o.kind === 'door' ? 'Door' : o.kind === 'window' ? 'Window' : 'Doorway'), num('Width (cm)', () => o.w, v => { o.w = Math.max(30, v); }, 5), num('Height (cm)', () => o.h, v => { o.h = Math.max(30, v); }, 5), o.kind === 'window' ? num('Sill height (cm)', () => o.sill, v => { o.sill = Math.max(0, v); }, 5) : null, o.kind === 'door' ? btn('Swing the other way', () => { pushUndo(); o.side = !o.side; refresh(); edited(); }) : null, o.kind === 'door' ? btn('Hinge on the other side', () => { pushUndo(); o.flip = !o.flip; refresh(); edited(); }) : null, del);
  else if (sel.l === 'items') { const nm = el('div', { class: 'cad-h' }, (LIB[o.kind] || [o.kind])[0]), col = el('input', { type: 'color', value: o.color }); col.onchange = () => { pushUndo(); o.color = col.value; refresh(); edited(); }; props.replaceChildren(nm, num('Width (cm)', () => o.w, v => { o.w = Math.max(5, v); }, 5), num('Depth (cm)', () => o.d, v => { o.d = Math.max(5, v); }, 5), num('Height (cm)', () => o.h, v => { o.h = Math.max(1, v); }, 5), num('Turn (degrees)', () => o.rot, v => { o.rot = ((v % 360) + 360) % 360; }, 15), el('label', { class: 'cad-n' }, 'Colour', col), btn('Turn 90° (R)', () => { pushUndo(); o.rot = (o.rot + 90) % 360; refresh(); edited(); }), btn('Duplicate', () => { pushUndo(); const c = { ...o, id: nid(), x: o.x + 30, y: o.y + 30 }; H.items.push(c); sel = { l: 'items', id: c.id }; refresh(); edited(); }), del); }
  else { const nm = el('input', { type: 'text', value: o.name, maxlength: 30 }); nm.onchange = () => { pushUndo(); o.name = nm.value || o.name; refresh(); edited(); }; nm.onkeydown = ev => ev.stopPropagation(); props.replaceChildren(el('div', { class: 'cad-h' }, 'Room'), el('label', { class: 'cad-n wide' }, 'Name', nm), el('p', { class: 'cad-hint' }, 'Floor area ' + area(polyArea(o.pts))), el('div', { class: 'cad-h2' }, 'Floor'), el('div', { class: 'hs-sw' }, FLOORS.map(f => el('button', { type: 'button', class: 'acct-c' + (o.floor === f ? ' on' : ''), style: 'background:' + f, onclick: () => { pushUndo(); o.floor = f; refresh(); edited(); } }))), del); }
}
function refresh(rebuild = true) { if (rebuild) { buildTools(); } buildProps(); const w = H.walls.length, r = H.rooms.length; foot.textContent = w ? `${w} walls · ${r} room${r === 1 ? '' : 's'}${r ? ' · ' + area(H.rooms.reduce((s, x) => s + polyArea(x.pts), 0)) + ' of floor' : ''} · ${H.items.length} furniture · walls ${len(H.wallH)} tall` : 'An empty plan: draw a room, or pick Examples.'; if (mode === 'plan') drawPlan(); else { build3d(); view.draw(); } }
function fitPlan() { const b = (() => { const lo = [Infinity, Infinity], hi = [-Infinity, -Infinity]; H.walls.forEach(w => [w.a, w.b].forEach(p => { lo[0] = Math.min(lo[0], p[0]); lo[1] = Math.min(lo[1], p[1]); hi[0] = Math.max(hi[0], p[0]); hi[1] = Math.max(hi[1], p[1]); })); return isFinite(lo[0]) ? { lo, hi } : { lo: [0, 0], hi: [800, 500] }; })(); const d = size(), W = plan.width / d, Hh = plan.height / d, z = Math.min((W - 120) / Math.max(100, b.hi[0] - b.lo[0]), (Hh - 120) / Math.max(100, b.hi[1] - b.lo[1]), 2); P.z = z; P.x = (W - (b.hi[0] - b.lo[0]) * z) / 2 - b.lo[0] * z; P.y = (Hh - (b.hi[1] - b.lo[1]) * z) / 2 - b.lo[1] * z; drawPlan(); }
// ---------- ready-made plans ----------
function room(x0, y0, x1, y1, name, floor, skip = []) { // skip: sides that another room already has a wall for (0 top, 1 right, 2 bottom, 3 left)
  const pts = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; for (let i = 0; i < 4; i++) if (!skip.includes(i)) H.walls.push({ id: nid(), a: pts[i].slice(), b: pts[(i + 1) % 4].slice(), t: 15 }); H.rooms.push({ id: nid(), pts, name, floor: floor || FLOORS[0] }); }
function wallId(ax, ay, bx, by) { return H.walls.find(w => (w.a[0] === ax && w.a[1] === ay && w.b[0] === bx && w.b[1] === by) || (w.b[0] === ax && w.b[1] === ay && w.a[0] === bx && w.a[1] === by)); }
function opening(w, t, kind, wd) { if (!w) return; H.openings.push({ id: nid(), wall: w.id, t, w: wd || (kind === 'window' ? 120 : 90), h: kind === 'window' ? 120 : 210, sill: kind === 'window' ? 90 : 0, kind, flip: false, side: false }); }
function item(k, x, y, rot) { const L = LIB[k]; H.items.push({ id: nid(), kind: k, x, y, rot: rot || 0, w: L[1], d: L[2], h: L[3], color: L[4] }); }
const EXAMPLES = {
  studio: ['Studio flat (about 30 m²)', () => { room(0, 0, 600, 500, 'Studio', FLOORS[0]); room(600, 0, 800, 220, 'Bathroom', FLOORS[2], [3]); room(600, 220, 800, 500, 'Kitchen', FLOORS[1], [0, 3]);
    const east = wallId(600, 0, 600, 500); opening(east, 110 / 500, 'door', 80); opening(east, 360 / 500, 'arch', 140); opening(wallId(0, 500, 600, 500), 0.12, 'door', 90); opening(wallId(0, 0, 600, 0), 0.3, 'window'); opening(wallId(0, 0, 600, 0), 0.7, 'window'); opening(wallId(0, 0, 0, 500), 0.5, 'window', 160); opening(wallId(800, 220, 800, 500), 0.5, 'window', 100);
    item('bed', 110, 120, 0); item('sofa', 380, 410, 180); item('tv', 380, 475, 180); item('coffee', 380, 330, 0); item('wardrobe', 40, 330, 90); item('desk', 520, 60, 0); item('plant', 560, 450, 0); item('rug', 380, 350, 0);
    item('toilet', 640, 60, 0); item('shower', 740, 55, 0); item('vanity', 700, 190, 180); item('fridge', 650, 470, 180); item('counter', 760, 400, 90); item('stove', 760, 330, 90); item('sink', 760, 250, 90); } ],
  house: ['Two-bedroom house (about 80 m²)', () => { room(0, 0, 500, 400, 'Living room', FLOORS[0]); room(500, 0, 900, 400, 'Kitchen & dining', FLOORS[1], [3]); room(0, 400, 350, 750, 'Bedroom', FLOORS[3], [0]); room(350, 400, 650, 750, 'Bedroom 2', FLOORS[4], [0, 3]); room(650, 400, 900, 750, 'Bathroom', FLOORS[2], [0, 3]);
    opening(wallId(0, 0, 500, 0), 0.5, 'door', 100); opening(wallId(500, 0, 500, 400), 0.5, 'arch', 180); opening(wallId(0, 400, 500, 400), 0.35, 'door', 80); opening(wallId(0, 400, 500, 400), 0.84, 'door', 80); opening(wallId(500, 400, 900, 400), 0.7, 'door', 80);
    opening(wallId(0, 0, 0, 400), 0.5, 'window', 160); opening(wallId(500, 0, 900, 0), 0.3, 'window'); opening(wallId(500, 0, 900, 0), 0.75, 'window'); opening(wallId(900, 0, 900, 400), 0.5, 'window'); opening(wallId(0, 400, 0, 750), 0.5, 'window'); opening(wallId(0, 750, 350, 750), 0.5, 'window'); opening(wallId(350, 750, 650, 750), 0.5, 'window'); opening(wallId(650, 750, 900, 750), 0.5, 'window', 60);
    item('sofa', 250, 60, 0); item('coffee', 250, 160, 0); item('tv', 250, 360, 180); item('armchair', 70, 240, 90); item('plant', 460, 40, 0); item('rug', 250, 200, 0);
    item('table', 700, 120, 0); [[-50, -75], [50, -75], [-50, 75], [50, 75]].forEach(([dx, dy]) => item('chair', 700 + dx, 120 + dy, dy < 0 ? 0 : 180)); item('fridge', 860, 40, 270); item('counter', 860, 140, 270); item('stove', 860, 200, 270); item('sink', 860, 280, 270);
    item('bed', 120, 550, 0); item('wardrobe', 40, 690, 90); item('bedSingle', 440, 580, 0); item('desk', 600, 450, 0); item('shelf', 340, 700, 180); item('bath', 790, 480, 0); item('toilet', 700, 700, 180); item('vanity', 830, 690, 180); item('washer', 680, 440, 0); } ],
};
// ---------- pictures and saving ----------
async function savePicture() { try { let url; if (mode === 'plan') { const c = document.createElement('canvas'); c.width = plan.width; c.height = plan.height; c.getContext('2d').drawImage(plan, 0, 0); url = c.toDataURL('image/png'); } else { view.draw(); url = cv3.toDataURL('image/png'); } const blob = await (await fetch(url)).blob(); await window.SMA.download((H.name || 'house') + (mode === 'plan' ? ' plan' : ' 3d') + '.png', blob); hud('Saved the picture.'); } catch (e) { hud(String(e.message || e)); } }
let hudT = 0; function hud(t) { const e = $('#hs-hud'); e.textContent = t; e.hidden = false; clearTimeout(hudT); hudT = setTimeout(() => { e.hidden = mode !== 'walk'; if (mode === 'walk') e.textContent = 'W A S D to move · drag to look · Shift to run · Esc to leave'; }, 3000); }
function serialize() { return JSON.stringify({ v: 1, ...H, pan: P }); }
function load(txt) { let d; try { d = JSON.parse(txt); } catch (e) { return; } if (!d || !Array.isArray(d.walls)) return; const n = (v, f) => (Number.isFinite(+v) ? +v : f);
  H = { name: String(d.name || 'Untitled house').slice(0, 80), unit: d.unit === 'ft' ? 'ft' : 'm', wallH: n(d.wallH, 240), walls: d.walls.slice(0, 2000).map(w => ({ id: n(w.id, 0), a: [n(w.a && w.a[0], 0), n(w.a && w.a[1], 0)], b: [n(w.b && w.b[0], 0), n(w.b && w.b[1], 0)], t: n(w.t, 15) })), rooms: (d.rooms || []).slice(0, 500).map(r => ({ id: n(r.id, 0), name: String(r.name || 'Room').slice(0, 30), floor: /^#[0-9a-f]{6}$/i.test(r.floor) ? r.floor : FLOORS[0], pts: (r.pts || []).map(p => [n(p[0], 0), n(p[1], 0)]) })).filter(r => r.pts.length >= 3), openings: (d.openings || []).slice(0, 2000).map(o => ({ id: n(o.id, 0), wall: n(o.wall, 0), t: Math.max(0, Math.min(1, n(o.t, 0.5))), w: n(o.w, 90), h: n(o.h, 210), sill: n(o.sill, 0), kind: ['door', 'window', 'arch'].includes(o.kind) ? o.kind : 'door', flip: !!o.flip, side: !!o.side })), items: (d.items || []).slice(0, 2000).map(i => ({ id: n(i.id, 0), kind: LIB[i.kind] ? i.kind : 'rug', x: n(i.x, 0), y: n(i.y, 0), rot: n(i.rot, 0), w: n(i.w, 50), d: n(i.d, 50), h: n(i.h, 50), color: /^#[0-9a-f]{6}$/i.test(i.color) ? i.color : '#999999' })), nextId: n(d.nextId, 10000) };
  if (d.pan && Number.isFinite(+d.pan.z)) { P.x = n(d.pan.x, 0); P.y = n(d.pan.y, 0); P.z = Math.max(0.08, Math.min(6, +d.pan.z)); } sel = null; undoS = []; redoS = []; open3dQuiet(); }
function open3dQuiet() { mode = 'plan'; plan.hidden = false; cv3.hidden = true; view.walk = null; buildBar(); refresh(); }
function reset() { H = fresh(); pid = null; sel = null; undoS = []; redoS = []; P.x = 80; P.y = 60; P.z = 0.6; open3dQuiet(); }
async function thumb() { const c = document.createElement('canvas'); c.width = 320; c.height = 200; const x = c.getContext('2d'); x.fillStyle = '#1b1d25'; x.fillRect(0, 0, 320, 200); const src = mode === 'plan' ? plan : cv3; if (mode !== 'plan') view.draw(); const s = Math.min(320 / src.width, 200 / src.height); x.drawImage(src, (320 - src.width * s) / 2, (200 - src.height * s) / 2, src.width * s, src.height * s); return c.toDataURL('image/jpeg', 0.8); }
function show() { setTimeout(() => { if (mode === 'plan') { if (!H.walls.length && P.z === 0.6) { P.x = 80; P.y = 60; } drawPlan(); } else view.draw(); }, 30); const n = $('#docname'); if (n) n.value = H.name; }
P.x = 80; P.y = 60; buildBar(); refresh();
window.SMA_house = { show, hide() {}, serialize, load, thumb, reset, getPid: () => pid, setPid: id => { pid = id; }, getName: () => H.name, setName: n => { H.name = n; }, state: () => H, open3d, examples: EXAMPLES, fitPlan, build3d, view, setTool, wallMeshes, parts, spans, blocked };
})();
