// Modular Home screen and top menu bar (desktop). On Home, the sections (profile, quote, search, quick buttons, Recents, Assets) swap places when you
// drag their little handle; the quick buttons swap places with each other and can be pinned anywhere on Home; and the menu bar buttons at the top
// (Home, Design, Video...) can be put in any order. Hold the left mouse button and drag; let go to drop. The quick-button panel has no box around it,
// and pinned buttons float with no card behind them. Everything is remembered on this device. Original code for this project.
(() => {
'use strict';
const $ = s => document.querySelector(s), body = document.body, home = $('#home'), acts = $('.home-actions'), modes = $('.modes');
if (!home || !acts || !modes) return;
const KEY = 'sma-home', wide = () => innerWidth > 820;
const SECT = { profile: ['#h-acct'], quote: ['#h-quote', '#h-by', '#h-qset'], search: ['#h-search'], actions: ['.home-actions'], recents: ['#home > .home-bar:not(#h-abar)', '#h-grid'], assets: ['#h-abar', '#h-acrumbs', '#h-assets'] };
const SNAME = { profile: 'Profile', quote: 'Quote', search: 'Search', actions: 'Quick buttons', recents: 'Recents', assets: 'Assets' }, SDEF = Object.keys(SECT);
let S = { sec: [...SDEF], act: [], pins: [], modes: [] };
try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j) { if (Array.isArray(j.sec) && j.sec.length === SDEF.length && SDEF.every(k => j.sec.includes(k))) S.sec = j.sec; for (const k of ['act', 'modes']) if (Array.isArray(j[k])) S[k] = j[k].filter(x => typeof x === 'string'); if (Array.isArray(j.pins)) S.pins = j.pins.filter(p => p && typeof p.id === 'string' && isFinite(p.x) && isFinite(p.y)); } } catch (e) { /* default */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* not remembered */ } };

// ---------- shared: lift something and carry it ----------
const mark = Object.assign(document.createElement('div'), { id: 'hd-mark', hidden: true }); body.append(mark);
const showMark = r => { mark.hidden = !r; if (!r || r.w <= 4) mark.classList.remove('box'); if (r) Object.assign(mark.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' }); };
function lift(el, ev0, hooks) {
  body.classList.add('hd-drag'); el.classList.add('hd-lifted'); let ghost = null;
  if (hooks.ghost !== false) { ghost = el.cloneNode(true); ghost.removeAttribute('id'); ghost.className = (hooks.ghostClass || '') + ' hd-ghost'; ghost.style.width = el.offsetWidth + 'px'; ghost.style.height = hooks.ghostH || ''; body.append(ghost); }
  const place = e => { if (ghost) { ghost.style.left = e.clientX - 20 + 'px'; ghost.style.top = e.clientY - 14 + 'px'; } hooks.move(e); };
  const off = () => { for (const [n, f] of [['pointermove', place], ['pointerup', up], ['pointercancel', off]]) removeEventListener(n, f, true); removeEventListener('keydown', key, true); if (ghost) ghost.remove(); showMark(null); body.classList.remove('hd-drag'); el.classList.remove('hd-lifted'); };
  const key = e => { if (e.key === 'Escape') off(); };
  const up = e => { place(e); off(); const stop = x => { x.stopPropagation(); x.preventDefault(); }; addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, true), 0); hooks.drop(e); };
  for (const [n, f] of [['pointermove', place], ['pointerup', up], ['pointercancel', off]]) addEventListener(n, f, true); addEventListener('keydown', key, true); place(ev0);
}
function arm(el, ev, hooks, hold) {
  if (ev.button || !wide()) return; const x0 = ev.clientX, y0 = ev.clientY; let t = 0;
  const clear = () => { clearTimeout(t); removeEventListener('pointermove', chk, true); removeEventListener('pointerup', clear, true); removeEventListener('pointercancel', clear, true); };
  const go = e => { clear(); lift(el, e, hooks); }, chk = e => { if (Math.hypot(e.clientX - x0, e.clientY - y0) > 7) go(e); };
  addEventListener('pointermove', chk, true); addEventListener('pointerup', clear, true); addEventListener('pointercancel', clear, true); if (hold) t = setTimeout(() => go({ clientX: x0, clientY: y0 }), 380);
}
// where would something land among a row of items (flowing left to right, wrapping)
function slot(items, x, y) {
  if (!items.length) return null; let best = null, bd = 1e9;
  for (const e of items) { const r = e.getBoundingClientRect(), d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2)); if (d < bd) { bd = d; best = e; } }
  const r = best.getBoundingClientRect(), after = y > r.bottom || (y >= r.top && x > r.left + r.width / 2); return { ref: best, after, mark: { x: after ? r.right + 2 : r.left - 4, y: r.top, w: 3, h: r.height } };
}
const visible = e => e.getClientRects().length > 0 && !e.hidden; // (pinned buttons are fixed, so offsetParent can't be used)

// ---------- sections of Home ----------
const secEls = k => SECT[k].flatMap(s => [...document.querySelectorAll(s)]);
const secRect = k => { let r = null; for (const e of secEls(k)) { if (!e.offsetParent && getComputedStyle(e).position !== 'fixed') continue; const b = e.getBoundingClientRect(); if (!b.width && !b.height) continue; r = r ? { l: Math.min(r.l, b.left), t: Math.min(r.t, b.top), r: Math.max(r.r, b.right), b: Math.max(r.b, b.bottom) } : { l: b.left, t: b.top, r: b.right, b: b.bottom }; } return r; };
function applyOrder() { S.sec.forEach((k, i) => home.style.setProperty('--o-' + k, i)); }
const grips = Object.assign(document.createElement('div'), { id: 'hd-grips' }); home.append(grips);
function layGrips() { if (!body.classList.contains('hd-on')) { grips.textContent = ''; return; } const hr = home.getBoundingClientRect(); grips.textContent = '';
  for (const k of S.sec) { const r = secRect(k); if (!r) continue; const g = document.createElement('div'); g.className = 'hd-sg'; g.title = 'Hold this hand tab and drag: the ' + SNAME[k] + ' section pops out. Let go over another section to swap places. Right-click for more.'; g.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M23 5.5V20c0 2.2-1.8 4-4 4h-7.3c-1.08 0-2.1-.43-2.85-1.19L1 14.83s1.26-1.23 1.3-1.25c.22-.19.49-.29.79-.29.22 0 .42.06.6.16.04.01 4.31 2.46 4.31 2.46V4c0-.83.67-1.5 1.5-1.5S11 3.17 11 4v7h1V1.5c0-.83.67-1.5 1.5-1.5S15 .67 15 1.5V11h1V2.5c0-.83.67-1.5 1.5-1.5S19 1.67 19 2.5V11h1V5.5c0-.83.67-1.5 1.5-1.5s1.5.67 1.5 1.5z"/></svg>'; g.style.top = r.t - hr.top + home.scrollTop + 4 + 'px'; g.dataset.k = k; g.setAttribute('aria-label', 'Move the ' + SNAME[k] + ' section'); grips.append(g); } }
let raf = 0; const relay = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; layGrips(); }); };
new MutationObserver(ms => { if (!ms.every(m => grips.contains(m.target))) relay(); }).observe(home, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'style', 'class'] }); new ResizeObserver(relay).observe(home); addEventListener('resize', relay);
// hold a section's hand tab: the whole section lifts (its own space stays behind as the hole), follows the mouse live, and swaps places with the section you let go over
const flip = (els, before) => { for (const e of els) { const b = before.get(e), a = e.getBoundingClientRect(); if (!b) continue; const dx = b.left - a.left, dy = b.top - a.top; if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
  e.style.transition = 'none'; e.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; e.classList.add('hd-glide');
  requestAnimationFrame(() => requestAnimationFrame(() => { e.style.transition = 'transform .26s cubic-bezier(.2,.8,.2,1)'; e.style.transform = ''; setTimeout(() => { e.style.transition = ''; e.classList.remove('hd-glide'); if (!e.getAttribute('style')) e.removeAttribute('style'); relay(); }, 300); })); } };
grips.addEventListener('pointerdown', ev => { const g = ev.target.closest('.hd-sg'); if (!g || ev.button) return; ev.preventDefault(); const k = g.dataset.k, x0 = ev.clientX, y0 = ev.clientY; let on = false, els = [], lay = null, hint = null, boxes = {}, over = null;
  const secAt = (x, y) => { let best = null, bd = 1e9; for (const o of S.sec) { if (o === k) continue; const r = secRect(o); if (!r || y < r.t - 14 || y > r.b + 14) continue; const d = Math.abs(y - (r.t + r.b) / 2); if (d < bd) { bd = d; best = o; } } return best; };
  const start = () => { on = true; body.classList.add('hd-drag'); els = secEls(k).filter(e => e.getClientRects().length); els.forEach(e => e.classList.add('hd-sec-lifted')); g.classList.add('hd-lifted');
    lay = document.createElement('div'); lay.id = 'pop-targets'; hint = document.createElement('div'); hint.id = 'pop-hint'; hint.textContent = 'Drop it on another section to swap places'; lay.append(hint);
    for (const o of S.sec) { if (o === k) continue; const r = secRect(o); if (!r) continue; const bx = document.createElement('div'); bx.className = 'pop-target'; Object.assign(bx.style, { left: r.l - 8 + 'px', top: r.t - 6 + 'px', width: r.r - r.l + 16 + 'px', height: r.b - r.t + 12 + 'px' }); lay.append(bx); boxes[o] = bx; } body.append(lay); };
  const place = e => { els.forEach(x => { x.style.transform = 'translate(' + (e.clientX - x0) + 'px,' + (e.clientY - y0) + 'px) scale(1.01)'; }); const o = secAt(e.clientX, e.clientY); if (o !== over) { over = o; for (const q in boxes) boxes[q].classList.toggle('on', q === o); hint.textContent = o ? 'Swap with ' + SNAME[o] : 'Drop it on another section to swap places'; hint.classList.toggle('on', !!o); } };
  const mv = e => { if (!on) { if (Math.hypot(e.clientX - x0, e.clientY - y0) < 5) return; start(); } place(e); };
  const end = (e, ok) => { removeEventListener('pointermove', mv, true); removeEventListener('pointerup', upf, true); removeEventListener('pointercancel', cancel, true); removeEventListener('keydown', esc, true); if (!on) return;
    const target = ok ? over : null, moved = target ? [...els, ...secEls(target)] : els, before = new Map(moved.map(x => [x, x.getBoundingClientRect()]));
    lay.remove(); body.classList.remove('hd-drag'); g.classList.remove('hd-lifted'); els.forEach(x => { x.classList.remove('hd-sec-lifted'); x.style.transform = ''; if (!x.getAttribute('style')) x.removeAttribute('style'); });
    if (target) { const i = S.sec.indexOf(k), j = S.sec.indexOf(target); S.sec[i] = target; S.sec[j] = k; save(); applyOrder(); }
    flip(moved, before); relay(); const stop = x => { x.stopPropagation(); x.preventDefault(); }; addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, true), 0); };
  const upf = e => { mv(e); end(e, true); }, cancel = e => end(e, false), esc = e => { if (e.key === 'Escape') end(e, false); };
  addEventListener('pointermove', mv, true); addEventListener('pointerup', upf, true); addEventListener('pointercancel', cancel, true); addEventListener('keydown', esc, true); });
grips.addEventListener('contextmenu', ev => { ev.preventDefault(); if (!window.SMA_CTX) return; SMA_CTX.show(ev.clientX, ev.clientY, [{ label: 'Put the Home sections back in the usual order', fn: () => { S.sec = [...SDEF]; save(); applyOrder(); relay(); } }]); });
function secTarget(k, y) { const rest = S.sec.filter(x => x !== k).map(x => ({ k: x, r: secRect(x) })).filter(x => x.r); if (!rest.length) return null; let at = 0; for (const x of rest) if (y > (x.r.t + x.r.b) / 2) at++;
  const hr = home.getBoundingClientRect(), prev = rest[at - 1], next = rest[at], yy = prev && next ? (prev.r.b + next.r.t) / 2 : prev ? prev.r.b + 4 : next.r.t - 4;
  const realAt = S.sec.filter(x => x !== k).indexOf((next || { k: null }).k); return { at: next ? S.sec.filter(x => x !== k).indexOf(next.k) : S.sec.length - 1, mark: { x: hr.left + 24, y: yy - 2, w: hr.width - 48, h: 4 } }; }

// ---------- quick buttons: swap places, pin anywhere ----------
const pinLayer = Object.assign(document.createElement('div'), { id: 'hd-pins' }); body.append(pinLayer);
const DEFACT = ['h-new', 'h-newvideo', 'h-hidden', 'h-open', 'h-convert', 'h-vconvert', 'h-atrim', 'h-vtrim', 'h-live', 'h-fontmaker', 'h-tstyle', 'h-steam', 'h-antisocial', 'h-prof-import', 'h-prof-export', 'h-shot', 'h-textgrab', 'h-tgqueue', 'h-folder']; // the starting order; newer buttons follow
const btns = () => [...acts.children].filter(e => e.tagName === 'BUTTON');
function applyActs() { const at = id => { const i = S.act.indexOf(id); return i < 0 ? 1000 : i; }; btns().forEach((b, i) => { b.style.order = String(at(b.id) + (at(b.id) === 1000 ? i : 0)); }); }
new MutationObserver(applyActs).observe(acts, { childList: true });
const clampPin = (x, y, w, h) => [Math.max(4, Math.min(innerWidth - w - 4, x)), Math.max(48, Math.min(innerHeight - h - 4, y))];
// the invisible panel: pinned buttons click next to and in line with each other (hold Alt to place one freely)
const GAP = 8, NEAR = 16;
function snapPin(b, l, t, free) { const w = b.offsetWidth || 120, h = b.offsetHeight || 40; if (free) return [l, t]; let best = null, bd = 1e9;
  for (const o of [...pinLayer.children]) { if (o === b || !visible(o)) continue; const r = o.getBoundingClientRect();
    const cands = [[r.right + GAP, r.top], [r.left - GAP - w, r.top], [r.left, r.bottom + GAP], [r.left, r.top - GAP - h], [r.right + GAP, r.top + (r.height - h) / 2], [r.left - GAP - w, r.top + (r.height - h) / 2], [r.left + (r.width - w) / 2, r.bottom + GAP], [r.left + (r.width - w) / 2, r.top - GAP - h]];
    for (const [cx, cy] of cands) { const d = Math.hypot(cx - l, cy - t); if (d < NEAR * 2 && d < bd) { bd = d; best = [cx, cy]; } } }
  return best || [l, t]; }
const pinSpot = (b, x, y, free) => { const w = b.offsetWidth || 120, h = b.offsetHeight || 40; const [sl, st] = snapPin(b, x - w / 2, y - h / 2, free); return clampPin(sl, st, w, h); };
function pin(b, x, y, free) { const [cx, cy] = pinSpot(b, x, y, free); b.style.order = ''; b.classList.add('hd-pinned'); b.style.left = cx + 'px'; b.style.top = cy + 'px'; pinLayer.append(b); S.pins = S.pins.filter(p => p.id !== b.id).concat({ id: b.id, x: cx, y: cy }); }
function dock(b, x, y) { S.pins = S.pins.filter(p => p.id !== b.id); b.classList.remove('hd-pinned'); b.style.left = b.style.top = ''; acts.append(b);
  const sl = slot(btns().filter(e => e !== b && visible(e)), x, y), ids = btns().filter(e => e !== b).sort((p, q) => p.style.order - q.style.order).map(e => e.id); const at = sl ? ids.indexOf(sl.ref.id) + (sl.after ? 1 : 0) : ids.length; ids.splice(at, 0, b.id); S.act = ids; applyActs(); }
const overActs = (x, y) => { const r = acts.getBoundingClientRect(); return x >= r.left - 10 && x <= r.right + 10 && y >= r.top - 14 && y <= r.bottom + 14; };
function actHooks(b) { return { ghostClass: 'hd-ghostbtn', move: e => { if (overActs(e.clientX, e.clientY)) { const sl = slot(btns().filter(x => x !== b && visible(x)), e.clientX, e.clientY); showMark(sl && sl.mark); } else { const [px, py] = pinSpot(b, e.clientX, e.clientY, e.altKey); mark.classList.add('box'); showMark({ x: px, y: py, w: b.offsetWidth || 120, h: b.offsetHeight || 40 }); } },
  drop: e => { const pinned = b.classList.contains('hd-pinned'); if (overActs(e.clientX, e.clientY)) { dock(b, e.clientX, e.clientY); } else pin(b, e.clientX, e.clientY, e.altKey); save(); applyActs(); } }; }
acts.addEventListener('pointerdown', ev => { const b = ev.target.closest('button'); if (b && b.parentElement === acts) arm(b, ev, actHooks(b), true); });
pinLayer.addEventListener('pointerdown', ev => { const b = ev.target.closest('button'); if (b) arm(b, ev, actHooks(b), true); });
pinLayer.addEventListener('contextmenu', ev => { const b = ev.target.closest('button'); if (!b || !window.SMA_CTX) return; ev.preventDefault(); SMA_CTX.show(ev.clientX, ev.clientY, [{ label: 'Put this button back in the quick buttons', fn: () => { dock(b, 0, 1e5); save(); } }, { label: 'Put every button back', fn: unpinAll }]); });
function unpinAll() { [...pinLayer.children].forEach(b => { b.classList.remove('hd-pinned'); b.style.left = b.style.top = ''; acts.append(b); }); S.pins = []; save(); applyActs(); }
function placePins() { const byId = {}; btns().forEach(b => { byId[b.id] = b; }); for (const p of S.pins) { const b = byId[p.id]; if (!b) continue; b.classList.add('hd-pinned'); b.style.order = ''; b.style.left = p.x + 'px'; b.style.top = p.y + 'px'; pinLayer.append(b); } }
function liftPinsOff() { [...pinLayer.children].forEach(b => { b.classList.remove('hd-pinned'); b.style.left = b.style.top = ''; acts.append(b); }); applyActs(); } // phone: back in the row, saved spots kept
addEventListener('resize', () => { if (!body.classList.contains('hd-on')) return; [...pinLayer.children].forEach(b => { const [x, y] = clampPin(parseFloat(b.style.left) || 0, parseFloat(b.style.top) || 0, b.offsetWidth, b.offsetHeight); b.style.left = x + 'px'; b.style.top = y + 'px'; }); });

// ---------- the menu bar at the top ----------
const mbtn = () => [...modes.children].filter(e => e.tagName === 'BUTTON');
function applyModes() { const at = id => { const i = S.modes.indexOf(id); return i < 0 ? 1000 : i; }; mbtn().forEach((b, i) => { b.style.order = String(at(b.id) + (at(b.id) === 1000 ? i : 0)); }); }
const sortedModes = skip => mbtn().filter(e => e !== skip && visible(e)).sort((a, b) => a.style.order - b.style.order);
function modeHooks(b) { return { ghostClass: 'hd-ghostbtn', move: e => { const sl = slot(sortedModes(b), e.clientX, e.clientY); showMark(sl && sl.mark); },
  drop: e => { const sl = slot(sortedModes(b), e.clientX, e.clientY); if (!sl) return; const ids = mbtn().filter(x => x !== b).sort((p, q) => p.style.order - q.style.order).map(x => x.id); ids.splice(ids.indexOf(sl.ref.id) + (sl.after ? 1 : 0), 0, b.id); S.modes = ids; save(); applyModes(); } }; }
modes.addEventListener('pointerdown', ev => { const b = ev.target.closest('button'); if (b && b.parentElement === modes) arm(b, ev, modeHooks(b), true); });
new MutationObserver(applyModes).observe(modes, { childList: true, attributes: true, attributeFilter: ['hidden'], subtree: true });
modes.addEventListener('contextmenu', ev => { if (!window.SMA_CTX || !body.classList.contains('hd-on')) return; ev.preventDefault(); SMA_CTX.show(ev.clientX, ev.clientY, [{ label: 'Put the menu buttons back in the usual order', fn: () => { S.modes = []; save(); applyModes(); } }]); });

// ---------- on / off ----------
// the menu bar order applies everywhere on a computer; the sections and pins only while Home is showing
let pinsOn = false;
function sync() { const on = wide() && body.classList.contains('home-mode'); body.classList.toggle('hd-on', on); body.classList.toggle('hd-wide', wide());
  if (on && !pinsOn) { pinsOn = true; placePins(); } else if (!on && pinsOn && !wide()) { pinsOn = false; liftPinsOff(); }
  relay(); }
new MutationObserver(sync).observe(body, { attributes: true, attributeFilter: ['class'] }); addEventListener('resize', sync);
window.SMA_HOMEDOCK = { reset() { S = { sec: [...SDEF], act: [...DEFACT], pins: [], modes: [] }; save(); unpinAll(); applyOrder(); applyModes(); applyActs(); relay(); } };
applyOrder(); applyActs(); applyModes(); sync();
})();
