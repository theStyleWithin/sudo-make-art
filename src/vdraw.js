// Draw on video: the whole Design toolset (pens, shapes, text, styles, tables, signatures, frames, forms, AI, sources) on a see-through page the
// size of the video, with the current frame shown behind it. "Use it" turns the drawing into a see-through PNG that goes on top of the stream
// (Sudo Make Live) or onto the timeline (Sudo Make Video). The frame behind is only a guide and is never part of the drawing. Original code.
(function () {
'use strict';
let cur = null;
const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
function clean(back, keep) { if (!cur) return; const c = cur; cur = null; const AT = window.SMA_ARTTOOLS; if (AT) { try { AT.setTool(null); AT.closeFly(); } catch (e) { /* the pen panel is just closed */ } } clearTimeout(c.timer); c.bar.remove(); document.body.classList.remove('vdraw-on'); window.SMA.vdraw.setBackdrop(null); document.removeEventListener('sma-mode', c.onMode); document.removeEventListener('sma-edit', c.sched); document.removeEventListener('pointerup', c.sched, true);
  if (!keep && c.o.live && c.touched) { try { c.o.live.revert(); } catch (e) { /* the stream keeps going either way */ } } // cancelled: the stream goes back to how it was
  if (back && window.SMA.setMode) window.SMA.setMode(c.o.back); }
// o.live (only while streaming or recording): { update(blob, json), revert() } shows the drawing on the stream while it is being drawn
// o: { w, h, frame (canvas, the picture behind), design (saved JSON to keep editing), back ('live' | 'video'), doneLabel, hint, onDone(blob, designJson) }
async function open(o) {
  if (!window.SMA || !window.SMA.vdraw) throw new Error('The drawing tools are not ready yet.');
  if (cur) clean(false);
  const D = window.SMA.vdraw, w = Math.max(16, Math.round(o.w)), h = Math.max(16, Math.round(o.h));
  let d = null; if (o.design) { try { d = JSON.parse(o.design); } catch (e) { d = null; } }
  D.begin(d && d.w === w && d.h === h ? d : { w, h, name: 'Drawing over video', pages: [{ bg: 'transparent', els: [] }], cur: 0 });
  const bar = mk('div', 'vdraw-bar'), hint = mk('span', 'vdraw-hint', o.hint || 'Draw with the tools. The picture behind is only a guide.'), ok = mk('button', 'vdraw-ok', '✓ ' + (o.doneLabel || 'Use this drawing')), no = mk('button', 'vdraw-no', 'Cancel'), clear = mk('button', 'vdraw-bk', 'Hide picture');
  bar.append(hint, clear, no, ok); document.body.append(bar);
  // while live: every change reaches the stream a moment later, and drawing never touches the stream itself
  const L = o.live ? { on: true, busy: false, again: false } : null; let live = null;
  if (L) { live = mk('label', 'vdraw-live'); const cb = mk('input'); cb.type = 'checkbox'; cb.checked = true; cb.onchange = () => { L.on = cb.checked; if (L.on) sched(); }; live.append(cb, ' ● Show on the stream while I draw'); bar.insertBefore(live, clear); }
  const push = async () => { if (!cur || !L || !L.on) return; if (L.busy) { L.again = true; return; } L.busy = true; try { const blob = await D.png(); if (cur) { cur.touched = true; await o.live.update(blob, D.serialize()); } } catch (e) { /* try again on the next change */ } L.busy = false; if (L.again) { L.again = false; sched(); } };
  function sched() { if (!cur || !L) return; clearTimeout(cur.timer); cur.timer = setTimeout(push, 450); }
  const onMode = ev => { if (ev.detail === 'design' || !cur) return; const c = cur; if (c.o.live && D.count()) { D.png().then(async blob => { const json = D.serialize(); clean(false, true); await c.o.onDone(blob, json); }).catch(() => clean(false)); } else clean(false); }; // leaving while live keeps what you drew
  cur = { o, bar, onMode, sched, timer: 0, touched: false }; document.addEventListener('sma-mode', onMode); if (L) { document.addEventListener('sma-edit', sched); document.addEventListener('pointerup', sched, true); }
  document.body.classList.add('vdraw-on'); window.SMA.setMode('design');
  const url = o.frame ? o.frame.toDataURL('image/jpeg', 0.85) : null; D.setBackdrop(url); D.fit();
  let shown = true; clear.onclick = () => { shown = !shown; D.setBackdrop(shown ? url : null); clear.textContent = shown ? 'Hide picture' : 'Show picture'; };
  no.onclick = () => clean(true);
  ok.onclick = async () => {
    if (!D.count()) { clean(true); return; } // nothing drawn (a stream that was showing earlier edits goes back to how it was)
    ok.disabled = true; try { const blob = await D.png(), json = D.serialize(), c = cur; clean(true, true); if (c) await o.onDone(blob, json); } catch (e) { ok.disabled = false; alert('Could not make the drawing: ' + (e && e.message || e)); }
  };
}
window.SMA_vdraw = { open, active: () => !!cur };
})();
