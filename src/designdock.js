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
  const edge = document.createElement('div'); edge.className = 'dd-edge'; edge.title = 'Pull this arrow tab like a drawer to stretch the panel. Double-click to put its size back.';
  const grip = document.createElement('div'); grip.className = 'dd-grip'; grip.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M23 5.5V20c0 2.2-1.8 4-4 4h-7.3c-1.08 0-2.1-.43-2.85-1.19L1 14.83s1.26-1.23 1.3-1.25c.22-.19.49-.29.79-.29.22 0 .42.06.6.16.04.01 4.31 2.46 4.31 2.46V4c0-.83.67-1.5 1.5-1.5S11 3.17 11 4v7h1V1.5c0-.83.67-1.5 1.5-1.5S15 .67 15 1.5V11h1V2.5c0-.83.67-1.5 1.5-1.5S19 1.67 19 2.5V11h1V5.5c0-.83.67-1.5 1.5-1.5s1.5.67 1.5 1.5z"/></svg>'; grip.title = 'Hold this tab and drag: the panel pops out. Let go over another panel to swap places. Right-click for more.';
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
// Hold the grab tab and the real panel pops out of its slot like a puzzle piece and follows the mouse live; drop it on another panel and the two trade places
// the moment you let go (they glide into their new spots). Shared with src/moddock.js.
window.SMA_POP = { start(o) {
  const el = o.el, r = el.getBoundingClientRect(), keep = el.getAttribute('style'), cs = getComputedStyle(el), x0 = o.x, y0 = o.y;
  const hole = document.createElement('div'); hole.className = 'pop-hole';
  Object.assign(hole.style, { gridArea: cs.gridArea, width: r.width + 'px', height: r.height + 'px', margin: cs.margin, alignSelf: 'start', justifySelf: 'start' });
  el.before(hole); (o.hide || []).forEach(h => h.classList.add('pop-hidden'));
  Object.assign(el.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', margin: '0', zIndex: '300', pointerEvents: 'none', transformOrigin: (x0 - r.left) + 'px ' + (y0 - r.top) + 'px' });
  el.classList.add('pop-lifted', 'pop-in'); document.body.classList.add('dd-dragging'); setTimeout(() => el.classList.remove('pop-in'), 170);
  const at = (x, y) => 'translate(' + (x - x0) + 'px,' + (y - y0) + 'px) scale(1.02) rotate(.5deg)';
  el.style.transform = at(x0, y0);
  const lay = document.createElement('div'); lay.id = 'pop-targets'; document.body.append(lay); const boxes = [], hint = document.createElement('div'); hint.id = 'pop-hint'; hint.textContent = 'Drop it on another panel to swap places'; lay.append(hint);
  for (const t of o.targets()) { const b = document.createElement('div'); b.className = 'pop-target' + (t.ok ? '' : ' no'); const rr = t.rect; Object.assign(b.style, { left: rr.left + 'px', top: rr.top + 'px', width: rr.width + 'px', height: rr.height + 'px' }); lay.append(b); boxes.push({ t, b }); }
  const hit = (x, y) => { for (const { t } of boxes) { const q = t.rect; if (x >= q.left && x <= q.right && y >= q.top && y <= q.bottom) return t.key; } return o.fallback ? o.fallback(x, y) : null; };
  let over = null; const mv = ev => { el.style.transform = at(ev.clientX, ev.clientY); const k = hit(ev.clientX, ev.clientY); if (k !== over) { over = k; boxes.forEach(({ t, b }) => b.classList.toggle('on', t.key === k && t.ok)); const tt = boxes.find(({ t }) => t.key === k); hint.textContent = tt && tt.t.label ? tt.t.label : tt ? 'Put it back here' : 'Drop it on another panel to swap places'; hint.classList.toggle('on', !!(tt && tt.t.ok && tt.t.label)); hint.classList.toggle('no', !!(tt && !tt.t.ok)); } };
  const finish = ev => { for (const [n, f] of [['pointermove', mv], ['pointerup', finish], ['pointercancel', finish]]) window.removeEventListener(n, f, true); window.removeEventListener('keydown', esc, true);
    const key = ev && ev.type === 'pointerup' ? hit(ev.clientX, ev.clientY) : null, ok = key != null && boxes.some(({ t }) => t.key === key && t.ok) || (key != null && !boxes.some(({ t }) => t.key === key));
    const moving = ok && key !== o.stay ? o.flip(key) : []; const els = [el, ...moving.filter(e => e !== el)], before = new Map(els.map(e => [e, e.getBoundingClientRect()]));
    lay.remove(); document.body.classList.remove('dd-dragging');
    if (keep == null) el.removeAttribute('style'); else el.setAttribute('style', keep); el.classList.remove('pop-lifted', 'pop-in'); hole.remove(); (o.hide || []).forEach(h => h.classList.remove('pop-hidden'));
    if (ok && key !== o.stay) o.drop(key);
    for (const e of els) { const b = before.get(e), a = e.getBoundingClientRect(); const dx = b.left - a.left, dy = b.top - a.top; if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      e.style.transition = 'none'; e.style.transformOrigin = '0 0'; e.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; e.style.zIndex = e === el ? '260' : '250';
      requestAnimationFrame(() => requestAnimationFrame(() => { e.style.transition = 'transform .26s cubic-bezier(.2,.8,.2,1)'; e.style.transform = ''; setTimeout(() => { e.style.transition = e.style.transformOrigin = e.style.zIndex = ''; if (!e.getAttribute('style')) e.removeAttribute('style'); window.dispatchEvent(new Event('resize')); }, 300); })); } };
  const esc = e => { if (e.key === 'Escape') finish({ type: 'cancel' }); };
  window.addEventListener('pointermove', mv, true); window.addEventListener('pointerup', finish, true); window.addEventListener('pointercancel', finish, true); window.addEventListener('keydown', esc, true); mv({ clientX: x0, clientY: y0 });
} };
const rectOf = e => { const q = e.getBoundingClientRect(); return { left: q.left, top: q.top, right: q.right, bottom: q.bottom, width: q.width, height: q.height }; };
const zoneAt = (x, y) => { const W = window.innerWidth, H = window.innerHeight; if (y < H * 0.22) return 'top'; if (y > H * 0.78) return 'bottom'; if (x < W * 0.22) return 'left'; if (x > W * 0.78) return 'right'; return null; };
function startDrag(id, ev0) {
  const from = zoneOf(id);
  SMA_POP.start({ el: dock[id], x: ev0.clientX, y: ev0.clientY, stay: from,
    targets: () => ZONES.map(z => ({ key: z, ok: true, label: z === from ? '' : 'Swap with ' + NAMES[S.z[z]], rect: z === from ? rectOf(dock[id].previousElementSibling || dock[id]) : rectOf(dock[S.z[z]]) })).filter(t => t.key !== from || t.rect.width),
    fallback: (x, y) => zoneAt(x, y), flip: k => [dock[S.z[k]]],
    drop: k => { const other = S.z[k]; S.z[k] = id; S.z[from] = other; save(); apply(); } });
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
    { label: 'Put this panel\'s size back', fn: () => { delete S.size[id]; save(); apply(); } }, 'sep', ...(window.SMA_PANELCOLOR ? SMA_PANELCOLOR.items('design:' + id) : [])]); });
  if (window.SMA_PANELCOLOR) SMA_PANELCOLOR.register(w, 'design:' + id);
}
sync();
})();
