// Local image editor: cut out backgrounds, erase/restore brush, remove marks (watermarks) by painting over them.
// Everything runs on a canvas in this window. No network, no model download.
(() => {
'use strict';
const $ = s => document.querySelector(s);

const HINTS = {
  erase: 'Paint over anything you want to make transparent.',
  restore: 'Paint to bring back parts of the original image you erased.',
  magic: 'Click a colour to make it transparent. Good for plain backgrounds. Raise Tolerance for gradients and soft shadows.',
  aifill: 'Paint the area you want replaced, describe what should go there, and the local AI engine fills it in. The rest of the image is left untouched.',
  pin: 'Point at the object you want to keep. Scroll to make the target circle bigger or smaller (it works best when the circle just covers the object), then click. Or drag a box round it. The background outside the outline is removed. Brush over anything it got wrong, then press Cut out.',
  mark: 'Paint over a watermark or blemish, release, and it is filled in from the pixels around it. Works best on small marks over simple backgrounds.',
};

window.openImageEditor = function (src, orig, done) {
  const dlg = $('#imgdlg'), disp = $('#ie-canvas'), dctx = disp.getContext('2d');
  const work = document.createElement('canvas'), wctx = work.getContext('2d', { willReadFrequently: true });
  const origC = document.createElement('canvas'), mask = document.createElement('canvas'), mctx = mask.getContext('2d');
  let tool = 'erase', scale = 1, undo = [], drawing = false, last = null, hasMask = false;
  let pin = null, pinR = 0, pinHover = null, pinDrag = null, pinMode = 'keep', pinBusy = false; // Pinpoint cut-out: pin = { hints, alpha, ov } once there is a result

  const load = u => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = u; });
  Promise.all([load(src), load(orig)]).then(([im, om]) => {
    work.width = mask.width = disp.width = origC.width = im.width; work.height = mask.height = disp.height = origC.height = im.height;
    wctx.drawImage(im, 0, 0); origC.getContext('2d').drawImage(om, 0, 0, im.width, im.height);
    undo = []; hasMask = false; mctx.clearRect(0, 0, mask.width, mask.height); pin = null; pinR = Math.round(Math.min(im.width, im.height) * 0.12);
    dlg.showModal(); fitView(); refresh(); setTool('erase');
  }).catch(() => alert('Could not open this image for editing.'));

  function fitView() {
    const st = $('#ie-stage'), s = Math.min((st.clientWidth - 20) / work.width, (st.clientHeight - 20) / work.height, 1);
    scale = s > 0 ? s : 1; disp.style.width = work.width * scale + 'px'; disp.style.height = work.height * scale + 'px';
  }
  function refresh() {
    dctx.clearRect(0, 0, disp.width, disp.height); dctx.drawImage(work, 0, 0);
    if (hasMask) { dctx.globalAlpha = 0.55; dctx.drawImage(mask, 0, 0); dctx.globalAlpha = 1; }
    if (tool === 'pin') drawPin();
  }
  function snap() { undo.push(wctx.getImageData(0, 0, work.width, work.height)); if (undo.length > 12) undo.shift(); }
  const brush = () => Math.max(1, +$('#ie-size').value / scale);
  const pos = ev => { const r = disp.getBoundingClientRect(); return [(ev.clientX - r.left) / scale, (ev.clientY - r.top) / scale]; };

  function setTool(t) {
    tool = t; $('#ie-hint').textContent = HINTS[t];
    document.querySelectorAll('#ie-tools [data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === t));
    $('#ie-tolwrap').hidden = t !== 'magic'; $('#ie-sizewrap').hidden = t === 'magic'; $('#ie-ai').hidden = t !== 'aifill'; $('#ie-pinwrap').hidden = t !== 'pin';
    if (t !== 'pin') { pin = null; pinHover = null; pinDrag = null; pinSync(); } refresh();
  }
  document.querySelectorAll('#ie-tools [data-tool]').forEach(b => b.onclick = () => setTool(b.dataset.tool));

  function stroke(ctx, a, b, style) {
    ctx.save(); ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = brush();
    if (style) ctx.strokeStyle = style;
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1] + 0.01); ctx.stroke(); ctx.restore();
  }
  function paint(a, b) {
    if (tool === 'erase') { wctx.save(); wctx.globalCompositeOperation = 'destination-out'; stroke(wctx, a, b, '#000'); wctx.restore(); }
    else if (tool === 'restore') stroke(wctx, a, b, wctx.createPattern(origC, 'no-repeat'));
    else if (tool === 'mark' || tool === 'aifill') { stroke(mctx, a, b, '#ff2d55'); hasMask = true; }
    refresh();
  }

  disp.onpointerdown = ev => {
    const p = pos(ev);
    if (tool === 'pin') { pinDown(ev, p); return; }
    if (tool === 'magic') { snap(); magic(p); refresh(); return; }
    if (tool !== 'mark' && tool !== 'aifill') snap(); // these take their own snapshot when they fill
    drawing = true; last = p; disp.setPointerCapture(ev.pointerId); paint(p, p);
  };
  disp.onpointermove = ev => { if (tool === 'pin') { pinMove(ev); return; } if (!drawing) return; const p = pos(ev); paint(last, p); last = p; };
  disp.onpointerup = ev => { if (tool === 'pin') { pinUp(ev); return; } if (!drawing) return; drawing = false; if (tool === 'mark') fillMask(); };
  disp.onpointerleave = () => { if (tool === 'pin' && !pinDrag) { pinHover = null; refresh(); } };
  disp.onwheel = ev => { if (tool !== 'pin' || (pin && pin.alpha)) return; ev.preventDefault(); pinR = Math.max(6, Math.min(Math.max(work.width, work.height), Math.round(pinR * (ev.deltaY < 0 ? 1.12 : 1 / 1.12)))); pinHover = pos(ev); refresh(); };

  // ----- magic remove: flood fill from the click, matching by colour distance -----
  function colourAt(d, i) { return [d[i], d[i + 1], d[i + 2]]; }
  function floodRemove(d, w, h, seeds, ref, tol) {
    const seen = new Uint8Array(w * h), stack = [];
    const ok = i => d[i + 3] < 10 || ((d[i] - ref[0]) ** 2 + (d[i + 1] - ref[1]) ** 2 + (d[i + 2] - ref[2]) ** 2) <= tol * tol;
    seeds.forEach(([x, y]) => { const k = y * w + x; if (!seen[k] && ok(k * 4)) { seen[k] = 1; stack.push(k); } });
    while (stack.length) {
      const k = stack.pop(), x = k % w, y = (k / w) | 0; d[k * 4 + 3] = 0;
      if (x > 0 && !seen[k - 1] && ok((k - 1) * 4)) { seen[k - 1] = 1; stack.push(k - 1); }
      if (x < w - 1 && !seen[k + 1] && ok((k + 1) * 4)) { seen[k + 1] = 1; stack.push(k + 1); }
      if (y > 0 && !seen[k - w] && ok((k - w) * 4)) { seen[k - w] = 1; stack.push(k - w); }
      if (y < h - 1 && !seen[k + w] && ok((k + w) * 4)) { seen[k + w] = 1; stack.push(k + w); }
    }
  }
  const tolerance = () => +$('#ie-tol').value * 4.4; // slider 0-100 -> colour distance 0-440
  function magic([px, py]) {
    const w = work.width, h = work.height, x = Math.min(w - 1, Math.max(0, px | 0)), y = Math.min(h - 1, Math.max(0, py | 0));
    const img = wctx.getImageData(0, 0, w, h), d = img.data;
    floodRemove(d, w, h, [[x, y]], colourAt(d, (y * w + x) * 4), tolerance());
    wctx.putImageData(img, 0, 0);
  }
  $('#ie-auto').onclick = () => { // plain-background cutout: flood in from every edge using the corner colour
    snap();
    const w = work.width, h = work.height, img = wctx.getImageData(0, 0, w, h), d = img.data;
    const cs = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]].map(([x, y]) => colourAt(d, (y * w + x) * 4));
    const ref = [0, 1, 2].map(c => Math.round(cs.reduce((s, v) => s + v[c], 0) / 4));
    const seeds = []; for (let x = 0; x < w; x++) seeds.push([x, 0], [x, h - 1]); for (let y = 0; y < h; y++) seeds.push([0, y], [w - 1, y]);
    floodRemove(d, w, h, seeds, ref, tolerance() || 40); wctx.putImageData(img, 0, 0); refresh();
  };

  // ----- remove mark: fill painted pixels from the surrounding colours, working inwards from the edge -----
  function fillMask() {
    const w = work.width, h = work.height, m = mctx.getImageData(0, 0, w, h).data;
    const img = wctx.getImageData(0, 0, w, h), d = img.data, unknown = new Uint8Array(w * h);
    let list = [];
    for (let k = 0; k < w * h; k++) if (m[k * 4 + 3] > 40) { unknown[k] = 1; list.push(k); }
    if (list.length) {
      if (list.length > 400000) { alert('That area is too large to fill. Paint over a smaller part at a time.'); }
      else {
        snap();
        for (let pass = 0; pass < 600 && list.length; pass++) {
          const ready = [], rest = [];
          for (const k of list) {
            const x = k % w, y = (k / w) | 0; let edge = false;
            for (let dy = -1; dy <= 1 && !edge; dy++) for (let dx = -1; dx <= 1; dx++) {
              const nx = x + dx, ny = y + dy;
              if (nx >= 0 && ny >= 0 && nx < w && ny < h && !unknown[ny * w + nx]) { edge = true; break; }
            }
            (edge ? ready : rest).push(k);
          }
          if (!ready.length) break;
          const out = ready.map(k => {
            const x = k % w, y = (k / w) | 0; let r = 0, g = 0, b = 0, a = 0, ws = 0;
            for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
              const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h || unknown[ny * w + nx]) continue;
              const wt = 1 / (1 + dx * dx + dy * dy), i = (ny * w + nx) * 4;
              r += d[i] * wt; g += d[i + 1] * wt; b += d[i + 2] * wt; a += d[i + 3] * wt; ws += wt;
            }
            return [r / ws, g / ws, b / ws, a / ws];
          });
          ready.forEach((k, j) => { const i = k * 4; d[i] = out[j][0]; d[i + 1] = out[j][1]; d[i + 2] = out[j][2]; d[i + 3] = out[j][3]; unknown[k] = 0; });
          list = rest;
        }
        wctx.putImageData(img, 0, 0);
      }
    }
    mctx.clearRect(0, 0, w, h); hasMask = false; refresh();
  }

  // ----- AI fill: send the image and the painted mask to the local engine (desktop app only) -----
  const ai = window.sma && window.sma.ai; let aiJob = null;
  $('#ie-aibtn').hidden = !ai;
  if (ai) ai.models().then(({ models }) => { const sel = $('#ie-aimodel'); sel.textContent = ''; models.forEach(m => sel.add(new Option(m.name, m.name))); if (!models.length) sel.add(new Option('No models: add one in the AI tool', '')); });
  $('#ie-aicancel').onclick = () => { if (aiJob) ai.cancel(aiJob); };
  $('#ie-aigo').onclick = async () => {
    const err = $('#ie-aierr'); err.textContent = '';
    if (!hasMask) { err.textContent = 'Paint the area to replace first.'; return; }
    if (!$('#ie-aimodel').value) { err.textContent = 'Choose a model.'; return; }
    const w0 = work.width, h0 = work.height, k = Math.min(1, 768 / Math.max(w0, h0)), r8 = v => Math.max(64, Math.round(v * k / 8) * 8), gw = r8(w0), gh = r8(h0);
    const png = c => new Promise(res => c.toBlob(b => b.arrayBuffer().then(res), 'image/png'));
    const ic = document.createElement('canvas'); ic.width = gw; ic.height = gh; const ix = ic.getContext('2d'); ix.fillStyle = '#fff'; ix.fillRect(0, 0, gw, gh); ix.drawImage(work, 0, 0, gw, gh);
    const mc = document.createElement('canvas'); mc.width = gw; mc.height = gh; const mx = mc.getContext('2d'); mx.fillStyle = '#000'; mx.fillRect(0, 0, gw, gh);
    const bin = document.createElement('canvas'); bin.width = gw; bin.height = gh; const bx = bin.getContext('2d'); bx.drawImage(mask, 0, 0, gw, gh); // alpha -> solid white
    const bd = bx.getImageData(0, 0, gw, gh); for (let i = 0; i < bd.data.length; i += 4) { const on = bd.data[i + 3] > 40; bd.data[i] = bd.data[i + 1] = bd.data[i + 2] = 255; bd.data[i + 3] = on ? 255 : 0; } bx.putImageData(bd, 0, 0); mx.drawImage(bin, 0, 0);
    $('#ie-aigo').hidden = true; $('#ie-aicancel').hidden = false; const off1 = ai.onStarted(d => { aiJob = d.id; }), prog = $('#ie-aiprog'); prog.hidden = false; prog.removeAttribute('value');
    const off2 = ai.onProgress(d => { prog.max = d.total; prog.value = d.step; });
    try {
      const out = await ai.generate({ model: $('#ie-aimodel').value, prompt: $('#ie-aiprompt').value, negative: '', width: gw, height: gh, steps: 20, cfg: 7, seed: -1, strength: 1, init: await png(ic), mask: await png(mc) });
      const res = await load(URL.createObjectURL(new Blob([out.image], { type: 'image/png' })));
      snap();
      const piece = document.createElement('canvas'); piece.width = w0; piece.height = h0; const px = piece.getContext('2d'); px.drawImage(res, 0, 0, w0, h0);
      px.globalCompositeOperation = 'destination-in'; px.filter = 'blur(3px)'; px.drawImage(bin, 0, 0, w0, h0); // keep only the painted area, softly
      wctx.drawImage(piece, 0, 0); mctx.clearRect(0, 0, w0, h0); hasMask = false; refresh();
    } catch (e) { err.textContent = String(e.message).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''); }
    finally { off1(); off2(); aiJob = null; $('#ie-aigo').hidden = false; $('#ie-aicancel').hidden = true; prog.hidden = true; }
  };

  // ----- pinpoint cut-out: point at the object, see its outline, fix it with brush strokes, then cut it out (the maths is in pincut.js) -----
  const pinStat = t => { $('#ie-pinstat').textContent = t || ''; };
  function pinSync() { const has = !!(pin && pin.alpha); $('#ie-pincut').disabled = !has || pinBusy; $('#ie-pinreset').disabled = !has || pinBusy; $('#ie-pinkeep').classList.toggle('on', pinMode === 'keep'); $('#ie-pinremove').classList.toggle('on', pinMode === 'remove'); if (!has && !pinBusy) pinStat(''); }
  $('#ie-pinkeep').onclick = () => { pinMode = 'keep'; pinSync(); }; $('#ie-pinremove').onclick = () => { pinMode = 'remove'; pinSync(); };
  $('#ie-pinreset').onclick = () => { pin = null; pinSync(); refresh(); };
  function drawPin() {
    if (pin && pin.ov) dctx.drawImage(pin.ov, 0, 0);
    if (pin && pin.alpha) { if (pinHover && pinDrag && pinDrag.k === 'stroke') { /* the stroke is drawn below */ } }
    if (pinDrag && pinDrag.k === 'box') { const b = pinDrag.box; dctx.save(); dctx.lineWidth = 2 / scale; dctx.setLineDash([8 / scale, 5 / scale]); dctx.strokeStyle = '#00e5ff'; dctx.strokeRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0); dctx.restore(); }
    if (pinDrag && pinDrag.k === 'stroke') { dctx.save(); dctx.lineCap = dctx.lineJoin = 'round'; dctx.lineWidth = brush(); dctx.strokeStyle = pinMode === 'keep' ? '#00ff88aa' : '#ff3355aa'; dctx.beginPath(); pinDrag.pts.forEach((q, i) => (i ? dctx.lineTo(q[0], q[1]) : dctx.moveTo(q[0], q[1]))); dctx.stroke(); dctx.restore(); }
    if (pinHover && !(pin && pin.alpha) && !(pinDrag && pinDrag.k === 'box')) { dctx.save(); dctx.lineWidth = 2 / scale; dctx.strokeStyle = '#00e5ff'; dctx.setLineDash([8 / scale, 5 / scale]); dctx.beginPath(); dctx.arc(pinHover[0], pinHover[1], pinR, 0, Math.PI * 2); dctx.stroke(); dctx.setLineDash([]); dctx.strokeStyle = '#ffffff'; dctx.beginPath(); dctx.moveTo(pinHover[0] - 6 / scale, pinHover[1]); dctx.lineTo(pinHover[0] + 6 / scale, pinHover[1]); dctx.moveTo(pinHover[0], pinHover[1] - 6 / scale); dctx.lineTo(pinHover[0], pinHover[1] + 6 / scale); dctx.stroke(); dctx.restore(); }
  }
  function pinOverlay(alpha, w, h) { // dim everything outside the outline, and draw the outline itself
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), im = x.createImageData(w, h), d = im.data, g = Math.max(2, Math.round(Math.max(w, h) / 400));
    for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) { const i = y * w + xx, a = alpha[i], o = i * 4; if (a <= 127) { d[o + 3] = 150; let edge = false; for (const [dx, dy] of [[g, 0], [-g, 0], [0, g], [0, -g]]) { const x2 = xx + dx, y2 = y + dy; if (x2 >= 0 && y2 >= 0 && x2 < w && y2 < h && alpha[y2 * w + x2] > 127) { edge = true; break; } } if (edge) { d[o] = 0; d[o + 1] = 229; d[o + 2] = 255; d[o + 3] = 255; } } }
    x.putImageData(im, 0, 0); return c;
  }
  async function pinRun(hints) {
    if (pinBusy) return; pinBusy = true; pinSync(); pinStat('Working out the outline…'); await new Promise(r => setTimeout(r, 30));
    try { const w = work.width, h = work.height, d = wctx.getImageData(0, 0, w, h).data, r = window.SMA_PINCUT.segment(d, w, h, hints);
      pin = { hints, alpha: r.alpha, ov: pinOverlay(r.alpha, w, h) }; pinStat(`Kept ${Math.round(r.covered * 100)}% of the picture. Brush over anything it got wrong ("+ Keep this" or "− Remove this"), or press Cut out.`); }
    catch (e) { pin = null; pinStat('That did not work: ' + (e && e.message || e)); }
    finally { pinBusy = false; pinSync(); refresh(); }
  }
  function pinDown(ev, p) {
    if (pinBusy) return; disp.setPointerCapture(ev.pointerId);
    if (pin && pin.alpha) pinDrag = { k: 'stroke', pts: [p], kind: pinMode };
    else pinDrag = { k: 'maybe', start: p, box: null };
  }
  function pinMove(ev) {
    const p = pos(ev); pinHover = p;
    if (pinDrag && pinDrag.k === 'stroke') pinDrag.pts.push(p);
    else if (pinDrag && (pinDrag.k === 'maybe' || pinDrag.k === 'box')) { const s = pinDrag.start; if (pinDrag.k === 'box' || Math.hypot(p[0] - s[0], p[1] - s[1]) * scale > 8) { pinDrag.k = 'box'; pinDrag.box = { x0: Math.min(s[0], p[0]), y0: Math.min(s[1], p[1]), x1: Math.max(s[0], p[0]), y1: Math.max(s[1], p[1]) }; } }
    refresh();
  }
  function pinUp(ev) {
    const dr = pinDrag; pinDrag = null; try { disp.releasePointerCapture(ev.pointerId); } catch (e) { /* already */ } if (!dr) return;
    const clamp = (v, hi) => Math.max(0, Math.min(hi, v));
    if (dr.k === 'maybe') { const q = dr.start; pinRun({ fg: [[clamp(q[0], work.width - 1), clamp(q[1], work.height - 1), Math.max(2, pinR * 0.15)]], radius: pinR }); }
    else if (dr.k === 'box') { const b = dr.box; if (b.x1 - b.x0 > 12 && b.y1 - b.y0 > 12) pinRun({ box: b }); else refresh(); }
    else if (dr.k === 'stroke') { const r = Math.max(2, brush() / 2), list = dr.pts.map(q => [q[0], q[1], r]), h0 = pin.hints, hints = { ...h0, fg: [...(h0.fg || [])], bg: [...(h0.bg || [])] };
      // a stroke is many small discs along the path
      const dense = []; for (let i = 0; i < list.length; i++) { dense.push(list[i]); if (i) { const a = list[i - 1], b = list[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / Math.max(1, r)); for (let k = 1; k < n; k++) dense.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, r]); } }
      (dr.kind === 'keep' ? hints.fg : (hints.bg = hints.bg || [])).push(...dense); pinRun(hints); }
  }
  $('#ie-pincut').onclick = () => {
    if (!pin || !pin.alpha) return; snap(); const w = work.width, h = work.height, img = wctx.getImageData(0, 0, w, h), d = img.data, a = pin.alpha;
    for (let i = 0; i < w * h; i++) d[i * 4 + 3] = Math.round(d[i * 4 + 3] * a[i] / 255); wctx.putImageData(img, 0, 0); pin = null; pinSync(); refresh();
  };

  $('#ie-undo').onclick = () => { const s = undo.pop(); if (s) { wctx.putImageData(s, 0, 0); mctx.clearRect(0, 0, mask.width, mask.height); hasMask = false; refresh(); } };
  $('#ie-cancel').onclick = () => dlg.close();
  $('#ie-apply').onclick = () => { done(work.toDataURL('image/png')); dlg.close(); };
};
})();
