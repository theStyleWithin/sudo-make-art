// Trim audio: open a sound, drag over the wave to choose the part to keep, optionally fade the ends, and save just that part.
// The sound is decoded and cut right here with Web Audio, so it works the same on every device and nothing leaves the computer.
// WAV is written by this file; on the desktop app MP3, OGG, FLAC and M4A come from the bundled FFmpeg (electron/atrim.js). Original code.
(() => {
'use strict';
const $ = s => document.querySelector(s), api = window.sma && window.sma.atrim, SMA = window.SMA;
const cv = $('#at-cv'), x = cv.getContext('2d'), wrap = $('#at-wave');
const clean = e => String(e && e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
const pad = (n, w = 2) => String(n).padStart(w, '0');
const fmt = t => { t = Math.max(0, t || 0); const m = Math.floor(t / 60), s = Math.floor(t % 60), ms = Math.round((t % 1) * 1000); return ms === 1000 ? fmt(Math.floor(t) + 1) : `${m}:${pad(s)}.${pad(ms, 3)}`; };
function parseTime(txt) { const p = String(txt).trim().replace(',', '.').split(':'); if (p.length > 3 || p.some(v => !/^\d+(\.\d*)?$/.test(v))) return null; let t = 0; for (const v of p) t = t * 60 + parseFloat(v); return Number.isFinite(t) ? t : null; }
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
if (!api) [...document.querySelectorAll('#at-fmt option[data-ff]')].forEach(o => o.remove()); // other formats need the desktop app's FFmpeg

let AC = null, buf = null, name = '', peaks = null, start = 0, end = 0, head = 0, dur = 0;
let play = null; // { src, from, to, t0, raf }
const ctx = () => (AC || (AC = new (window.AudioContext || window.webkitAudioContext)()));
const status = (t, bad) => { const e = $('#at-stat'); e.textContent = t; e.style.color = bad ? '#ff9a9a' : ''; };

// ---------- opening a sound ----------
async function openFile(f) {
  if (!f) return; stop(); status('Reading ' + f.name + '…');
  try {
    const bytes = await f.arrayBuffer(); const b = await ctx().decodeAudioData(bytes.slice(0));
    if (!(b.duration > 0)) throw new Error('That sound is empty.');
    buf = b; name = f.name.replace(/\.[^.]+$/, ''); dur = b.duration; start = 0; end = dur; head = 0; peaks = null;
    $('#at-name').textContent = f.name; $('#at-info').textContent = `${fmt(dur)} · ${b.numberOfChannels === 1 ? 'mono' : b.numberOfChannels === 2 ? 'stereo' : b.numberOfChannels + ' channels'} · ${Math.round(b.sampleRate / 100) / 10} kHz`;
    $('#at-empty').hidden = true; $('#at-save').disabled = $('#at-asset').disabled = false; status('Drag over the wave to choose the part to keep.'); layout(); fields();
  } catch (e) { status(e && e.name === 'EncodingError' ? 'That file could not be read as a sound.' : clean(e), true); }
}
$('#at-open').onclick = () => $('#at-file').click();
$('#at-file').onchange = ev => { openFile(ev.target.files[0]); ev.target.value = ''; };
wrap.addEventListener('dragover', ev => { ev.preventDefault(); wrap.classList.add('drop'); }); wrap.addEventListener('dragleave', () => wrap.classList.remove('drop'));
wrap.addEventListener('drop', ev => { ev.preventDefault(); wrap.classList.remove('drop'); openFile(ev.dataTransfer.files[0]); });

// ---------- the wave ----------
function computePeaks(w) { // one min/max pair per pixel column, over every channel
  const n = buf.length, ch = buf.numberOfChannels, out = new Float32Array(w * 2), step = n / w; const data = []; for (let c = 0; c < ch; c++) data.push(buf.getChannelData(c));
  for (let i = 0; i < w; i++) { const a = Math.floor(i * step), b = Math.max(a + 1, Math.floor((i + 1) * step)); let lo = 1, hi = -1; const skip = Math.max(1, Math.floor((b - a) / 64));
    for (let c = 0; c < ch; c++) for (let j = a; j < b; j += skip) { const v = data[c][j]; if (v < lo) lo = v; if (v > hi) hi = v; } out[i * 2] = lo > hi ? 0 : lo; out[i * 2 + 1] = lo > hi ? 0 : hi; }
  return out;
}
function layout() { const r = wrap.getBoundingClientRect(), d = window.devicePixelRatio || 1; cv.width = Math.max(10, Math.round(r.width * d)); cv.height = Math.max(10, Math.round(r.height * d)); peaks = null; draw(); }
const X = t => (dur ? t / dur : 0) * cv.width, T = px => clamp(px / Math.max(1, cv.width) * dur, 0, dur);
function draw() {
  x.clearRect(0, 0, cv.width, cv.height); if (!buf) return; const w = cv.width, h = cv.height; if (!peaks || peaks.length !== w * 2) peaks = computePeaks(w);
  const s = X(start), e = X(end), mid = h / 2;
  x.fillStyle = '#0003'; x.fillRect(0, 0, w, h); x.fillStyle = '#8b5cf622'; x.fillRect(s, 0, e - s, h);
  for (let i = 0; i < w; i++) { const inside = i >= s && i <= e; x.fillStyle = inside ? '#b79bff' : '#5d6074'; const lo = peaks[i * 2], hi = peaks[i * 2 + 1]; x.fillRect(i, mid - hi * mid * 0.92, 1, Math.max(1, (hi - lo) * mid * 0.92)); }
  // the ends of the clip (grab them) and the fades
  x.fillStyle = '#ffd24a'; x.fillRect(s - 1, 0, 3, h); x.fillRect(e - 1, 0, 3, h); x.beginPath(); x.moveTo(s, 0); x.lineTo(s + 12, 0); x.lineTo(s, 14); x.fill(); x.beginPath(); x.moveTo(e, 0); x.lineTo(e - 12, 0); x.lineTo(e, 14); x.fill();
  const fi = +$('#at-fin').value || 0, fo = +$('#at-fout').value || 0; x.strokeStyle = '#ffd24a99'; x.lineWidth = 2;
  if (fi > 0) { x.beginPath(); x.moveTo(s, h); x.lineTo(Math.min(e, X(start + fi)), 2); x.stroke(); } if (fo > 0) { x.beginPath(); x.moveTo(Math.max(s, X(end - fo)), 2); x.lineTo(e, h); x.stroke(); }
  x.fillStyle = '#fff'; x.fillRect(X(head) - 1, 0, 2, h);
  const stepS = dur > 600 ? 60 : dur > 120 ? 10 : dur > 30 ? 5 : 1; x.fillStyle = '#ffffff66'; x.font = Math.round(10 * (window.devicePixelRatio || 1)) + 'px sans-serif';
  for (let t = 0; t < dur; t += stepS) { x.fillRect(X(t), h - 8, 1, 8); x.fillText(fmt(t).replace(/\.000$/, ''), X(t) + 3, h - 10); }
}
function fields() {
  const act = document.activeElement; if (act !== $('#at-start')) $('#at-start').value = fmt(start); if (act !== $('#at-end')) $('#at-end').value = fmt(end);
  $('#at-len').textContent = 'Clip length ' + fmt(end - start); $('#at-time').textContent = `${fmt(head)} / ${fmt(dur)}`; draw();
}
window.addEventListener('resize', () => { if (document.body.classList.contains('atrim-mode')) layout(); });
document.addEventListener('sma-mode', e => { if (e.detail === 'atrim') setTimeout(layout, 30); else stop(); });

// ---------- choosing the part: drag over the wave, or grab either end ----------
let drag = null;
cv.addEventListener('pointerdown', ev => {
  if (!buf || ev.button) return; const r = cv.getBoundingClientRect(), px = (ev.clientX - r.left) * cv.width / r.width, near = (t) => Math.abs(X(t) - px) < 14 * (window.devicePixelRatio || 1);
  cv.setPointerCapture(ev.pointerId);
  if (near(start) && (!near(end) || Math.abs(X(start) - px) <= Math.abs(X(end) - px))) drag = { k: 'start' }; else if (near(end)) drag = { k: 'end' }; else drag = { k: 'new', a: T(px), moved: false };
  ev.preventDefault();
});
cv.addEventListener('pointermove', ev => {
  if (!buf) return; const r = cv.getBoundingClientRect(), px = (ev.clientX - r.left) * cv.width / r.width, t = T(px), d = window.devicePixelRatio || 1;
  if (!drag) { cv.style.cursor = Math.abs(X(start) - px) < 14 * d || Math.abs(X(end) - px) < 14 * d ? 'ew-resize' : 'crosshair'; return; }
  if (drag.k === 'start') start = Math.min(t, end - 0.01); else if (drag.k === 'end') end = Math.max(t, start + 0.01);
  else { if (Math.abs(t - drag.a) * cv.width / dur > 3) drag.moved = true; if (drag.moved) { start = Math.min(drag.a, t); end = Math.max(drag.a, t); if (end - start < 0.01) end = Math.min(dur, start + 0.01); } }
  fields();
});
const release = ev => { if (!drag) return; if (drag.k === 'new' && !drag.moved) { head = drag.a; if (play) startPlay(head); } drag = null; fields(); try { cv.releasePointerCapture(ev.pointerId); } catch (e) { /* already */ } };
cv.addEventListener('pointerup', release); cv.addEventListener('pointercancel', release);
const setField = (id, fn) => { const el = $(id); const apply = () => { const v = parseTime(el.value); if (v != null) fn(clamp(v, 0, dur)); el.blur(); fields(); }; el.addEventListener('keydown', ev => { if (ev.key === 'Enter') apply(); ev.stopPropagation(); }); el.addEventListener('blur', () => { const v = parseTime(el.value); if (v != null) fn(clamp(v, 0, dur)); fields(); }); };
setField('#at-start', v => { start = Math.min(v, end - 0.01); }); setField('#at-end', v => { end = Math.max(v, start + 0.01); });
['#at-fin', '#at-fout'].forEach(id => $(id).addEventListener('input', draw));
$('#at-all').onclick = () => { if (!buf) return; start = 0; end = dur; fields(); };
$('#at-setstart').onclick = () => { if (!buf) return; start = Math.min(head, end - 0.01); fields(); };
$('#at-setend').onclick = () => { if (!buf) return; end = Math.max(head, start + 0.01); fields(); };

// ---------- playing the chosen part ----------
function stop() { if (!play) return; cancelAnimationFrame(play.raf); try { play.src.onended = null; play.src.stop(); } catch (e) { /* already stopped */ } play = null; $('#at-play').textContent = '▶ Play'; }
function startPlay(from) {
  if (!buf) return; const was = !!play; stop(); const a = AC || ctx(); if (a.state === 'suspended') a.resume();
  const f = clamp(from == null ? (head >= start && head < end - 0.02 ? head : start) : from, 0, dur), to = from != null && from > end ? dur : end;
  const src = a.createBufferSource(); src.buffer = buf;
  const fin = +$('#at-fin').value || 0, fo = +$('#at-fout').value || 0, g = a.createGain(), t0 = a.currentTime + 0.02;
  const len = to - f; g.gain.setValueAtTime(1, t0); const fadeStart = start; // preview the fades too
  if (fin > 0 && f < start + fin) { const v0 = clamp((f - start) / fin, 0, 1); g.gain.setValueAtTime(v0, t0); g.gain.linearRampToValueAtTime(1, t0 + (start + fin - f)); }
  if (fo > 0 && to > end - fo) { const tf = t0 + Math.max(0, (end - fo) - f); g.gain.setValueAtTime(1, tf); g.gain.linearRampToValueAtTime(0, t0 + len); }
  src.connect(g); g.connect(a.destination); src.start(t0, f, len); src.onended = () => { if (play && play.src === src) { stop(); head = f >= end - 0.02 ? start : end; fields(); } };
  play = { src, from: f, t0, raf: 0 }; $('#at-play').textContent = '❚❚ Pause';
  const tick = () => { if (!play) return; head = clamp(play.from + (a.currentTime - play.t0), 0, dur); fields(); play.raf = requestAnimationFrame(tick); }; play.raf = requestAnimationFrame(tick);
  void was; void fadeStart;
}
$('#at-play').onclick = () => { if (!buf) return; if (play) { head = play.from + (AC.currentTime - play.t0); stop(); fields(); } else startPlay(); };
$('#at-stop').onclick = () => { stop(); head = start; fields(); };
document.addEventListener('keydown', ev => {
  if (!document.body.classList.contains('atrim-mode') || !buf) return; const t = ev.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return;
  if (ev.key === ' ') { ev.preventDefault(); $('#at-play').click(); } else if (ev.key === 's' || ev.key === 'S') $('#at-setstart').click(); else if (ev.key === 'e' || ev.key === 'E') $('#at-setend').click();
  else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') { ev.preventDefault(); head = clamp(head + (ev.key === 'ArrowRight' ? 1 : -1) * (ev.shiftKey ? 5 : 0.5), 0, dur); if (play) startPlay(head); fields(); }
});

// ---------- cutting and saving ----------
function slice() { // the chosen part as one Float32Array per channel, with the fades applied
  const sr = buf.sampleRate, a = Math.floor(start * sr), b = Math.min(buf.length, Math.ceil(end * sr)), n = Math.max(1, b - a), fi = Math.min(n, Math.round((+$('#at-fin').value || 0) * sr)), fo = Math.min(n, Math.round((+$('#at-fout').value || 0) * sr)), chans = [];
  for (let c = 0; c < buf.numberOfChannels; c++) { const out = new Float32Array(n); out.set(buf.getChannelData(c).subarray(a, a + n));
    for (let i = 0; i < fi; i++) out[i] *= i / fi; for (let i = 0; i < fo; i++) out[n - 1 - i] *= i / fo; chans.push(out); }
  return { chans, sr, n };
}
function wavBytes({ chans, sr, n }) { // 16-bit PCM
  const ch = chans.length, bytes = n * ch * 2, ab = new ArrayBuffer(44 + bytes), dv = new DataView(ab), w = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); dv.setUint32(4, 36 + bytes, true); w(8, 'WAVE'); w(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, ch, true); dv.setUint32(24, sr, true); dv.setUint32(28, sr * ch * 2, true); dv.setUint16(32, ch * 2, true); dv.setUint16(34, 16, true); w(36, 'data'); dv.setUint32(40, bytes, true);
  let o = 44; for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { const v = clamp(chans[c][i], -1, 1); dv.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true); o += 2; }
  return new Uint8Array(ab);
}
async function make() { // -> { blob, file }
  const f = $('#at-fmt').value, wav = wavBytes(slice()), base = (name || 'sound') + ' (trimmed)';
  if (f === 'wav') return { blob: new Blob([wav], { type: 'audio/wav' }), file: base + '.wav' };
  const out = await api.encode(wav, f); return { blob: new Blob([out], { type: { mp3: 'audio/mpeg', ogg: 'audio/ogg', flac: 'audio/flac', m4a: 'audio/mp4' }[f] }), file: base + '.' + f };
}
let busy = false;
async function run(kind) {
  if (!buf || busy) return; busy = true; $('#at-save').disabled = $('#at-asset').disabled = true; status('Cutting…');
  try { const r = await make();
    if (kind === 'save') { await SMA.download(r.file, r.blob); status('Saved ' + r.file + ' (' + fmt(end - start) + ').'); }
    else { await SMA.addFiles([new File([r.blob], r.file, { type: r.blob.type })]); status('Added "' + r.file + '" to your library (Assets on Home, Sources, Media in Video).'); } }
  catch (e) { status(clean(e), true); } finally { busy = false; $('#at-save').disabled = $('#at-asset').disabled = !buf; }
}
$('#at-save').onclick = () => run('save'); $('#at-asset').onclick = () => run('asset');
const hb = $('#h-atrim'); if (hb) hb.onclick = () => SMA.setMode('atrim');
window.SMA_atrim = { open: openFile, state: () => ({ start, end, dur, head, playing: !!play }), make };
})();
