// Design mode: floating toolboxes. Drag a tool button off the Tools panel and let go over the picture area to make a floating toolbox; it hovers
// above everything (even the picture) but is NOT part of the design, so it never shows up in an export or a save. Drag more buttons next to it and
// they snap onto the grid like magnets; drag a whole box by its handle and it clicks onto other boxes and joins them. Drag a button back onto the
// Tools panel to put it home. Everything is remembered on this device. Original code for this project.
(() => {
'use strict';
const $ = s => document.querySelector(s), KEY = 'sma-dd-float';
const tools = $('#tools'); if (!tools || !window.SMA_DDITEMS) return;
const P = 58, CELL = 54, PAD = 6, GRIP = 14, SNAP = 30, SN = 14; // SNAP: a dropped button only joins a box when it lands right on a free cell beside it; anywhere else it stays pinned where released
const { toolKey } = SMA_DDITEMS;
let saved = []; try { const j = JSON.parse(localStorage.getItem(KEY) || '[]'); if (Array.isArray(j)) saved = j.filter(b => b && Array.isArray(b.cells)); } catch (e) { /* none */ }
let boxes = [], live = false; // live: the boxes are built (Design mode, desktop)
const persist = () => { saved = boxes.map(b => ({ x: Math.round(b.x), y: Math.round(b.y), cells: b.cells.map(c => [toolKey(c.b), c.c, c.r]) })); try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* not remembered */ } };
const dims = b => { const cs = b.cells.map(c => c.c), rs = b.cells.map(c => c.r); return { W: Math.max(...cs) + 1, H: Math.max(...rs) + 1 }; };
const org = b => ({ x: b.x + PAD, y: b.y + PAD + GRIP });
function normalize(b) { const mc = Math.min(...b.cells.map(c => c.c)), mr = Math.min(...b.cells.map(c => c.r)); if (mc || mr) { b.cells.forEach(c => { c.c -= mc; c.r -= mr; }); b.x += mc * P; b.y += mr * P; } }
function render(b) { normalize(b); const { W, H } = dims(b), w = PAD * 2 + W * P - 4, h = PAD * 2 + GRIP + H * P - 4;
  b.x = Math.max(0, Math.min(innerWidth - w, b.x)); b.y = Math.max(0, Math.min(innerHeight - h, b.y));
  b.el.classList.toggle('dd-solo', b.cells.length === 1); Object.assign(b.el.style, { left: b.x + 'px', top: b.y + 'px', width: w + 'px', height: h + 'px' });
  b.grid.style.gridTemplateColumns = `repeat(${W},${CELL}px)`; b.grid.style.gridTemplateRows = `repeat(${H},${CELL}px)`;
  b.cells.forEach(c => { c.b.style.gridColumn = c.c + 1; c.b.style.gridRow = c.r + 1; }); }
function make(x, y, si) { const el = document.createElement('div'); el.className = 'dd-float'; const grip = document.createElement('div'); grip.className = 'dd-fgrip'; grip.title = 'Hold and drag to move this toolbox. It clicks onto other boxes. Right-click for more.';
  const grid = document.createElement('div'); grid.className = 'dd-fgrid'; el.append(grip, grid); document.body.append(el); const b = { x, y, el, grid, cells: [], si }; boxes.push(b); wireBox(b, grip); return b; }
function put(b, btn, c, r) { b.cells.push({ b: btn, c, r }); btn.style.order = ''; btn.classList.add('dd-fbtn'); b.grid.append(btn); }
function take(btn) { for (const b of boxes) { const i = b.cells.findIndex(c => c.b === btn); if (i >= 0) { b.cells.splice(i, 1); btn.classList.remove('dd-fbtn'); btn.style.gridColumn = btn.style.gridRow = ''; if (!b.cells.length) kill(b); else render(b); return b; } } return null; }
function kill(b) { b.el.remove(); boxes = boxes.filter(x => x !== b); }
function build() { if (live) return; live = true; const byKey = {}; [...tools.children].filter(e => e.tagName === 'BUTTON').forEach(e => { byKey[toolKey(e)] = e; });
  saved.forEach((s, si) => { const b = make(s.x, s.y, si); for (const [k, c, r] of s.cells) { const btn = byKey[k]; if (btn && !b.cells.some(q => q.b === btn)) { put(b, btn, c, r); delete byKey[k]; } } if (b.cells.length) render(b); else kill(b); }); }
function retry() { if (!live) return; const byKey = {}; [...tools.children].filter(e => e.tagName === 'BUTTON').forEach(e => { byKey[toolKey(e)] = e; });
  saved.forEach((s, si) => { for (const [k, c, r] of s.cells) { const btn = byKey[k]; if (!btn) continue; let b = boxes.find(x => x.si === si); if (!b) b = make(s.x, s.y, si); if (b.cells.some(q => q.c === c && q.r === r)) continue; put(b, btn, c, r); render(b); delete byKey[k]; } }); }
new MutationObserver(retry).observe(tools, { childList: true });
function teardown() { if (!live) return; live = false; for (const b of [...boxes]) { for (const c of b.cells) { c.b.classList.remove('dd-fbtn'); c.b.style.gridColumn = c.b.style.gridRow = ''; tools.append(c.b); } b.el.remove(); } boxes = []; }
const sync = () => { const on = document.body.classList.contains('dd-on'); on ? build() : teardown(); };
new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['class'] });
const ready = () => sync(); tools.dataset.art ? ready() : document.addEventListener('sma-rail-ready', ready, { once: true });
window.addEventListener('resize', () => boxes.forEach(render));

// ---- where would a button land? ----
const cellPos = (b, c, r) => { const o = org(b); return { x: o.x + c * P, y: o.y + r * P }; };
function target(btn, x, y, free) {
  let best = null, bd = SNAP;
  for (const b of boxes) { if (free) break; const occ = new Set(b.cells.filter(c => c.b !== btn).map(c => c.c + ',' + c.r)); if (!occ.size) continue; const seen = new Set();
    for (const k of occ) { const [c, r] = k.split(',').map(Number); for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nc = c + dc, nr = r + dr, nk = nc + ',' + nr; if (occ.has(nk) || seen.has(nk)) continue; seen.add(nk);
      const p = cellPos(b, nc, nr), d = Math.hypot(x - (p.x + CELL / 2), y - (p.y + CELL / 2)); if (d < bd) { bd = d; best = { kind: 'cell', b, c: nc, r: nr, x: p.x, y: p.y }; } } } }
  if (best) return best;
  if (SMA_DDITEMS.overTools(x, y)) return { kind: 'dock' };
  return { kind: 'new', x: x - PAD - CELL / 2, y: y - PAD - GRIP - CELL / 2 };
}
const mark = document.createElement('div'); mark.id = 'dd-fmark'; mark.hidden = true; document.body.append(mark);
function preview(btn, x, y, free) { const t = target(btn, x, y, free); mark.hidden = false; mark.classList.toggle('line', t.kind === 'dock');
  if (t.kind === 'cell') Object.assign(mark.style, { left: t.x + 'px', top: t.y + 'px', width: CELL + 'px', height: CELL + 'px' });
  else if (t.kind === 'new') Object.assign(mark.style, { left: t.x + 'px', top: t.y + 'px', width: CELL + PAD * 2 + 'px', height: CELL + PAD * 2 + GRIP + 'px' });
  else { const s = SMA_DDITEMS.dockSpot(btn, x, y); Object.assign(mark.style, { left: s.x + 'px', top: s.y + 'px', width: s.w + 'px', height: s.h + 'px' }); } }
const clear = () => { mark.hidden = true; };
function drop(btn, x, y, free) { if (!live) return; const t = target(btn, x, y, free), from = btn.parentElement === tools ? null : boxes.find(b => b.cells.some(c => c.b === btn));
  if (t.kind === 'dock') { take(btn); SMA_DDITEMS.dockTool(btn, x, y); }
  else if (t.kind === 'cell') { take(btn); put(t.b, btn, t.c, t.r); render(t.b); }
  else if (from && from.cells.length === 1) { from.x = t.x; from.y = t.y; render(from); }
  else { take(btn); const b = make(t.x, t.y); put(b, btn, 0, 0); render(b); }
  persist(); window.dispatchEvent(new Event('resize')); }
window.SMA_DDFLOAT = { preview, clear, drop, reset() { saved = []; teardown(); try { localStorage.removeItem(KEY); } catch (e) { /* ok */ } if (document.body.classList.contains('dd-on')) build(); } };

// ---- dragging a button out of / around a box ----
let ghost = null;
document.addEventListener('pointerdown', ev => { const btn = ev.target.closest('.dd-float .dd-fbtn'); if (!btn || ev.button || !live) return; const x0 = ev.clientX, y0 = ev.clientY; let t = 0;
  const clearArm = () => { clearTimeout(t); window.removeEventListener('pointermove', chk, true); window.removeEventListener('pointerup', clearArm, true); window.removeEventListener('pointercancel', clearArm, true); };
  const go = e => { clearArm(); drag(btn, e); }, chk = e => { if (Math.hypot(e.clientX - x0, e.clientY - y0) > 7) go(e); };
  window.addEventListener('pointermove', chk, true); window.addEventListener('pointerup', clearArm, true); window.addEventListener('pointercancel', clearArm, true); t = setTimeout(() => go({ clientX: x0, clientY: y0 }), 380); });
function drag(btn, ev0) { document.body.classList.add('dd-itemdrag'); btn.classList.add('dd-lifted'); ghost = btn.cloneNode(true); ghost.className = 'dd-ghost'; ghost.style.cssText = `width:${CELL}px;height:${CELL}px`; document.body.append(ghost);
  const move = e => { ghost.style.left = e.clientX - CELL / 2 + 'px'; ghost.style.top = e.clientY - CELL / 2 + 'px'; preview(btn, e.clientX, e.clientY, e.altKey); };
  const end = () => { for (const [n, f] of [['pointermove', move], ['pointerup', up], ['pointercancel', end]]) window.removeEventListener(n, f, true); window.removeEventListener('keydown', esc, true); ghost.remove(); ghost = null; clear(); document.body.classList.remove('dd-itemdrag'); btn.classList.remove('dd-lifted'); };
  const esc = e => { if (e.key === 'Escape') end(); };
  const up = e => { end(); const stop = ev => { ev.stopPropagation(); ev.preventDefault(); }; window.addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => window.removeEventListener('click', stop, true), 0); drop(btn, e.clientX, e.clientY, e.altKey); };
  for (const [n, f] of [['pointermove', move], ['pointerup', up], ['pointercancel', end]]) window.addEventListener(n, f, true); window.addEventListener('keydown', esc, true); move(ev0); }

// ---- dragging a whole box: it clicks onto other boxes and joins them ----
function snapBox(b) { const { W, H } = dims(b), bw = PAD * 2 + W * P - 4, bh = PAD * 2 + GRIP + H * P - 4; let best = null, bd = 1e9;
  for (const o of boxes) { if (o === b) continue; const od = dims(o), oo = org(o), bo = org(b), ow = PAD * 2 + od.W * P - 4, oh = PAD * 2 + GRIP + od.H * P - 4;
    const ys = oo.y + Math.round((bo.y - oo.y) / P) * P, xs = oo.x + Math.round((bo.x - oo.x) / P) * P;
    // edge to edge: how far apart the two boxes' sides are, and how far off they are along the other direction
    const sides = [{ g: Math.abs(b.x - (o.x + ow)), m: Math.abs(bo.y - ys), x: oo.x + od.W * P, y: ys }, { g: Math.abs(b.x + bw - o.x), m: Math.abs(bo.y - ys), x: oo.x - W * P, y: ys },
      { g: Math.abs(b.y - (o.y + oh)), m: Math.abs(bo.x - xs), x: xs, y: oo.y + od.H * P }, { g: Math.abs(b.y + bh - o.y), m: Math.abs(bo.x - xs), x: xs, y: oo.y - H * P }];
    for (const c of sides) { const d = c.g + c.m; if (c.g < SN + 8 && c.m < SN * 2 && d < bd) { bd = d; best = c; } } }
  if (best) { b.x = best.x - PAD; b.y = best.y - PAD - GRIP; } }
function tryMerge(b) { for (const o of boxes) { if (o === b) continue; const bo = org(b), oo = org(o), dc = Math.round((bo.x - oo.x) / P), dr = Math.round((bo.y - oo.y) / P);
    if (Math.abs(bo.x - oo.x - dc * P) > 2 || Math.abs(bo.y - oo.y - dr * P) > 2) continue;
    const occ = new Set(o.cells.map(c => c.c + ',' + c.r)), moved = b.cells.map(c => ({ b: c.b, c: c.c + dc, r: c.r + dr }));
    if (moved.some(c => occ.has(c.c + ',' + c.r))) continue;
    if (!moved.some(m => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([x, y]) => occ.has(m.c + x + ',' + (m.r + y))))) continue;
    for (const m of moved) { o.cells.push(m); m.b.classList.add('dd-fbtn'); o.grid.append(m.b); } b.cells = []; kill(b); render(o); return true; } return false; }
function wireBox(b, grip) {
  grip.addEventListener('pointerdown', ev => { if (ev.button) return; const x0 = ev.clientX, y0 = ev.clientY, bx = b.x, by = b.y; grip.setPointerCapture(ev.pointerId); b.el.classList.add('dd-fmoving'); document.body.classList.add('dd-itemdrag'); ev.preventDefault();
    const mv = e => { b.x = bx + e.clientX - x0; b.y = by + e.clientY - y0; if (!e.altKey) snapBox(b); render(b); };
    const up = e => { grip.removeEventListener('pointermove', mv); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', up); try { grip.releasePointerCapture(e.pointerId); } catch (x) { /* released */ } b.el.classList.remove('dd-fmoving'); document.body.classList.remove('dd-itemdrag'); if (!e.altKey) tryMerge(b); persist(); };
    grip.addEventListener('pointermove', mv); grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up); });
  grip.addEventListener('contextmenu', ev => { ev.preventDefault(); if (!window.SMA_CTX) return; SMA_CTX.show(ev.clientX, ev.clientY, [
    { label: 'Put this toolbox\'s buttons back in the Tools panel', fn: () => { for (const c of [...b.cells]) { take(c.b); SMA_DDITEMS.dockTool(c.b, 0, 1e5); } persist(); } },
    { label: 'Tip: let go of a button anywhere and it stays pinned there. Hold Alt to never snap', fn: () => {} },
    { label: 'Put every button back', fn: () => { SMA_DDFLOAT.reset(); } }]); });
}
})();
