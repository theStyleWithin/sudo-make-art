// Drag-to-resize walls for the side panels in Design and Video. Each panel gets a thin handle on its inner wall with a small round
// grip (a circle with a two-way arrow): hold the left mouse button (or a finger) on it and drag to make the panel wider or narrower.
// Double-click the handle to put the width back. Widths are remembered on this device.
(() => {
'use strict';
const PANELS = [
  { id: 'sources', side: 'left', def: 220 }, { id: 'props', side: 'right', def: 250 },
  { id: 'v-bin', side: 'left', def: 200 }, { id: 'v-props', side: 'right', def: 250 },
];
const MIN = 150, key = id => 'sma-panel-w-' + id;
const get = id => { try { const v = Number(localStorage.getItem(key(id))); return v >= MIN && v <= 900 ? v : 0; } catch (e) { return 0; } };
const put = (id, w) => { try { if (w) localStorage.setItem(key(id), String(Math.round(w))); else localStorage.removeItem(key(id)); } catch (e) { /* not remembered */ } };
for (const p of PANELS) {
  const el = document.getElementById(p.id); if (!el) continue;
  const bar = document.createElement('div'); bar.className = 'rsz'; bar.setAttribute('role', 'separator'); bar.setAttribute('aria-orientation', 'vertical'); bar.tabIndex = 0;
  bar.title = 'Hold and drag to make this panel wider or narrower. Double-click to reset.';
  const grip = document.createElement('i'); grip.textContent = '↔'; bar.append(grip);
  p.side === 'left' ? el.after(bar) : el.before(bar);
  const apply = w => { if (w) el.style.width = w + 'px'; else el.style.removeProperty('width'); };
  apply(get(p.id));
  // the most the panel may take: leave room for the working area in the middle
  const max = () => Math.max(MIN, Math.min(900, window.innerWidth - 360 - (p.side === 'left' ? (document.getElementById('props') || {}).offsetWidth || 0 : (document.getElementById('sources') || {}).offsetWidth || 0)));
  const show = () => { bar.hidden = getComputedStyle(el).display === 'none'; };
  new MutationObserver(show).observe(el, { attributes: true, attributeFilter: ['hidden', 'style', 'class'] });
  window.addEventListener('resize', show); document.body && new MutationObserver(show).observe(document.body, { attributes: true, attributeFilter: ['class'] }); show();
  let drag = null;
  bar.addEventListener('pointerdown', ev => { if (ev.button) return; drag = { x: ev.clientX, w: el.getBoundingClientRect().width }; bar.setPointerCapture(ev.pointerId); bar.classList.add('on'); document.body.classList.add('rsz-drag'); ev.preventDefault(); });
  bar.addEventListener('pointermove', ev => { if (!drag) return; const dx = ev.clientX - drag.x, w = Math.max(MIN, Math.min(max(), drag.w + (p.side === 'left' ? dx : -dx))); apply(w); });
  const end = ev => { if (!drag) return; drag = null; bar.classList.remove('on'); document.body.classList.remove('rsz-drag'); put(p.id, el.getBoundingClientRect().width); try { bar.releasePointerCapture(ev.pointerId); } catch (e) { /* already released */ } window.dispatchEvent(new Event('resize')); };
  bar.addEventListener('pointerup', end); bar.addEventListener('pointercancel', end);
  bar.addEventListener('dblclick', () => { apply(0); put(p.id, 0); window.dispatchEvent(new Event('resize')); });
  bar.addEventListener('keydown', ev => { if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return; const d = (ev.key === 'ArrowRight' ? 1 : -1) * (p.side === 'left' ? 1 : -1) * 20, w = Math.max(MIN, Math.min(max(), el.getBoundingClientRect().width + d)); apply(w); put(p.id, w); ev.preventDefault(); });
}
})();
