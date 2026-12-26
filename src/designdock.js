// Design mode: the four big panels (the bar at the top, the tools, the properties and the pages/status strip) can be dragged to swap places
// and pulled wider or taller like drawers. Hold the left mouse button (or a finger) on a panel's empty background, or on the little grip on its
// inner edge, and drag it onto another side of the window: the two panels trade places at once. Pull the inner edge to stretch a panel.
// Where each panel is and how big it is are remembered on this device. Original code for this project.
(() => {
'use strict';
const $ = s => document.querySelector(s);
const NAMES = { header: 'the top bar', tools: 'Tools', props: 'Properties', pages: 'Pages and status' };
const ZONES = ['top', 'left', 'right', 'bottom'], KEY = 'sma-dd';
const HOME = { top: 'header', left: 'tools', right: 'props', bottom: 'pages' };
const DEF = { header: { v: 230, h: 0 }, tools: { v: 72, h: 0 }, props: { v: 250, h: 190 }, pages: { v: 210, h: 0 } }; // 0 = as tall as it needs to be
const MINV = { header: 160, tools: 60, props: 160, pages: 140 }, MINH = { header: 34, tools: 58, props: 90, pages: 30 };
const vert = z => z === 'left' || z === 'right';
const header = $('header#top'), tools = $('#tools'), sources = $('#sources'), props = $('#props'), pages = $('#pages'), footer = $('footer');
if (!header || !tools || !props || !pages || !footer) return;

// every panel lives in a wrapper (it does nothing, and is invisible to the layout, outside Design mode)
const mk = (id, ...kids) => { const w = document.createElement('div'); w.className = 'dd-dock'; w.id = 'dd-' + id; w.dataset.dock = id; kids[0].before(w); w.append(...kids.filter(Boolean)); return w; };
const dock = { header: mk('header', header), tools: mk('tools', tools, sources), props: mk('props', props), pages: mk('pages', pages, footer) };
for (const id of Object.keys(dock)) {
  const edge = document.createElement('div'); edge.className = 'dd-edge'; edge.title = 'Hold and drag to stretch this panel. Double-click to put its size back.';
  const grip = document.createElement('div'); grip.className = 'dd-grip'; grip.textContent = '⠿'; grip.title = 'Hold and drag onto another side to swap places with that panel. Right-click for more.';
  dock[id].append(edge, grip);
}

let S = { z: { ...HOME }, size: {} };
try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j && j.z && ZONES.every(z => NAMES[j.z[z]]) && new Set(ZONES.map(z => j.z[z])).size === 4) S = { z: j.z, size: j.size || {} }; } catch (e) { /* start from the default */ }
if (!S.size.props) { const old = Number(localStorage.getItem('sma-panel-w-props')); if (old >= 150) S.size.props = { v: old }; } // the width chosen before panels could move
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* not remembered */ } };
const zoneOf = id => ZONES.find(z => S.z[z] === id);
const wide = () => window.innerWidth > 820;
const sizeOf = (id, v) => { const s = (S.size[id] || {})[v ? 'v' : 'h']; return s != null ? s : DEF[id][v ? 'v' : 'h']; };

function apply() {
  ZONES.forEach(z => { const id = S.z[z], w = dock[id], v = vert(z);
    w.className = 'dd-dock dd-z-' + z + (v ? ' dd-v' : ' dd-h'); const px = sizeOf(id, v);
    w.style.width = v ? px + 'px' : ''; w.style.height = !v && px ? px + 'px' : '';
    w.querySelector('.dd-edge').dataset.z = z; });
  window.dispatchEvent(new Event('resize'));
}
// Design mode = none of the other apps' mode classes on the body
const inDesign = () => !/-mode|app-soon/.test(document.body.className.replace(/\bdd-on\b/g, ''));
const sync = () => { const on = wide() && inDesign(); if (document.body.classList.contains('dd-on') !== on) { document.body.classList.toggle('dd-on', on); if (on) apply(); } };
new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['class'] }); window.addEventListener('resize', sync);

// ---------- stretching ----------
// One "drawer" feel for every panel in every mode (also used by src/moddock.js): the panel follows the mouse exactly, the rest of the window re-fits
// on every frame while you pull (not only when you let go), it pulls back with a little elastic resistance past its limits, and eases home on release.
window.SMA_DRAWER = { bind(edge, o) { let d = null, raf = 0, val = 0;
  const flush = () => { raf = 0; if (!d) return; o.set(val); window.dispatchEvent(new Event('resize')); };
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const rubber = x => 28 * (1 - Math.exp(-x / 70)); // a little give at the ends, never far
  edge.addEventListener('pointerdown', ev => { if (ev.button) return; const z = o.zone(), v = z === 'left' || z === 'right', r = o.node.getBoundingClientRect();
    d = { v, sign: (z === 'left' || z === 'top') ? 1 : -1, x: ev.clientX, y: ev.clientY, size: v ? r.width : r.height, lo: o.min(v), hi: o.max(v), raw: 0 }; d.raw = d.size; val = d.size;
    edge.setPointerCapture(ev.pointerId); document.body.classList.add('dd-stretch'); document.body.style.cursor = v ? 'col-resize' : 'row-resize'; o.node.classList.remove('dd-ease'); ev.preventDefault(); });
  edge.addEventListener('pointermove', ev => { if (!d) return; const dx = d.v ? ev.clientX - d.x : ev.clientY - d.y; d.raw = d.size + d.sign * dx;
    val = d.raw < d.lo ? d.lo - rubber(d.lo - d.raw) : d.raw > d.hi ? d.hi + rubber(d.raw - d.hi) : d.raw; if (!raf) raf = requestAnimationFrame(flush); });
  const end = ev => { if (!d) return; const f = clamp(d.raw, d.lo, d.hi), over = Math.abs(f - val) > 0.5; d = null; if (raf) { cancelAnimationFrame(raf); raf = 0; }
    document.body.classList.remove('dd-stretch'); document.body.style.cursor = ''; try { edge.releasePointerCapture(ev.pointerId); } catch (e) { /* already released */ }
    const fin = Math.round(f); if (over) { o.node.classList.add('dd-ease'); setTimeout(() => { o.node.classList.remove('dd-ease'); window.dispatchEvent(new Event('resize')); }, 240); }
    o.set(fin); o.done(fin); window.dispatchEvent(new Event('resize')); };
  edge.addEventListener('pointerup', end); edge.addEventListener('pointercancel', end);
  edge.addEventListener('dblclick', () => { o.node.classList.add('dd-ease'); o.reset(); const t0 = performance.now(), tick = () => { window.dispatchEvent(new Event('resize')); if (performance.now() - t0 < 260) requestAnimationFrame(tick); else o.node.classList.remove('dd-ease'); }; tick(); }); } };
for (const id of Object.keys(dock)) {
  const w = dock[id], edge = w.querySelector('.dd-edge');
  SMA_DRAWER.bind(edge, { node: w, zone: () => zoneOf(id), min: v => v ? MINV[id] : MINH[id], max: v => (v ? window.innerWidth : window.innerHeight) * 0.6,
    set: n => { if (vert(zoneOf(id))) w.style.width = n + 'px'; else w.style.height = n + 'px'; },
    done: n => { const v = vert(zoneOf(id)); (S.size[id] = S.size[id] || {})[v ? 'v' : 'h'] = n; save(); },
    reset: () => { const v = vert(zoneOf(id)); if (S.size[id]) delete S.size[id][v ? 'v' : 'h']; save(); apply(); } });
}

// ---------- swapping ----------
const drops = document.createElement('div'); drops.id = 'dd-drops'; drops.hidden = true; document.body.append(drops);
const zoneAt = (x, y) => { const W = window.innerWidth, H = window.innerHeight; if (y < H * 0.22) return 'top'; if (y > H * 0.78) return 'bottom'; if (x < W * 0.22) return 'left'; if (x > W * 0.78) return 'right'; return null; };
function startDrag(id, ev0) {
  const from = zoneOf(id); document.body.classList.add('dd-dragging'); drops.hidden = false; drops.textContent = '';
  const boxes = {}; ZONES.forEach(z => { const d = document.createElement('div'); d.className = 'dd-drop dd-d-' + z; const o = S.z[z]; d.textContent = z === from ? 'Stay here' : 'Swap with ' + NAMES[o]; boxes[z] = d; drops.append(d); });
  let over = null; const mv = ev => { const z = zoneAt(ev.clientX, ev.clientY); if (z !== over) { over = z; ZONES.forEach(k => boxes[k].classList.toggle('on', k === z)); } };
  const finish = ev => { window.removeEventListener('pointermove', mv, true); window.removeEventListener('pointerup', finish, true); window.removeEventListener('pointercancel', finish, true); window.removeEventListener('keydown', esc, true);
    drops.hidden = true; document.body.classList.remove('dd-dragging'); const z = ev && ev.type === 'pointerup' ? zoneAt(ev.clientX, ev.clientY) : null;
    if (z && z !== from) { const other = S.z[z]; S.z[z] = id; S.z[from] = other; save(); apply(); } };
  const esc = ev => { if (ev.key === 'Escape') finish({ type: 'cancel' }); };
  window.addEventListener('pointermove', mv, true); window.addEventListener('pointerup', finish, true); window.addEventListener('pointercancel', finish, true); window.addEventListener('keydown', esc, true); mv(ev0);
}
const INTERACTIVE = 'button,input,select,textarea,label,a,summary,canvas,svg,[contenteditable],.dd-edge,.dd-grip,dialog';
for (const id of Object.keys(dock)) {
  const w = dock[id], grip = w.querySelector('.dd-grip');
  const arm = (ev, immediate) => { if (ev.button || !document.body.classList.contains('dd-on')) return; const x0 = ev.clientX, y0 = ev.clientY; let t = 0;
    const clear = () => { clearTimeout(t); window.removeEventListener('pointermove', check, true); window.removeEventListener('pointerup', clear, true); window.removeEventListener('pointercancel', clear, true); };
    const go = e => { clear(); startDrag(id, e); };
    const check = e => { if (Math.hypot(e.clientX - x0, e.clientY - y0) > (immediate ? 4 : 8)) { if (immediate) go(e); else clear(); } };
    window.addEventListener('pointermove', check, true); window.addEventListener('pointerup', clear, true); window.addEventListener('pointercancel', clear, true);
    if (!immediate) t = setTimeout(() => go({ clientX: x0, clientY: y0 }), 420); };
  grip.addEventListener('pointerdown', ev => { arm(ev, true); ev.preventDefault(); });
  w.addEventListener('pointerdown', ev => { if (ev.target.closest(INTERACTIVE)) return; arm(ev, false); });
  grip.addEventListener('contextmenu', ev => { ev.preventDefault(); if (!window.SMA_CTX) return; SMA_CTX.show(ev.clientX, ev.clientY, [
    { label: 'Put every panel back where it started', fn: () => { S = { z: { ...HOME }, size: {} }; save(); apply(); window.SMA_DDITEMS && SMA_DDITEMS.reset(); } },
    { label: 'Put this panel\'s size back', fn: () => { delete S.size[id]; save(); apply(); } }]); });
}
sync();
})();
