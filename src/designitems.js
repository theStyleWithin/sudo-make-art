// Design mode: the buttons inside the panels are movable too. Drag a tool button to a new spot in the Tools panel, and drag the bottom pieces
// (the page buttons, the status text and the zoom buttons) between the two bottom rows. Hold and drag (or press and hold a moment), a line shows
// where it will land, let go to drop. The order is remembered on this device. Original code for this project.
(() => {
'use strict';
const $ = s => document.querySelector(s), KEY = 'sma-dd-items';
const dockP = $('#dd-pages'), tools = $('#tools'), pages = $('#pages'), footer = $('footer'), status = $('#status');
if (!dockP || !tools || !pages || !footer || !status) return;
// ---- bottom: two rows of movable pieces ----
const rowA = document.createElement('div'); rowA.className = 'dd-row'; rowA.dataset.row = 'A'; pages.before(rowA); rowA.append(pages);
footer.classList.add('dd-row'); footer.dataset.row = 'B'; footer.querySelector('.sp')?.remove();
const zoom = document.createElement('span'); zoom.id = 'zoomgrp'; zoom.className = 'dd-zoom'; [...footer.children].filter(e => /^zoom|^fit$/.test(e.id)).forEach(e => zoom.append(e)); footer.append(zoom);
const CHIP = { pages: { el: pages, name: 'Page buttons' }, status: { el: status, name: 'Status' }, zoom: { el: zoom, name: 'Zoom' } };
for (const k in CHIP) { CHIP[k].el.classList.add('dd-chip'); CHIP[k].el.dataset.chip = k; }
const DEFROWS = { A: ['pages'], B: ['status', 'zoom'] };
let S = { tools: [], rows: DEFROWS };
try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j) { if (Array.isArray(j.tools)) S.tools = j.tools.filter(x => typeof x === 'string'); const r = j.rows; if (r && Array.isArray(r.A) && Array.isArray(r.B) && [...r.A, ...r.B].sort().join() === 'pages,status,zoom') S.rows = { A: r.A, B: r.B }; } } catch (e) { /* default */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* not remembered */ } };
const row = r => r === 'A' ? rowA : footer;
const toolKey = b => b.dataset.add ? 'add:' + b.dataset.add : b.id || (b.dataset.panel ? 'panel:' + b.dataset.panel : b.dataset.tool ? 'tool:' + b.dataset.tool : 'txt:' + (b.querySelector('small')?.textContent || b.textContent).trim());
const toolBtns = () => [...tools.children].filter(b => b.tagName === 'BUTTON');
function applyTools() { const bs = toolBtns(), at = k => { const i = S.tools.indexOf(k); return i < 0 ? 1000 : i; };
  bs.forEach((b, i) => { b.style.order = String(at(toolKey(b)) + (at(toolKey(b)) === 1000 ? i : 0)); }); }
function applyRows() { for (const r of ['A', 'B']) for (const k of S.rows[r]) row(r).append(CHIP[k].el); }
const DEFTOOLS = ['add:text', 'tool-tstyle', 'tool:pen', 'add:line', 'tool:shapes', 'tool:notes', 'tool:tables', 'tool:sign', 'tool:frames', 'tool:forms', 'tool-ai', 'panel:sources']; // the starting order; any newer button follows these
applyTools(); applyRows();
new MutationObserver(applyTools).observe(tools, { childList: true });
const reset = () => { S = { tools: [...DEFTOOLS], rows: { A: [...DEFROWS.A], B: [...DEFROWS.B] } }; S.tools = [...DEFTOOLS]; save(); applyTools(); applyRows(); };
function dockTool(el, x, y) { const t = spot(tools, el, x, y), keys = items(tools, el).map(toolKey), at = t.ref ? keys.indexOf(toolKey(t.ref)) + (t.after ? 1 : 0) : keys.length;
  tools.append(el); keys.splice(at, 0, toolKey(el)); S.tools = keys; applyTools(); save(); }
const overTools = (x, y) => { const r = tools.getBoundingClientRect(); return tools.offsetParent !== null && x >= r.left && x <= r.right && y >= r.top - 6 && y <= r.bottom + 6; };
window.SMA_DDITEMS = { reset: () => { window.SMA_DDFLOAT && SMA_DDFLOAT.reset(); reset(); }, toolKey, dockTool, overTools, dockSpot: (el, x, y) => spot(tools, el, x, y) };

// ---- dragging ----
const marker = document.createElement('div'); marker.id = 'dd-mark'; marker.hidden = true; document.body.append(marker);
let ghost = null;
const items = (cont, skip) => [...cont.children].filter(e => e !== skip && e.offsetParent !== null && (cont === tools ? e.tagName === 'BUTTON' : e.classList.contains('dd-chip')));
function spot(cont, skip, x, y) { // where in this container would the item land
  const list = items(cont, skip), cr = cont.getBoundingClientRect(); if (!list.length) return { ref: null, after: false, x: cr.left + 8, y: cr.top + 4, h: Math.max(20, cr.height - 8), w: 3 };
  let best = null, bd = 1e9; for (const e of list) { const r = e.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, d = Math.hypot(x - cx, y - cy); if (d < bd) { bd = d; best = e; } }
  const r = best.getBoundingClientRect(), stacked = cont === tools && cont.clientWidth < r.width * 2 + 16;
  const after = stacked ? y > r.top + r.height / 2 : (y > r.bottom || (y >= r.top && x > r.left + r.width / 2));
  return stacked ? { ref: best, after, x: r.left, y: after ? r.bottom + 2 : r.top - 2, w: r.width, h: 3 } : { ref: best, after, x: after ? r.right + 2 : r.left - 3, y: r.top, w: 3, h: r.height };
}
function begin(el, ev0, cont, isChip) {
  document.body.classList.add('dd-itemdrag'); el.classList.add('dd-lifted');
  ghost = isChip ? Object.assign(document.createElement('div'), { className: 'dd-ghost dd-ghostpill', textContent: CHIP[el.dataset.chip].name }) : el.cloneNode(true); if (!isChip) { ghost.classList.add('dd-ghost'); ghost.removeAttribute('id'); ghost.style.order = '0'; ghost.style.width = el.offsetWidth + 'px'; }
  document.body.append(ghost); let cur = null;
  const place = ev => { ghost.style.left = ev.clientX - 20 + 'px'; ghost.style.top = ev.clientY - 14 + 'px';
    const conts = isChip ? [rowA, footer] : [tools]; let c = null; for (const k of conts) { const r = k.getBoundingClientRect(); if (ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top - 6 && ev.clientY <= r.bottom + 6) c = k; }
    if (!c && isChip) { let bd = 1e9; for (const k of conts) { const r = k.getBoundingClientRect(), d = Math.abs(ev.clientY - (r.top + r.height / 2)); if (d < bd) { bd = d; c = k; } } }
    cur = c && { c, ...spot(c, el, ev.clientX, ev.clientY) }; marker.hidden = !cur; if (!isChip && window.SMA_DDFLOAT) { if (cur) SMA_DDFLOAT.clear(); else SMA_DDFLOAT.preview(el, ev.clientX, ev.clientY, ev.altKey); }
    if (cur) Object.assign(marker.style, { left: cur.x + 'px', top: cur.y + 'px', width: cur.w + 'px', height: cur.h + 'px' }); };
  const off = () => { for (const [t, f] of [['pointermove', mv], ['pointerup', up], ['pointercancel', cancel]]) window.removeEventListener(t, f, true); window.removeEventListener('keydown', key, true);
    ghost.remove(); ghost = null; marker.hidden = true; window.SMA_DDFLOAT && SMA_DDFLOAT.clear(); document.body.classList.remove('dd-itemdrag'); el.classList.remove('dd-lifted'); };
  const mv = ev => place(ev), cancel = () => off(), key = ev => { if (ev.key === 'Escape') off(); };
  const up = ev => { place(ev); const t = cur; off(); window.SMA_DDFLOAT && SMA_DDFLOAT.clear(); const stop = e => { e.stopPropagation(); e.preventDefault(); }; window.addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => window.removeEventListener('click', stop, true), 0);
    if (!t) { if (!isChip && window.SMA_DDFLOAT) SMA_DDFLOAT.drop(el, ev.clientX, ev.clientY, ev.altKey); return; }
    if (isChip) { t.ref ? (t.after ? t.ref.after(el) : t.ref.before(el)) : t.c.append(el); S.rows = { A: items(rowA).map(e => e.dataset.chip), B: items(footer).map(e => e.dataset.chip) }; }
    else { const keys = items(tools, el).map(toolKey), at = t.ref ? keys.indexOf(toolKey(t.ref)) + (t.after ? 1 : 0) : keys.length; keys.splice(at, 0, toolKey(el)); S.tools = keys; applyTools(); }
    save(); window.dispatchEvent(new Event('resize')); };
  for (const [t, f] of [['pointermove', mv], ['pointerup', up], ['pointercancel', cancel]]) window.addEventListener(t, f, true); window.addEventListener('keydown', key, true); place(ev0);
}
function arm(el, cont, isChip, ev, hold) {
  if (ev.button || !document.body.classList.contains('dd-on') || ev.target.closest('input,select,textarea,[contenteditable]')) return; if (isChip) ev.stopPropagation();
  const x0 = ev.clientX, y0 = ev.clientY; let t = 0;
  const clear = () => { clearTimeout(t); window.removeEventListener('pointermove', chk, true); window.removeEventListener('pointerup', clear, true); window.removeEventListener('pointercancel', clear, true); };
  const go = e => { clear(); begin(el, e, cont, isChip); };
  const chk = e => { if (Math.hypot(e.clientX - x0, e.clientY - y0) > 7) go(e); };
  window.addEventListener('pointermove', chk, true); window.addEventListener('pointerup', clear, true); window.addEventListener('pointercancel', clear, true);
  if (hold) t = setTimeout(() => go({ clientX: x0, clientY: y0 }), 380);
}
tools.addEventListener('pointerdown', ev => { const b = ev.target.closest('button'); if (b && b.parentElement === tools) arm(b, tools, false, ev, true); });
for (const k in CHIP) CHIP[k].el.addEventListener('pointerdown', ev => { if (ev.target.closest('.batchname,input')) return; arm(CHIP[k].el, null, true, ev, true); });
})();
