// Trim video: the page side (desktop app). The cutting happens in the main process (electron/vtrim.js).
(() => {
'use strict';
const api = window.sma && window.sma.vtrim, $ = s => document.querySelector(s);
if (!api) return;
$('#mode-vtrim').hidden = false; $('#h-vtrim').hidden = false; $('#h-vtrim').onclick = () => window.SMA.setMode('vtrim');
const vid = $('#vt-video'), tl = $('#vt-tl'), el = (tag, attrs = {}, text) => Object.assign(document.createElement(tag), attrs, text !== undefined ? { textContent: text } : {});
const clean = e => String(e && e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
const fmtBytes = n => n < 1048576 ? (n / 1024).toFixed(0) + ' KB' : n < 1073741824 ? (n / 1048576).toFixed(1) + ' MB' : (n / 1073741824).toFixed(2) + ' GB';
const pad = (n, w = 2) => String(n).padStart(w, '0');
const fmt = t => { t = Math.max(0, t); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = Math.floor(t % 60), ms = Math.round((t % 1) * 1000); return ms === 1000 ? fmt(Math.floor(t) + 1) : `${pad(h)}:${pad(m)}:${pad(s)}.${pad(ms, 3)}`; };
const short = t => { const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = Math.floor(t % 60); return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`; };
function parseTime(txt) { // 90, 1:30, 01:02:03.5
  const parts = String(txt).trim().replace(',', '.').split(':'); if (parts.length > 3 || parts.some(p => !/^\d+(\.\d*)?$/.test(p))) return null; let t = 0; for (const p of parts) t = t * 60 + parseFloat(p); return Number.isFinite(t) ? t : null; }
let info = null, dur = 0, fps = 25, kf = null, start = 0, end = 0, busy = false, lastOut = null, previewNote = false, raf = 0, vs = 0, ve = 0, dragging = 0;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), xOf = t => (ve > vs ? (t - vs) / (ve - vs) : 0) * tl.clientWidth, tOf = x => clamp(vs + x / Math.max(1, tl.clientWidth) * (ve - vs), 0, dur); // the bar shows the part of the video from vs to ve (all of it until you zoom)
const mode = () => document.querySelector('input[name=vt-mode]:checked').value;

// ---------- drawing the timeline ----------
function paint() {
  tl.classList.toggle('empty', !info); // with no video there is nothing to drag: the handles are hidden and the bar says what to do
  if (!info) return; const w = tl.clientWidth;
  const xs = xOf(start), xe = xOf(end), cx = clamp(xs, 0, w), cy = clamp(xe, 0, w), show = (id, x) => { const n = $(id); n.style.left = x + 'px'; n.style.display = x < -10 || x > w + 10 ? 'none' : ''; };
  show('#vt-hs', xs); show('#vt-he', xe); show('#vt-ph', xOf(vid.currentTime || 0));
  { const r = $('#vt-rng'); r.style.left = cx + 'px'; r.style.width = Math.max(0, cy - cx) + 'px'; r.style.display = cy - cx < 1 ? 'none' : ''; const rl = $('#vt-rlen'); rl.textContent = 'keeps ' + short(end - start) + (end - start < 60 ? '.' + pad(Math.round(((end - start) % 1) * 10), 1) + ' s' : ''); rl.hidden = cy - cx < 110; } $('#vt-dl').style.width = cx + 'px'; $('#vt-dr').style.width = Math.max(0, w - cy) + 'px';
  { const pc = x => (x / dur * 100) + '%', ov = $('#vt-ov'), k = $('#vt-ovk'), win = $('#vt-ovw'); ov.classList.toggle('full', ve - vs >= dur - 1e-6); k.style.left = pc(start); k.style.width = ((end - start) / dur * 100) + '%'; win.style.left = pc(vs); win.style.width = ((ve - vs) / dur * 100) + '%'; $('#vt-ovp').style.left = pc(vid.currentTime || 0); }
  $('#vt-time').textContent = `${fmt(vid.currentTime || 0)} / ${fmt(dur)}`; $('#vt-len').textContent = 'Clip length ' + fmt(end - start);
  $('#vt-start').value = document.activeElement === $('#vt-start') ? $('#vt-start').value : fmt(start); $('#vt-end').value = document.activeElement === $('#vt-end') ? $('#vt-end').value : fmt(end);
  const snap = $('#vt-snap'), lossless = mode() === 'lossless', k = kf && lossless ? snapBack(start) : start; snap.hidden = !(kf && lossless && start - k > 0.01 && xOf(k) >= 0 && xOf(k) <= w); snap.style.left = xOf(k) + 'px';
  let h; if (!lossless) h = 'Exact: the clip starts on the very frame you chose. The video is re-encoded (H.264, high quality) and the sound re-encoded too, so it takes longer.'; else if (!kf) h = 'Finding the keyframes (the points a lossless cut can start from)…'; else if (start - k > 0.01) h = `Lossless: the clip will start at ${fmt(k)}, the nearest keyframe before your start (${(start - k).toFixed(2)} s earlier), because a lossless cut can only begin on a keyframe. Choose Exact to start on your frame.`; else h = 'Lossless: your start is on a keyframe, so the cut is exact and nothing is re-encoded.';
  $('#vt-hint').textContent = h;
}
function snapBack(t) { let r = 0; for (const k of kf) { if (k <= t + 0.0005) r = k; else break; } return r; }
function drawKeyframes() { const c = $('#vt-kfc'), w = c.width = tl.clientWidth, x = c.getContext('2d'); x.clearRect(0, 0, w, 12); if (!kf || !dur) return; x.fillStyle = '#ffd24a'; let lastX = -9; for (const k of kf) { if (k < vs) continue; if (k > ve) break; const px = Math.round(xOf(k)); if (px - lastX < 3) continue; lastX = px; x.fillRect(px, 3, 1, 9); } }
// ruler: round numbers (1 s, 5 s, 1 min, 10 min, 1 h…) so that the labels stay readable at every zoom
const STEPS = [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 14400, 21600];
function drawRuler() { const r = $('#vt-ruler'); r.textContent = ''; if (!dur) return; const span = ve - vs, step = STEPS.find(s => span / s <= 9) || STEPS[STEPS.length - 1], w = tl.clientWidth;
  for (let n = Math.ceil(vs / step - 1e-9); n * step <= ve + 1e-9; n++) { const tt = n * step, s = el('span', {}, step < 1 ? short(tt) + '.' + pad(Math.round((tt % 1) * 100), 2).replace(/0$/, '') : short(tt)); s.style.left = xOf(tt) + 'px'; r.append(s); } }
// zoom and scroll the bar
const minSpan = () => Math.min(dur, 1);
let thumbTimer = 0, thumbReq = 0; const thumbCache = new Map();
function setView(a, b, keepThumbs) { if (!dur) return; const sp = clamp(b - a, minSpan(), dur); a = clamp(a, 0, dur - sp); vs = a; ve = a + sp; drawRuler(); drawKeyframes(); paint(); $('#vt-zlab').textContent = sp >= dur - 1e-6 ? 'whole video' : `${short(vs)} – ${short(ve)}`; if (!keepThumbs) scheduleThumbs(); }
function zoomAt(f, t) { const sp = ve - vs, ns = clamp(sp * f, minSpan(), dur), fr = sp ? (t - vs) / sp : 0.5; setView(t - fr * ns, t - fr * ns + ns); }
function reveal(t, lead) { if (!dur || t >= vs && t <= ve) return; const sp = ve - vs, a = lead === undefined ? t - sp / 2 : t - sp * lead; setView(a, a + sp); }
function scheduleThumbs() { clearTimeout(thumbTimer); $('#vt-strip').classList.add('stale'); thumbTimer = setTimeout(loadThumbs, 350); }
function loadThumbs() { if (!info) return; const token = info.token, a = vs, b = ve, n = Math.max(6, Math.round(tl.clientWidth / 80)), key = `${token}|${a.toFixed(2)}|${b.toFixed(2)}|${n}`, req = ++thumbReq, strip = $('#vt-strip');
  const put = list => { strip.textContent = ''; for (const u of list) { const im = el('img', { alt: '' }); if (u) im.src = u; strip.append(im); } strip.classList.remove('stale'); };
  if (thumbCache.has(key)) return put(thumbCache.get(key));
  api.thumbs(token, n, a, b).then(list => { if (!info || info.token !== token || req !== thumbReq) return; if (thumbCache.size > 30) thumbCache.clear(); thumbCache.set(key, list); put(list); }).catch(() => {}); }
function layout() { drawRuler(); drawKeyframes(); paint(); }
window.addEventListener('resize', () => { if (document.body.classList.contains('vtrim-mode')) layout(); });

// ---------- opening a video ----------
async function load(i) {
  info = i; dur = i.duration; fps = i.fps > 1 ? i.fps : 25; kf = null; start = 0; end = dur; vs = 0; ve = dur; thumbCache.clear(); lastOut = null; $('#vt-reveal').hidden = true; $('#vt-prog').value = 0; $('#vt-fallback').hidden = true; previewNote = false;
  $('#vt-name').textContent = i.name; $('#vt-clear').hidden = false; $('#vt-info').textContent = `${i.width}×${i.height} · ${i.vcodec}${i.acodec ? ' + ' + i.acodec : ' (no sound)'} · ${fps.toFixed(fps % 1 ? 2 : 0)} fps · ${short(dur)} · ${fmtBytes(i.size)}`;
  $('#vtr-stage').classList.add('on'); vid.src = i.url; vid.volume = +$('#vt-vol').value; vid.load(); $('#vt-go').disabled = false; $('#vtr-stat').textContent = 'Drag the purple box to slide it, or pull its edges to resize it. Everything outside the box is cut. Then press Trim.'; $('#vt-mute').disabled = !i.acodec; if (!i.acodec) $('#vt-mute').checked = false;
  layout(); $('#vt-zlab').textContent = 'whole video';
  const token = i.token; api.keyframes(token).then(k => { if (info && info.token === token) { kf = k; layout(); } }).catch(() => {});
  $('#vt-strip').textContent = ''; loadThumbs();
}
async function openDialog() { try { const i = await api.pick(); if (i) await load(i); } catch (e) { $('#vtr-stat').textContent = clean(e); } }
$('#vt-open').onclick = openDialog;
function clearVideo() { // a clean slate: the video leaves the workspace; the file on the computer is not touched
  if (busy) return; info = null; dur = 0; kf = null; start = end = vs = ve = 0; thumbReq++; thumbCache.clear(); lastOut = null; previewNote = false; vid.pause(); vid.removeAttribute('src'); vid.load();
  $('#vtr-stage').classList.remove('on'); $('#vt-name').textContent = ''; $('#vt-info').textContent = ''; $('#vt-clear').hidden = true; $('#vt-go').disabled = true; $('#vt-reveal').hidden = true; $('#vt-fallback').hidden = true; $('#vt-prog').value = 0; $('#vt-strip').textContent = ''; $('#vt-zlab').textContent = ''; $('#vtr-stat').textContent = 'Open a video to begin.'; layout();
}
$('#vt-clear').onclick = clearVideo;
const view = $('#vtrimview');
view.addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); $('#vtr-stage').classList.add('drop'); } });
view.addEventListener('dragleave', e => { if (!view.contains(e.relatedTarget)) $('#vtr-stage').classList.remove('drop'); });
view.addEventListener('drop', async e => { e.preventDefault(); $('#vtr-stage').classList.remove('drop'); const f = e.dataTransfer.files[0]; if (!f || busy) return; try { const p = api.pathFor(f); if (!p) throw new Error('Could not read that file.'); await load(await api.open(p)); } catch (err) { $('#vtr-stat').textContent = clean(err); } });

// ---------- playing and moving around ----------
function seek(t) { vid.currentTime = clamp(t, 0, dur); if (!dragging) reveal(vid.currentTime); paint(); }
function toggle() { if (!info) return; if (vid.paused) { if (vid.currentTime < start - 0.02 || vid.currentTime >= end - 0.02) vid.currentTime = start; vid.play().catch(() => {}); } else vid.pause(); }
vid.addEventListener('play', () => { $('#vt-play').textContent = '⏸'; loop(); }); vid.addEventListener('pause', () => { $('#vt-play').textContent = '▶'; paint(); });
function loop() { cancelAnimationFrame(raf); const tick = () => { if (!vid.paused) { if (vid.currentTime >= end) { vid.pause(); vid.currentTime = end; } if (!dragging) reveal(vid.currentTime, 0.1); paint(); raf = requestAnimationFrame(tick); } }; raf = requestAnimationFrame(tick); }
vid.addEventListener('seeked', paint); vid.addEventListener('timeupdate', () => { if (vid.paused) paint(); });
vid.addEventListener('error', () => { if (info && !previewNote) { $('#vt-fallback').hidden = false; $('#vtr-stat').textContent = 'This video cannot be shown in the preview, but it can still be trimmed.'; } });
$('#vt-play').onclick = toggle; $('#vt-tostart').onclick = () => seek(start); $('#vt-toend').onclick = () => seek(end);
const step = n => { vid.pause(); seek((Math.round((vid.currentTime || 0) * fps) + n) / fps + 0.0005); };
$('#vt-prevframe').onclick = () => step(-1); $('#vt-nextframe').onclick = () => step(1);
const jumpKf = dir => { if (!kf || !kf.length) return; vid.pause(); const t = vid.currentTime || 0; if (dir < 0) { let r = 0; for (const k of kf) { if (k < t - 0.05) r = k; else break; } seek(r); } else { const n = kf.find(k => k > t + 0.05); seek(n === undefined ? dur : n); } };
$('#vt-prevkf').onclick = () => jumpKf(-1); $('#vt-nextkf').onclick = () => jumpKf(1);
$('#vt-vol').oninput = () => { vid.volume = +$('#vt-vol').value; };
$('#vt-setstart').onclick = () => setStart(vid.currentTime || 0); $('#vt-setend').onclick = () => setEnd(vid.currentTime || 0);
const MIN = 0.05; function setStart(t) { start = clamp(t, 0, Math.max(0, end - MIN)); paint(); } function setEnd(t) { end = clamp(t, Math.min(dur, start + MIN), dur); paint(); }
for (const [id, set, get] of [['#vt-start', setStart, () => start], ['#vt-end', setEnd, () => end]]) { const f = $(id); const apply = () => { const t = parseTime(f.value); if (t !== null) { set(t); seek(get()); } f.value = fmt(get()); }; f.onkeydown = e => { if (e.key === 'Enter') { apply(); f.blur(); } else if (e.key === 'Escape') { f.value = fmt(get()); f.blur(); } }; f.onblur = apply; }
// dragging the playhead, the edges and the box.
// While the mouse is held near either end of the bar (or past it, up to the edge of the screen) the bar scrolls by itself, faster the further you push, and it keeps scrolling even when the mouse stops moving. So a 3-hour video can be trimmed without lifting the mouse; the mouse wheel zooms while you drag.
function track(el2, e, onMove, onClick) { el2.setPointerCapture(e.pointerId); let x = e.clientX, live = true, last = performance.now(), key = '', r = 0; dragging++;
  const frame = now => { if (!live) return; const dt = Math.min(0.1, (now - last) / 1000); last = now; const b = tl.getBoundingClientRect(), zone = Math.min(80, b.width / 4); let push = 0;
    if (x < b.left + zone) push = -Math.min(2, (b.left + zone - x) / zone); else if (x > b.right - zone) push = Math.min(2, (x - (b.right - zone)) / zone);
    if (push && ve - vs < dur - 1e-6) { const d = (ve - vs) * 0.7 * push * dt; setView(vs + d, ve + d, true); scheduleThumbs(); }
    const k = x + '|' + vs + '|' + ve; if (k !== key) { key = k; onMove(tOf(x - b.left)); } r = requestAnimationFrame(frame); };
  const mv = ev => { x = ev.clientX; }, up = () => { live = false; cancelAnimationFrame(r); dragging--; if (onClick && Math.abs(x - e.clientX) < 4) onClick(tOf(x - tl.getBoundingClientRect().left)); el2.removeEventListener('pointermove', mv); el2.removeEventListener('pointerup', up); el2.removeEventListener('pointercancel', up); paint(); };
  el2.addEventListener('pointermove', mv); el2.addEventListener('pointerup', up); el2.addEventListener('pointercancel', up); r = requestAnimationFrame(frame); }
tl.addEventListener('click', () => { if (!info && !busy) openDialog(); }); // the empty bar opens the file chooser
// the edges keep the spot you grabbed them at (no jump), and the middle of the box slides the whole clip
function dragEdge(el2, get, set, after) { el2.addEventListener('pointerdown', e => { if (!info) return; e.preventDefault(); e.stopPropagation(); const grab = tOf(e.clientX - tl.getBoundingClientRect().left) - get(); track(el2, e, t => { set(t - grab); vid.pause(); after(); }); }); }
dragEdge($('#vt-hs'), () => start, setStart, () => { vid.currentTime = start; }); dragEdge($('#vt-he'), () => end, setEnd, () => { vid.currentTime = Math.max(start, end - 0.04); });
{ const rng = $('#vt-rng'); rng.addEventListener('pointerdown', e => { if (!info) return; e.preventDefault(); e.stopPropagation(); const len = end - start, off = tOf(e.clientX - tl.getBoundingClientRect().left) - start;
  track(rng, e, t => { const s = clamp(t - off, 0, Math.max(0, dur - len)); start = s; end = s + len; vid.pause(); vid.currentTime = start; paint(); }, t => { vid.pause(); seek(t); }); }); } // a plain click inside the box moves the playhead there (the box often covers the whole bar)
tl.addEventListener('pointerdown', e => { if (!info || e.target !== tl && e.target.id !== 'vt-strip' && e.target.id !== 'vt-kfc' && !/^vt-d[lr]$/.test(e.target.id)) return; e.preventDefault(); track(tl, e, t => { vid.pause(); vid.currentTime = t; paint(); }); });
// mouse wheel: zoom around the pointer; Shift+wheel (or a sideways wheel) scrolls
for (const n of [tl, $('#vt-ruler')]) n.addEventListener('wheel', e => { if (!info) return; e.preventDefault(); const b = tl.getBoundingClientRect(), sx = e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY);
  if (sx) { const d = (e.deltaX || e.deltaY) / b.width * (ve - vs); setView(vs + d, ve + d); } else zoomAt(Math.exp(e.deltaY * 0.0015), tOf(e.clientX - b.left)); }, { passive: false });
// the small bar under the ruler is the whole video: the framed part is what the big bar shows. Drag the frame to scroll, pull its sides to zoom, click elsewhere to jump there
{ const ov = $('#vt-ov'); ov.addEventListener('pointerdown', e => { if (!info) return; e.preventDefault(); ov.setPointerCapture(e.pointerId); const b = ov.getBoundingClientRect(), at = ev => clamp((ev.clientX - b.left) / b.width, 0, 1) * dur, t0 = at(e), sp = ve - vs, edge = Math.min(10, b.width * sp / dur / 3) / b.width * dur;
    let kind = 'pan', off = sp / 2; if (sp < dur - 1e-6 && t0 >= vs && t0 <= ve) { off = t0 - vs; if (t0 - vs < edge) kind = 'l'; else if (ve - t0 < edge) kind = 'r'; } if (kind === 'pan') setView(t0 - off, t0 - off + sp);
    const mv = ev => { const t = at(ev); if (kind === 'pan') setView(t - off, t - off + sp); else if (kind === 'l') setView(Math.min(t, ve - minSpan()), ve); else setView(vs, Math.max(t, vs + minSpan())); }, up = () => { ov.removeEventListener('pointermove', mv); ov.removeEventListener('pointerup', up); ov.removeEventListener('pointercancel', up); };
    ov.addEventListener('pointermove', mv); ov.addEventListener('pointerup', up); ov.addEventListener('pointercancel', up); }); }
const mid = () => { const c = vid.currentTime || 0; return c >= vs && c <= ve ? c : (vs + ve) / 2; };
$('#vt-zin').onclick = () => zoomAt(0.4, mid()); $('#vt-zout').onclick = () => zoomAt(2.5, mid()); $('#vt-zall').onclick = () => setView(0, dur);
$('#vt-zsel').onclick = () => { const pad2 = Math.max((end - start) * 0.08, 0.2); setView(start - pad2, end + pad2); };
document.querySelectorAll('input[name=vt-mode]').forEach(r => { r.onchange = paint; });
document.addEventListener('keydown', e => {
  if (!document.body.classList.contains('vtrim-mode') || !info) return; const t = e.target; if (t && (t.tagName === 'INPUT' && t.type === 'text' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return; const k = e.key;
  if (k === ' ') { e.preventDefault(); toggle(); } else if (k === 'ArrowLeft' || k === 'ArrowRight') { e.preventDefault(); const d = k === 'ArrowLeft' ? -1 : 1; if (e.ctrlKey || e.metaKey) jumpKf(d); else if (e.shiftKey) { vid.pause(); seek((vid.currentTime || 0) + d); } else step(d); }
  else if (k === 'i' || k === 'I' || k === '[') setStart(vid.currentTime || 0); else if (k === 'o' || k === 'O' || k === ']') setEnd(vid.currentTime || 0); else if (k === 'Home') seek(start); else if (k === 'End') seek(end);
  else if (k === '+' || k === '=') zoomAt(0.5, mid()); else if (k === '-' || k === '_') zoomAt(2, mid()); else if (k === '0') setView(0, dur);
});
document.addEventListener('sma-mode', e => { if (e.detail !== 'vtrim') vid.pause(); });

// ---------- a lighter copy for the preview ----------
$('#vt-mkpreview').onclick = async () => { const b = $('#vt-mkpreview'); b.disabled = true; busy = true; $('#vt-cancel').hidden = false; $('#vt-go').hidden = true; $('#vtr-stat').textContent = 'Making a preview copy…';
  try { const r = await api.preview(info.token); previewNote = true; const t = vid.currentTime || 0; vid.src = r.url; vid.load(); vid.addEventListener('loadedmetadata', () => { vid.currentTime = Math.min(t, dur); }, { once: true }); $('#vt-fallback').hidden = true; $('#vtr-stat').textContent = 'Preview ready (only for watching: your original is what gets trimmed).'; }
  catch (e) { $('#vtr-stat').textContent = clean(e) === 'Cancelled' ? 'Cancelled.' : clean(e); } finally { b.disabled = false; busy = false; $('#vt-cancel').hidden = true; $('#vt-go').hidden = false; $('#vt-prog').value = 0; } };

// ---------- cutting ----------
api.onProgress(d => { $('#vt-prog').value = d.pct || 0; });
$('#vt-cancel').onclick = () => api.cancel();
$('#vt-go').onclick = async () => {
  if (!info || busy) return; vid.pause(); busy = true; $('#vt-go').hidden = true; $('#vt-cancel').hidden = false; $('#vt-reveal').hidden = true; $('#vt-prog').value = 0; $('#vtr-stat').textContent = 'Choose where to save…';
  try {
    const r = await api.trim({ token: info.token, start, end, mode: mode(), mute: $('#vt-mute').checked, stripMeta: $('#vt-meta').checked });
    if (r.cancelled) $('#vtr-stat').textContent = 'Not saved.'; else { lastOut = r.path; $('#vtr-stat').textContent = `Saved ${fmtBytes(r.size)}, ${fmt(r.duration)} long${r.mode === 'lossless' && Math.abs(r.startedAt - start) > 0.01 ? ` (it starts at ${fmt(r.startedAt)}, the keyframe before your start)` : ''}: ${r.path}`; $('#vt-reveal').hidden = false; }
  } catch (e) { $('#vtr-stat').textContent = clean(e) === 'Cancelled' ? 'Cancelled. Nothing was saved.' : 'Could not trim: ' + clean(e); }
  finally { busy = false; $('#vt-go').hidden = false; $('#vt-cancel').hidden = true; $('#vt-prog').value = 0; }
};
$('#vt-reveal').onclick = () => { if (lastOut) api.reveal(lastOut); };
window.SMA_vtrim = { state: () => ({ start, end, dur, fps, kf: kf && kf.length, mode: mode(), loaded: !!info }), snapBack, parseTime, fmt };
drawRuler(); paint();
})();
