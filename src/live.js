// Sudo Make Live (the page side). The look and the way of working follow HopCast, the author's own streaming studio:
// a channel bar on top, a menu bar, one big preview, a Properties / Filters strip, docks (Scenes, Sources, Audio Mixer,
// Music Playlist, Notifications) that can sit above, below, left or right of the preview, a bottom bar with Go Live and Rec,
// and a tool column on the right. No account, any server you type in, several
// servers from one encode, keys kept encrypted on this computer, and no viewer numbers or platform nudges.
// The scene is drawn on a canvas here, sent to the main process as a WebM stream, encoded once and copied to every
// switched-on channel and to the recording (electron/live.js).
(() => {
'use strict';
const SMA_mediaURL = (s, el) => window.SMA.mediaURL(s, el); // a library file's address that works for copies and for files left where they are
const api = window.sma && window.sma.live, $ = s => document.querySelector(s);
if (!api) return;
$('#mode-live').hidden = false;
const hb = document.createElement('button'); hb.id = 'h-live'; hb.textContent = 'Go live'; $('#h-vtrim').after(hb); hb.onclick = () => window.SMA.setMode('live');
const el = (tag, attrs = {}, text) => Object.assign(document.createElement(tag), attrs, text !== undefined ? { textContent: text } : {});
const clean = e => String(e && e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
const uid = () => 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const RES = { '1280x720': [1280, 720], '1920x1080': [1920, 1080], '854x480': [854, 480], '2560x1440': [2560, 1440], '720x1280': [720, 1280], '1080x1920': [1080, 1920] };
const KEY = 'sma-live';

// ---------- icons (drawn here, simple outlines) ----------
const I = (d, w = 20) => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON = {
  plus: I('<path d="M12 5v14M5 12h14"/>'), speaker: I('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6"/>'), speakerOff: I('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/>'), gear: I('<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>'),
  trans: I('<path d="M4 5l6 7-6 7zM20 5l-6 7 6 7z"/>'), dual: I('<rect x="3" y="6" width="11" height="8" rx="1.5"/><rect x="15" y="3" width="6" height="12" rx="1.5"/><path d="M6 18h12"/>'), studio: I('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16M3 12h18"/>'), music: I('<path d="M9 18V6l10-2v12"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="16" r="2"/>'),
  brush: I('<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/>'), pen: I('<path d="M4 17c3-1 4-8 7-9s2 6 5 5 3-5 4-5"/>'), camera: I('<rect x="3" y="7" width="18" height="13" rx="2"/><circle cx="12" cy="13.5" r="3.5"/><path d="M9 7l1.5-2h3L15 7"/>'), bell: I('<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4"/>'),
  cam: I('<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3"/>'), mic: I('<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'), img: I('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="M4 18l5-5 4 4 3-3 4 4"/>'),
  screen: I('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>'), media: I('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9l5 3-5 3z"/>'), text: I('<path d="M5 6h14M12 6v13M9 19h6"/>'), color: I('<rect x="4" y="4" width="16" height="16" rx="2" fill="currentColor"/>'),
  chev: I('<path d="M6 9l6 6 6-6"/>', 14),
};
Object.assign(ICON, { prev: I('<path d="M6 5v14M19 5L9 12l10 7z"/>', 22), next: I('<path d="M18 5v14M5 5l10 7-10 7z"/>', 22), play: I('<path d="M7 4l13 8-13 8z"/>', 26), pause: I('<path d="M8 5v14M16 5v14"/>', 26), shuffle: I('<path d="M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3"/>', 20), loop: I('<path d="M17 3l3 3-3 3M4 11V9a3 3 0 0 1 3-3h13M7 21l-3-3 3-3M20 13v2a3 3 0 0 1-3 3H4"/>', 20), close: I('<path d="M6 6l12 12M18 6L6 18"/>', 14) });
function icons() {
  [['#hc-addscene', 'plus'], ['#hc-trans', 'trans'], ['#hc-addsrc', 'plus'], ['#hc-muteall', 'speaker'], ['#hc-mixset', 'gear'], ['#hc-resgear', 'gear']].forEach(([s, k]) => { $(s).innerHTML = ICON[k]; });
  $('#hc-coll i').innerHTML = ICON.chev;
}

// ---------- saved state ----------
let st; try { st = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
st = st || {};
if (st.scenes && !st.cols) st.cols = [{ id: uid(), name: 'Untitled', scenes: st.scenes, cur: st.cur || 0, sel: st.sel || null }]; delete st.scenes;
st = Object.assign({ cols: [{ id: uid(), name: 'Untitled', scenes: [{ id: uid(), name: 'Scene 1', items: [] }], cur: 0, sel: null }], col: 0, set: {}, audio: [{ id: uid(), name: 'Mic/Aux', device: '', vol: 1, mute: false }], profiles: {}, trans: { type: 'cut', ms: 300 }, chbar: true, docks: { scenes: true, sources: true, mixer: true }, snap: { on: true, sens: 10, edge: true, other: true, center: false }, studio: false, music: { files: [], vol: 1, i: 0, shuffle: false, loop: 'all' } }, st);
st.music = Object.assign({ files: [], vol: 1, i: 0, shuffle: false, loop: 'all' }, st.music);
st.fs = [13, 15, 17].includes(+st.fs) ? +st.fs : 13;
st.set = Object.assign({ res: '1280x720', fps: 30, vbr: 4500, abr: 160, encoder: 'x264', preset: 'veryfast', recFormat: 'mkv', alsoRecord: false, keepRec: false, replayAuto: false, keepReplay: false, replaySecs: 20, dual: false, vres: '720x1280', vx: 50 }, st.set);
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st, (k, v) => (k[0] === '_' || k === 'err' ? undefined : v))); } catch (e) {} };
const colo = () => st.cols[Math.min(st.col, st.cols.length - 1)];
const scene = () => colo().scenes[Math.min(colo().cur, colo().scenes.length - 1)];
let progId = null; // the scene being sent out (differs from the selected one in studio mode)
const progScene = () => (st.studio && progId && colo().scenes.find(s => s.id === progId)) || scene();
const item = id => scene().items.find(i => i.id === id);
let info = { nvenc: false, protocols: ['rtmp', 'rtmps', 'srt'], recordDir: '' }, channels = [], status = { live: false }, notices = [], unread = 0;
const flash = t => { const n = $('#hc-note'); n.textContent = t; n.hidden = !t; clearTimeout(flash.t); if (t) flash.t = setTimeout(() => { n.hidden = true; }, 9000); };
const notify = t => { notices.unshift({ t, at: Date.now() }); notices.length = Math.min(notices.length, 40); if (!visible('notes')) unread++; sidebar(); renderNotes(); flash(t); };
api.info().then(i => { info = i; });
api.channels().then(c => { channels = c; chbar(); });
const canvas = $('#lv-canvas'), ctx = canvas.getContext('2d'), pvc = el('canvas', { width: 1280, height: 720 }), pctx = pvc.getContext('2d');
$('#hc-stage-e').append(pvc);
const editCanvas = () => (st.studio ? pvc : canvas);
function sizeCanvas(scale) {
  const [w, h] = RES[st.set.res] || RES['1280x720']; if (canvas.width === w && canvas.height === h) return;
  if (scale) { const kx = w / canvas.width, ky = h / canvas.height; st.cols.forEach(c => c.scenes.forEach(s => s.items.forEach(i => { i.x *= kx; i.y *= ky; i.w *= kx; i.h *= ky; }))); }
  canvas.width = w; canvas.height = h; pvc.width = w; pvc.height = h;
}
sizeCanvas(false);
// Dual output: a second, upright picture (for phones and short video) cut out of the main one. Drag it in its preview to choose which part is kept.
const vcv = el('canvas', { id: 'lv-vcanvas', width: 720, height: 1280 }), vctx = vcv.getContext('2d');
const vBox = el('div', { className: 'hc-pv', id: 'hc-vbox' }); vBox.append(el('div', { className: 'hc-lbl', textContent: 'Vertical (drag to choose the part that is kept)' }), el('div', { className: 'hc-stage' }));
vBox.lastChild.append(vcv); $('#hc-preview').append(vBox);
function sizeV() { const [w, h] = RES[st.set.vres] || RES['720x1280']; if (vcv.width !== w || vcv.height !== h) { vcv.width = w; vcv.height = h; } vBox.classList.toggle('on', !!st.set.dual); }
function drawV() { if (!st.set.dual) return; const cw = canvas.width, ch = canvas.height, k = Math.max(vcv.width / cw, vcv.height / ch), sw = vcv.width / k, sh = vcv.height / k, sx = (cw - sw) * (st.set.vx / 100), sy = (ch - sh) / 2; vctx.drawImage(canvas, sx, sy, sw, sh, 0, 0, vcv.width, vcv.height); }
vcv.addEventListener('pointerdown', ev => { ev.preventDefault(); vcv.setPointerCapture(ev.pointerId); const x0 = ev.clientX, v0 = st.set.vx; const mv = e => { const r = vcv.getBoundingClientRect(), cw = canvas.width, ch = canvas.height, k = Math.max(vcv.width / cw, vcv.height / ch), sw = vcv.width / k, span = cw - sw; if (span <= 1) return; const srcDx = (e.clientX - x0) / r.width * sw; st.set.vx = Math.max(0, Math.min(100, v0 - srcDx / span * 100)); };
  const up = () => { vcv.removeEventListener('pointermove', mv); vcv.removeEventListener('pointerup', up); save(); }; vcv.addEventListener('pointermove', mv); vcv.addEventListener('pointerup', up); });

// ---------- audio ----------
let actx = null, mixDest = null; const inputs = new Map(); // audio input id -> { stream, gain, an }
// a silent tone is kept playing in the mix: with no working microphone the recorder would otherwise wait for sound forever and write nothing
const ensureAudio = () => { if (!actx) { actx = new AudioContext({ sampleRate: 48000 }); mixDest = actx.createMediaStreamDestination(); const sil = actx.createOscillator(), sg = actx.createGain(); sg.gain.value = 0; sil.connect(sg); sg.connect(mixDest); sil.start(); } if (actx.state === 'suspended') actx.resume(); return actx; };
let deskReady = null, deskHooked = false;
async function openDesk(a) { // desktop audio: on Linux raw sound from the main process, on Windows system loopback from the screen-capture API
  const api = window.sma && window.sma.deskaudio, gain = actx.createGain(), an = actx.createAnalyser(); an.fftSize = 512; gain.gain.value = a.mute ? 0 : a.vol; gain.connect(an); gain.connect(mixDest);
  if (!api) throw new Error('Desktop audio needs the desktop app');
  const info = await api.list(); if (!info.ok) throw new Error(info.why || 'Desktop audio is not available here');
  if (info.mode === 'loopback') { const s = await navigator.mediaDevices.getDisplayMedia({ audio: true, video: true }); s.getVideoTracks().forEach(t => t.stop()); if (!s.getAudioTracks().length) throw new Error('No system sound was offered'); actx.createMediaStreamSource(new MediaStream(s.getAudioTracks())).connect(gain); inputs.set(a.id, { stream: s, gain, an }); return; }
  if (!deskReady) deskReady = actx.audioWorklet.addModule('src/deskaudio-worklet.js'); await deskReady;
  const node = new AudioWorkletNode(actx, 'sma-desk', { numberOfInputs: 0, outputChannelCount: [2] }); node.connect(gain);
  if (!deskHooked) { deskHooked = true; api.onData((id, buf) => { const i = inputs.get(id); if (i && i.node) i.node.port.postMessage(buf, [buf]); }); api.onEnded((id, code, err) => { const x = st.audio.find(q => q.id === id); if (x && inputs.has(id)) { closeInput(id); x.err = 'Desktop audio stopped. ' + (err || ''); mixer(); } }); }
  inputs.set(a.id, { stream: { getTracks: () => [] }, gain, an, node, stop: () => api.stop(a.id) }); await api.start(a.id, a.source || '');
}
async function openInput(a) {
  ensureAudio(); closeInput(a.id);
  if (a.kind === 'desk') { try { await openDesk(a); a.err = ''; } catch (e) { closeInput(a.id); a.err = clean(e); } mixer(); return; }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: a.device ? { exact: a.device } : undefined, echoCancellation: false, noiseSuppression: false, autoGainControl: false }, video: false });
    const src = actx.createMediaStreamSource(stream), gain = actx.createGain(), an = actx.createAnalyser(); an.fftSize = 512; gain.gain.value = a.mute ? 0 : a.vol; src.connect(gain); gain.connect(an); gain.connect(mixDest);
    inputs.set(a.id, { stream, gain, an }); a.err = '';
  } catch (e) { a.err = 'No access to this input'; }
  mixer();
}
function closeInput(id) { const i = inputs.get(id); if (i) { if (i.stop) i.stop(); if (i.node) try { i.node.disconnect(); } catch (e) {} i.stream.getTracks().forEach(t => t.stop()); try { i.gain.disconnect(); } catch (e) {} inputs.delete(id); } }
const levelOf = an => { const b = new Uint8Array(an.fftSize); an.getByteTimeDomainData(b); let m = 0; for (const v of b) m = Math.max(m, Math.abs(v - 128)); return m / 128; };
async function audioDevices(kind = 'audioinput') { try { const s = await navigator.mediaDevices.getUserMedia({ audio: true }); s.getTracks().forEach(t => t.stop()); } catch (e) {} return (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === kind); }
let allMuted = false;
const dB = v => (v <= 0.0005 ? '-∞' : (20 * Math.log10(v)).toFixed(1)) + ' dB';
function mixer() {
  const box = $('#lv-mixer'); box.textContent = '';
  const rows = [...st.audio.map(a => ({ a, name: a.name })), ...(music.el ? [{ name: 'Music' }] : [])];
  if (!rows.length) box.append(el('p', { className: 'hc-empty', textContent: 'No audio inputs. Use the + Source menu to add one.' }));
  rows.forEach(r => {
    const a = r.a, row = el('div', { className: 'hc-ch2' }), name = el('span', { className: 'hc-nm', textContent: r.name, title: r.name + (a ? ' (double-click to rename)' : '') }), db = el('span', { className: 'hc-db', textContent: '· ' + dB(a ? a.vol : st.music.vol) });
    const meter = el('div', { className: 'hc-meter' }); const bar = el('i'); meter.append(bar); (a || music)._bar = bar;
    const vol = el('input', { type: 'range', min: 0, max: 2, step: 0.01, value: a ? a.vol : st.music.vol, title: 'Volume' });
    const mute = el('button', { innerHTML: (a ? a.mute : music.mute) ? ICON.speakerOff : ICON.speaker, title: 'Mute', className: 'hc-ib' }), more = el('button', { textContent: '⋮', title: 'More', className: 'hc-ib' });
    if (a) {
      name.ondblclick = () => renameInline(name, a.name, v => { a.name = v; save(); mixer(); });
      vol.oninput = () => { a.vol = +vol.value; db.textContent = '· ' + dB(a.vol); const i = inputs.get(a.id); if (i && !a.mute) i.gain.gain.value = a.vol; save(); };
      mute.onclick = () => { a.mute = !a.mute; const i = inputs.get(a.id); if (i) i.gain.gain.value = a.mute ? 0 : a.vol; save(); mixer(); };
      more.onclick = ev => { const b = ev.currentTarget.getBoundingClientRect(); showMenu(b.left, b.bottom + 2, [{ label: 'Rename', fn: () => renameInline(name, a.name, v => { a.name = v; save(); mixer(); }) }, { label: 'Audio settings…', fn: () => settingsDialog('Audio') }, 'sep', { label: 'Remove', danger: true, fn: () => { closeInput(a.id); st.audio = st.audio.filter(x => x !== a); save(); mixer(); } }]); };
    } else {
      vol.oninput = () => { st.music.vol = +vol.value; db.textContent = '· ' + dB(st.music.vol); if (music.gain && !music.mute) music.gain.gain.value = st.music.vol; save(); };
      mute.onclick = () => { music.mute = !music.mute; if (music.gain) music.gain.gain.value = music.mute ? 0 : st.music.vol; mixer(); };
      more.onclick = ev => { const b = ev.currentTarget.getBoundingClientRect(); showMenu(b.left, b.bottom + 2, [{ label: 'Show the Music Playlist', fn: () => { if (!visible('music')) toggleDock('music'); } }]); };
    }
    const l1 = el('div', { className: 'hc-l1' }), l3 = el('div', { className: 'hc-l3' }); l1.append(name, db); l3.append(vol, mute, more); row.append(l1, meter, l3); if (a && a.err) row.append(el('small', { className: 'hc-bad', textContent: a.err })); box.append(row);
  });
}
function renameInline(node, value, done) {
  const i = el('input', { value, className: 'hc-rn' }); node.replaceWith(i); i.focus(); i.select(); let fin = false;
  const end = ok => { if (fin) return; fin = true; if (ok && i.value.trim()) done(i.value.trim()); else done(value); };
  i.onkeydown = ev => { if (ev.key === 'Enter') end(true); else if (ev.key === 'Escape') end(false); ev.stopPropagation(); }; i.onblur = () => end(true);
}

// ---------- music (the note icon): files from Sources, played into the mix ----------
const music = { el: null, gain: null, mute: false, _bar: null, an: null };
const musicLib = () => st.music.files.map(libSrc).filter(Boolean);
function musicNext(dir) { const n = musicLib().length, i = st.music.i; if (st.music.shuffle && n > 1) { let j; do { j = Math.floor(Math.random() * n); } while (j === i); return j; } return (i + dir + n) % Math.max(1, n); }
function playMusic(i) {
  const lib = musicLib(); if (!lib.length) return stopMusic();
  st.music.i = (i + lib.length) % lib.length; const s = lib[st.music.i]; ensureAudio(); save();
  if (!music.el) { music.el = el('audio', {}); music.el.onended = () => { const last = !st.music.shuffle && st.music.i === musicLib().length - 1; if (st.music.loop === 'one') playMusic(st.music.i); else if (st.music.loop === 'off' && last) { music.el.currentTime = 0; renderMusic(); } else playMusic(musicNext(1)); }; for (const ev of ['timeupdate', 'loadedmetadata', 'play', 'pause', 'ended']) music.el.addEventListener(ev, musicTick);
    const sn = actx.createMediaElementSource(music.el); music.gain = actx.createGain(); music.an = actx.createAnalyser(); music.an.fftSize = 512; music.gain.gain.value = st.music.vol; sn.connect(music.gain); music.gain.connect(music.an); music.gain.connect(mixDest); music.gain.connect(actx.destination); }
  music.el.src = SMA_mediaURL(s, music.el); music.el.play().catch(() => {}); mixer(); sidebar(); renderMusic();
}
function stopMusic() { if (music.el) { music.el.pause(); music.el.removeAttribute('src'); } mixer(); sidebar(); renderMusic(); }
function musicToggle() { const lib = musicLib(); if (!lib.length) return musicDialog(); if (!music.el || !music.el.getAttribute('src')) return playMusic(st.music.i); if (music.el.paused) music.el.play().catch(() => {}); else music.el.pause(); }

// ---------- the scene (drawn on the canvases) ----------
const rt = new Map(); // item id -> { el, stream, err }
function libSrc(id) { return window.SMA.getSources().find(s => s.id === id); }
async function runtime(it) {
  if (rt.has(it.id)) return rt.get(it.id); const r = { el: null, stream: null, err: '' }; rt.set(it.id, r);
  try {
    if (it.kind === 'image') { const s = libSrc(it.src); if (!s) throw new Error('This picture is no longer in Sources'); const im = new Image(); im.src = SMA_mediaURL(s, im); await im.decode(); r.el = im; }
    else if (it.kind === 'media') { const s = libSrc(it.src); if (!s) throw new Error('This file is no longer in Sources'); const v = el('video', { loop: !!it.loop, playsInline: true }); v.src = SMA_mediaURL(s, v); await v.play().catch(() => {}); r.el = v;
      ensureAudio(); const sn = actx.createMediaElementSource(v), g = actx.createGain(); g.gain.value = it.vol ?? 1; sn.connect(g); g.connect(mixDest); r.gain = g; }
    else if (it.kind === 'screen' || it.kind === 'camera') {
      if (it.kind === 'screen' && !it.sourceId) throw new Error('Choose a screen or window');
      const c = it.kind === 'screen' ? { audio: false, video: { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: it.sourceId, maxFrameRate: 60 } } } : { audio: false, video: { deviceId: it.device ? { exact: it.device } : undefined, width: { ideal: 1280 }, height: { ideal: 720 } } };
      const stream = await navigator.mediaDevices.getUserMedia(c), v = el('video', { srcObject: stream, muted: true, playsInline: true }); await v.play(); r.stream = stream; r.el = v;
      if (!it.w) fitItem(it, v.videoWidth, v.videoHeight);
    }
    else if (it.kind === 'vtuber') { // a VTuber avatar: its own camera, microphone and model, drawn onto a canvas that is composited like any picture
      const VT = window.SMA_vt; if (!VT) throw new Error('The VTuber studio is not available'); const cfg = VT.mergeCfg(it.cfg); if (!cfg.model) throw new Error('No model chosen for this VTuber');
      const sess = new VT.Session(cfg); r.sess = sess; await sess.load(cfg.model); await sess.applyTrackers(); const D = sess.cfg.display, cvs = el('canvas', { width: D.width, height: D.height }), x = cvs.getContext('2d'); r.el = cvs;
      const tick = () => { if (!rt.has(it.id) || rt.get(it.id) !== r) return; const d = sess.cfg.display; sess.frame(performance.now()); const c = sess.rig.render(d.width, d.height); if (cvs.width !== d.width || cvs.height !== d.height) { cvs.width = d.width; cvs.height = d.height; } x.clearRect(0, 0, cvs.width, cvs.height); if (d.bg === 'color') { x.fillStyle = d.color; x.fillRect(0, 0, cvs.width, cvs.height); } if (c) x.drawImage(c, 0, 0); r.timer = setTimeout(tick, 1000 / d.fps); }; tick();
      r.stop = () => { clearTimeout(r.timer); sess.stop(); }; if (!it.w) fitItem(it, D.width, D.height);
    }
  } catch (e) { r.err = clean(e); }
  list(); return r;
}
function fitItem(it, w, h, fill) { const k = (fill ? Math.max : Math.min)(canvas.width / w, canvas.height / h); it.w = w * k; it.h = h * k; it.x = (canvas.width - it.w) / 2; it.y = (canvas.height - it.h) / 2; save(); }
function dropRuntime(id) { const r = rt.get(id); if (!r) return; if (r.stop) try { r.stop(); } catch (e) {} if (r.stream) r.stream.getTracks().forEach(t => t.stop()); if (r.el && r.el.pause) r.el.pause(); if (r.gain) try { r.gain.disconnect(); } catch (e) {} rt.delete(id); }
const fxCss = fx => (fx ? `brightness(${fx.brightness ?? 1}) contrast(${fx.contrast ?? 1}) saturate(${fx.saturate ?? 1}) blur(${fx.blur ?? 0}px) grayscale(${fx.gray ?? 0})` : 'none');
function drawItem(c, it) {
  if (it.visible === false) return;
  c.save(); const fx = it.fx; if (fx) { c.globalAlpha = fx.opacity ?? 1; c.filter = fxCss(fx); }
  if (fx && fx.mirror) { c.translate(it.x + it.w / 2, 0); c.scale(-1, 1); c.translate(-(it.x + it.w / 2), 0); }
  if (it.kind === 'color') { c.fillStyle = it.color || '#000'; c.fillRect(it.x, it.y, it.w, it.h); }
  else if (it.kind === 'text') {
    c.font = `${it.bold ? '700 ' : ''}${it.size}px ${window.SMA.cssFamily(it.font || 'Arial')}`; c.fillStyle = it.color; c.textBaseline = 'top'; const lines = String(it.text).split('\n'), lh = it.size * 1.2; let w = 0;
    lines.forEach((l, k) => { w = Math.max(w, c.measureText(l).width); if (it.stroke) { c.lineWidth = it.size / 8; c.strokeStyle = '#000'; c.lineJoin = 'round'; c.strokeText(l, it.x, it.y + k * lh); } c.fillText(l, it.x, it.y + k * lh); }); it.w = w; it.h = lines.length * lh;
  } else {
    const r = rt.get(it.id); if (!r) { runtime(it); }
    else if (r.el && (r.el.videoWidth || r.el.naturalWidth || (r.el.tagName === 'CANVAS' && r.el.width))) { try { c.drawImage(r.el, it.x, it.y, it.w, it.h); } catch (e) {} }
    else { c.fillStyle = '#222'; c.fillRect(it.x, it.y, it.w || 320, it.h || 180); c.fillStyle = '#aaa'; c.font = '20px sans-serif'; c.textBaseline = 'middle'; c.fillText(r.err || 'Waiting for the source…', it.x + 12, it.y + (it.h || 180) / 2); }
  }
  c.restore();
}
// scene changes: Cut or Fade
let snapCv = null, fadeAt = 0;
function switchProgram(to) { if (st.trans.type === 'fade') { snapCv = snapCv || document.createElement('canvas'); snapCv.width = canvas.width; snapCv.height = canvas.height; snapCv.getContext('2d').drawImage(canvas, 0, 0); fadeAt = performance.now(); } progId = to; }
// the pen (sidebar): drawn on top of everything, so it is in the stream too
const pen = { on: false, strokes: [], color: '#ffe600', w: 6 };
function drawPen(c) { c.save(); c.lineCap = c.lineJoin = 'round'; pen.strokes.forEach(s => { c.strokeStyle = s.color; c.lineWidth = s.w; c.beginPath(); s.pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); if (s.pts.length === 1) c.lineTo(s.pts[0][0] + 0.1, s.pts[0][1]); c.stroke(); }); c.restore(); }
function paint(c, s) { c.fillStyle = '#000'; c.fillRect(0, 0, canvas.width, canvas.height); s.items.forEach(it => drawItem(c, it)); }
let timer = null;
function loop() {
  clearInterval(timer); timer = setInterval(() => {
    paint(ctx, progScene());
    if (fadeAt) { const k = (performance.now() - fadeAt) / st.trans.ms; if (k >= 1) fadeAt = 0; else { ctx.globalAlpha = 1 - k; ctx.drawImage(snapCv, 0, 0); ctx.globalAlpha = 1; } }
    drawPen(ctx); if (st.studio) paint(pctx, scene()); drawV();
    meters(); overlay();
  }, 1000 / st.set.fps);
}
function meters() { st.audio.forEach(a => { const i = inputs.get(a.id); if (a._bar) a._bar.style.width = (i && !a.mute ? Math.min(100, levelOf(i.an) * 160) : 0) + '%'; }); if (music._bar && music.an) music._bar.style.width = (music.el && !music.el.paused && !music.mute ? Math.min(100, levelOf(music.an) * 160) : 0) + '%'; }

// ---------- selecting and moving on the preview (with snapping) ----------
const stageEl = $('#lv-stage'), selBox = $('#lv-sel');
function overlay() {
  const it = colo().sel && item(colo().sel), host = st.studio ? $('#hc-stage-e') : stageEl; if (selBox.parentNode !== host) host.append(selBox);
  if (!it || it.visible === false || pen.on) { selBox.hidden = true; return; } selBox.hidden = false;
  const ec = editCanvas(), cr = ec.getBoundingClientRect(), hr = host.getBoundingClientRect(), k = cr.width / ec.width; Object.assign(selBox.style, { left: cr.left - hr.left + it.x * k + 'px', top: cr.top - hr.top + it.y * k + 'px', width: it.w * k + 'px', height: it.h * k + 'px' }); // the picture is centred inside its box, so measure from the canvas itself
}
const pt = (ev, c = editCanvas()) => { const r = c.getBoundingClientRect(); return [(ev.clientX - r.left) / r.width * c.width, (ev.clientY - r.top) / r.height * c.height]; };
let drag = null;
function snapMove(it) {
  const S = st.snap; if (!S.on) return; const T = S.sens * canvas.width / Math.max(1, editCanvas().getBoundingClientRect().width), W = canvas.width, H = canvas.height;
  const xs = [], ys = []; if (S.edge) { xs.push(0, W); ys.push(0, H); } if (S.center) { xs.push(W / 2); ys.push(H / 2); }
  if (S.other) scene().items.forEach(o => { if (o === it || o.visible === false) return; xs.push(o.x, o.x + o.w); ys.push(o.y, o.y + o.h); });
  const best = (edges, targets) => { let b = null; for (const e of edges) for (const t of targets) { const d = t - e; if (Math.abs(d) <= T && (b === null || Math.abs(d) < Math.abs(b))) b = d; } return b; };
  const dx = best([it.x, it.x + it.w], xs), dy = best([it.y, it.y + it.h], ys); if (dx !== null) it.x += dx; if (dy !== null) it.y += dy;
}
function down(ev, c, host) {
  if (ev.button !== 0) return; const [px, py] = pt(ev, c);
  if (pen.on) { pen.strokes.push({ color: pen.color, w: pen.w, pts: [[px, py]] }); drag = { kind: 'pen' }; host.setPointerCapture(ev.pointerId); return; }
  if (ev.target.classList.contains('lv-h')) { const it = item(colo().sel); drag = { kind: 'size', it, px, py, o: { ...it } }; }
  else { const hit = [...scene().items].reverse().find(i => i.visible !== false && px >= i.x && px <= i.x + i.w && py >= i.y && py <= i.y + i.h); if (!hit) { colo().sel = null; list(); return; } colo().sel = hit.id; list(); if (hit.lock) return; drag = { kind: 'move', it: hit, px, py, o: { ...hit } }; }
  host.setPointerCapture(ev.pointerId); ev.preventDefault();
}
function move(ev, c) { if (!drag) return; const [px, py] = pt(ev, c); if (drag.kind === 'pen') { pen.strokes[pen.strokes.length - 1].pts.push([px, py]); return; } const dx = px - drag.px, dy = py - drag.py, it = drag.it;
  if (drag.kind === 'move') { it.x = drag.o.x + dx; it.y = drag.o.y + dy; if (!ev.altKey) snapMove(it); } else { const r = drag.o.w / (drag.o.h || 1); it.w = Math.max(20, drag.o.w + dx); it.h = ev.shiftKey || it.kind === 'text' ? it.w / r : Math.max(20, drag.o.h + dy); if (it.kind === 'text') it.size = Math.max(8, Math.round(drag.o.size * it.w / drag.o.w)); } }
function up() { if (drag) { drag = null; save(); } }
[[canvas, stageEl], [pvc, $('#hc-stage-e')]].forEach(([c, host]) => {
  host.addEventListener('pointerdown', ev => { if ((host === stageEl) === !!st.studio) return; down(ev, c, host); }); // in studio mode only the Preview side is edited
  host.addEventListener('pointermove', ev => move(ev, c)); host.addEventListener('pointerup', up);
  host.addEventListener('dblclick', ev => { if ((host === stageEl) === !!st.studio) return; const it = colo().sel && item(colo().sel); if (it && !pen.on) propsDialog(it); });
  host.addEventListener('contextmenu', ev => { ev.preventDefault(); if (pen.on) { pen.strokes = []; return; } if ((host === stageEl) === !!st.studio) return; const [px, py] = pt(ev, c), hit = [...scene().items].reverse().find(i => i.visible !== false && px >= i.x && px <= i.x + i.w && py >= i.y && py <= i.y + i.h);
    if (hit) { colo().sel = hit.id; list(); } window.SMA_CTX && showMenu(ev.clientX, ev.clientY, hit ? itemMenu(hit) : [{ label: 'Add a source…', fn: addDialog }]); });
});

// ---------- channel bar ----------
const kindName = { rtmp: 'Custom RTMP', rtmps: 'Custom RTMPS', srt: 'Custom SRT', rist: 'Custom RIST' };
function chbar() {
  $('#hc-chbar').classList.toggle('off', !st.chbar); $('#hc-chtoggle').textContent = st.chbar ? '⌃' : '⌄';
  const box = $('#hc-chlist'); box.textContent = ''; if (!st.chbar) return;
  channels.forEach(c => {
    const d = status.dests && status.dests.find(x => x.id === c.id || x.id === 'v:' + c.id), chip = el('div', { className: 'hc-chip' + (c.enabled ? ' on' : '') });
    const av = el('span', { className: 'hc-av', textContent: (c.name.trim()[0] || '?').toUpperCase() }); const nm = el('span', { className: 'hc-chn', textContent: c.name, title: kindName[c.type] + ' · ' + (c.enabled ? 'goes live with Go Live (click to switch off)' : 'switched off (click to switch on)') });
    chip.append(av, nm); if (d && d.state !== 'stopped') chip.append(el('span', { className: 'hc-pill ' + d.state, textContent: ({ live: 'Online', starting: 'Connecting', retrying: 'Retrying', failed: 'Failed' })[d.state] || '' }));
    chip.onclick = async () => { c.enabled = !c.enabled; await persistChannels(); if (status.live) { try { if (c.enabled) await api.destStart(c.id); else await api.destStop(c.id); } catch (e) { notify(clean(e)); } } chbar(); };
    const mo = el('button', { textContent: '⋮', className: 'hc-ib', title: 'Edit or remove this channel' }); mo.onclick = ev => { ev.stopPropagation(); const r = mo.getBoundingClientRect(); showMenu(r.left, r.bottom, [{ label: 'Edit', fn: () => channelDialog(c) }, { label: 'Remove', danger: true, fn: async () => { if (!confirm(`Remove the channel "${c.name}" and its stream key?`)) return; if (status.live) await api.destStop(c.id).catch(() => {}); channels = channels.filter(x => x !== c); await persistChannels(); chbar(); } }]); };
    chip.append(mo); box.append(chip);
  });
  const add = el('button', { className: 'hc-addch', textContent: channels.length ? '+ Channel' : 'Custom RTMP', title: 'Add a channel: any RTMP, SRT or RIST server you type in' }); add.onclick = () => channelDialog(); box.append(add);
}
function persistChannels() { return api.saveChannels(channels).then(c => { channels = c; }).catch(() => {}); }
$('#hc-chmenu').onclick = ev => { const r = ev.target.getBoundingClientRect(); showMenu(r.left, r.bottom + 2, [{ label: 'Add channels', fn: () => channelDialog() }, { label: 'Reset live info', fn: () => { if (!status.live) status = { live: false }; chbar(); } }]); };
$('#hc-chtoggle').onclick = () => { st.chbar = !st.chbar; save(); chbar(); };

// ---------- dialogs (HopCast style: dark, title strip, buttons at the bottom) ----------
function dlg({ title, body, buttons, wide, strip, cancel, cls }) {
  if (document.visibilityState === 'hidden' && window.sma.tray) window.sma.tray.show(); // a question needs the window: bring it back from the tray
  document.getElementById('hcdlg')?.remove(); const back = el('div', { id: 'hcdlg' }), box = el('div', { className: 'hc-box' + (wide ? ' wide' : '') + (cls ? ' ' + cls : '') }); const close = () => back.remove(), dismiss = () => { if (cancel) cancel(); close(); };
  const x = el('button', { className: 'hc-x', textContent: '✕', title: 'Close' }); x.onclick = dismiss; box.append(el('div', { className: 'hc-strip2', textContent: strip || '' }), x);
  const inner = el('div', { className: 'hc-inner' }); if (title) inner.append(el('h2', { textContent: title })); const content = el('div', { className: 'hc-content' }); inner.append(content); box.append(inner);
  const bar = el('div', { className: 'hc-btns' }); box.append(bar); back.append(box); document.body.append(back); const d = { close, content, bar, buttons: {} };
  (buttons || []).forEach(b => { const bt = el('button', { textContent: b.label, className: (b.primary ? 'hc-pri ' : '') + (b.left ? 'hc-left' : '') }); bt.disabled = !!b.disabled; bt.onclick = async () => { if (b.fn) { const r = await b.fn(d); if (r === false) return; } if (b.cancel) { if (cancel) cancel(); } close(); }; bar.append(bt); d.buttons[b.label] = bt; });
  back.onclick = ev => { if (ev.target === back) dismiss(); }; body(content, d); return d;
}
const field = (label, node, req, hint) => { const r = el('div', { className: 'hc-row' }); const l = el('label', { textContent: label }); if (req) l.append(el('b', { className: 'req', textContent: ' *' })); const c = el('div', { className: 'hc-cell' }); c.append(node); if (hint) c.append(el('small', { textContent: hint })); r.append(l, c); return r; };
const check = (label, on, set, hint) => { const w = el('label', { className: 'hc-chk' }); const i = el('input', { type: 'checkbox', checked: !!on }); i.onchange = () => set(i.checked); w.append(i, label); if (hint) w.append(el('small', { textContent: hint })); return w; };
function channelDialog(existing) {
  const c = existing ? { ...existing } : { id: uid(), name: '', type: 'rtmp', url: '', key: '', user: '', pass: '', enabled: true }, tp = el('select');
  [['rtmp', 'User Input (RTMP)'], ['rtmps', 'User Input (RTMPS)'], ['srt', 'User Input (SRT)'], ['rist', 'User Input (RIST)']].forEach(([v, n]) => tp.add(new Option(n + (info.protocols.includes(v) ? '' : ' (this FFmpeg lacks it)'), v))); tp.value = c.type;
  dlg({ title: 'Custom Channel', buttons: [{ label: 'Save', primary: true, disabled: true, fn: async () => { c.url = c.url.trim(); if (!new RegExp('^' + c.type + '://\\S+$', 'i').test(c.url)) { alert('The server address must start with ' + c.type + '://'); return false; } const i = channels.findIndex(x => x.id === c.id); if (i >= 0) channels[i] = c; else channels.push(c); await persistChannels(); chbar(); } }, { label: 'Cancel' }],
    body: (box, d) => {
      const url = el('input', { value: c.url, placeholder: c.type + '://server.example.com/app', spellcheck: false, id: 'hcc-url' }), key = el('input', { type: 'password', value: c.key, autocomplete: 'off', spellcheck: false, id: 'hcc-key' }), name = el('input', { value: c.name, id: 'hcc-name' });
      const ok = () => { d.buttons.Save.disabled = !(url.value.trim() && name.value.trim() && (c.type.startsWith('rtmp') ? key.value.trim() : true)); };
      let autopaste = true; url.oninput = () => { c.url = url.value; ok(); }; name.oninput = () => { c.name = name.value; ok(); }; key.oninput = () => { c.key = key.value; ok(); };
      key.onpaste = ev => { if (!autopaste) return; const t = (ev.clipboardData.getData('text') || '').trim(); if (/\//.test(t)) { ev.preventDefault(); key.value = t.split('/').pop().split('?')[0]; c.key = key.value; ok(); } };
      const eye = el('button', { textContent: 'Show', className: 'hc-mini' }); eye.onclick = () => { key.type = key.type === 'password' ? 'text' : 'password'; eye.textContent = key.type === 'password' ? 'Show' : 'Hide'; };
      const build = () => { box.textContent = ''; box.append(field('URL', tp, true), field('', url)); const w = el('div', { className: 'hc-inl' }); w.append(key, eye); box.append(field('Stream Key', w, c.type.startsWith('rtmp'), c.type === 'srt' ? 'Sent as the SRT stream id (optional).' : ''));
        const ap = el('div', { className: 'hc-row' }), apc = el('div', { className: 'hc-cell' }); apc.append(check('Auto-paste stream key only', autopaste, v => { autopaste = v; }, 'Even if you copy along with the URL, only the stream key will be entered automatically.')); ap.append(el('label'), apc); box.append(ap);
        if (c.type.startsWith('rtmp')) { const u = el('input', { value: c.user, placeholder: 'optional' }), p = el('input', { type: 'password', value: c.pass, placeholder: 'optional' }); u.oninput = () => { c.user = u.value; }; p.oninput = () => { c.pass = p.value; }; box.append(field('ID', u), field('Password', p)); }
        box.append(field('Stream Name', name, true)); const vr = el('div', { className: 'hc-row' }), vc = el('div', { className: 'hc-cell' }); vc.append(check('Send the vertical picture (Dual output)', !!c.vertical, v => { c.vertical = v; }, 'Used only when Dual output is on. Otherwise this channel gets the normal picture.')); vr.append(el('label'), vc); box.append(vr); ok(); };
      tp.onchange = () => { c.type = tp.value; build(); }; build();
    } });
}
function propsDialog(it) {
  dlg({ title: it.name + ' · Properties', buttons: [{ label: 'OK', primary: true }], body: box => {
    const num = (k, min) => { const i = el('input', { type: 'number', value: Math.round(it[k] * 10) / 10, min }); i.oninput = () => { it[k] = +i.value || 0; save(); }; return i; };
    const colorIn = k => { const c = el('input', { type: 'color', value: it[k] }); c.oninput = () => { it[k] = c.value; save(); }; return c; };
    box.append(field('X', num('x')), field('Y', num('y')), field('Width', num('w', 1)), field('Height', num('h', 1)));
    const bar = el('div', { className: 'hc-inl' }); [['Fit', () => fitItem(it, it.w || 1, it.h || 1)], ['Fill', () => fitItem(it, it.w || 1, it.h || 1, true)], ['Stretch', () => { Object.assign(it, { x: 0, y: 0, w: canvas.width, h: canvas.height }); save(); }]].forEach(([l, fn]) => { const b = el('button', { textContent: l, className: 'hc-mini' }); b.onclick = () => { fn(); propsDialog(it); }; bar.append(b); }); box.append(field('Size', bar));
    box.append(check('Lock this source in place', it.lock, v => { it.lock = v; save(); }));
    if (it.design) { const eb = el('button', { textContent: 'Edit the drawing…', className: 'hc-pri' }); eb.onclick = drawOnStream; box.append(eb); }
    if (it.kind === 'text') { const t = el('textarea', { value: it.text }); t.oninput = () => { it.text = t.value; save(); }; box.append(field('Text', t), field('Size', num('size', 8)), field('Color', colorIn('color')), check('Outline', it.stroke, v => { it.stroke = v; save(); }));
      if (window.SMA_FONTS) box.append(field('Font', window.SMA_FONTS.pick(it.font || 'Arial', n => { it.font = n; save(); }))); }
    if (it.kind === 'color') box.append(field('Color', colorIn('color')));
    if (it.kind === 'media') { box.append(check('Loop', it.loop, v => { it.loop = v; const r = rt.get(it.id); if (r && r.el) r.el.loop = v; save(); }), field('Volume', (() => { const c = el('input', { type: 'range', min: 0, max: 2, step: 0.01, value: it.vol ?? 1 }); c.oninput = () => { it.vol = +c.value; const r = rt.get(it.id); if (r && r.gain) r.gain.gain.value = it.vol; save(); }; return c; })())); }
    if (it.kind === 'screen') { const b = el('button', { textContent: 'Choose another screen or window…', className: 'hc-mini' }); b.onclick = () => screenPicker(s => { dropRuntime(it.id); it.sourceId = s.id; it.name = s.name.slice(0, 40); save(); list(); propsDialog(it); }); box.append(field('Capture', b)); }
    if (it.kind === 'vtuber') { const VT = window.SMA_vt, re = () => { const r2 = rt.get(it.id); if (r2 && r2.sess) { r2.sess.rig.cfg = VT.mergeCfg(it.cfg); r2.sess.applyTrackers(); } save(); };
      box.append(check('Camera tracking', it.cfg.tracking.on, v => { it.cfg.tracking.on = v; re(); }), check('Microphone lip sync', it.cfg.mic.on, v => { it.cfg.mic.on = v; re(); }), check('Head follows the mouse', it.cfg.mouse.on, v => { it.cfg.mouse.on = v; re(); }));
      const rl = el('button', { textContent: 'Use the current Sudo Make VTuber settings', className: 'hc-mini' }); rl.onclick = () => { const keep = it.cfg.model, c = VT.loadCfg(); c.model = c.model || keep; it.cfg = c; dropRuntime(it.id); save(); list(); propsDialog(it); }; box.append(field('Settings', rl));
      const op = el('button', { textContent: 'Open Sudo Make VTuber', className: 'hc-mini' }); op.onclick = () => window.SMA_apps.choose('vtuber'); box.append(field('Studio', op)); }
    const r = rt.get(it.id); if (r && r.err) box.append(el('p', { className: 'hc-bad', textContent: r.err }));
  } });
}
function filtersDialog(it) {
  dlg({ title: it.name + ' · Filters', buttons: [{ label: 'OK', primary: true }], body: box => {
    it.fx = it.fx || {}; const sl = (k, label, min, max, step, def) => { const i = el('input', { type: 'range', min, max, step, value: it.fx[k] ?? def }); i.oninput = () => { it.fx[k] = +i.value; save(); }; return field(label, i); };
    box.append(sl('opacity', 'Opacity', 0, 1, 0.01, 1), sl('brightness', 'Brightness', 0, 2, 0.01, 1), sl('contrast', 'Contrast', 0, 2, 0.01, 1), sl('saturate', 'Saturation', 0, 3, 0.01, 1), sl('gray', 'Grayscale', 0, 1, 0.01, 0), sl('blur', 'Blur', 0, 20, 0.5, 0), check('Mirror (flip left to right)', it.fx.mirror, v => { it.fx.mirror = v; save(); }));
    const reset = el('button', { textContent: 'Reset filters', className: 'hc-mini' }); reset.onclick = () => { delete it.fx; save(); filtersDialog(it); }; box.append(reset);
  } });
}
function screenPicker(done) {
  dlg({ title: 'Choose a screen or window', buttons: [{ label: 'Cancel' }], wide: true, body: async box => { const g = el('div', { className: 'hc-grid' }); box.append(g, el('p', { className: 'hc-hint', textContent: 'On Wayland your system may show its own picker. Sound from the screen is not captured: add an audio input (a monitor or loopback device) in the mixer for that. Tip: capture a different window, or a screen this app is not on, to avoid an endless mirror; the stream keeps going when you switch to another mode.' }));
    try { const src = await api.sources(); if (!src.length) g.textContent = 'Nothing to capture was found.'; src.forEach(s => { const b = el('button', { className: 'hc-tile', title: s.name }); if (s.thumb) b.append(el('img', { src: s.thumb })); b.append(el('small', { textContent: (s.screen ? 'Screen · ' : 'Window · ') + s.name + (!s.screen && /sudo make/i.test(s.name) ? '  (this app: shows an endless mirror while Live is on screen)' : '') })); b.onclick = () => { document.getElementById('hcdlg')?.remove(); done(s); }; g.append(b); }); } catch (e) { g.textContent = 'Could not list screens: ' + clean(e); } } });
}
// "Add a source": a list on the left, what it does on the right
const SRC_TYPES = [
  { cat: 'Camera · Video', id: 'camera', name: 'Video Capture Device', sub: 'Camera', icon: 'cam', blurb: 'Shows a camera or capture card.' },
  { cat: 'Camera · Video', id: 'screen', name: 'Screen or Window Capture', sub: 'Screen', icon: 'screen', blurb: 'Shows your whole screen, or one window.' },
  { cat: 'Audio · Music', id: 'mic', name: 'Audio Input Capture', sub: 'Mic · Audio', icon: 'mic', blurb: 'A microphone or any audio input, added to the Audio Mixer.' },
  { cat: 'Audio · Music', id: 'sys', name: 'Desktop Audio', sub: 'System Sound', icon: 'speaker', blurb: 'What the computer is playing: games, music, a browser. It is added to the Audio Mixer. On Linux this needs parec (pulseaudio-utils) or pw-record (pipewire).' },
  { cat: 'Image · Video Playback', id: 'image', name: 'Image', sub: 'Picture', icon: 'img', blurb: 'A picture from your Sources library.' },
  { cat: 'Image · Video Playback', id: 'media', name: 'Media Source', sub: 'Video, sound', icon: 'media', blurb: 'A video or sound file from your Sources library. Its sound goes to the mix.' },
  { cat: 'VTuber', id: 'vtuber', name: 'VTuber', sub: 'Avatar', icon: 'cam', blurb: 'Your VTuber avatar from Sudo Make VTuber: it follows your camera and microphone, with a see-through background, so it can sit over a game or your screen.' },
  { cat: 'Text · Color', id: 'text', name: 'Text', sub: 'Words', icon: 'text', blurb: 'Words on the picture.' },
  { cat: 'Text · Color', id: 'color', name: 'Color Source', sub: 'Solid color', icon: 'color', blurb: 'A flat color, handy as a background.' },
];
function addDialog() {
  let pick = null, extra = null;
  dlg({ wide: true, buttons: [{ label: 'OK', primary: true, disabled: true, fn: () => { if (!pick) return false; commitAdd(pick, extra); } }, { label: 'Cancel' }], body: (box, d) => {
    box.classList.add('hc-add'); const left = el('div', { className: 'hc-addl' }), right = el('div', { className: 'hc-addr' }); box.append(left, right);
    const q = el('input', { type: 'search', placeholder: 'Search Sources' }), lst = el('div'); left.append(q, lst);
    const showRight = () => { right.textContent = ''; if (!pick) { right.append(el('h3', { textContent: 'Add a source' }), el('p', { className: 'hc-hint', textContent: 'Choose a source on the left to see what it does.' })); return; }
      right.append(el('h3', { textContent: pick.name }), el('p', { className: 'hc-hint', textContent: pick.blurb })); extra = {}; const nm = el('input', { value: pick.name.replace(' Capture Device', '').replace(' Capture', '') }); extra.name = () => nm.value.trim() || pick.name; right.append(field('Name', nm));
      if (pick.id === 'camera') { const s = el('select'); s.add(new Option('Loading cameras…', '')); right.append(field('Device', s)); navigator.mediaDevices.getUserMedia({ video: true }).then(t => { t.getTracks().forEach(x => x.stop()); return navigator.mediaDevices.enumerateDevices(); }).then(ds => { s.textContent = ''; const cams = ds.filter(x => x.kind === 'videoinput'); if (!cams.length) s.add(new Option('No camera found', '')); cams.forEach(c => s.add(new Option(c.label || 'Camera', c.deviceId))); }).catch(() => { s.textContent = ''; s.add(new Option('No access to a camera', '')); }); extra.device = () => s.value; }
      if (pick.id === 'sys') { const s = el('select'), msg = el('p', { className: 'hc-bad' }); s.add(new Option('Looking for outputs…', '')); right.append(field('Capture', s), msg); const api = window.sma && window.sma.deskaudio; extra.device = () => s.value;
        (api ? api.list() : Promise.resolve({ ok: false, why: 'Desktop audio needs the desktop app.' })).then(i => { s.textContent = ''; if (!i.ok) { s.add(new Option('Not available', '')); msg.textContent = i.why || ''; d.buttons.OK.disabled = true; return; } i.sources.forEach(x => s.add(new Option(x.label, x.name))); d.buttons.OK.disabled = false; }); d.buttons.OK.disabled = true; }
      if (pick.id === 'mic') { const s = el('select'); s.add(new Option('Default', '')); right.append(field('Device', s)); audioDevices().then(ds => { s.textContent = ''; s.add(new Option('Default', '')); ds.forEach(x => s.add(new Option(x.label || 'Input', x.deviceId))); if (pick.id === 'sys') { const m = [...s.options].find(o => /monitor|loopback|stereo mix/i.test(o.text)); if (m) s.value = m.value; } }); extra.device = () => s.value; }
      if (pick.id === 'screen') { const bt = el('button', { textContent: 'Choose a screen or window…', className: 'hc-mini' }); bt.onclick = () => screenPicker(s => { extra.src = s; bt.textContent = s.name.slice(0, 40); nm.value = s.name.slice(0, 40); d.buttons.OK.disabled = false; }); right.append(field('Capture', bt)); d.buttons.OK.disabled = true; }
      if (pick.id === 'image' || pick.id === 'media') { const bt = el('button', { textContent: 'Choose from Sources…', className: 'hc-mini' }); bt.onclick = () => libraryPicker(pick.id, s => { extra.src = s; bt.textContent = s.name; d.buttons.OK.disabled = false; }); right.append(field('File', bt)); d.buttons.OK.disabled = true; }
      if (pick.id === 'text') { const t = el('textarea', { value: 'Your text' }); extra.text = () => t.value; right.append(field('Text', t)); }
      if (pick.id === 'color') { const c = el('input', { type: 'color', value: '#1b1b2f' }); extra.color = () => c.value; right.append(field('Color', c)); }
      if (pick.id === 'vtuber') { const VT = window.SMA_vt, cur = VT ? VT.loadCfg() : null; const sel = el('select'); sel.add(new Option('Loading models…', '')); right.append(field('Model', sel));
        right.append(el('p', { className: 'hc-hint', textContent: 'Uses the camera, microphone, size and look you set up in Sudo Make VTuber. You can change them later from this source\'s Properties.' }));
        if (VT) VT.models.list().then(ms => { sel.textContent = ''; if (!ms.length) { sel.add(new Option('No models yet. Add one in Sudo Make VTuber.', '')); return; } ms.forEach(m => sel.add(new Option(m.name, m.id))); sel.value = ms.some(m => m.id === cur.model) ? cur.model : ms[0].id; d.buttons.OK.disabled = false; extra.model = () => sel.value; nm.value = 'VTuber'; });
        extra.cfg = () => Object.assign(VT.mergeCfg(cur), { model: extra.model ? extra.model() : null }); }
      if (!['screen', 'image', 'media', 'vtuber', 'sys'].includes(pick.id)) d.buttons.OK.disabled = false; };
    const paintList = () => { lst.textContent = ''; const term = q.value.trim().toLowerCase(); let cat = ''; SRC_TYPES.filter(t => !term || (t.name + t.sub + t.cat).toLowerCase().includes(term)).forEach(t => { if (t.cat !== cat) { cat = t.cat; lst.append(el('div', { className: 'hc-cat', textContent: cat })); }
      const b = el('button', { className: 'hc-src' + (pick === t ? ' on' : '') }); b.innerHTML = `<span class="hc-sic">${ICON[t.icon]}</span>`; const tx = el('span'); tx.append(el('b', { textContent: t.name }), el('small', { textContent: t.sub })); b.append(tx); b.onclick = () => { pick = t; paintList(); showRight(); }; lst.append(b); }); };
    q.oninput = paintList; paintList(); showRight();
  } });
}
function libraryPicker(kind, done) {
  dlg({ title: kind === 'image' ? 'Choose a picture' : 'Choose a video or sound file', buttons: [{ label: 'Cancel' }], wide: true, body: box => { const g = el('div', { className: 'hc-grid' }), add = el('button', { textContent: '+ Add a file from this computer…', className: 'hc-mini' });
    const fill = () => { g.textContent = ''; const l = window.SMA.getSources().filter(s => kind === 'image' ? s.kind === 'image' : (s.kind === 'video' || s.kind === 'audio')); if (!l.length) g.textContent = 'Nothing in Sources yet.';
      l.forEach(s => { const b = el('button', { className: 'hc-tile', title: s.name }); if (s.kind === 'image') b.append(el('img', { src: window.SMA.thumbURL(s) })); else b.append(el('div', { className: 'hc-ico', textContent: s.kind === 'video' ? '▶' : '♪' })); b.append(el('small', { textContent: s.name })); b.onclick = () => { document.getElementById('hcdlg')?.remove(); done(s); }; g.append(b); }); };
    add.onclick = () => { const f = $('#file'); f.accept = kind === 'image' ? 'image/*' : 'video/*,audio/*'; f.multiple = true; f.value = ''; f.onchange = async () => { await window.SMA.addFiles([...f.files]); f.multiple = false; fill(); }; f.click(); };
    box.append(add, g); fill(); } });
}
function commitAdd(t, x) {
  const name = x.name();
  if (t.id === 'camera') addItem({ kind: 'camera', name, device: x.device() });
  else if (t.id === 'screen') addItem({ kind: 'screen', name, sourceId: x.src.id });
  else if (t.id === 'vtuber') addItem({ kind: 'vtuber', name, cfg: x.cfg() });
  else if (t.id === 'mic' || t.id === 'sys') { const a = t.id === 'sys' ? { id: uid(), name, kind: 'desk', source: x.device(), vol: 1, mute: false } : { id: uid(), name, device: x.device(), vol: 1, mute: false }; st.audio.push(a); save(); mixer(); if (status.live) openInput(a); }
  else if (t.id === 'image') { const s = x.src, im = new Image(), u = SMA_mediaURL(s, im); im.onload = () => { const it = addItem({ kind: 'image', name, src: s.id }); fitItem(it, im.naturalWidth, im.naturalHeight); URL.revokeObjectURL(u); }; im.src = u; }
  else if (t.id === 'media') { const it = addItem({ kind: 'media', name, src: x.src.id, loop: true, vol: 1 }); const tm = setInterval(() => { const r = rt.get(it.id); if (r && r.el && r.el.videoWidth) { fitItem(it, r.el.videoWidth, r.el.videoHeight); clearInterval(tm); } else if (r && r.err) clearInterval(tm); }, 200); }
  else if (t.id === 'text') addItem({ kind: 'text', name, text: x.text(), size: Math.round(canvas.height / 10), color: '#ffffff', font: 'Arial', bold: true, stroke: true, x: canvas.width * 0.1, y: canvas.height * 0.4 });
  else if (t.id === 'color') addItem({ kind: 'color', name, color: x.color(), x: 0, y: 0, w: canvas.width, h: canvas.height });
}

// ---------- scenes, sources, mixer docks ----------
function scenesList() {
  const box = $('#lv-scenes'); box.textContent = ''; $('#hc-coll').firstChild.textContent = colo().name + ' ';
  colo().scenes.forEach((s, i) => {
    const row = el('div', { className: 'hc-scene' + (i === colo().cur ? ' on' : '') }); const nm = el('span', { className: 'hc-nm', textContent: s.name, title: 'Click to show. Double-click to rename.' });
    if ((status.live || st.studio) && progScene() === s) row.append(el('span', { className: 'hc-badge', textContent: 'LIVE' }));
    row.onclick = () => { if (colo().cur === i) { if (st.studio && progId !== s.id) switchProgram(s.id); return; } colo().cur = i; colo().sel = null; if (!st.studio) switchProgram(s.id); save(); render(); };
    nm.ondblclick = ev => { ev.stopPropagation(); if (st.studio) { switchProgram(s.id); save(); scenesList(); return; } renameInline(nm, s.name, v => { s.name = v; save(); scenesList(); }); };
    row.oncontextmenu = ev => { ev.preventDefault(); colo().cur = i; scenesList(); showMenu(ev.clientX, ev.clientY, sceneMenu()); }; row.append(nm); box.append(row);
  });
}
function sceneMenu() {
  const c = colo(), i = c.cur, s = scene();
  return [...(st.studio ? [{ label: 'Send to the program (go live with this scene)', fn: () => { switchProgram(s.id); save(); scenesList(); } }, 'sep'] : []), { label: 'Rename', fn: () => { const n = [...$('#lv-scenes').children][i]; if (n) renameInline(n.querySelector('.hc-nm'), s.name, v => { s.name = v; save(); scenesList(); }); } },
    { label: 'Duplicate', fn: () => { const d = JSON.parse(JSON.stringify(s)); d.id = uid(); d.name = s.name + ' copy'; d.items.forEach(it => { it.id = uid(); }); c.scenes.splice(i + 1, 0, d); c.cur = i + 1; save(); render(); } },
    { label: 'Move up', disabled: i === 0, fn: () => { [c.scenes[i - 1], c.scenes[i]] = [c.scenes[i], c.scenes[i - 1]]; c.cur = i - 1; save(); scenesList(); } },
    { label: 'Move down', disabled: i === c.scenes.length - 1, fn: () => { [c.scenes[i + 1], c.scenes[i]] = [c.scenes[i], c.scenes[i + 1]]; c.cur = i + 1; save(); scenesList(); } }, 'sep',
    { label: 'Remove', danger: true, disabled: c.scenes.length < 2, fn: () => { if (!confirm(`Remove "${s.name}"?`)) return; s.items.forEach(it => dropRuntime(it.id)); c.scenes.splice(i, 1); c.cur = Math.max(0, Math.min(c.cur, c.scenes.length - 1)); progId = st.studio ? progId : null; switchProgram(st.studio && colo().scenes.some(x => x.id === progId) ? progId : scene().id); save(); render(); } }];
}
const KINDICON = { screen: 'screen', camera: 'cam', image: 'img', media: 'media', text: 'text', color: 'color' };
function itemMenu(it) {
  const its = scene().items, i = its.indexOf(it);
  return [{ label: 'Properties', fn: () => propsDialog(it) }, { label: 'Filters', fn: () => filtersDialog(it) }, 'sep', { label: 'Rename', fn: () => { const n = [...$('#lv-items').children].find(x => x.dataset.id === it.id); if (n) renameInline(n.querySelector('.hc-nm'), it.name, v => { it.name = v; save(); list(); }); } },
    { label: it.visible === false ? 'Show' : 'Hide', fn: () => { it.visible = it.visible === false; save(); list(); } }, { label: it.lock ? 'Unlock' : 'Lock in place', fn: () => { it.lock = !it.lock; save(); list(); } }, 'sep',
    { label: 'Fit to the picture', fn: () => fitItem(it, it.w || 1, it.h || 1) }, { label: 'Fill the picture', fn: () => fitItem(it, it.w || 1, it.h || 1, true) }, { label: 'Stretch', fn: () => { Object.assign(it, { x: 0, y: 0, w: canvas.width, h: canvas.height }); save(); } }, 'sep',
    { label: 'Move up', disabled: i === its.length - 1, fn: () => { [its[i], its[i + 1]] = [its[i + 1], its[i]]; save(); list(); } }, { label: 'Move down', disabled: i === 0, fn: () => { [its[i], its[i - 1]] = [its[i - 1], its[i]]; save(); list(); } }, 'sep', { label: 'Remove', danger: true, fn: () => removeItem(it.id) }];
}
function list() {
  const box = $('#lv-items'); box.textContent = ''; const its = scene().items, sel = colo().sel && item(colo().sel);
  $('#hc-srclabel').textContent = sel ? sel.name : 'No source selected'; $('#hc-props').disabled = $('#hc-filters').disabled = !sel;
  if (!its.length) box.append(el('p', { className: 'hc-empty', textContent: 'No sources have been applied for this scene.\nPlease click on the add sources button above.' }));
  [...its].reverse().forEach(it => {
    const row = el('div', { className: 'hc-src2' + (it.id === colo().sel ? ' on' : '') + (it.visible === false ? ' hid' : '') }); row.dataset.id = it.id;
    const ic = el('span', { className: 'hc-sic', innerHTML: ICON[KINDICON[it.kind]] || '' }); const nm = el('span', { className: 'hc-nm', textContent: it.name }); nm.ondblclick = ev => { ev.stopPropagation(); renameInline(nm, it.name, v => { it.name = v; save(); list(); }); };
    const eye = el('button', { className: 'hc-ib', textContent: it.visible === false ? '◌' : '●', title: it.visible === false ? 'Show' : 'Hide' }); eye.onclick = ev => { ev.stopPropagation(); it.visible = it.visible === false; save(); list(); };
    row.append(ic, nm, ...(it.lock ? [el('span', { className: 'hc-lock', textContent: '🔒' })] : []), eye); row.onclick = () => { colo().sel = it.id; list(); };
    row.oncontextmenu = ev => { ev.preventDefault(); colo().sel = it.id; list(); showMenu(ev.clientX, ev.clientY, itemMenu(it)); }; box.append(row);
  });
}
function removeItem(id) { dropRuntime(id); scene().items = scene().items.filter(i => i.id !== id); if (colo().sel === id) colo().sel = null; save(); list(); }
function addItem(o) { const it = Object.assign({ id: uid(), visible: true, x: 0, y: 0, w: 0, h: 0 }, o); scene().items.push(it); colo().sel = it.id; save(); list(); runtime(it); return it; }
function render() { sizeCanvas(false); if (!progId) progId = scene().id; scenesList(); list(); mixer(); layout(); chbar(); sidebar(); bottom(); }
function layout() {
  layoutDocks();
  $('#hc-pvbox').classList.toggle('on', !!st.studio); $('#hc-pvbox .hc-lbl').hidden = $('#hc-pgbox .hc-lbl').hidden = !st.studio; $('#hc-preview').classList.toggle('studio', !!st.studio);
}
$('#hc-addscene').onclick = () => { const c = colo(); c.scenes.push({ id: uid(), name: 'Scene ' + (c.scenes.length + 1), items: [] }); c.cur = c.scenes.length - 1; c.sel = null; if (!st.studio) switchProgram(scene().id); save(); render(); };
$('#hc-scmore').onclick = ev => { const r = ev.currentTarget.getBoundingClientRect(); showMenu(r.left, r.bottom + 2, [...sceneMenu(), 'sep', ...dockMenu('scenes')]); };
$('#hc-trans').onclick = ev => { const r = ev.currentTarget.getBoundingClientRect(); showMenu(r.left, r.bottom + 2, [{ label: (st.trans.type === 'cut' ? '✓ ' : '') + 'Cut', fn: () => { st.trans.type = 'cut'; save(); } }, { label: (st.trans.type === 'fade' ? '✓ ' : '') + 'Fade', fn: () => { st.trans.type = 'fade'; save(); } }, 'sep', ...[200, 300, 500, 1000].map(ms => ({ label: (st.trans.ms === ms ? '✓ ' : '') + ms + ' ms', fn: () => { st.trans.ms = ms; save(); } }))]); };
$('#hc-coll').onclick = ev => { const r = ev.currentTarget.getBoundingClientRect(); showMenu(r.left, r.bottom + 2, [...st.cols.map((c, i) => ({ label: (i === st.col ? '✓ ' : '') + c.name, fn: () => { st.col = i; progId = null; save(); render(); } })), 'sep', { label: 'New collection…', fn: newCollection }]); };
function newCollection() { const c = { id: uid(), name: 'Collection ' + (st.cols.length + 1), scenes: [{ id: uid(), name: 'Scene 1', items: [] }], cur: 0, sel: null }; st.cols.push(c); st.col = st.cols.length - 1; progId = null; save(); render(); }
$('#hc-addsrc').onclick = addDialog;
$('#hc-srcmore').onclick = ev => { const it = colo().sel && item(colo().sel), r = ev.currentTarget.getBoundingClientRect(); showMenu(r.left, r.bottom + 2, [...(it ? itemMenu(it) : [{ label: 'Add a source…', fn: addDialog }]), 'sep', ...dockMenu('sources')]); };
$('#hc-props').onclick = () => { const it = colo().sel && item(colo().sel); if (it) propsDialog(it); };
$('#hc-filters').onclick = () => { const it = colo().sel && item(colo().sel); if (it) filtersDialog(it); };
$('#hc-muteall').onclick = () => { allMuted = !allMuted; st.audio.forEach(a => { a.mute = allMuted; const i = inputs.get(a.id); if (i) i.gain.gain.value = allMuted ? 0 : a.vol; }); $('#hc-muteall').innerHTML = allMuted ? ICON.speakerOff : ICON.speaker; save(); mixer(); };
$('#hc-mixset').onclick = () => settingsDialog('Audio');
$('#hc-mixmore').onclick = ev => { const r = ev.currentTarget.getBoundingClientRect(); showMenu(r.left, r.bottom + 2, [{ label: 'Add an audio input…', fn: addDialog }, { label: 'Remove the last audio input', disabled: st.audio.length < 1, fn: () => { const a = st.audio.pop(); if (a) closeInput(a.id); save(); mixer(); } }, 'sep', ...dockMenu('mixer')]); };

// ---------- docks: panels that can sit above, below, left or right of the preview ----------
// Each panel (a "dock") has a title you can drag to another side, a menu with "Move to…", and a close button. The Docks menu and
// the icons on the right bring them back. The sizes of the four sides are dragged on the thin line between a side and the picture.
const ZONES = ['top', 'left', 'right', 'bottom'];
const DOCKS = { scenes: { title: 'Scenes', home: 'top' }, music: { title: 'Music Playlist', home: 'left' }, mixer: { title: 'Audio Mixer', home: 'right' }, sources: { title: 'Sources', home: 'bottom' }, notes: { title: 'Notifications', home: 'right' } };
const ZSIZE = { top: 150, left: 270, right: 280, bottom: 212 };
const defaultLay = () => ({ lock: false, full: false, z: { top: [], left: [], right: [], bottom: ['scenes', 'sources', 'mixer'] }, home: Object.fromEntries(Object.entries(DOCKS).map(([k, d]) => [k, d.home])), size: { ...ZSIZE } });
function normLay() { // keeps whatever was saved if it makes sense, otherwise the default (also moves over the old on/off list of the three first docks)
  let L = st.lay; if (!L || typeof L !== 'object') { L = defaultLay(); if (st.docks) for (const k of ['scenes', 'sources', 'mixer']) if (st.docks[k] === false) for (const z of ZONES) L.z[z] = L.z[z].filter(x => x !== k); }
  const seen = new Set(); L.z = L.z || {}; for (const z of ZONES) L.z[z] = (Array.isArray(L.z[z]) ? L.z[z] : []).filter(id => DOCKS[id] && !seen.has(id) && seen.add(id));
  L.home = Object.assign(defaultLay().home, L.home); for (const id of Object.keys(L.home)) if (!ZONES.includes(L.home[id])) L.home[id] = DOCKS[id] ? DOCKS[id].home : 'bottom';
  L.lock = !!L.lock; L.full = !!L.full; L.size = Object.assign({ ...ZSIZE }, L.size); for (const z of ZONES) L.size[z] = Math.max(90, Math.min(900, +L.size[z] || ZSIZE[z])); st.lay = L; return L;
}
normLay();
const visible = id => { const L = st.lay || normLay(); return ZONES.some(z => (L.z[z] || []).includes(id)); };
const zoneEl = z => $({ top: '#hc-zt', left: '#hc-zl', right: '#hc-zr', bottom: '#hc-zb' }[z]);
const dockEl = id => $('#hc-' + id);
function buildDock(id, title, bodyHTML) { const d = el('section', { className: 'hc-dock', id: 'hc-' + id }); d.innerHTML = `<header><b>${title}</b><span class="sp"></span><button class="hc-dm" title="More" aria-label="More">⋮</button></header>${bodyHTML}`; $('#hc-bin').append(d); return d; }
function chrome(id) { // the drag handle and the close button, on every dock
  const d = dockEl(id), h = d.querySelector('header'); if (h.dataset.chrome) return; h.dataset.chrome = '1'; if (window.SMA_PANELCOLOR) SMA_PANELCOLOR.register(d, 'live:' + id); const b = h.querySelector('b'); b.classList.add('hc-dt'); b.title = 'Drag to move this panel to another side';
  if (id === 'music' || id === 'notes') { const x = el('button', { className: 'hc-dx', title: 'Close this panel (bring it back from the Docks menu)', innerHTML: ICON.close }); x.setAttribute('aria-label', 'Close this panel'); x.onclick = () => closeDock(id); h.append(x); }
  b.addEventListener('pointerdown', ev => dockDrag(ev, id)); const hand = el('div', { className: 'hc-hand', title: 'Hold this hand tab and drag: the panel pops out. Let go over a side to move it there. Right-click for more.', innerHTML: '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M23 5.5V20c0 2.2-1.8 4-4 4h-7.3c-1.08 0-2.1-.43-2.85-1.19L1 14.83s1.26-1.23 1.3-1.25c.22-.19.49-.29.79-.29.22 0 .42.06.6.16.04.01 4.31 2.46 4.31 2.46V4c0-.83.67-1.5 1.5-1.5S11 3.17 11 4v7h1V1.5c0-.83.67-1.5 1.5-1.5S15 .67 15 1.5V11h1V2.5c0-.83.67-1.5 1.5-1.5S19 1.67 19 2.5V11h1V5.5c0-.83.67-1.5 1.5-1.5s1.5.67 1.5 1.5z"/></svg>' }); hand.addEventListener('pointerdown', ev => dockDrag(ev, id)); hand.addEventListener('contextmenu', ev => { ev.preventDefault(); showMenu(ev.clientX, ev.clientY, dockMenu(id)); }); d.append(hand); h.addEventListener('contextmenu', ev => { ev.preventDefault(); showMenu(ev.clientX, ev.clientY, dockMenu(id)); });
}
function dockMenu(id) { const z = ZONES.find(zz => st.lay.z[zz].includes(id)); return [...ZONES.map(zz => ({ label: (z === zz ? '✓ ' : '') + 'Move to ' + zz, fn: () => moveDock(id, zz) })), 'sep', { label: 'Close this panel', fn: () => closeDock(id) }, { label: 'Reset the layout', fn: resetLayout }, 'sep', ...(window.SMA_PANELCOLOR ? SMA_PANELCOLOR.items('live:' + id) : [])]; }
function moveDock(id, zone, idx) { for (const z of ZONES) st.lay.z[z] = st.lay.z[z].filter(x => x !== id); const a = st.lay.z[zone]; a.splice(idx === undefined ? a.length : Math.max(0, Math.min(a.length, idx)), 0, id); st.lay.home[id] = zone; save(); layoutDocks(); }
function closeDock(id) { for (const z of ZONES) st.lay.z[z] = st.lay.z[z].filter(x => x !== id); save(); layoutDocks(); sidebar(); }
function toggleDock(id) { if (visible(id)) closeDock(id); else { if (id === 'notes') { unread = 0; } moveDock(id, st.lay.home[id] || DOCKS[id].home); renderNotes(); sidebar(); } }
function resetLayout() { st.lay = defaultLay(); save(); layoutDocks(); sidebar(); notify('Put the docks back where they started.'); }
function layoutDocks() {
  normLay(); const L = st.lay; $('#hc-main').classList.toggle('full', !!L.full); $('#hc-main').classList.toggle('locked', !!L.lock);
  for (const z of ZONES) { const ze = zoneEl(z), ids = L.z[z]; ze.hidden = !ids.length; ze.style.setProperty('--sz', L.size[z] + 'px'); ids.forEach(id => ze.append(dockEl(id))); ze.append(ze.querySelector('.hc-split') || splitter(z, ze)); }
  for (const id of Object.keys(DOCKS)) { dockEl(id).hidden = false; if (!visible(id)) $('#hc-bin').append(dockEl(id)); }
}
function splitter(z, ze) { const s = el('div', { className: 'hc-split', title: 'Pull this arrow tab like a drawer to stretch the panel' }); s.addEventListener('pointerdown', ev => { if (st.lay.lock) return; ev.preventDefault(); s.setPointerCapture(ev.pointerId); s.classList.add('on'); document.body.classList.add('dd-stretch'); let raf = 0; const mv = e => { const r = ze.getBoundingClientRect(), m = $('#hc-main').getBoundingClientRect(); const v = z === 'top' ? e.clientY - r.top : z === 'bottom' ? r.bottom - e.clientY : z === 'left' ? e.clientX - r.left : r.right - e.clientX; const max = (z === 'top' || z === 'bottom' ? m.height : m.width) * 0.6; st.lay.size[z] = Math.max(90, Math.min(max, v)); if (!raf) raf = requestAnimationFrame(() => { raf = 0; ze.style.setProperty('--sz', st.lay.size[z] + 'px'); window.dispatchEvent(new Event('resize')); }); },
    up = () => { s.classList.remove('on'); document.body.classList.remove('dd-stretch'); st.lay.size[z] = Math.round(st.lay.size[z]); ze.style.setProperty('--sz', st.lay.size[z] + 'px'); s.removeEventListener('pointermove', mv); s.removeEventListener('pointerup', up); s.removeEventListener('pointercancel', up); save(); }; s.addEventListener('pointermove', mv); s.addEventListener('pointerup', up); s.addEventListener('pointercancel', up); }); return s; }
function dockDrag(ev, id) { // drag a panel by its title onto one of the four sides
  if (ev.button !== 0 || st.lay.lock) return; ev.preventDefault(); const sx = ev.clientX, sy = ev.clientY, main = $('#hc-main'); let on = false, lifted = null, keep = null, hole = null, x0 = 0, y0 = 0, hit = null;
  const mv = e => { if (!on) { if (Math.hypot(e.clientX - sx, e.clientY - sy) < 6) return; on = true; lifted = dockEl(id); const r = lifted.getBoundingClientRect(); keep = lifted.getAttribute('style'); x0 = e.clientX; y0 = e.clientY; hole = el('div', { className: 'pop-hole' }); Object.assign(hole.style, { width: r.width + 'px', height: r.height + 'px', flex: 'none' }); lifted.before(hole);
      Object.assign(lifted.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', margin: '0', zIndex: '300', pointerEvents: 'none', transformOrigin: (e.clientX - r.left) + 'px ' + (e.clientY - r.top) + 'px' }); lifted.classList.add('pop-lifted', 'pop-in'); setTimeout(() => lifted.classList.remove('pop-in'), 170); main.classList.add('dragging'); document.body.classList.add('hc-dragging'); }
    lifted.style.transform = 'translate(' + (e.clientX - x0) + 'px,' + (e.clientY - y0) + 'px) scale(1.02) rotate(.5deg)'; const t = document.elementFromPoint(e.clientX, e.clientY), h = t && t.closest && t.closest('.hc-drop'); if (h !== hit) { if (hit) hit.classList.remove('on'); hit = h; if (hit) hit.classList.add('on'); } },
  up = e => { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up); if (!on) return; const vb = lifted.getBoundingClientRect(); if (keep == null) lifted.removeAttribute('style'); else lifted.setAttribute('style', keep); lifted.classList.remove('pop-lifted', 'pop-in'); hole.remove(); main.classList.remove('dragging'); document.body.classList.remove('hc-dragging'); if (hit) hit.classList.remove('on');
    const glide = () => { const nb = dockEl(id).getBoundingClientRect(), d = dockEl(id), dx = vb.left - nb.left, dy = vb.top - nb.top; if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return; d.style.transition = 'none'; d.style.transformOrigin = '0 0'; d.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; requestAnimationFrame(() => requestAnimationFrame(() => { d.style.transition = 'transform .26s cubic-bezier(.2,.8,.2,1)'; d.style.transform = ''; setTimeout(() => { d.style.transition = d.style.transformOrigin = ''; if (!d.getAttribute('style')) d.removeAttribute('style'); }, 300); })); };
    if (!hit || e.type === 'pointercancel') { glide(); return; } const z = hit.dataset.zone, horiz = z === 'top' || z === 'bottom'; let idx = 0; for (const o of st.lay.z[z]) { if (o === id) continue; const r = dockEl(o).getBoundingClientRect(); if (horiz ? e.clientX > r.left + r.width / 2 : e.clientY > r.top + r.height / 2) idx++; } moveDock(id, z, idx); glide(); };
  document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
}
// the Music Playlist panel (Sources → playlist, played into the mix) and the Notifications panel
const mmss = s => { s = Number.isFinite(s) ? Math.max(0, Math.floor(s)) : 0; return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
buildDock('music', 'Music Playlist', '<div class="hc-mnow" id="hc-munow"></div><div class="hc-mtr"><button id="hc-mu-loop" title="Repeat: all, one, or off"></button><button id="hc-mu-prev" title="Previous song"></button><button id="hc-mu-play" class="hc-mplay" title="Play or pause"></button><button id="hc-mu-next" title="Next song"></button><button id="hc-mu-shuf" title="Shuffle"></button></div><div class="hc-mprog"><span id="hc-mut1">00:00</span><input type="range" id="hc-museek" min="0" max="1000" value="0" title="Seek"><span id="hc-mut2">00:00</span></div><div class="hc-list" id="hc-mulist"></div><button id="hc-muadd" class="hc-ypri">Add Source</button>');
buildDock('notes', 'Notifications', '<div class="hc-list" id="hc-nlist"></div>');
function renderMusic() {
  const lib = musicLib(), playing = !!(music.el && music.el.getAttribute('src')), cur = playing && lib[st.music.i];
  $('#hc-munow').textContent = cur ? cur.name : 'No song is being played.'; $('#hc-mu-play').innerHTML = music.el && !music.el.paused ? ICON.pause : ICON.play;
  $('#hc-mu-loop').innerHTML = ICON.loop + (st.music.loop === 'one' ? '<i class="hc-one">1</i>' : ''); $('#hc-mu-loop').classList.toggle('on', st.music.loop !== 'off'); $('#hc-mu-prev').innerHTML = ICON.prev; $('#hc-mu-next').innerHTML = ICON.next; $('#hc-mu-shuf').innerHTML = ICON.shuffle; $('#hc-mu-shuf').classList.toggle('on', st.music.shuffle);
  const box = $('#hc-mulist'); box.textContent = '';
  if (!lib.length) box.append(el('div', { className: 'hc-mempty' }), el('p', { className: 'hc-empty', textContent: 'There is no music in the playlist.\nPlease add a source.' })), box.firstChild.innerHTML = ICON.music.replace(/width="20" height="20"/, 'width="84" height="84"');
  lib.forEach((s, i) => { const row = el('div', { className: 'hc-mrow' + (cur && i === st.music.i ? ' on' : '') }); const nm = el('span', { className: 'hc-nm', textContent: s.name, title: s.name }), rm = el('button', { className: 'hc-ib', innerHTML: ICON.close, title: 'Take it out of the playlist' });
    rm.onclick = ev => { ev.stopPropagation(); st.music.files = st.music.files.filter(x => x !== s.id); if (cur && i <= st.music.i && st.music.i > 0) st.music.i--; save(); renderMusic(); }; row.ondblclick = () => playMusic(i); row.onclick = () => playMusic(i); row.append(nm, rm); box.append(row); });
  musicTick();
}
function musicTick() { const e = music.el, d = e && e.duration, c = e ? e.currentTime : 0; $('#hc-mut1').textContent = mmss(c); $('#hc-mut2').textContent = mmss(d); if (document.activeElement !== $('#hc-museek')) $('#hc-museek').value = d > 0 && Number.isFinite(d) ? Math.round(c / d * 1000) : 0; const p = $('#hc-mu-play'); if (p) p.innerHTML = e && !e.paused ? ICON.pause : ICON.play; }
$('#hc-mu-play').onclick = musicToggle; $('#hc-mu-prev').onclick = () => playMusic(musicNext(-1)); $('#hc-mu-next').onclick = () => playMusic(musicNext(1));
$('#hc-mu-shuf').onclick = () => { st.music.shuffle = !st.music.shuffle; save(); renderMusic(); }; $('#hc-mu-loop').onclick = () => { st.music.loop = { all: 'one', one: 'off', off: 'all' }[st.music.loop] || 'all'; save(); renderMusic(); };
$('#hc-museek').oninput = () => { const e = music.el; if (e && e.duration > 0 && Number.isFinite(e.duration)) e.currentTime = $('#hc-museek').value / 1000 * e.duration; };
$('#hc-muadd').onclick = musicDialog;
$('#hc-music .hc-dm').onclick = ev => { const r = ev.currentTarget.getBoundingClientRect(); showMenu(r.left, r.bottom + 2, [{ label: 'Add music…', fn: musicDialog }, { label: 'Empty the playlist', danger: true, disabled: !st.music.files.length, fn: () => { stopMusic(); st.music.files = []; st.music.i = 0; save(); renderMusic(); } }, 'sep', ...dockMenu('music')]); };
function renderNotes() { const box = $('#hc-nlist'); if (!box) return; box.textContent = ''; if (!notices.length) box.append(el('p', { className: 'hc-empty', textContent: 'Nothing new.' })); notices.forEach(n => { const r = el('div', { className: 'hc-note2' }); r.append(el('small', { textContent: new Date(n.at).toLocaleTimeString() }), el('span', { textContent: n.t })); box.append(r); }); }
$('#hc-notes .hc-dm').onclick = ev => { const r = ev.currentTarget.getBoundingClientRect(); showMenu(r.left, r.bottom + 2, [{ label: 'Clear', disabled: !notices.length, fn: () => { notices.length = 0; renderNotes(); } }, 'sep', ...dockMenu('notes')]); };
for (const id of Object.keys(DOCKS)) chrome(id); renderMusic(); renderNotes();

// ---------- menu bar ----------
const showMenu = (x, y, items) => SMA_CTX.show(x, y, items.map(i => (i !== 'sep' && typeof i.label === 'string' && i.label.startsWith('✓ ')) ? { ...i, label: i.label.slice(2), checked: true } : i), 'hc');
const MENUS = ['Settings', 'Scene Collection', 'Edit Source', 'View', 'Docks', 'Profile', 'Tools', 'Help'];
function menus(name) {
  const it = colo().sel && item(colo().sel), c = colo();
  if (name === 'Settings') return [{ label: 'Settings', fn: () => settingsDialog('General') }, 'sep', { label: 'Back up settings now', fn: backupNow }, { label: 'Restore a backup…', fn: restoreDialog }];
  if (name === 'Scene Collection') return [...st.cols.map((x, i) => ({ label: (i === st.col ? '✓ ' : '') + x.name, fn: () => { st.col = i; progId = null; save(); render(); } })), 'sep', { label: 'New…', fn: newCollection },
    { label: 'Rename…', fn: () => { const n = $('#hc-coll'), inp = el('input', { value: c.name, className: 'hc-rn' }); n.replaceWith(inp); inp.focus(); inp.select(); let done = false; const fin = ok => { if (done) return; done = true; if (ok && inp.value.trim()) c.name = inp.value.trim(); save(); inp.replaceWith(n); scenesList(); }; inp.onkeydown = e => { if (e.key === 'Enter') fin(true); else if (e.key === 'Escape') fin(false); e.stopPropagation(); }; inp.onblur = () => fin(true); } },
    { label: 'Duplicate', fn: () => { const d = JSON.parse(JSON.stringify(c)); d.id = uid(); d.name = c.name + ' copy'; d.scenes.forEach(s => { s.id = uid(); s.items.forEach(i => { i.id = uid(); }); }); st.cols.push(d); st.col = st.cols.length - 1; progId = null; save(); render(); } },
    { label: 'Remove', danger: true, disabled: st.cols.length < 2, fn: () => { if (!confirm(`Remove the collection "${c.name}"?`)) return; c.scenes.forEach(s => s.items.forEach(i => dropRuntime(i.id))); st.cols.splice(st.col, 1); st.col = 0; progId = null; save(); render(); } }];
  if (name === 'Edit Source') return it ? itemMenu(it) : [{ label: 'No source selected', disabled: true, fn: () => {} }, { label: 'Add a source…', fn: addDialog }];
  if (name === 'View') return [{ label: 'Reset UI', fn: () => { resetLayout(); } }, { label: 'Fullscreen Interface', fn: () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); } }, 'sep', { label: (st.chbar ? '✓ ' : '') + 'Channel Bar', fn: () => { st.chbar = !st.chbar; save(); chbar(); } }, 'sep', { label: st.studio ? 'Studio Mode Off' : 'Studio Mode On', fn: toggleStudio }];
  if (name === 'Docks') return [{ label: (st.lay.lock ? '✓ ' : '') + 'Lock Docks', fn: () => { st.lay.lock = !st.lay.lock; save(); layoutDocks(); } }, { label: (st.lay.full ? '✓ ' : '') + 'Full-Height Docks', fn: () => { st.lay.full = !st.lay.full; save(); layoutDocks(); } }, { label: 'Reset Docks', fn: resetLayout }, 'sep', ...['scenes', 'sources', 'mixer', 'music'].map(k => ({ label: (visible(k) ? '✓ ' : '') + DOCKS[k].title, fn: () => toggleDock(k) }))];
  if (name === 'Profile') return [...Object.keys(st.profiles).map(n => ({ label: 'Load: ' + n, fn: () => { Object.assign(st.set, st.profiles[n]); sizeCanvas(true); loop(); save(); render(); notify('Loaded the profile "' + n + '".'); } })), ...(Object.keys(st.profiles).length ? ['sep'] : []),
    { label: 'Save the current output settings as…', fn: profileSave }, ...Object.keys(st.profiles).map(n => ({ label: 'Delete: ' + n, danger: true, fn: () => { delete st.profiles[n]; save(); } }))];
  if (name === 'Tools') return [{ label: 'Import from HopCast…', fn: () => window.SMA_profile && SMA_profile.importHopcast() }, { label: 'Import a Sudo Make Art profile…', fn: () => window.SMA_profile && SMA_profile.importProfile() }, { label: 'Export my Sudo Make Art profile…', fn: () => window.SMA_profile && SMA_profile.exportProfile() }, 'sep', { label: 'Screenshot of my screen', fn: () => window.sma.tray.desktopShot() }, { label: 'Screenshot of one picture (pinpoint)', fn: pinpointShot }, { label: 'Screenshot of the stream preview', fn: streamShot }, 'sep', { label: 'Back up settings now', fn: backupNow }, { label: 'Restore settings from a backup…', fn: restoreDialog }, 'sep', { label: 'Stream key storage…', fn: keyInfo }];
  if (name === 'Help') return [{ label: 'How Sudo Make Live works', fn: helpDialog }, { label: 'Mouse and keyboard tips', fn: tipsDialog }];
  return [];
}
function profileSave() { dlg({ title: 'Save profile', buttons: [{ label: 'Save', primary: true, fn: d => { const n = d.content.querySelector('input').value.trim().slice(0, 40); if (!n) return false; st.profiles[n] = { ...st.set }; save(); notify('Saved the profile "' + n + '".'); } }, { label: 'Cancel' }], body: box => box.append(field('Profile name', el('input', { value: 'My profile' }))) }); }
function menubar() { const bar = $('#hc-menubar'); bar.textContent = ''; MENUS.forEach(n => { const b = el('button', { role: 'menuitem' }); b.innerHTML = `<u>${n[0]}</u>${n.slice(1)}`; b.onclick = () => { const r = b.getBoundingClientRect(); showMenu(r.left, r.bottom, menus(n)); }; bar.append(b); }); }
const para = (box, list) => list.forEach(t => box.append(el('p', { className: 'hc-hint big', textContent: t })));
function keyInfo() { dlg({ title: 'Stream key storage', buttons: [{ label: 'OK', primary: true }], body: box => para(box, ['Your stream keys are kept inside this app\'s own storage on this computer, encrypted with AES-256-GCM. The key that unlocks them is a separate file that only your user account can read. They are never sent anywhere except to the server you typed in, and they are masked in everything the app shows. Anyone who can read your whole home folder as you can read both files.']) }); }
function helpDialog() { dlg({ title: 'How Sudo Make Live works', buttons: [{ label: 'OK', primary: true }], body: box => para(box, ['Build a scene from sources: screens, cameras, pictures, videos, text and colors. Scenes sit in the Scenes box; Scene Collections keep whole sets apart.', 'Add one or more channels in the bar at the top (any RTMP, SRT or RIST server and your own key). Click a channel to switch it on or off.', 'Go Live encodes the picture once and sends it to every channel that is on, and to a recording if you want one. A channel that fails does not stop the others, and it reconnects by itself.', 'Rec records to a file without streaming. Studio mode lets you set up the next scene before it goes out.', 'There are no accounts, no viewer counts and no suggestions of where to stream. Everything stays on this computer except what you send to your own servers.']) }); }
function tipsDialog() { dlg({ title: 'Mouse and keyboard tips', buttons: [{ label: 'OK', primary: true }], body: box => para(box, ['Click a source in the picture to select it, drag to move it, drag the corner to resize (Shift keeps its shape). Hold Alt to ignore snapping.', 'Double-click a source for its Properties, or a name to rename it. Right-click anything for its menu.', 'The pen in the right column draws on the picture, and the drawing goes out with the stream. Right-click the picture clears it; Esc stops drawing.', 'Escape closes menus and dialogs.']) }); }

// ---------- settings (HopCast's tabbed window) ----------
// the Settings window: the same tabs, order and look as HopCast's (General, Output, Audio, Video, Hotkeys, Accessibility, Advanced), with OK / Apply / Cancel / Reset
const SETDEF = () => ({ set: { res: '1280x720', fps: 30, vbr: 4500, abr: 160, encoder: 'x264', preset: 'veryfast', recFormat: 'mkv', alsoRecord: false, keepRec: false, replayAuto: false, keepReplay: false, replaySecs: 20, dual: false, vres: '720x1280', vx: 50 }, snap: { on: true, sens: 10, edge: true, other: true, center: false }, trans: { type: 'cut', ms: 300 }, fs: 13 });
const setSnap = () => JSON.stringify({ set: st.set, snap: st.snap, trans: st.trans, fs: st.fs, dev: st.audio.map(a => [a.id, a.device]) });
function setRestore(js) { const o = JSON.parse(js); Object.assign(st.set, o.set); st.snap = o.snap; st.trans = o.trans; st.fs = o.fs; (o.dev || []).forEach(([id, d]) => { const a = st.audio.find(x => x.id === id); if (a) a.device = d; }); sizeCanvas(true); loop(); applyFs(); save(); bottom(); render(); }
function applyFs() { $('#liveview').style.setProperty('--hc-fs', (st.fs || 13) + 'px'); }
function selectBox(opts, value, set) { const w = el('div', { className: 'hc-sel' }), s = el('select'); opts.forEach(([v, n]) => s.add(new Option(n, v))); s.value = value; s.onchange = () => set(s.value); w.append(s, el('i', { innerHTML: ICON.chev })); return w; }
function numBox(value, min, max, step, set) { const w = el('div', { className: 'hc-num' }), i = el('input', { type: 'number', value, min, max, step }), c = d => { const v = Math.max(min, Math.min(max, (+i.value || 0) + d * step)); i.value = Number.isInteger(step) ? v : v.toFixed(1); i.dispatchEvent(new Event('input', { bubbles: true })); };
  i.oninput = () => set(+i.value); const sp = el('div', { className: 'hc-spin' }), up = el('button', { type: 'button', innerHTML: ICON.chev, tabIndex: -1 }), dn = el('button', { type: 'button', innerHTML: ICON.chev, tabIndex: -1 }); up.onclick = () => c(1); dn.onclick = () => c(-1); sp.append(up, dn); w.append(i, sp); return w; }
function settingsDialog(startTab) {
  const S = st.set, tabs = ['General', 'Output', 'Audio', 'Video', 'Hotkeys', 'Accessibility', 'Advanced']; let cur = tabs.includes(startTab) ? startTab : 'General', base = setSnap(), dirty = false, trBase = null, draw = () => {};
  const tr = window.sma.tray; if (tr) tr.prefs().then(p => { trBase = { ...p }; }).catch(() => {});
  const sec = (page, title) => page.append(el('h2', { textContent: title }));
  const mark = () => { dirty = true; const b = d.buttons.Apply; if (b) b.disabled = false; };
  const d = dlg({ wide: true, cls: 'hc-setbox', strip: 'Settings',
    cancel: () => { if (setSnap() !== base) setRestore(base); if (tr && trBase) tr.set(trBase).catch(() => {}); },
    buttons: [{ label: 'Reset', left: true, fn: () => { if (!confirm('Put every setting in this window back to its default?')) return false; setRestore(JSON.stringify({ ...SETDEF(), dev: [] })); if (tr) tr.reset().catch(() => {}); mark(); draw(); return false; } },
      { label: 'OK', primary: true, fn: () => { save(); } }, { label: 'Cancel', cancel: true }, { label: 'Apply', disabled: true, fn: () => { base = setSnap(); if (tr) tr.prefs().then(p => { trBase = { ...p }; }).catch(() => {}); save(); dirty = false; d.buttons.Apply.disabled = true; return false; } }],
    body: box => {
      box.classList.add('hc-set'); const nav = el('div', { className: 'hc-snav' }), page = el('div', { className: 'hc-spage' }); box.append(nav, page); page.addEventListener('input', mark); page.addEventListener('change', mark);
      const sel = (k, opts) => selectBox(opts, S[k], v => { S[k] = isNaN(+v) ? v : +v; if (k === 'res') sizeCanvas(true); if (k === 'fps') loop(); save(); bottom(); });
      const nf = (k, min, max) => numBox(S[k], min, max, 1, v => { S[k] = Math.max(min, Math.min(max, v || min)); save(); });
      draw = () => { nav.textContent = ''; tabs.forEach(tb => { const b = el('button', { textContent: tb, className: tb === cur ? 'on' : '' }); b.onclick = () => { cur = tb; draw(); }; nav.append(b); }); page.textContent = ''; page.scrollTop = 0;
        if (cur === 'General') {
          sec(page, 'General'); page.append(field('Language', selectBox([['en', 'English']], 'en', () => {})));
          sec(page, 'Output'); page.append(check('Automatically record when streaming', S.alsoRecord, v => { S.alsoRecord = v; save(); }), check('Keep recording when stream stops', S.keepRec, v => { S.keepRec = v; save(); }), check('Automatically start replay buffer when streaming', S.replayAuto, v => { S.replayAuto = v; save(); }), check('Keep replay buffer active when stream stops', S.keepReplay, v => { S.keepReplay = v; save(); }));
          sec(page, 'Source Alignment Snapping'); page.append(check('Enable', st.snap.on, v => { st.snap.on = v; save(); }), field('Snap Sensitivity', numBox(st.snap.sens, 1, 50, 0.5, v => { st.snap.sens = v || 10; save(); })), check('Snap Sources to edge of screen', st.snap.edge, v => { st.snap.edge = v; save(); }), check('Snap Sources to other sources', st.snap.other, v => { st.snap.other = v; save(); }), check('Snap Sources to horizontal and vertical center', st.snap.center, v => { st.snap.center = v; save(); }));
          if (tr) { const tb = el('div'); sec(page, 'System Tray'); page.append(tb);
            tr.prefs().then(tp => { if (tp.supported === false) tb.append(el('p', { className: 'hc-bad', textContent: 'No system tray was found on this desktop (GNOME needs the AppIndicator extension), so the window will not be hidden to the tray.' })); const set = (k, v) => { tp[k] = v; tr.set({ [k]: v }).then(n => Object.assign(tp, n)); };
              tb.append(check('Enable', tp.enabled, v => set('enabled', v), 'Right-click it for Go Live, Record, Sudo Take Screenshot, and quick access to every mode. On some Linux desktops (GNOME) the icon needs the AppIndicator extension.'),
                check('Minimize to system tray when started', tp.startInTray, v => set('startInTray', v)), check('Always minimize to system tray instead of task bar', tp.minToTray, v => set('minToTray', v)),
                check('Keep running in the tray when I close the window while live or recording', tp.keepRunning, v => set('keepRunning', v), 'So closing the window by mistake does not end your stream. Quit from the tray menu.'),
                check('Always send the close button to the tray', tp.closeToTray, v => set('closeToTray', v)), check('Show a message when a channel drops and when it is back', tp.notify, v => set('notify', v)));
              const rs = el('button', { textContent: 'Reset tray settings', className: 'hc-mini', title: 'Puts every tray option back to its default (nothing is hidden to the tray)' }); rs.onclick = () => tr.reset().then(() => notify('Tray settings were reset.')); tb.append(el('div', { className: 'hc-ind' }), el('p', { className: 'hc-hint hc-ind', textContent: 'If the window ever stays hidden, start Sudo Make Art again to bring it back, or start it with --reset-tray.' })); tb.children[tb.children.length - 2].append(rs); }); } }
        if (cur === 'Output') { sec(page, 'Streaming'); page.append(field('Video Bitrate (kbps)', nf('vbr', 300, 60000)), field('Audio Bitrate (kbps)', nf('abr', 32, 512)), field('Encoder', sel('encoder', [['x264', 'x264 (software)'], ...(info.nvenc ? [['nvenc', 'NVIDIA NVENC']] : [])])), field('x264 speed', sel('preset', [['ultrafast', 'Fastest'], ['superfast', 'Very fast'], ['veryfast', 'Fast (default)'], ['faster', 'Balanced'], ['fast', 'Better quality']])),
            el('p', { className: 'hc-hint hc-ind', textContent: 'The picture is encoded once and shared by every channel, so more channels do not add CPU load, only upload. Sending over ' + info.protocols.map(x => x.toUpperCase()).join(', ') + ' (FFmpeg: ' + (info.ffmpeg || '?') + ').' }));
          const dir = el('button', { textContent: info.recordDir || 'Choose…', className: 'hc-pathbtn' }); dir.onclick = async () => { const p = await api.pickDir(); if (p) { info.recordDir = p; dir.textContent = p; } };
          sec(page, 'Recording'); page.append(field('Recording Path', dir), field('Recording Format', sel('recFormat', [['mkv', 'MKV (safe if the app closes)'], ['mp4', 'MP4']])));
          sec(page, 'Replay Buffer'); page.append(field('Maximum Replay Time (seconds)', nf('replaySecs', 5, 600)), el('p', { className: 'hc-hint hc-ind', textContent: 'The last seconds are kept in memory while you are live or recording. Rec ▾ → Save replay (or the Save Replay button) writes them to a file next to your recordings. About ' + Math.round(S.vbr * S.replaySecs / 8 / 1024) + ' MB at this bitrate.' })); }
        if (cur === 'Audio') { sec(page, 'Audio inputs'); st.audio.forEach(a => { if (a.kind === 'desk') { page.append(field(a.name, el('span', { className: 'hc-plain', textContent: a.source ? a.source : 'Everything you hear (default output)' }))); return; } const s = el('select'); s.add(new Option(a.device ? 'Chosen input' : 'Default', a.device || '')); s.value = a.device || ''; s.onfocus = async () => { const ds = await audioDevices(); s.textContent = ''; s.add(new Option('Default', '')); ds.forEach(x => s.add(new Option(x.label || 'Input', x.deviceId))); s.value = a.device || ''; }; s.onchange = () => { a.device = s.value; save(); if (status.live) openInput(a); }; const w = el('div', { className: 'hc-sel' }); w.append(s, el('i', { innerHTML: ICON.chev })); page.append(field(a.name, w)); });
          page.append(el('p', { className: 'hc-hint hc-ind', textContent: 'Inputs are opened when you go live or record, not before. Add more with + in Sources (Audio Input Capture or Audio Output Capture).' })); }
        if (cur === 'Video') { sec(page, 'Video'); page.append(field('Base (Canvas) Resolution', sel('res', Object.keys(RES).map(k => [k, k.replace('x', ' × ') + (RES[k][1] > RES[k][0] ? ' (vertical)' : '')]))), field('Common FPS Values', sel('fps', [[24, '24'], [30, '30'], [60, '60']])), el('p', { className: 'hc-hint hc-ind', textContent: 'Changes apply the next time you go live. Sources are scaled to the new size.' }));
          sec(page, 'Dual output'); page.append(check('Use dual output', S.dual, v => { S.dual = v; sizeV(); sidebar(); save(); }), field('Vertical Resolution', sel('vres', [['540x960', '540 × 960'], ['720x1280', '720 × 1280'], ['1080x1920', '1080 × 1920']])), el('p', { className: 'hc-hint hc-ind', textContent: 'A second, upright picture is cut out of the main one and encoded on its own. Drag it in its preview to choose the part that is kept. Channels set to "Send the vertical picture" get it, and a recording makes a second file ending in -vertical.' })); }
        if (cur === 'Hotkeys') { sec(page, 'Mouse and keyboard'); [['Click', 'Select a source'], ['Drag', 'Move a source'], ['Drag a corner', 'Resize (Shift keeps the shape)'], ['Alt + drag', 'Ignore snapping'], ['Double-click', 'Properties of a source'], ['Double-click name', 'Rename it'], ['Right-click', 'The menu of what is under it'], ['Esc', 'Stop drawing, close menus and windows']].forEach(([k, v]) => page.append(field(k, el('span', { className: 'hc-plain', textContent: v })))); page.append(el('p', { className: 'hc-hint hc-ind', textContent: 'Your own key bindings are not available yet.' })); }
        if (cur === 'Accessibility') { sec(page, 'Text'); page.append(field('Text size', selectBox([[13, 'Normal'], [15, 'Large'], [17, 'Extra large']], st.fs || 13, v => { st.fs = +v; applyFs(); save(); })), el('p', { className: 'hc-hint hc-ind', textContent: 'Makes the text in the panels, lists and menus of this screen bigger.' })); }
        if (cur === 'Advanced') { sec(page, 'Backups'); const b1 = el('button', { textContent: 'Back up settings now', className: 'hc-pathbtn' }), b2 = el('button', { textContent: 'Restore a backup…', className: 'hc-pathbtn' }); b1.onclick = backupNow; b2.onclick = () => { d.close(); restoreDialog(); }; page.append(field('Settings', b1), field('', b2), el('p', { className: 'hc-hint hc-ind', textContent: 'A backup holds your scenes, sources, audio and output settings (never your stream keys).' }));
          sec(page, 'Stream keys'); const b3 = el('button', { textContent: 'How keys are stored…', className: 'hc-pathbtn' }); b3.onclick = keyInfo; page.append(field('Storage', b3)); }
      }; draw(); } });
}
// ---------- backups of settings (HopCast keeps snapshots too) ----------
async function backupNow() { try { const r = await api.backup(JSON.stringify(st, (k, v) => (k[0] === '_' ? undefined : v))); notify('Settings backed up (' + r.name + ').'); } catch (e) { notify(clean(e)); } }
async function restoreDialog() {
  let list; try { list = await api.backups(); } catch (e) { notify(clean(e)); return; }
  dlg({ title: 'Restore settings from a backup', buttons: [{ label: 'Cancel' }], body: box => { if (!list.length) para(box, ['No backups yet. Use Tools > Back up settings now.']);
    list.forEach(b => { const r = el('button', { className: 'hc-src', textContent: b.name }); r.onclick = async () => { if (!confirm('Replace your scenes, settings and channels with this backup?')) return; const j = await api.restore(b.name); if (j) { try { st = Object.assign(st, JSON.parse(j)); } catch (e) {} api.channels().then(c => { channels = c; chbar(); }); save(); document.getElementById('hcdlg')?.remove(); sizeCanvas(false); progId = null; render(); notify('Settings restored.'); } }; box.append(r); }); } });
}

// ---------- right-hand tool column ----------
function toggleDual() { st.set.dual = !st.set.dual; sizeV(); save(); sidebar(); if (status.live) notify('Dual output starts the next time you go live or record.'); }
function toggleStudio() { st.studio = !st.studio; if (st.studio) progId = scene().id; else switchProgram(scene().id); save(); render(); }
// the Design tools on a see-through page over the live picture (src/vdraw.js); the result becomes a picture on top of the scene
let holdRt = false;
function drawOnStream() {
  if (!window.SMA_vdraw) return; holdRt = true; const cur = colo().sel && item(colo().sel), ed = cur && cur.design ? cur : null, W = canvas.width, H = canvas.height, tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H;
  const sc = progScene(); paint(tmp.getContext('2d'), { ...sc, items: sc.items.filter(it => it !== ed) });
  // while streaming or recording, the drawing shows on the stream as it is drawn (the stream is never paused or interrupted by the drawing screen)
  let tmpIt = null, old = null, n = scene().items.filter(i => i.design).length + 1;
  const live = {
    update: async (blob, json) => { const im = new Image(), u = URL.createObjectURL(blob); im.src = u; await im.decode();
      if (!tmpIt) { if (ed) { tmpIt = ed; old = rt.get(ed.id); } else { tmpIt = { id: uid(), visible: true, x: 0, y: 0, w: W, h: H, kind: 'image', name: 'Drawing ' + n, src: null }; scene().items.push(tmpIt); colo().sel = tmpIt.id; list(); } }
      rt.set(tmpIt.id, { el: im, stream: null, err: '' }); },
    revert: () => { if (!tmpIt) return; if (ed) { if (old) rt.set(ed.id, old); } else { scene().items = scene().items.filter(i => i !== tmpIt); rt.delete(tmpIt.id); colo().sel = null; list(); save(); } tmpIt = null; } };
  window.SMA_vdraw.open({ w: W, h: H, frame: tmp, design: ed && ed.design, back: 'live', live, doneLabel: 'Put it on the stream', hint: ed ? 'Editing this drawing. The picture behind is only a guide.' : 'Draw over the live picture. It goes on top of the scene, and you can hide or edit it from the sources list.',
    onDone: async (blob, json) => {
      const target = ed || tmpIt, name = target ? target.name : 'Drawing ' + n, file = new File([blob], name + '.png', { type: 'image/png' }); await window.SMA.addFiles([file]);
      const s = window.SMA.getSources().find(x => x.name === file.name && x.blob && x.blob.size === blob.size) || window.SMA.getSources().slice(-1)[0]; if (!s) return; const keepJson = json.length < 1500000 ? json : undefined;
      if (target) { dropRuntime(target.id); rt.delete(target.id); target.src = s.id; target.design = keepJson; save(); list(); runtime(target); notify(ed ? 'Updated your drawing.' : 'Put your drawing on top of the scene. Select it in the sources list to edit, move or hide it.'); }
      else { const it = addItem({ kind: 'image', name, src: s.id, design: keepJson }); Object.assign(it, { x: 0, y: 0, w: W, h: H }); save(); list(); notify('Put your drawing on top of the scene. Select it in the sources list to edit, move or hide it.'); }
    } });
}
function sidebar() {
  const bar = $('#hc-side'); bar.textContent = '';
  const btn = (icon, title, on, fn, badge) => { const b = el('button', { innerHTML: ICON[icon], title, className: 'hc-tool' + (on ? ' on' : '') }); b.setAttribute('aria-label', title); if (badge) b.append(el('i', { className: 'hc-badge2', textContent: String(badge) })); b.onclick = fn; bar.append(b); return b; };
  btn('studio', 'Studio mode: set up the next scene before it goes out', st.studio, toggleStudio);
  btn('dual', 'Dual output: a second, upright picture for phones and short video', st.set.dual, toggleDual);
  btn('music', 'Music Playlist: show or hide the panel (plays files from Sources into the mix)', visible('music'), () => toggleDock('music'));
  btn('pen', 'Draw on the picture with all the Design tools (pens, shapes, text, styles, tables...). It shows on the stream as you draw', false, drawOnStream);
  if (window.sma.pinpoint) btn('camera', 'Sudo Take Screenshot: freeze the screen and point at a picture', false, pinpointShot);
  bar.append(el('span', { className: 'hc-sp' })); btn('gear', 'Settings', false, () => settingsDialog('General')); bar.append(el('span', { className: 'hc-grow' })); btn('bell', 'Notifications: show or hide the panel', visible('notes'), () => toggleDock('notes'), unread);
}
function musicDialog() { // choose which sound files from Sources are in the playlist
  dlg({ title: 'Add music', buttons: [{ label: 'Done', primary: true }], wide: true, body: box => { const lib = window.SMA.getSources().filter(s => s.kind === 'audio'), g = el('div', { className: 'hc-col' });
    box.append(el('p', { className: 'hc-hint', textContent: 'Tick the sound files from your Sources library to put in the playlist. They play one after another into the Audio Mixer (so into the stream and the recording).' }));
    if (!lib.length) g.append(el('p', { className: 'hc-hint', textContent: 'No sound files in Sources yet.' })); lib.forEach(s => { g.append(check(s.name, st.music.files.includes(s.id), v => { st.music.files = v ? [...st.music.files, s.id] : st.music.files.filter(x => x !== s.id); save(); renderMusic(); })); });
    const add = el('button', { textContent: '+ Add sound files…', className: 'hc-mini' }); add.onclick = () => { const f = $('#file'); f.accept = 'audio/*'; f.multiple = true; f.value = ''; f.onchange = async () => { const before = new Set(window.SMA.getSources().map(s => s.id)); await window.SMA.addFiles([...f.files]); f.multiple = false; for (const s of window.SMA.getSources()) if (s.kind === 'audio' && !before.has(s.id) && !st.music.files.includes(s.id)) st.music.files.push(s.id); save(); renderMusic(); document.getElementById('hcdlg')?.remove(); musicDialog(); }; f.click(); };
    box.append(add, g); } });
}
async function pinpointShot() {
  try { const r = await window.sma.pinpoint.start(); if (!r || !r.dataUrl) return; const blob = await (await fetch(r.dataUrl)).blob(), f = new File([blob], r.name || 'Screenshot.png', { type: 'image/png' }); await window.SMA.addFiles([f]);
    const s = window.SMA.getSources().find(x => x.name === f.name && x.blob && x.blob.size === blob.size) || window.SMA.getSources().slice(-1)[0]; if (s) { const im = new Image(); im.onload = () => { const it = addItem({ kind: 'image', name: 'Screenshot', src: s.id }); fitItem(it, im.naturalWidth, im.naturalHeight); }; im.src = r.dataUrl; } notify('Screenshot saved' + (r.path ? ': ' + r.path : '') + ' and added as a source.'); } catch (e) { notify(clean(e)); }
}

// the stream preview as a picture (HopCast: "Screenshot of the stream preview")
async function streamShot() {
  try { const r = await window.sma.pinpoint.save(canvas.toDataURL('image/png'), 'Stream'); const m = 'Stream preview saved: ' + r.path + ' (also copied)'; notify(m); try { window.sma.tray.toast('Sudo Take Screenshot', m); } catch (e) {} } catch (e) { notify(clean(e)); }
}
// the virtual camera (HopCast: "Start Virtual Camera"): the scene goes to a v4l2loopback camera device on Linux
const vcamLive = { on: false, timer: null };
async function vcamToggle(want) {
  const api = window.sma && window.sma.vcam; if (!api) { notify('The virtual camera needs the desktop app.'); return; } const on = want === undefined ? !vcamLive.on : want;
  if (!on) { clearInterval(vcamLive.timer); vcamLive.on = false; await api.stop(); notify('Virtual camera stopped.'); return; }
  try { const info = await api.devices(); if (!info.ok) { notify(info.why); return; } const dev = info.list.find(d => d.writable); if (!dev) { notify(info.list.length ? 'No permission to use the virtual camera.' : 'No virtual camera found. Install the v4l2loopback driver first (the steps are in Sudo Make VTuber > Output).'); return; }
    const w = canvas.width, h = canvas.height, fps = st.set.fps; await api.start({ device: dev.path, w, h, fps }); vcamLive.on = true; clearInterval(vcamLive.timer); vcamLive.timer = setInterval(() => { if (canvas.width === w && canvas.height === h) api.frame(ctx.getImageData(0, 0, w, h).data.buffer); }, 1000 / fps);
    api.onEnded((code, err, kind) => { if (kind && kind !== 'v4l2') return; if (vcamLive.on) { vcamLive.on = false; clearInterval(vcamLive.timer); notify('The virtual camera stopped. ' + (err || '')); } }); notify('Virtual camera started: pick "' + dev.name + '" as the camera in your other program.'); } catch (e) { notify(clean(e)); }
}
// ---------- bottom bar: output info, CPU, LIVE timer, Go Live, Rec ----------
function bottom() { $('#hc-res').innerHTML = `<b>${st.set.res}</b> · <b>${st.set.fps}fps</b>`; }
$('#hc-resgear').onclick = () => settingsDialog('Video');
let cpu = 0; setInterval(async () => { if (!document.body.classList.contains('live-mode') && !status.live) return; try { cpu = await api.cpu(); $('#hc-cpu').innerHTML = `CPU ${cpu.toFixed(1)}% <i>${ICON.chev}</i>`; } catch (e) {} }, 2000);
$('#hc-cpu').onclick = ev => { const r = ev.currentTarget.getBoundingClientRect(), s = status.stats || {}; showMenu(r.left, r.top - 130, [{ label: 'CPU: ' + cpu.toFixed(1) + '%', disabled: true, fn: () => {} }, { label: 'Frame rate: ' + (status.live ? Math.round(s.fps || 0) : st.set.fps) + ' fps', disabled: true, fn: () => {} }, { label: 'Bitrate: ' + (status.live && s.bitrate ? s.bitrate : '—'), disabled: true, fn: () => {} }, { label: 'Dropped frames: ' + (s.drop || 0), disabled: true, fn: () => {} }]); };
let recorder = null, vrecorder = null, q = Promise.resolve(), tick = null;
function startRecorder(k) {
  const v = k === 'v', stream = (v ? vcv : canvas).captureStream(st.set.fps); ensureAudio(); mixDest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
  const mime = ['video/webm;codecs=h264,opus', 'video/webm;codecs=vp8,opus'].find(m => MediaRecorder.isTypeSupported(m)) || 'video/webm';
  const r = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: Math.min(40e6, vBitrate(v) * 1000 * 1.6), audioBitsPerSecond: 192000 });
  r.ondataavailable = e => { if (e.data && e.data.size) q = q.then(() => e.data.arrayBuffer()).then(b => api.chunk(b, v ? 'v' : 'h')); }; r.start(250); if (v) vrecorder = r; else recorder = r;
}
const vBitrate = v => (v ? Math.max(300, Math.round(st.set.vbr * 0.6)) : st.set.vbr);
function stopRecorder() { for (const r of [recorder, vrecorder]) if (r && r.state !== 'inactive') r.stop(); recorder = vrecorder = null; }
async function begin() { flash(''); if (!timer) loop(); // started from the tray without opening this screen: start drawing
  await Promise.all(st.audio.map(a => inputs.has(a.id) ? 0 : openInput(a))); ensureAudio(); sizeV(); const dual = st.set.dual ? { ...st.set, w: vcv.width, h: vcv.height, vbr: vBitrate(true) } : null; await api.start({ ...st.set, w: canvas.width, h: canvas.height }, dual); startRecorder('h'); if (dual) startRecorder('v'); if (st.set.replayAuto) { try { await api.replayStart(st.set.replaySecs); } catch (e) {} } }
function yesNo(text, yes) { dlg({ buttons: [{ label: 'Yes', fn: yes }, { label: 'No' }], body: box => box.append(el('p', { className: 'hc-hint big center', textContent: text })) }); }
async function goLive(force) {
  try {
    const onCh = channels.filter(c => c.enabled), hasCh = (status.dests || []).filter(d => d.kind === 'channel'), recOn = (status.dests || []).some(d => d.id === 'record');
    if (status.live) {
      if ((st.set.keepRec && recOn) || (st.set.keepReplay && status.replay)) { // only the channels stop (or start again); the recording and the replay buffer carry on
        if (hasCh.length) { for (const d of hasCh) { try { await api.destStop(d.id); } catch (e) {} } } else for (const c of onCh) { try { await api.destStart(c.id); } catch (e) { notify(clean(e)); } }
        return;
      }
      await end(); return;
    }
    const on = channels.filter(c => c.enabled); if (!on.length && !st.set.alsoRecord) { flash('Switch on a channel first (click it in the bar at the top, or add one), or press Rec.'); if (!channels.length) channelDialog(); return; }
    if (force !== true && !progScene().items.some(i => ['screen', 'camera', 'image', 'media', 'color'].includes(i.kind) && i.visible !== false)) { yesNo('It looks like you haven\'t added any video sources yet, so you will only be outputting a blank screen.\nAre you sure you want to do this?\n\nYou can add sources by clicking the + icon in the Sources box at any time.', () => goLive(true)); return; }
    await begin(); for (const c of on) { try { await api.destStart(c.id); } catch (e) { notify(clean(e)); } } if (st.set.alsoRecord) await api.recordStart(st.set.recFormat);
  } catch (e) { notify(clean(e)); stopRecorder(); }
}
async function recToggle(ev, menu) {
  try {
    const has = status.dests && status.dests.find(d => d.id === 'record');
    if (has && !menu) { await api.recordStop(); if (!status.dests.some(d => d.kind === 'channel') && !(st.set.keepReplay && status.replay)) await end(); return; }
    // not recording yet: choose video or audio only (MP3)
    const go = async fmt => { try { if (!status.live) await begin(); await api.recordStart(fmt); } catch (e) { notify(clean(e)); } };
    if (!menu) return go(st.set.recFormat); // the Rec button starts recording at once; the arrow next to it offers video or audio only
    const r = $('#hc-recmore').getBoundingClientRect();
    showMenu(r.left - 120, r.top - 150, [...(has ? [] : [{ label: 'Record video (' + String(st.set.recFormat).toUpperCase() + ')', fn: () => go(st.set.recFormat) }, { label: 'Record audio only (MP3)', fn: () => go('mp3') }, 'sep']), { label: status.replay ? 'Stop replay buffer' : 'Start replay buffer (' + st.set.replaySecs + ' s)', fn: replayToggle }, { label: 'Save replay', disabled: !status.replay, fn: replaySave }]);
  } catch (e) { notify(clean(e)); }
}
async function end() { stopRecorder(); await new Promise(r => setTimeout(r, 450)); await q.catch(() => {}); await api.stop(); st.audio.forEach(a => closeInput(a.id)); mixer(); }
async function replayToggle() { try { if (!status.live) { await begin(); } if (status.replay) await api.replayStop(); else await api.replayStart(st.set.replaySecs); } catch (e) { notify(clean(e)); } }
async function replaySave() { try { const f = await api.replaySave(st.set.recFormat === 'mp4' ? 'mp4' : 'mkv'); notify('Replay saved: ' + String(f).split(/[\\/]/).pop()); } catch (e) { notify(clean(e)); } }
$('#hc-replay').onclick = replaySave;
$('#lv-go').onclick = () => goLive(); $('#lv-rec').onclick = ev => recToggle(ev, false); $('#hc-recmore').onclick = ev => recToggle(ev, true);
const fmtT = ms => { const s = Math.floor(ms / 1000), p = n => String(n).padStart(2, '0'); return `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`; };
const told = new Set();
api.onStatus(s => {
  const was = status.live; status = s || { live: false };
  if (was && !status.live) { stopRecorder(); if (status.error) notify('Stopped: ' + status.error); }
  (status.dests || []).forEach(d => { const k = d.id + d.state + d.error; if ((d.state === 'failed' || (d.state === 'retrying' && d.error)) && d.error && !told.has(k)) { told.add(k); notify((d.kind === 'record' ? 'Recording' : d.name) + ': ' + d.error); } });
  const rec = status.dests && status.dests.find(d => d.id === 'record');
  const chOn = (status.dests || []).some(d => d.kind === 'channel'), keep = status.live && ((st.set.keepRec && rec) || (st.set.keepReplay && status.replay)), goOn = keep ? chOn : !!status.live; $('#lv-go').textContent = goOn ? 'Stop' : 'Go Live'; $('#lv-go').classList.toggle('live', goOn); const rp = $('#hc-replay'); rp.hidden = !(status.live && status.replay); $('#lv-rec').textContent = rec ? 'Stop Rec' : 'Rec'; $('#lv-rec').classList.toggle('on', !!rec); $('#hc-live').classList.toggle('on', !!status.live);
  clearInterval(tick); if (status.live) tick = setInterval(() => { $('#hc-time').textContent = fmtT(Date.now() - status.since); }, 500); else $('#hc-time').textContent = '00:00:00';
  chbar(); scenesList();
});
document.addEventListener('keydown', ev => { if (!document.body.classList.contains('live-mode')) return; if (ev.key === 'Escape' && pen.on) { pen.on = false; sidebar(); } });
document.addEventListener('sma-mode', ev => {
  if (ev.detail === 'live') { render(); loop(); dailyBackup(); }
  else if (holdRt) holdRt = false; // the drawing screen opened from Live: keep the screen and camera so coming back does not ask again
  else if (!status.live) { clearInterval(timer); [...rt.keys()].forEach(dropRuntime); } // leaving without streaming: let go of the screen and camera
});
async function dailyBackup() { try { const last = +localStorage.getItem('sma-live-backup') || 0; if (Date.now() - last > 864e5) { await api.backup(JSON.stringify(st, (k, v) => (k[0] === '_' ? undefined : v))); localStorage.setItem('sma-live-backup', String(Date.now())); } } catch (e) {} }
// ---------- importing a HopCast profile (see electron/profile.js and src/profile.js) ----------
const PRESETS = ['ultrafast', 'superfast', 'veryfast', 'faster', 'fast'];
async function importHopcast(sel) { // sel: { profile, collections: [...], channels: [...], audio: bool, global: bool, recordDir: bool }
  const pr = window.sma.profile, done = { settings: 0, collections: 0, items: 0, channels: 0, audio: 0 }, skipped = [];
  if (sel.profile) { const p = sel.profile, [rw, rh] = [p.width, p.height]; let best = '1280x720', d0 = 1e12; for (const [k, [w, h]] of Object.entries(RES)) { const d = Math.abs(w - rw) + Math.abs(h - rh); if (d < d0) { d0 = d; best = k; } }
    st.set.res = best; st.set.fps = [24, 30, 60].reduce((a, b) => (Math.abs(b - p.fps) < Math.abs(a - p.fps) ? b : a), 30); st.set.vbr = Math.max(300, Math.min(60000, Math.round(p.vbr))); st.set.abr = Math.max(32, Math.min(512, Math.round(p.abr)));
    st.set.encoder = p.nvenc && info.nvenc ? 'nvenc' : 'x264'; if (PRESETS.includes(p.preset)) st.set.preset = p.preset; st.set.recFormat = p.recFormat; sizeCanvas(true); loop(); done.settings = 1;
    if (sel.recordDir && p.recordDir) { try { info.recordDir = await api.setDir(p.recordDir); } catch (e) { skipped.push('The recording folder (' + p.recordDir + ') does not exist on this computer.'); } } }
  const [cw, ch] = RES[st.set.res];
  for (const col of sel.collections || []) {
    const k = cw / (col.baseW || (sel.profile && sel.profile.baseW) || 1920), scenes = [];
    for (const sc of col.scenes) {
      const items = [];
      for (const it of sc.items) {
        const base = { id: uid(), name: it.name, visible: it.visible, lock: it.lock, x: it.x * k, y: it.y * k, w: 0, h: 0 };
        try {
          if (it.kind === 'image' || it.kind === 'media') {
            const f = await pr.readFile(it.file), file = new File([f.bytes], f.name, { type: it.kind === 'image' ? 'image/' + (f.name.split('.').pop() || 'png').toLowerCase().replace('jpg', 'jpeg') : '' });
            const rec = await window.SMA.addSourceRec(file); if (!rec) { skipped.push(`"${it.name}": the file type is not supported.`); continue; }
            let nw = 0, nh = 0; if (it.kind === 'image') { const u = URL.createObjectURL(file), im = new Image(); im.src = u; try { await im.decode(); nw = im.naturalWidth; nh = im.naturalHeight; } catch (e) {} URL.revokeObjectURL(u); }
            else { const u = URL.createObjectURL(file), v = el('video', { src: u, preload: 'metadata' }); await new Promise(r => { v.onloadedmetadata = r; v.onerror = r; setTimeout(r, 4000); }); nw = v.videoWidth; nh = v.videoHeight; URL.revokeObjectURL(u); }
            Object.assign(base, { kind: it.kind, src: rec.id, loop: !!it.loop, vol: 1, w: it.bw ? it.bw * k : (nw || 640) * it.sx * k, h: it.bh ? it.bh * k : (nh || 360) * it.sy * k });
          } else if (it.kind === 'text') Object.assign(base, { kind: 'text', text: it.text, size: Math.max(8, Math.round(it.size * k)), color: it.color, font: it.face || 'Arial', bold: it.bold, stroke: false });
          else if (it.kind === 'color') Object.assign(base, { kind: 'color', color: it.color, w: it.bw ? it.bw * k : (it.w0 || col.baseW || 1920) * it.sx * k, h: it.bh ? it.bh * k : (it.h0 || col.baseH || 1080) * it.sy * k });
          else if (it.kind === 'camera' || it.kind === 'screen') Object.assign(base, { kind: it.kind, device: '', sourceId: '', w: it.bw ? it.bw * k : 1280 * it.sx * k, h: it.bh ? it.bh * k : 720 * it.sy * k });
          else continue;
          items.push(base); done.items++;
        } catch (e) { skipped.push(`"${it.name}": ${clean(e)}`); }
      }
      scenes.push({ id: uid(), name: sc.name, items });
    }
    if (!scenes.length) scenes.push({ id: uid(), name: 'Scene 1', items: [] });
    let name = col.name; while (st.cols.some(c => c.name === name)) name += ' (HopCast)';
    st.cols.push({ id: uid(), name, scenes, cur: 0, sel: null }); st.col = st.cols.length - 1; progId = null; done.collections++;
    if (col.transition) st.trans = { type: col.transition, ms: Math.max(100, Math.min(2000, col.transitionMs || 300)) };
    for (const a of col.audio || []) if (sel.audio && !st.audio.some(x => x.name === a.name)) { st.audio.push({ id: uid(), name: a.name, device: '', vol: a.vol, mute: a.mute }); done.audio++; }
  }
  if (sel.global && sel.globalData) { if (sel.globalData.snap) st.snap = { ...st.snap, ...sel.globalData.snap }; if (sel.globalData.tray && window.sma.tray) { try { await window.sma.tray.set(sel.globalData.tray); } catch (e) {} } }
  for (const c of sel.channels || []) { if (channels.some(x => x.url === c.url && x.key === c.key)) { skipped.push(`Channel "${c.name}" is already here.`); continue; } channels.push({ id: uid(), ...c, enabled: false }); done.channels++; }
  if (done.channels) await persistChannels();
  save(); render(); chbar(); return { done, skipped };
}
function liveReloadFromStorage() { try { const j = JSON.parse(localStorage.getItem(KEY)); if (j) { Object.keys(st).forEach(k => delete st[k]); Object.assign(st, j); } } catch (e) {} }
window.SMA_live = { vcamToggle, vcamOn: () => vcamLive.on, streamShot, openSettings: () => settingsDialog('General'), addVTuber: cfg => { const it = addItem({ kind: 'vtuber', name: 'VTuber', cfg }); notify('Added your VTuber to the scene.'); return it; }, audio: { open: a => openInput(a), levels: () => st.audio.map(a => { const i = inputs.get(a.id); return { name: a.name, err: a.err || '', level: i ? levelOf(i.an) : -1 }; }), add: a => { st.audio.push(a); save(); mixer(); return a; } }, ui: { dlg, field, check, para, el }, importHopcast, setChannels: c => { channels = c; chbar(); }, getChannels: () => channels, persistChannels, notify, goLive: () => goLive(), record: () => recToggle(), state: () => st, status: () => status, channels: () => channels, addItem, runtime: () => rt };
icons(); applyFs(); menubar(); bottom(); render();
})();
