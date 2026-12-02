// Sudo Make CAD: design simple models for 3D printing. Add shapes (box, cylinder, sphere, cone, ring, ramp, pyramid), move, size and rotate them
// with the mouse or numbers (millimetres), turn any shape into a HOLE, combine solids and holes into one model, check it against your printer's
// build plate, and export STL or OBJ for your slicer. Everything is done here, offline. Original code for this project.
(() => {
'use strict';
const $ = s => document.querySelector(s), T = window.SMA_3D, { m4, v3 } = T;
const cv = $('#cad-cv'); if (!cv) return;
const view = T.createView(cv), nogl = $('#cad-nogl');
if (!view) { nogl.hidden = false; window.SMA_cad = { show() {}, hide() {}, serialize: () => '{}', load() {}, thumb: async () => null, getPid: () => null, setPid() {}, getName: () => 'Untitled model', setName() {}, reset() {} }; return; }
const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k.startsWith('on')) e[k] = v; else e.setAttribute(k, v === true ? '' : v); } kids.flat().forEach(c => { if (c != null) e.append(c.nodeType ? c : document.createTextNode(c)); }); return e; };
const PRINTERS = [['Ender 3 (220 × 220 × 250)', 220, 220, 250], ['Prusa MK4 (250 × 210 × 220)', 250, 210, 220], ['Prusa MINI (180 × 180 × 180)', 180, 180, 180], ['Bambu Lab 256 mm printers', 256, 256, 256], ['Bambu Lab A1 mini (180 × 180 × 180)', 180, 180, 180], ['Custom size', 0, 0, 0]];
const SHAPES = { box: { name: 'Box', mesh: () => T.box(1, 1, 1) }, cylinder: { name: 'Cylinder', mesh: () => T.cylinder(0.5, 0.5, 1, 48) }, sphere: { name: 'Sphere', mesh: () => T.sphere(0.5, 40, 24) }, cone: { name: 'Cone', mesh: () => T.cylinder(0.5, 0, 1, 48) }, ring: { name: 'Ring', mesh: () => T.torus(0.35, 0.15, 48, 20) }, ramp: { name: 'Ramp', mesh: () => T.wedge(1, 1, 1) }, pyramid: { name: 'Pyramid', mesh: () => T.pyramid(1, 1, 1, 4) } };
const meshCache = {}, unitMesh = k => meshCache[k] || (meshCache[k] = SHAPES[k].mesh());
const COLORS = ['#4f9cf9', '#f97316', '#22c55e', '#e11d48', '#a855f7', '#eab308', '#14b8a6', '#94a3b8'];
const hex = c => { const n = parseInt(c.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
let S = { objs: [], sel: [], printer: 0, plate: [220, 220, 250], snap: 1, name: 'Untitled model', nextId: 1 };
let pid = null, undoS = [], redoS = [], vo = new Map(); // vo: object id -> viewer object
const edited = () => document.dispatchEvent(new Event('sma-edit'));
const snapshot = () => JSON.stringify({ objs: S.objs.map(o => ({ ...o, mesh: undefined, hasMesh: !!o.mesh })), sel: S.sel }), meshes = new Map();
const keepMeshes = () => { S.objs.forEach(o => { if (o.mesh) meshes.set(o.id, o.mesh); }); };
function pushUndo() { keepMeshes(); undoS.push({ s: snapshot() }); if (undoS.length > 60) undoS.shift(); redoS = []; }
function restore(st) { const d = JSON.parse(st.s); S.objs = d.objs.map(o => { const m = o.hasMesh ? meshes.get(o.id) : null; delete o.hasMesh; return { ...o, mesh: m || undefined }; }); S.sel = d.sel.filter(id => S.objs.some(o => o.id === id)); refresh(); edited(); }
const undo = () => { if (!undoS.length) return; keepMeshes(); redoS.push({ s: snapshot() }); restore(undoS.pop()); };
const redo = () => { if (!redoS.length) return; keepMeshes(); undoS.push({ s: snapshot() }); restore(redoS.pop()); };
const sel = () => S.objs.filter(o => S.sel.includes(o.id)), byId = id => S.objs.find(o => o.id === id);
const modelOf = o => m4.trs([o.pos[0], o.pos[1], o.pos[2] + o.size[2] / 2], o.rot, o.size); // pos is the middle of the bottom
const baseMesh = o => (o.kind === 'mesh' ? { pos: o.mesh } : unitMesh(o.kind));
const worldMesh = o => T.transform(baseMesh(o), modelOf(o));
const fmt = n => (Math.round(n * 100) / 100).toString();

// ---------- the scene in the viewer ----------
let plateLines = [];
function buildPlate() {
  const [w, d, h] = S.plate; view.lines = view.lines.filter(l => !l.plate);
  const fill = { plate: true, mode: 'tris', color: [0.16, 0.17, 0.21, 1], pts: new Float32Array([-w / 2, -d / 2, -0.05, w / 2, -d / 2, -0.05, w / 2, d / 2, -0.05, -w / 2, -d / 2, -0.05, w / 2, d / 2, -0.05, -w / 2, d / 2, -0.05]) };
  const g = T.gridLines(w, d, 10, [0.28, 0.3, 0.37, 1]); g.plate = true; const major = T.gridLines(w, d, 50, [0.4, 0.43, 0.55, 1]); major.plate = true; const box = T.rectLines(w, d, h, [0.45, 0.5, 0.85, 0.22]); box.plate = true; box.hidden = false;
  view.lines.push(fill, g, major, box); plateLines = view.lines.filter(l => l.plate);
}
function selectionBox() { view.lines = view.lines.filter(l => !l.selbox); const list = sel(); if (!list.length) return; const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (const o of list) { const b = T.bounds(worldMesh(o)); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], b.lo[k]); hi[k] = Math.max(hi[k], b.hi[k]); } }
  const a = [], E = (p, q) => a.push(...p, ...q), c = (i, j, k) => [i ? hi[0] : lo[0], j ? hi[1] : lo[1], k ? hi[2] : lo[2]]; for (const k of [0, 1]) { E(c(0, 0, k), c(1, 0, k)); E(c(1, 0, k), c(1, 1, k)); E(c(1, 1, k), c(0, 1, k)); E(c(0, 1, k), c(0, 0, k)); } for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) E(c(i, j, 0), c(i, j, 1));
  view.lines.push({ selbox: true, pts: new Float32Array(a), color: [1, 0.85, 0.3, 1] }); }
function syncObjects() {
  const keep = new Set(); view.objects = view.objects.filter(v => !v.cad);
  for (const o of S.objs) { if (o.hidden) continue; const isSel = S.sel.includes(o.id); view.objects.push({ cad: true, id: o.id, mesh: baseMesh(o), model: modelOf(o), color: o.hole ? [1, 0.55, 0.2] : hex(o.color), alpha: o.hole ? 0.5 : 1, tint: isSel ? 0.28 : 0 }); keep.add(o.id); }
  selectionBox(); view.draw();
}
function statusText() {
  const solids = S.objs.filter(o => !o.hole && !o.hidden); if (!solids.length) return 'Add a shape to begin. Right-drag to turn the view, wheel to zoom.';
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; let vol = 0; for (const o of solids) { const wm = worldMesh(o), b = T.bounds(wm); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], b.lo[k]); hi[k] = Math.max(hi[k], b.hi[k]); } vol += T.volume(wm); }
  const dim = hi.map((h, k) => h - lo[k]), [pw, pd, ph] = S.plate, over = lo[0] < -pw / 2 - 0.01 || hi[0] > pw / 2 + 0.01 || lo[1] < -pd / 2 - 0.01 || hi[1] > pd / 2 + 0.01 || hi[2] > ph + 0.01, under = lo[2] < -0.01;
  const holes = S.objs.filter(o => o.hole).length;
  return `Size ${fmt(dim[0])} × ${fmt(dim[1])} × ${fmt(dim[2])} mm · volume about ${fmt(vol / 1000)} cm³ (overlaps counted twice) · about ${fmt(vol / 1000 * 1.24)} g in PLA · ${over ? '⚠ does not fit the build plate' : 'fits the build plate'}${under ? ' · ⚠ part of it is below the plate' : ''}${holes ? ` · ${holes} hole${holes > 1 ? 's' : ''} (cut out when you combine or export)` : ''}`;
}

// ---------- editing ----------
function add(kind) {
  pushUndo(); const id = S.nextId++, n = S.objs.filter(o => o.kind === kind).length + 1, size = kind === 'ring' ? [30, 30, 12] : [20, 20, 20];
  S.objs.push({ id, name: SHAPES[kind].name + ' ' + n, kind, pos: [0, 0, 0], rot: [0, 0, 0], size: size.slice(), color: COLORS[(id - 1) % COLORS.length], hole: false }); S.sel = [id]; refresh(); edited();
}
function dup() { const list = sel(); if (!list.length) return; pushUndo(); const ids = []; for (const o of list) { const id = S.nextId++; S.objs.push({ ...o, id, name: o.name + ' copy', pos: [o.pos[0] + 5, o.pos[1] + 5, o.pos[2]], rot: o.rot.slice(), size: o.size.slice() }); ids.push(id); } S.sel = ids; refresh(); edited(); }
function del() { if (!S.sel.length) return; pushUndo(); S.objs = S.objs.filter(o => !S.sel.includes(o.id)); S.sel = []; refresh(); edited(); }
function dropToPlate() { const list = sel(); if (!list.length) return; pushUndo(); for (const o of list) { const b = T.bounds(worldMesh(o)); o.pos[2] -= b.lo[2]; } refresh(); edited(); }
function mirror(axis) { // flip across the middle of the plate: axis 0 swaps left and right, axis 1 swaps front and back
  const list = sel(); if (!list.length) return; pushUndo();
  for (const o of list) {
    if (o.kind === 'mesh') { if (o.rot.some(v => v)) { const r = normalise(worldMesh(o)); o.mesh = r.mesh; o.pos = r.pos; o.size = r.size; o.rot = [0, 0, 0]; } const p = o.mesh.slice(); for (let i = axis; i < p.length; i += 3) p[i] = -p[i]; for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) { const a = p[i + 3 + k], b = p[i + 6 + k]; p[i + 3 + k] = b; p[i + 6 + k] = a; } o.mesh = p; }
    else if (axis === 0) { o.rot[1] = -o.rot[1]; o.rot[2] = -o.rot[2]; } else { o.rot[0] = -o.rot[0]; o.rot[2] = -o.rot[2]; if (o.kind === 'ramp') o.rot[2] += 180; }
    o.pos[axis] = -o.pos[axis];
  }
  refresh(); edited(); }
const normalise = m => { const b = T.bounds(m), c = [(b.lo[0] + b.hi[0]) / 2, (b.lo[1] + b.hi[1]) / 2, (b.lo[2] + b.hi[2]) / 2], sz = [Math.max(1e-3, b.hi[0] - b.lo[0]), Math.max(1e-3, b.hi[1] - b.lo[1]), Math.max(1e-3, b.hi[2] - b.lo[2])], p = new Float32Array(m.pos.length); for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) p[i + k] = (m.pos[i + k] - c[k]) / sz[k]; return { mesh: p, pos: [c[0], c[1], b.lo[2]], size: sz }; };
function combineMeshes(solids, holes) { let acc = null; for (const o of solids) { const m = worldMesh(o); acc = acc ? T.csg.union(acc, m) : m; } for (const h of holes) acc = T.csg.subtract(acc, worldMesh(h)); return acc; }
function combine() {
  const list = sel(), solids = list.filter(o => !o.hole), holes = list.filter(o => o.hole); if (list.length < 2) { hud('Select two or more shapes (Shift-click) to combine them.'); return; }
  if (!solids.length) { hud('Select at least one solid shape. Holes are cut out of the solids.'); return; }
  hud('Combining…'); setTimeout(() => { try { pushUndo(); const r = normalise(combineMeshes(solids, holes)); const id = S.nextId++; S.objs = S.objs.filter(o => !S.sel.includes(o.id)); S.objs.push({ id, name: 'Combined ' + id, kind: 'mesh', mesh: r.mesh, pos: r.pos, rot: [0, 0, 0], size: r.size, color: solids[0].color, hole: false }); S.sel = [id]; refresh(); edited(); hud('Combined into one model.'); } catch (e) { hud('Could not combine: ' + e.message); } }, 20);
}
// everything that will be printed: holes cut out of every solid
function exportMesh() { const solids = S.objs.filter(o => !o.hole && !o.hidden), holes = S.objs.filter(o => o.hole && !o.hidden); if (!solids.length) throw new Error('There is nothing to export yet. Add a shape.');
  if (!holes.length) return T.merge(solids.map(worldMesh)); return T.merge(solids.map(o => { let m = worldMesh(o); for (const h of holes) { const hm = worldMesh(h), a = T.bounds(m), b = T.bounds(hm); if (a.lo.some((v, k) => v > b.hi[k]) || b.lo.some((v, k) => v > a.hi[k])) continue; m = T.csg.subtract(m, hm); } return m; })); }
function stl(m) { const n = m.pos.length / 9, buf = new ArrayBuffer(84 + n * 50), dv = new DataView(buf), hd = 'Sudo Make CAD (millimetres)'; for (let i = 0; i < hd.length; i++) dv.setUint8(i, hd.charCodeAt(i)); dv.setUint32(80, n, true); let o = 84; const p = m.pos;
  for (let i = 0; i < p.length; i += 9) { const a = [p[i], p[i + 1], p[i + 2]], b = [p[i + 3], p[i + 4], p[i + 5]], c = [p[i + 6], p[i + 7], p[i + 8]], nr = v3.norm(v3.cross(v3.sub(b, a), v3.sub(c, a))); for (const v of [nr, a, b, c]) for (let k = 0; k < 3; k++) { dv.setFloat32(o, v[k], true); o += 4; } dv.setUint16(o, 0, true); o += 2; } return new Blob([buf], { type: 'model/stl' }); }
function obj(m, name) { const p = m.pos, lines = ['# Sudo Make CAD (millimetres)', 'o ' + name]; for (let i = 0; i < p.length; i += 3) lines.push(`v ${p[i]} ${p[i + 1]} ${p[i + 2]}`); for (let i = 0; i < p.length / 3; i += 3) lines.push(`f ${i + 1} ${i + 2} ${i + 3}`); return new Blob([lines.join('\n') + '\n'], { type: 'text/plain' }); }
function print3d() { try { const m = exportMesh(); window.SMA_PRINT3D.open({ title: S.name || 'model', kind: 'cad', unitMm: 1, bed: S.plate.slice(), build: () => ({ parts: [{ name: (S.name || 'model').replace(/[^\w .-]+/g, '_'), mesh: m }] }) }); } catch (e) { hud(String(e.message || e)); } }
async function exportAs(fmt) { try { hud('Preparing the file…'); await new Promise(r => setTimeout(r, 20)); const m = exportMesh(), base = (S.name || 'model').replace(/[^\w .-]+/g, '_'); const blob = fmt === 'stl' ? stl(m) : obj(m, base); await window.SMA.download(base + '.' + fmt, blob); hud(`Saved ${base}.${fmt} (${m.pos.length / 9} triangles).`); } catch (e) { hud(String(e.message || e)); } }

// ---------- the window ----------
const bar = $('#cad-bar'), list = $('#cad-list'), props = $('#cad-props'), foot = $('#cad-foot'), hudEl = $('#cad-hud');
let hudT = 0; function hud(t) { hudEl.textContent = t; hudEl.hidden = !t; clearTimeout(hudT); if (t) hudT = setTimeout(() => { hudEl.hidden = true; }, 5000); }
const btn = (label, fn, title, cls) => el('button', { type: 'button', class: cls || '', title: title || '', onclick: fn }, label);
const sep = () => el('span', { class: 'cad-sep' });
function buildBar() {
  const printer = el('select', { id: 'cad-printer', title: 'Your printer\'s build plate' }, PRINTERS.map((p, i) => el('option', { value: i }, p[0]))); printer.value = S.printer; printer.onchange = () => { S.printer = +printer.value; if (PRINTERS[S.printer][1]) S.plate = PRINTERS[S.printer].slice(1); else { const w = +prompt('Plate width in mm (left to right)', S.plate[0]) || S.plate[0], d = +prompt('Plate depth in mm (front to back)', S.plate[1]) || S.plate[1], h = +prompt('Plate height in mm (how tall a print can be)', S.plate[2]) || S.plate[2]; S.plate = [Math.max(20, w), Math.max(20, d), Math.max(20, h)]; } buildPlate(); refresh(); edited(); };
  const snapSel = el('select', { id: 'cad-snap', title: 'Moving snaps to this step' }, [['Snap 0.1 mm', 0.1], ['Snap 1 mm', 1], ['Snap 5 mm', 5], ['Snap 10 mm', 10], ['No snap', 0]].map(([l, v]) => el('option', { value: v }, l))); snapSel.value = S.snap; snapSel.onchange = () => { S.snap = +snapSel.value; };
  const exp = el('select', { id: 'cad-export', title: 'Save for your slicer' }, el('option', { value: '' }, 'Export…'), el('option', { value: 'stl' }, 'STL (for most slicers)'), el('option', { value: 'obj' }, 'OBJ'), el('option', { value: 'print3d' }, '3D print check and parts (beta)…')); exp.onchange = () => { if (exp.value === 'print3d') print3d(); else if (exp.value) exportAs(exp.value); exp.value = ''; };
  bar.replaceChildren(el('span', { class: 'cad-grp' }, 'Add', ...Object.keys(SHAPES).map(k => btn(SHAPES[k].name, () => add(k), 'Add a ' + SHAPES[k].name.toLowerCase()))), sep(),
    btn('Duplicate', dup, 'Copy the selected shapes (Ctrl+D)'), btn('Delete', del, 'Delete (Delete key)'), btn('Combine', combine, 'Merge the selected solids into one model; selected holes are cut out of it'), btn('Drop to plate', dropToPlate, 'Rest the selected shapes on the plate'),
    btn('Mirror X', () => mirror(0), 'Flip left to right'), btn('Mirror Y', () => mirror(1), 'Flip front to back'), sep(), btn('↶', undo, 'Undo (Ctrl+Z)'), btn('↷', redo, 'Redo (Ctrl+Shift+Z)'), sep(),
    ...['iso', 'front', 'right', 'top'].map(v => btn(v[0].toUpperCase() + v.slice(1), () => view.setView(v))), btn('Fit', fit, 'Show everything'), el('span', { class: 'sp' }), snapSel, printer, exp);
}
function fit() { const solids = S.objs.filter(o => !o.hidden); if (!solids.length) { view.fit([-S.plate[0] / 2, -S.plate[1] / 2, 0], [S.plate[0] / 2, S.plate[1] / 2, S.plate[2] / 3]); return; } const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (const o of solids) { const b = T.bounds(worldMesh(o)); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], b.lo[k]); hi[k] = Math.max(hi[k], b.hi[k]); } } view.fit(lo, hi); }
function buildList() {
  list.replaceChildren(...[el('div', { class: 'cad-h' }, 'Shapes'), ...S.objs.slice().reverse().map(o => { const row = el('div', { class: 'cad-row' + (S.sel.includes(o.id) ? ' on' : '') + (o.hole ? ' hole' : '') }, el('span', { class: 'cad-dot', style: 'background:' + (o.hole ? '#f97316' : o.color) }), el('span', { class: 'cad-nm' }, o.name), el('button', { type: 'button', class: 'cad-eye', title: o.hidden ? 'Show' : 'Hide', onclick: ev => { ev.stopPropagation(); o.hidden = !o.hidden; refresh(); edited(); } }, o.hidden ? '○' : '●')); row.onclick = ev => { S.sel = ev.shiftKey ? (S.sel.includes(o.id) ? S.sel.filter(i => i !== o.id) : [...S.sel, o.id]) : [o.id]; refresh(); }; return row; }), S.objs.length ? null : el('p', { class: 'cad-hint' }, 'No shapes yet. Press a shape name above.')].filter(Boolean));
}
function num(label, get, set, step = 1) { const i = el('input', { type: 'number', step, value: fmt(get()) }); i.onchange = () => { const v = parseFloat(i.value); if (Number.isFinite(v)) { pushUndo(); set(v); refresh(); edited(); } else i.value = fmt(get()); }; i.onkeydown = ev => ev.stopPropagation(); return el('label', { class: 'cad-n' }, label, i); }
function buildProps() {
  const l = sel(); if (!l.length) { props.replaceChildren(el('div', { class: 'cad-h' }, 'Properties'), el('p', { class: 'cad-hint' }, 'Click a shape to select it. Shift-click adds more. Drag a selected shape to move it; drag empty space (or right-drag) to turn the view; Shift-drag pans.')); return; }
  if (l.length > 1) { props.replaceChildren(el('div', { class: 'cad-h' }, l.length + ' shapes selected'), el('p', { class: 'cad-hint' }, 'Combine merges the solids into one model and cuts any selected holes out of it. Drag moves them all together.'), btn('Combine', combine, '', 'pri')); return; }
  const o = l[0], nm = el('input', { type: 'text', value: o.name, maxlength: 40 }); nm.onchange = () => { pushUndo(); o.name = nm.value || o.name; refresh(); edited(); }; nm.onkeydown = ev => ev.stopPropagation();
  const col = el('input', { type: 'color', value: o.color }); col.oninput = () => { o.color = col.value; syncObjects(); buildList(); }; col.onchange = () => { edited(); };
  const kind = el('div', { class: 'cad-seg' }, btn('Solid', () => { pushUndo(); o.hole = false; refresh(); edited(); }, 'A normal part of the model', o.hole ? '' : 'on'), btn('Hole', () => { pushUndo(); o.hole = true; refresh(); edited(); }, 'Cuts this shape out of the solids it overlaps when you combine or export', o.hole ? 'on' : ''));
  props.replaceChildren(el('div', { class: 'cad-h' }, 'Properties'), el('label', { class: 'cad-n wide' }, 'Name', nm), kind, el('label', { class: 'cad-n' }, 'Colour', col),
    el('div', { class: 'cad-h2' }, 'Position (mm)'), num('X', () => o.pos[0], v => { o.pos[0] = v; }), num('Y', () => o.pos[1], v => { o.pos[1] = v; }), num('Height off the plate', () => o.pos[2], v => { o.pos[2] = v; }),
    el('div', { class: 'cad-h2' }, 'Size (mm)'), num('Width (X)', () => o.size[0], v => { o.size[0] = Math.max(0.1, v); }), num('Depth (Y)', () => o.size[1], v => { o.size[1] = Math.max(0.1, v); }), num('Height (Z)', () => o.size[2], v => { o.size[2] = Math.max(0.1, v); }),
    el('div', { class: 'cad-h2' }, 'Rotation (degrees)'), num('Around X', () => o.rot[0], v => { o.rot[0] = v; }, 15), num('Around Y', () => o.rot[1], v => { o.rot[1] = v; }, 15), num('Around Z', () => o.rot[2], v => { o.rot[2] = v; }, 15));
}
function refresh() { buildList(); buildProps(); syncObjects(); foot.textContent = statusText(); }

// ---------- the mouse and the keys ----------
let move = null;
view.claim = ev => {
  if (ev.button !== 0) return false; const r = cv.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top, hit = view.pick(x, y, o => o.cad);
  if (!hit) { move = { k: 'click', x: ev.clientX, y: ev.clientY, clear: !ev.shiftKey }; cv.setPointerCapture(ev.pointerId); return false; }
  const id = hit.obj.id; if (ev.shiftKey) S.sel = S.sel.includes(id) ? S.sel.filter(i => i !== id) : [...S.sel, id]; else if (!S.sel.includes(id)) S.sel = [id];
  refresh(); if (!S.sel.includes(id)) return true; const g = view.ground(x, y, hit.point[2]); move = { k: 'move', z: hit.point[2], g, orig: sel().map(o => ({ o, p: o.pos.slice() })), pushed: false }; cv.setPointerCapture(ev.pointerId); return true;
};
window.addEventListener('pointermove', ev => { if (!move || move.k !== 'move') return; const r = cv.getBoundingClientRect(), g = view.ground(ev.clientX - r.left, ev.clientY - r.top, move.z); if (!g || !move.g) return; const d = [g[0] - move.g[0], g[1] - move.g[1]]; if (!move.pushed && Math.hypot(d[0], d[1]) < 0.5) return; if (!move.pushed) { move.pushed = true; keepMeshes(); const cur = snapshot(); move.back = cur; }
  const sn = S.snap; for (const { o, p } of move.orig) { o.pos[0] = sn ? Math.round((p[0] + d[0]) / sn) * sn : p[0] + d[0]; o.pos[1] = sn ? Math.round((p[1] + d[1]) / sn) * sn : p[1] + d[1]; } syncObjects(); foot.textContent = statusText(); buildProps(); });
window.addEventListener('pointerup', ev => { if (!move) return; const m = move; move = null; if (m.k === 'move' && m.pushed) { undoS.push({ s: m.back }); redoS = []; edited(); } else if (m.k === 'click' && m.clear && Math.hypot(ev.clientX - m.x, ev.clientY - m.y) < 4 && S.sel.length) { S.sel = []; refresh(); } });
document.addEventListener('keydown', ev => {
  if (!document.body.classList.contains('cad-mode')) return; const t = ev.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return; const k = ev.key, ctrl = ev.ctrlKey || ev.metaKey;
  if (ctrl && k.toLowerCase() === 'z') { ev.preventDefault(); ev.shiftKey ? redo() : undo(); } else if (ctrl && k.toLowerCase() === 'y') { ev.preventDefault(); redo(); } else if (ctrl && k.toLowerCase() === 'd') { ev.preventDefault(); dup(); } else if (k === 'Delete' || k === 'Backspace') { ev.preventDefault(); del(); }
  else if (k.startsWith('Arrow') && S.sel.length) { ev.preventDefault(); pushUndo(); const st = ev.shiftKey ? 10 : (S.snap || 1), yr = view.cam.yaw * Math.PI / 180, fwd = [-Math.cos(yr), -Math.sin(yr)], right = [-Math.sin(yr), Math.cos(yr)]; const sgn = k === 'ArrowUp' ? [fwd, 1] : k === 'ArrowDown' ? [fwd, -1] : k === 'ArrowRight' ? [right, 1] : [right, -1]; const snapDir = v => Math.abs(v[0]) > Math.abs(v[1]) ? [Math.sign(v[0]), 0] : [0, Math.sign(v[1])]; const dv = snapDir(sgn[0]); sel().forEach(o => { o.pos[0] += dv[0] * sgn[1] * st; o.pos[1] += dv[1] * sgn[1] * st; }); refresh(); edited(); }
  else if (k === 'PageUp' || k === 'PageDown') { ev.preventDefault(); pushUndo(); sel().forEach(o => { o.pos[2] = Math.max(0, o.pos[2] + (k === 'PageUp' ? 1 : -1) * (ev.shiftKey ? 10 : (S.snap || 1))); }); refresh(); edited(); }
});
window.addEventListener('resize', () => { if (document.body.classList.contains('cad-mode')) view.draw(); });

// ---------- saving ----------
const b64 = f32 => { const u = new Uint8Array(f32.buffer, f32.byteOffset, f32.byteLength); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Float32Array(u.buffer); };
function serialize() { return JSON.stringify({ v: 1, name: S.name, printer: S.printer, plate: S.plate, snap: S.snap, nextId: S.nextId, objs: S.objs.map(o => ({ ...o, mesh: o.mesh ? b64(o.mesh) : undefined })) }); }
function load(txt) { let d; try { d = JSON.parse(txt); } catch (e) { return; } if (!d || !Array.isArray(d.objs)) return; stop = true;
  S = { objs: d.objs.slice(0, 500).map(o => ({ id: +o.id || 0, name: String(o.name || 'Shape').slice(0, 40), kind: SHAPES[o.kind] || o.kind === 'mesh' ? o.kind : 'box', mesh: o.mesh ? unb64(o.mesh) : undefined, pos: (o.pos || [0, 0, 0]).map(Number), rot: (o.rot || [0, 0, 0]).map(Number), size: (o.size || [20, 20, 20]).map(Number), color: /^#[0-9a-f]{6}$/i.test(o.color) ? o.color : '#4f9cf9', hole: !!o.hole, hidden: !!o.hidden })), sel: [], printer: +d.printer || 0, plate: Array.isArray(d.plate) ? d.plate.map(Number) : [220, 220, 250], snap: d.snap == null ? 1 : +d.snap, name: String(d.name || 'Untitled model'), nextId: +d.nextId || 100 };
  undoS = []; redoS = []; buildPlate(); buildBar(); refresh(); fit(); stop = false; }
let stop = false;
function reset() { S = { objs: [], sel: [], printer: 0, plate: [220, 220, 250], snap: 1, name: 'Untitled model', nextId: 1 }; undoS = []; redoS = []; pid = null; buildPlate(); buildBar(); refresh(); fit(); }
async function thumb() { view.draw(); const c = document.createElement('canvas'); c.width = 320; c.height = 200; const x = c.getContext('2d'); x.fillStyle = '#1c1d24'; x.fillRect(0, 0, 320, 200); const s = Math.min(320 / cv.width, 200 / cv.height); x.drawImage(cv, (320 - cv.width * s) / 2, (200 - cv.height * s) / 2, cv.width * s, cv.height * s); return c.toDataURL('image/jpeg', 0.8); }
function show() { view.draw(); setTimeout(() => { view.draw(); }, 50); const n = $('#docname'); if (n) n.value = S.name; }
buildPlate(); buildBar(); refresh(); view.cam.dist = 420; view.draw();
window.SMA_cad = { show, hide() {}, serialize, load, thumb, reset, getPid: () => pid, setPid: id => { pid = id; }, getName: () => S.name, setName: n => { S.name = n; }, state: () => S, add, combine, exportMesh, view, stl, select: ids => { S.sel = ids; refresh(); } };
})();
