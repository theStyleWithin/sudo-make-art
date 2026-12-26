// Modular panels for the other apps (the video editor, Convert images, Convert videos, Trim video, Trim audio), the same idea as in Design:
// hold the left mouse button on a panel's grip (or press and hold on its empty background) and drag it onto another side to move it there or
// swap places with the panel that is there; pull a panel's inner edge to stretch it. Only sides that make sense for a panel are offered.
// Layouts are remembered per app on this device. Original code for this project.
(() => {
'use strict';
const $ = s => document.querySelector(s);
const ALL = ['top', 'left', 'right', 'bottom'], vert = z => z === 'left' || z === 'right';
// each app: its root, the body class that shows it, the middle piece that never moves, and the panels that can
const VIEWS = [
  { key: 'video', root: '#videoview', mode: 'video-mode', center: '#v-stage', flat: ['.v-mid'], banner: '#v-banner', panels: [
    { id: 'top', el: '.v-top', zone: 'top', allow: ALL, kind: 'bar', name: 'Top bar' }, { id: 'bin', el: '#v-bin', zone: 'left', allow: ['left', 'right'], kind: 'side', name: 'Media', w: 200 },
    { id: 'props', el: '#v-props', zone: 'right', allow: ['left', 'right'], kind: 'side', name: 'Properties', w: 250 }, { id: 'tl', el: '#v-timeline', zone: 'bottom', allow: ['top', 'bottom'], kind: 'tl', name: 'Timeline' }] },
  { key: 'convert', root: '#convertview', mode: 'convert-mode', center: '#cv-list', flat: ['.cv-main', '#cv-drop'], panels: [
    { id: 'bar', el: '.cv-bar', zone: 'top', allow: ALL, kind: 'bar', name: 'Buttons' }, { id: 'opts', el: '#cv-opts', zone: 'right', allow: ['left', 'right'], kind: 'side', name: 'Options', w: 310 },
    { id: 'foot', el: '#cv-foot', zone: 'bottom', allow: ALL, kind: 'bar', name: 'Progress and Convert' }] },
  { key: 'vconvert', root: '#vconvertview', mode: 'vconvert-mode', center: '#vc-list', flat: ['.cv-main', '#vc-drop'], panels: [
    { id: 'bar', el: '#vc-drop .cv-bar', zone: 'top', allow: ALL, kind: 'bar', name: 'Buttons' }, { id: 'opts', el: '#vc-opts', zone: 'right', allow: ['left', 'right'], kind: 'side', name: 'Options', w: 310 },
    { id: 'foot', el: '#cv-foot', zone: 'bottom', allow: ALL, kind: 'bar', name: 'Progress and Convert' }] },
  { key: 'tcg', root: '#tcgview', mode: 'tcg-mode', center: '#tg-center', flat: ['#tg-main'], panels: [
    { id: 'bar', el: '#tg-bar', zone: 'top', allow: ALL, kind: 'bar', name: 'Deck bar' }, { id: 'cards', el: '#tg-left', zone: 'left', allow: ['left', 'right'], kind: 'side', name: 'Cards', w: 260 },
    { id: 'edit', el: '#tg-right', zone: 'right', allow: ['left', 'right'], kind: 'side', name: 'Card, template and deck', w: 340 }] },
  { key: 'manga', root: '#mangaview', mode: 'manga-mode', center: '#mg-center', flat: ['#mg-main'], panels: [
    { id: 'bar', el: '#mg-bar', zone: 'top', allow: ALL, kind: 'bar', name: 'Manga bar' }, { id: 'l', el: '#mg-pages', zone: 'left', allow: ['left', 'right'], kind: 'side', name: 'Pages', w: 150 },
    { id: 'r', el: '#mg-side', zone: 'right', allow: ['left', 'right'], kind: 'side', name: 'Selected', w: 270 }] },
  { key: 'pixels', root: '#pixview', mode: 'pixels-mode', center: '#px-center', flat: ['#px-main'], panels: [
    { id: 'bar', el: '#px-bar', zone: 'top', allow: ALL, kind: 'bar', name: 'Pixels bar' }, { id: 'l', el: '#px-tools', zone: 'left', allow: ['left', 'right'], kind: 'side', name: 'Tools', w: 62 },
    { id: 'r', el: '#px-side', zone: 'right', allow: ['left', 'right'], kind: 'side', name: 'Properties', w: 250 },
    { id: 'frames', el: '#px-frames', zone: 'bottom', allow: ['top', 'bottom'], kind: 'tl', name: 'Frames' }] },
  { key: 'tiles', root: '#tilesview', mode: 'tiles-mode', center: '#tl-center', flat: ['#tl-main'], panels: [
    { id: 'bar', el: '#tl-bar', zone: 'top', allow: ALL, kind: 'bar', name: 'Tiles bar' }, { id: 'l', el: '#tl-set', zone: 'left', allow: ['left', 'right'], kind: 'side', name: 'Tileset', w: 230 },
    { id: 'r', el: '#tl-side', zone: 'right', allow: ['left', 'right'], kind: 'side', name: 'Properties', w: 250 }] },
  { key: 'music', root: '#musicview', mode: 'music-mode', center: '#mu-center', flat: ['#mu-main'], panels: [
    { id: 'bar', el: '#mu-bar', zone: 'top', allow: ALL, kind: 'bar', name: 'Music bar' }, { id: 'l', el: '#mu-order-box', zone: 'left', allow: ['left', 'right'], kind: 'side', name: 'Order', w: 200 },
    { id: 'r', el: '#mu-side', zone: 'right', allow: ['left', 'right'], kind: 'side', name: 'Instrument', w: 290 },
    { id: 'kb', el: '#mu-kb', zone: 'bottom', allow: ['top', 'bottom'], kind: 'bar', name: 'Piano' }] },
  { key: 'games', root: '#gamesview', mode: 'games-mode', center: '#gm-center', flat: ['#gm-main'], panels: [
    { id: 'bar', el: '#gm-bar', zone: 'top', allow: ALL, kind: 'bar', name: 'Games bar' }, { id: 'l', el: '#gm-assets', zone: 'left', allow: ['left', 'right'], kind: 'side', name: 'Assets', w: 240 },
    { id: 'r', el: '#gm-side', zone: 'right', allow: ['left', 'right'], kind: 'side', name: 'Properties', w: 260 }] },
  { key: 'vn', root: '#vnview', mode: 'vn-mode', center: '#vn-center', flat: ['#vn-main'], panels: [
    { id: 'bar', el: '#vn-bar', zone: 'top', allow: ALL, kind: 'bar', name: 'Story bar' }, { id: 'l', el: '#vn-left', zone: 'left', allow: ['left', 'right'], kind: 'side', name: 'Scenes and pictures', w: 290 },
    { id: 'r', el: '#vn-right', zone: 'right', allow: ['left', 'right'], kind: 'side', name: 'Preview', w: 340 }] },
  { key: 'cad', root: '#cadview', mode: 'cad-mode', center: '#cad-stage', flat: ['#cad-main'], panels: [
    { id: 'bar', el: '#cad-bar', zone: 'top', allow: ALL, kind: 'bar', name: 'CAD bar' }, { id: 'l', el: '#cad-list', zone: 'left', allow: ['left', 'right'], kind: 'side', name: 'Objects', w: 230 },
    { id: 'r', el: '#cad-props', zone: 'right', allow: ['left', 'right'], kind: 'side', name: 'Properties', w: 260 },
    { id: 'foot', el: '#cad-foot', zone: 'bottom', allow: ALL, kind: 'bar', name: 'Status' }] },
  { key: 'house', root: '#houseview', mode: 'house-mode', center: '#hs-stage', flat: ['#hs-main'], panels: [
    { id: 'bar', el: '#hs-bar', zone: 'top', allow: ALL, kind: 'bar', name: 'House bar' }, { id: 'l', el: '#hs-tools', zone: 'left', allow: ['left', 'right'], kind: 'side', name: 'Tools', w: 200 },
    { id: 'r', el: '#hs-props', zone: 'right', allow: ['left', 'right'], kind: 'side', name: 'Properties', w: 250 },
    { id: 'foot', el: '#hs-foot', zone: 'bottom', allow: ALL, kind: 'bar', name: 'Status' }] },
  { key: 'write', root: '#writeview', mode: 'write-mode', center: '#wr-scroll', flat: ['#wr-main'], group: { host: '#writeview', members: ['#wr-bar', '#wr-tools'], id: 'wr-topgroup' }, panels: [
    { id: 'top', el: '#wr-topgroup', zone: 'top', allow: ALL, kind: 'group', name: 'Menus' },
    { id: 'out', el: '#wr-outline', zone: 'left', allow: ['left', 'right'], kind: 'side', name: 'Outline', w: 230 }, { id: 'stat', el: '#wr-status', zone: 'bottom', allow: ALL, kind: 'bar', name: 'Word count' }] },
  { key: 'avatar', root: '#avatarview', mode: 'avatar-mode', center: '#av-stage', flat: ['#av-main'], panels: [
    { id: 'bar', el: '#av-bar', zone: 'top', allow: ALL, kind: 'bar', name: 'Avatar bar' }, { id: 'side', el: '#av-side', zone: 'right', allow: ['left', 'right'], kind: 'side', name: 'Pose', w: 330 },
    { id: 'foot', el: '#av-foot', zone: 'bottom', allow: ALL, kind: 'bar', name: 'Message line' }] },
  { key: 'vtuber', root: '#vtview', mode: 'vtuber-mode', center: '#vt-stage', flat: [], group: { host: '#vtview', members: ['#vt-rail', '#vt-panel'], id: 'vt-leftgroup' }, panels: [
    { id: 'tabs', el: '#vt-leftgroup', zone: 'left', allow: ['left', 'right'], kind: 'group', name: 'Menu and settings', w: 436 }, { id: 'msg', el: '#vt-msg', zone: 'bottom', allow: ALL, kind: 'bar', name: 'Message line' }] },
  { key: 'vtrim', root: '#vtrimview', mode: 'vtrim-mode', center: '#vtr-stage', flat: ['#vt-main'], pad: true, group: { host: '#vt-main', keep: '#vtr-stage', id: 'vt-ctlgroup' }, panels: [
    { id: 'bar', el: '#vt-bar', zone: 'top', allow: ALL, kind: 'bar', name: 'Open bar' }, { id: 'ctl', el: '#vt-ctlgroup', zone: 'bottom', allow: ALL, kind: 'group', name: 'Clip controls', w: 340 },
    { id: 'foot', el: '#vtr-foot', zone: 'bottom2', allow: ALL, kind: 'bar', name: 'Trim and progress' }] },
  { key: 'atrim', root: '#atrimview', mode: 'atrim-mode', center: '#at-wave', flat: ['#at-main'], pad: true, group: { host: '#at-main', keep: '#at-wave', id: 'at-ctlgroup' }, panels: [
    { id: 'bar', el: '#at-bar', zone: 'top', allow: ALL, kind: 'bar', name: 'Open bar' }, { id: 'ctl', el: '#at-ctlgroup', zone: 'bottom', allow: ALL, kind: 'group', name: 'Clip controls', w: 340 },
    { id: 'foot', el: '#at-foot', zone: 'bottom2', allow: ALL, kind: 'bar', name: 'Save bar' }] },
];
const KEY = k => 'sma-md-' + k;
const wide = () => window.innerWidth > 820;
const ready = [];
for (const V of VIEWS) {
  V.rootEl = $(V.root); if (!V.rootEl) continue;
  if (V.group && V.group.members) { const ms = V.group.members.map(x => $(x)); if (ms.some(x => !x) || $('#' + V.group.id)) continue; const g = document.createElement('div'); g.id = V.group.id; g.className = 'md-group'; ms[0].before(g); ms.forEach(c => g.append(c)); }
  else if (V.group) { const host = $(V.group.host), keep = $(V.group.keep); if (!host || !keep || $('#' + V.group.id)) continue; const g = document.createElement('div'); g.id = V.group.id; g.className = 'md-group';
    [...host.children].filter(c => c !== keep).forEach(c => g.append(c)); host.append(g); }
  const q = sel => V.rootEl.querySelector(sel); // look inside this app only (two apps share the id cv-foot)
  V.P = V.panels.map(p => ({ ...p, node: q(p.el) })).filter(p => p.node); if (V.P.length !== V.panels.length || !q(V.center)) continue;
  V.centerEl = q(V.center); V.bannerEl = V.banner && q(V.banner);
  ready.push(V);
}
// each panel sits in a zone; the bottom has two slots (bottom = next to the picture, bottom2 = the very bottom) so two panels can share it
function load(V) { const d = {}; V.P.forEach(p => { d[p.id] = p.zone; }); try { const j = JSON.parse(localStorage.getItem(KEY(V.key)) || 'null'); if (j && j.z && V.P.every(p => typeof j.z[p.id] === 'string')) { const ok = V.P.every(p => (p.allow.includes(j.z[p.id]) || j.z[p.id] === 'bottom2' && p.allow.includes('bottom'))); if (ok && new Set(V.P.map(p => j.z[p.id])).size === V.P.length) { V.z = j.z; V.size = j.size || {}; return; } } } catch (e) { /* default */ } V.z = d; V.size = {}; }
const save = V => { try { localStorage.setItem(KEY(V.key), JSON.stringify({ z: V.z, size: V.size })); } catch (e) { /* not remembered */ } };
const baseZone = z => z === 'bottom2' ? 'bottom' : z;
ready.forEach(V => {
  load(V);
  V.P.forEach(p => { p.edge = document.createElement('div'); p.edge.className = 'md-edge'; p.edge.title = 'Pull this arrow tab like a drawer to stretch the panel. Double-click to put its size back.'; p.grip = document.createElement('div'); p.grip.className = 'md-grip'; p.grip.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M23 5.5V20c0 2.2-1.8 4-4 4h-7.3c-1.08 0-2.1-.43-2.85-1.19L1 14.83s1.26-1.23 1.3-1.25c.22-.19.49-.29.79-.29.22 0 .42.06.6.16.04.01 4.31 2.46 4.31 2.46V4c0-.83.67-1.5 1.5-1.5S11 3.17 11 4v7h1V1.5c0-.83.67-1.5 1.5-1.5S15 .67 15 1.5V11h1V2.5c0-.83.67-1.5 1.5-1.5S19 1.67 19 2.5V11h1V5.5c0-.83.67-1.5 1.5-1.5s1.5.67 1.5 1.5z"/></svg>'; p.grip.title = 'Hold this hand tab and drag: the panel pops out. Let go over another panel to swap places. Right-click for more.';
    p.node.after(p.edge, p.grip); p.node.classList.add('md-p'); p.node.dataset.kind = p.kind; });
  V.centerEl.classList.add('md-c'); if (V.pad) V.rootEl.classList.add('md-pad');
});
const area = (V, z) => { const bz = baseZone(z); return bz === 'top' ? '1/1/2/4' : bz === 'bottom' ? (z === 'bottom2' ? '5/1/6/4' : '4/1/5/4') : bz === 'left' ? '3/1/4/2' : '3/3/4/4'; };
function apply(V) {
  V.P.forEach(p => { const z = V.z[p.id], bz = baseZone(z), v = vert(bz), sz = V.size[p.id] || {}; p.zoneNow = z;
    p.node.dataset.z = bz; p.node.style.gridArea = area(V, z); p.edge.style.gridArea = p.grip.style.gridArea = area(V, z); p.edge.dataset.z = p.grip.dataset.z = bz;
    if (v) { p.node.style.width = (sz.v || p.w || (p.kind === 'bar' ? 220 : p.kind === 'group' ? 340 : 0)) ? (sz.v || p.w || (p.kind === 'bar' ? 220 : 340)) + 'px' : ''; p.node.style.height = ''; }
    else { p.node.style.width = ''; p.node.style.height = sz.h ? sz.h + 'px' : ''; } });
  if (V.bannerEl) V.bannerEl.style.gridArea = '2/1/3/4';
  window.dispatchEvent(new Event('resize'));
}
function sync() { const on = wide(); ready.forEach(V => { const act = on && document.body.classList.contains(V.mode); if (act !== V.rootEl.classList.contains('md-on')) { V.rootEl.classList.toggle('md-on', act); if (act) apply(V); else V.P.forEach(p => { ['width', 'height', 'gridArea'].forEach(k => { p.node.style[k] = ''; }); }); } }); }
new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['class'] }); window.addEventListener('resize', sync);

// ---------- stretching ---------- (same drawer feel as Design: see SMA_DRAWER in designdock.js)
ready.forEach(V => V.P.forEach(p => SMA_DRAWER.bind(p.edge, { node: p.node, zone: () => baseZone(V.z[p.id]), min: v => v ? 150 : 34, max: v => (v ? innerWidth : innerHeight) * 0.6,
  set: n => { if (vert(baseZone(V.z[p.id]))) p.node.style.width = n + 'px'; else p.node.style.height = n + 'px'; },
  done: n => { const v = vert(baseZone(V.z[p.id])); (V.size[p.id] = V.size[p.id] || {})[v ? 'v' : 'h'] = n; save(V); },
  reset: () => { const v = vert(baseZone(V.z[p.id])); if (V.size[p.id]) delete V.size[p.id][v ? 'v' : 'h']; save(V); apply(V); } })));

// ---------- moving and swapping ----------
const drops = document.createElement('div'); drops.id = 'md-drops'; drops.hidden = true; document.body.append(drops);
const zoneAt = (x, y) => { const W = innerWidth, H = innerHeight; if (y < H * 0.2) return 'top'; if (y > H * 0.8) return 'bottom'; if (x < W * 0.22) return 'left'; if (x > W * 0.78) return 'right'; return null; };
const slotsIn = (V, bz) => V.P.filter(q => baseZone(V.z[q.id]) === bz);
function canGo(V, p, bz) { return p.allow.includes(bz); }
function startDrag(V, p, ev0) {
  const from = V.z[p.id], fb = baseZone(from), W = innerWidth, H = innerHeight;
  const strip = z => z === 'top' ? { left: 0, top: 0, right: W, bottom: H * 0.2 } : z === 'bottom' ? { left: 0, top: H * 0.8, right: W, bottom: H } : z === 'left' ? { left: 0, top: H * 0.2, right: W * 0.22, bottom: H * 0.8 } : { left: W * 0.78, top: H * 0.2, right: W, bottom: H * 0.8 };
  const union = z => { const at = slotsIn(V, z).filter(q => q.node !== p.node && q.node.offsetParent !== null); if (!at.length) return null; const rs = at.map(q => q.node.getBoundingClientRect()); const l = Math.min(...rs.map(r => r.left)), t = Math.min(...rs.map(r => r.top)), r2 = Math.max(...rs.map(r => r.right)), b2 = Math.max(...rs.map(r => r.bottom)); return { left: l, top: t, right: r2, bottom: b2 }; };
  const box = q => ({ left: q.left, top: q.top, right: q.right, bottom: q.bottom, width: q.right - q.left, height: q.bottom - q.top });
  const doDrop = z => { const at = slotsIn(V, z); if (z === 'bottom' || !at.length) { // the bottom takes two panels: the new one goes to the free slot (or swaps if both are full)
      const slot = z === 'bottom' ? (at.some(q => V.z[q.id] === 'bottom') ? 'bottom2' : 'bottom') : z, other = at.find(q => V.z[q.id] === slot);
      if (other) { if (canGo(V, other, fb)) { V.z[other.id] = from; V.z[p.id] = slot; } else return; } else V.z[p.id] = slot; }
    else { const q = at[0]; if (!canGo(V, q, fb)) return; V.z[q.id] = from; V.z[p.id] = z; }
    save(V); apply(V); };
  SMA_POP.start({ el: p.node, x: ev0.clientX, y: ev0.clientY, stay: fb, hide: [p.edge, p.grip],
    targets: () => ALL.filter(z => z !== 'bottom2' && z !== fb).map(z => { const at = slotsIn(V, z), ok = canGo(V, p, z), u = union(z);
      return { key: z, ok, rect: box(u || strip(z)), label: !ok ? 'Not here' : at.length ? 'Swap with ' + at.map(q => q.name).join(' / ') : 'Move here' }; })
      .concat([{ key: fb, ok: true, label: '', rect: box(p.node.previousElementSibling.getBoundingClientRect()) }]),
    fallback: (x, y) => { for (const z of ['top', 'bottom', 'left', 'right']) { const q = strip(z); if (x >= q.left && x <= q.right && y >= q.top && y <= q.bottom) return z; } return null; },
    flip: z => [...slotsIn(V, z).map(q => q.node), p.node], drop: doDrop });
}
const INTERACTIVE = 'button,input,select,textarea,label,a,summary,canvas,video,progress,[contenteditable],.md-edge,.md-grip,details,output';
ready.forEach(V => V.P.forEach(p => {
  const arm = (ev, immediate) => { if (ev.button || !V.rootEl.classList.contains('md-on')) return; const x0 = ev.clientX, y0 = ev.clientY; let t = 0;
    const clear = () => { clearTimeout(t); window.removeEventListener('pointermove', check, true); window.removeEventListener('pointerup', clear, true); window.removeEventListener('pointercancel', clear, true); };
    const go = e => { clear(); startDrag(V, p, e); }, check = e => { if (Math.hypot(e.clientX - x0, e.clientY - y0) > (immediate ? 4 : 8)) { if (immediate) go(e); else clear(); } };
    window.addEventListener('pointermove', check, true); window.addEventListener('pointerup', clear, true); window.addEventListener('pointercancel', clear, true); if (!immediate) t = setTimeout(() => go({ clientX: x0, clientY: y0 }), 420); };
  p.grip.addEventListener('pointerdown', ev => { arm(ev, true); ev.preventDefault(); });
  p.node.addEventListener('pointerdown', ev => { if (ev.target.closest(INTERACTIVE) && ev.target !== p.node) return; arm(ev, false); });
  p.grip.addEventListener('contextmenu', ev => { ev.preventDefault(); if (!window.SMA_CTX) return; SMA_CTX.show(ev.clientX, ev.clientY, [
    { label: 'Put every panel back where it started', fn: () => { V.P.forEach(q => { V.z[q.id] = q.zone; }); V.size = {}; save(V); apply(V); } },
    { label: 'Put this panel\'s size back', fn: () => { delete V.size[p.id]; save(V); apply(V); } }, 'sep', ...(window.SMA_PANELCOLOR ? SMA_PANELCOLOR.items(V.key + ':' + p.id) : [])]); });
  if (window.SMA_PANELCOLOR) SMA_PANELCOLOR.register(p.node, V.key + ':' + p.id);
}));
sync();
})();
