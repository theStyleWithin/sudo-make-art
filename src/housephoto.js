// Sudo Make House: plans from photos (beta). Everything runs here, offline; photos never leave the computer.
// 1) a photo of a plan or sketch, scaled with two clicks  2) a photo of a floor, straightened with four corners into a real-size room
// 3) trace walls from a plan photo  4) pick colours  5) photo textures: a floor photo becomes the floor in 3D, and things cut out of photos become picture-covered objects.
// Original code for this project.
(() => {
'use strict';
// ---------- maths (also exposed for tests) ----------
function solveH(src, dst) { // homography mapping src[i] -> dst[i] (4 points), returns 9 numbers
  const A = [], b = [];
  for (let i = 0; i < 4; i++) { const [x, y] = src[i], [X, Y] = dst[i]; A.push([x, y, 1, 0, 0, 0, -x * X, -y * X]); b.push(X); A.push([0, 0, 0, x, y, 1, -x * Y, -y * Y]); b.push(Y); }
  for (let c = 0; c < 8; c++) { let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; if (Math.abs(A[p][c]) < 1e-12) return null; [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
    for (let r = 0; r < 8; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; b[r] -= f * b[c]; } }
  return [...b.map((v, i) => v / A[i][i]), 1];
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// depth / width of a real rectangle seen in a photo, from its four corners (in order). Square pixels, picture centre = optical centre.
function estimateRatio(q, w, h) {
  const fallback = (dist(q[1], q[2]) + dist(q[0], q[3])) / (dist(q[0], q[1]) + dist(q[3], q[2]));
  const hp = p => [p[0], p[1], 1], line = (a, b) => cross(hp(a), hp(b)), cx = w / 2, cy = h / 2;
  const v1 = cross(line(q[0], q[1]), line(q[3], q[2])), v2 = cross(line(q[1], q[2]), line(q[0], q[3]));
  if (Math.abs(v1[2]) < 1e-9 || Math.abs(v2[2]) < 1e-9) return fallback;
  const a = [v1[0] / v1[2] - cx, v1[1] / v1[2] - cy], b = [v2[0] / v2[2] - cx, v2[1] / v2[2] - cy], f2 = -(a[0] * b[0] + a[1] * b[1]);
  if (!(f2 > 1)) return fallback; const f = Math.sqrt(f2); const r = q.map(p => [p[0] - cx, p[1] - cy, f]);
  // r0 + l2 r2 = l1 r1 + l3 r3 (a parallelogram), l0 = 1
  const M = [[-r[1][0], r[2][0], -r[3][0]], [-r[1][1], r[2][1], -r[3][1]], [-r[1][2], r[2][2], -r[3][2]]], rhs = [-r[0][0], -r[0][1], -r[0][2]];
  const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]), D = det(M);
  if (Math.abs(D) < 1e-12) return fallback;
  const sol = [0, 1, 2].map(k => det(M.map((row, i) => row.map((v, j) => j === k ? rhs[i] : v))) / D); if (sol.some(v => !(v > 0))) return fallback;
  const P = [r[0], r[1].map(v => v * sol[0]), r[2].map(v => v * sol[1]), r[3].map(v => v * sol[2])], d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const ratio = d3(P[3], P[0]) / d3(P[1], P[0]); return Number.isFinite(ratio) && ratio > 0.05 && ratio < 20 ? ratio : fallback;
}
function rectify(srcCanvas, q, W, Hh) { // top-down view of the quad q as a W x Hh canvas
  const hm = solveH([[0, 0], [W, 0], [W, Hh], [0, Hh]], q); if (!hm) return null;
  const sw = srcCanvas.width, sh = srcCanvas.height, sd = srcCanvas.getContext('2d').getImageData(0, 0, sw, sh).data, out = document.createElement('canvas'); out.width = W; out.height = Hh;
  const oc = out.getContext('2d'), od = oc.createImageData(W, Hh), o = od.data;
  for (let v = 0; v < Hh; v++) for (let u = 0; u < W; u++) {
    const z = hm[6] * (u + 0.5) + hm[7] * (v + 0.5) + 1, x = (hm[0] * (u + 0.5) + hm[1] * (v + 0.5) + hm[2]) / z - 0.5, y = (hm[3] * (u + 0.5) + hm[4] * (v + 0.5) + hm[5]) / z - 0.5, k = (v * W + u) * 4;
    if (x < 0 || y < 0 || x > sw - 1 || y > sh - 1) { o[k + 3] = 0; continue; }
    const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(sw - 1, x0 + 1), y1 = Math.min(sh - 1, y0 + 1), fx = x - x0, fy = y - y0;
    for (let c = 0; c < 3; c++) o[k + c] = (sd[(y0 * sw + x0) * 4 + c] * (1 - fx) + sd[(y0 * sw + x1) * 4 + c] * fx) * (1 - fy) + (sd[(y1 * sw + x0) * 4 + c] * (1 - fx) + sd[(y1 * sw + x1) * 4 + c] * fx) * fy; o[k + 3] = 255;
  }
  oc.putImageData(od, 0, 0); return out;
}
const hex2 = v => Math.round(v).toString(16).padStart(2, '0');
function avgColor(cv) { const c = cv.getContext('2d'), w = cv.width, h = cv.height, d = c.getImageData(Math.floor(w * 0.1), Math.floor(h * 0.1), Math.max(1, Math.floor(w * 0.8)), Math.max(1, Math.floor(h * 0.8))).data; let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3]) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; } return n ? '#' + hex2(r / n) + hex2(g / n) + hex2(b / n) : '#c9a97a'; }
// walls from a picture of a plan: dark horizontal and vertical bands (Otsu threshold). Returns segments in picture pixels.
function traceWalls(cv, invert) {
  const w = cv.width, h = cv.height, d = cv.getContext('2d').getImageData(0, 0, w, h).data, g = new Uint8Array(w * h), hist = new Array(256).fill(0);
  for (let i = 0; i < w * h; i++) { const v = Math.round(0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]); g[i] = v; hist[v]++; }
  let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i]; let wB = 0, sB = 0, best = 0, T = 128; for (let t = 0; t < 256; t++) { wB += hist[t]; if (!wB) continue; const wF = w * h - wB; if (!wF) break; sB += t * hist[t]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) ** 2; if (v > best) { best = v; T = t; } }
  const dark = (x, y) => (g[y * w + x] <= T) !== !!invert, minLen = Math.round(Math.min(w, h) * 0.07), maxThick = Math.round(Math.min(w, h) * 0.06) + 2;
  const bands = (get, A, B) => { // lines along A (outer) with runs along B (inner)
    let open = [], done = [];
    for (let a = 0; a < A; a++) { const runs = []; let s = -1; for (let b = 0; b <= B; b++) { const on = b < B && get(a, b); if (on && s < 0) s = b; else if (!on && s >= 0) { if (b - s >= minLen) runs.push([s, b - 1]); s = -1; } }
      const next = []; for (const r of runs) { const m = open.find(o => !o.used && o.last === a - 1 && Math.abs(o.s - r[0]) <= maxThick && Math.abs(o.e - r[1]) <= maxThick); if (m) { m.used = true; m.last = a; m.s = Math.min(m.s, r[0]); m.e = Math.max(m.e, r[1]); m.rows++; next.push(m); } else next.push({ first: a, last: a, s: r[0], e: r[1], rows: 1 }); }
      for (const o of open) if (!o.used) done.push(o); open = next; open.forEach(o => { o.used = false; }); }
    done.push(...open); return done.filter(o => o.rows <= maxThick).map(o => ({ along: (o.first + o.last) / 2, s: o.s, e: o.e, t: o.rows }));
  };
  const hs = bands((a, b) => dark(b, a), h, w).map(o => ({ a: [o.s, o.along], b: [o.e, o.along], t: o.t, hz: true })), vs = bands((a, b) => dark(a, b), w, h).map(o => ({ a: [o.along, o.s], b: [o.along, o.e], t: o.t, hz: false }));
  const tol = Math.min(w, h) * 0.04; // meet at corners
  for (const s of hs) for (const e of [0, 1]) { const p = e ? s.b : s.a; const v = vs.find(v => Math.abs(v.a[0] - p[0]) <= tol && p[1] >= v.a[1] - tol && p[1] <= v.b[1] + tol); if (v) { p[0] = v.a[0]; if (Math.abs(v.a[1] - p[1]) <= tol) v.a[1] = Math.min(v.a[1], p[1]); if (Math.abs(v.b[1] - p[1]) <= tol) v.b[1] = Math.max(v.b[1], p[1]); } }
  for (const v of vs) for (const e of [0, 1]) { const p = e ? v.b : v.a; const s = hs.find(s => Math.abs(s.a[1] - p[1]) <= tol && p[0] >= s.a[0] - tol && p[0] <= s.b[0] + tol); if (s) p[1] = s.a[1]; }
  return [...hs, ...vs].filter(s => dist(s.a, s.b) >= minLen).slice(0, 300);
}
window.SMA_housephoto = { solveH, estimateRatio, rectify, avgColor, traceWalls, open: () => openDlg() };

// ---------- the dialog ----------
const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k.startsWith('on')) e[k] = v; else e.setAttribute(k, v); } e.append(...kids); return e; };
function openDlg() {
  const hs = window.SMA_house, A = hs.photo, H = A.state(), ft = H.unit === 'ft', U = ft ? 30.48 : 100, uname = ft ? 'feet' : 'metres';
  const old = document.getElementById('hp-dlg'); if (old) old.remove();
  let mode = 'plan', src = null, pts = [], pick = null, traced = null, dragI = -1, scale = 1;
  const cv = el('canvas', { id: 'hp-cv', width: 760, height: 460 }), cx = cv.getContext('2d'), msg = el('p', { class: 'hp-msg' }), body = el('div', { class: 'hp-side' });
  const close = () => dlg.remove(), say = t => { msg.textContent = t; };
  const num = (label, val, ph) => { const i = el('input', { type: 'number', step: 'any', min: 0, value: val ?? '', placeholder: ph || '' }); i.onkeydown = e => e.stopPropagation(); return [el('label', {}, label, i), i]; };
  const file = el('input', { type: 'file', accept: 'image/*' });
  const need = () => mode === 'plan' ? 2 : mode === 'floor' ? 4 : mode === 'object' ? 40 : 0;
  let turn = { cvs: [], prep: null, hull: null };
  function drawTurn() { cx.fillStyle = '#111'; cx.fillRect(0, 0, cv.width, cv.height); cx.font = '15px system-ui'; cx.textAlign = 'center'; if (!turn.cvs.length) { cx.fillStyle = '#8d93a8'; cx.fillText('Choose 6 to 12 photos taken all the way around one thing', cv.width / 2, cv.height / 2); return; } const n = turn.cvs.length, cols = Math.min(n, 6), rows = Math.ceil(n / cols), cw = cv.width / cols, ch = cv.height / rows; turn.cvs.forEach((c, i) => { const k = Math.min(cw / c.width, ch / c.height) * 0.95, w = c.width * k, h = c.height * k, x = (i % cols) * cw + (cw - w) / 2, y = Math.floor(i / cols) * ch + (ch - h) / 2; cx.drawImage(c, x, y, w, h); const p = turn.prep; if (p && p.masks[i]) { const m = p.masks[i], o = document.createElement('canvas'); o.width = p.cw; o.height = p.ch; const oc = o.getContext('2d'), id = oc.createImageData(p.cw, p.ch); for (let q = 0; q < m.length; q++) if (!m[q]) { id.data[q * 4] = 255; id.data[q * 4 + 1] = 40; id.data[q * 4 + 2] = 120; id.data[q * 4 + 3] = 150; } oc.putImageData(id, 0, 0); cx.drawImage(o, x, y, w, h); } cx.fillStyle = '#ffd24a'; cx.fillText(i + 1, x + 12, y + 16); }); }

  // ---------- guided room: stand in the middle, turn on the spot, click where the walls meet the floor ----------
  const RM = window.SMA_houseroom; let rm = { cvs: [], yaw: [], fl: [], boxes: [], cur: 0, tool: 'floor', pend: [], fr: 0.75, camH: 140, depth: 0, tilt: 0, pos: [], ops: [], kind: 'box', placing: false }, rmT = null, rmView = null, rmPrev = null;
  const rmSc = () => { const c = rm.cvs[rm.cur]; return c ? Math.min(cv.width / c.width, cv.height / c.height) : 1; };
  function roomSay() { if (!rm.cvs.length) return say('Stand in the middle of the room, hold the phone upright and level, and take a photo, then turn a bit and take the next one, all the way round (8 to 12 photos). Choose them here in the order you took them.'); const t = rm.tool === 'door' || rm.tool === 'window' ? ['Click the BOTTOM-LEFT corner of the ' + rm.tool + ' (where it meets the wall).', 'Now the TOP-RIGHT corner.'][rm.pend.length] : rm.tool === 'floor' ? 'Click where each wall meets the floor (the bottom edge of the wall), along the whole edge you can see. Corners matter most.' : ['Furniture: click the LEFT floor corner of its front.', 'Now the RIGHT floor corner of its front.', 'Now click any point on its TOP front edge.'][rm.pend.length]; say(`Photo ${rm.cur + 1} of ${rm.cvs.length}. ${t}`); }
  function drawRoom() {
    cx.fillStyle = '#111'; cx.fillRect(0, 0, cv.width, cv.height); const c = rm.cvs[rm.cur]; if (!c) { cx.fillStyle = '#8d93a8'; cx.font = '15px system-ui'; cx.textAlign = 'center'; cx.fillText('Choose the photos taken turning on the spot', cv.width / 2, cv.height / 2); return; }
    const k = rmSc(), ox = (cv.width - c.width * k) / 2; cx.drawImage(c, ox, 0, c.width * k, c.height * k);
    const hzy = (c.height / 2 - rm.fr * Math.max(c.width, c.height) * Math.tan(rm.tilt * Math.PI / 180)) * k; cx.setLineDash([6, 6]); cx.strokeStyle = '#7fd1ff'; cx.beginPath(); cx.moveTo(ox, hzy); cx.lineTo(ox + c.width * k, hzy); cx.stroke(); cx.setLineDash([]); cx.fillStyle = '#7fd1ff'; cx.font = '12px system-ui'; cx.textAlign = 'left'; if (hzy > 14 && hzy < c.height * k) cx.fillText('eye level: click below this line', ox + 6, hzy - 6);
    cx.fillStyle = '#ffd24a'; for (const p of rm.fl[rm.cur]) { cx.beginPath(); cx.arc(ox + p[0] * k, p[1] * k, 5, 0, 7); cx.fill(); }
    cx.strokeStyle = '#ff5ea8'; cx.fillStyle = '#ff5ea8'; cx.lineWidth = 2; const drawBox = b => { cx.beginPath(); cx.moveTo(ox + b.l[0] * k, b.l[1] * k); cx.lineTo(ox + b.r[0] * k, b.r[1] * k); cx.stroke(); for (const q of [b.l, b.r]) { cx.beginPath(); cx.arc(ox + q[0] * k, q[1] * k, 5, 0, 7); cx.fill(); } if (b.top != null) { cx.beginPath(); cx.moveTo(ox + b.l[0] * k, b.top * k); cx.lineTo(ox + b.r[0] * k, b.top * k); cx.stroke(); } };
    cx.strokeStyle = '#4ade80'; cx.fillStyle = '#4ade80'; for (const o of rm.ops) if (o.photo === rm.cur) cx.strokeRect(ox + Math.min(o.p1[0], o.p2[0]) * k, Math.min(o.p1[1], o.p2[1]) * k, Math.abs(o.p1[0] - o.p2[0]) * k, Math.abs(o.p1[1] - o.p2[1]) * k); cx.strokeStyle = '#ff5ea8'; cx.fillStyle = '#ff5ea8'; for (const b of rm.boxes) if (b.photo === rm.cur) drawBox(b); if (rm.pend.length) { const q = rm.pend; for (const p of q) { cx.beginPath(); cx.arc(ox + p[0] * k, p[1] * k, 5, 0, 7); cx.fill(); } }
  }
  function roomClick(e) {
    const c = rm.cvs[rm.cur]; if (!c) return; const r = cv.getBoundingClientRect(), k = rmSc(), ox = (cv.width - c.width * k) / 2, u = ((e.clientX - r.left) * cv.width / r.width - ox) / k, v = (e.clientY - r.top) * cv.height / r.height / k; if (u < 0 || u > c.width || v < 0 || v > c.height) return;
    if (rm.tool === 'door' || rm.tool === 'window') { if (!RM.rayDir(u, v, c.width, c.height, rm.fr, rm.tilt, 0)) return; rm.pend.push([u, v]); if (rm.pend.length === 2) { rm.ops.push({ photo: rm.cur, p1: rm.pend[0], p2: rm.pend[1], kind: rm.tool }); rm.pend = []; } drawRoom(); roomSay(); roomPreview(); return; }
    if (rm.tool === 'floor') { if (!RM.floorPoint(u, v, c.width, c.height, rm.fr, rm.camH, rm.yaw[rm.cur], rm.tilt)) return say('That is above eye level. Click on the floor edge, below the blue line.'); rm.fl[rm.cur].push([u, v]); }
    else { const n = rm.pend.length; if (n < 2) { if (!RM.floorPoint(u, v, c.width, c.height, rm.fr, rm.camH, rm.yaw[rm.cur], rm.tilt)) return say('Click on the floor, below the blue line.'); rm.pend.push([u, v]); } else { const bx = { l: rm.pend[0], r: rm.pend[1], top: v, topU: u, photo: rm.cur, depth: rm.depth, kind: rm.kind }; if (v >= Math.max(bx.l[1], bx.r[1]) - 4) return say('The top has to be higher up in the picture than the floor corners.'); rm.boxes.push(bx); rm.pend = []; } }
    drawRoom(); roomSay(); roomPreview();
  }
  function roomModel() {
    const pts = []; rm.cvs.forEach((c, i) => rm.fl[i].forEach(p => { const q = RM.floorPoint(p[0], p[1], c.width, c.height, rm.fr, rm.camH, rm.yaw[i], rm.tilt), o = rm.pos[i] || [0, 0]; if (q) pts.push([q[0] + o[0], q[1] + o[1]]); }));
    const fit = RM.fitRoom(pts), boxes = rm.boxes.map(b => { const c = rm.cvs[b.photo], g = RM.boxFrom({ l: b.l, r: b.r, top: b.top, topU: b.topU, depth: b.depth, w: c.width, h: c.height, fr: rm.fr, camH: rm.camH, yaw: rm.yaw[b.photo], tilt: rm.tilt }); if (g) { const o = rm.pos[b.photo] || [0, 0]; g.c = [g.c[0] + o[0], g.c[1] + o[1]]; } return g && { g, b }; }).filter(Boolean);
    return { pts, fit, boxes };
  }
  function roomPreview() {
    if (!rmPrev) return; const p = rmPrev.getContext('2d'), W = rmPrev.width, Hh = rmPrev.height; p.fillStyle = '#1b1d27'; p.fillRect(0, 0, W, Hh); const m = roomModel(); if (!m.pts.length) { p.fillStyle = '#8d93a8'; p.font = '12px system-ui'; p.fillText('Top-down preview appears here', 10, 20); return; }
    const all = [...m.pts, [0, 0], ...rm.pos.filter(Boolean)], xs = all.map(q => q[0]), ys = all.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), k = Math.min((W - 20) / Math.max(1, x1 - x0), (Hh - 20) / Math.max(1, y1 - y0)), X = q => 10 + (q[0] - x0) * k, Y = q => 10 + (q[1] - y0) * k; rmT = { x0, y0, k };
    if (m.fit) { const t = m.fit.a * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), back = q => [q[0] * c - q[1] * s, q[0] * s + q[1] * c], cor = [[m.fit.x0, m.fit.y0], [m.fit.x0 + m.fit.w, m.fit.y0], [m.fit.x0 + m.fit.w, m.fit.y0 + m.fit.d], [m.fit.x0, m.fit.y0 + m.fit.d]].map(back); p.strokeStyle = '#7fd1ff'; p.lineWidth = 2; p.beginPath(); cor.forEach((q, i) => p[i ? 'lineTo' : 'moveTo'](X(q), Y(q))); p.closePath(); p.stroke(); }
    p.fillStyle = '#ffd24a'; for (const q of m.pts) p.fillRect(X(q) - 2, Y(q) - 2, 4, 4);
    p.fillStyle = '#ff5ea8'; for (const { g } of m.boxes) { const t = g.ang * Math.PI / 180, c = Math.cos(t), s = Math.sin(t); p.beginPath(); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], i) => { const q = [g.c[0] + a * g.w / 2 * c - b * g.d / 2 * s, g.c[1] + a * g.w / 2 * s + b * g.d / 2 * c]; p[i ? 'lineTo' : 'moveTo'](X(q), Y(q)); }); p.closePath(); p.fill(); }
    rm.cvs.forEach((_, i) => { const o = rm.pos[i] || [0, 0], t = rm.yaw[i] * Math.PI / 180, cur = i === rm.cur; p.strokeStyle = cur ? '#fff' : '#8d93a8'; p.fillStyle = p.strokeStyle; p.lineWidth = cur ? 2 : 1; p.beginPath(); p.arc(X(o), Y(o), cur ? 4 : 3, 0, 7); p.fill(); p.beginPath(); p.moveTo(X(o), Y(o)); p.lineTo(X(o) + Math.sin(t) * 14, Y(o) - Math.cos(t) * 14); p.stroke(); }); p.fillStyle = '#8d93a8'; p.font = '11px system-ui'; p.fillText(m.fit ? `${Math.round(m.fit.w)} × ${Math.round(m.fit.d)} cm` : 'need more clicks', 10, Hh - 6);
  }
  function draw() {
    if (mode === 'turn') return drawTurn();
    if (mode === 'room') return drawRoom();
    cx.fillStyle = '#111'; cx.fillRect(0, 0, cv.width, cv.height); if (!src) { cx.fillStyle = '#8d93a8'; cx.font = '15px system-ui'; cx.textAlign = 'center'; cx.fillText('Choose a photo to begin', cv.width / 2, cv.height / 2); return; }
    cx.drawImage(src, 0, 0, cv.width, cv.height);
    if (mode === 'plan' && traced) { cx.strokeStyle = '#ff5ea8'; for (const s of traced) { cx.lineWidth = Math.max(2, s.t * scale); cx.beginPath(); cx.moveTo(s.a[0] * scale, s.a[1] * scale); cx.lineTo(s.b[0] * scale, s.b[1] * scale); cx.stroke(); } }
    cx.strokeStyle = '#ffd24a'; cx.fillStyle = '#ffd24a'; cx.lineWidth = 2; cx.font = '13px system-ui'; cx.textAlign = 'left';
    if (pts.length > 1) { cx.beginPath(); pts.forEach((p, i) => cx[i ? 'lineTo' : 'moveTo'](p[0] * scale, p[1] * scale)); if ((mode === 'floor' && pts.length === 4) || (mode === 'object' && pts.length > 2)) cx.closePath(); cx.stroke(); }
    pts.forEach((p, i) => { cx.beginPath(); cx.arc(p[0] * scale, p[1] * scale, 6, 0, 7); cx.fill(); cx.fillStyle = '#000'; cx.fillText(i + 1, p[0] * scale - 3, p[1] * scale + 4); cx.fillStyle = '#ffd24a'; });
    if (pick) { cx.strokeStyle = '#fff'; cx.lineWidth = 2; cx.strokeRect(pick.x * scale - 6, pick.y * scale - 6, 12, 12); }
  }
  const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width / scale, (e.clientY - r.top) * cv.height / r.height / scale]; };
  cv.onpointerdown = e => {
    if (mode === 'room') return roomClick(e);
    if (!src || mode === 'turn') return; const [x, y] = pos(e);
    if (mode === 'color') { const c = src.getContext('2d'), px = c.getImageData(Math.max(0, Math.min(src.width - 1, Math.round(x))), Math.max(0, Math.min(src.height - 1, Math.round(y))), 1, 1).data; pick = { x, y, hex: '#' + hex2(px[0]) + hex2(px[1]) + hex2(px[2]) }; sw.style.background = pick.hex; sw.textContent = pick.hex; draw(); return; }
    if (awaitClick && mode === 'object') { awaitClick = false; window.SMA_housesmart.outline(src, [x, y]).then(o => { if (o) { pts = o; draw(); step(); } }).catch(err => say(err.message)); return; }
    dragI = pts.findIndex(p => dist(p, [x, y]) * scale < 11); if (dragI >= 0) { cv.setPointerCapture(e.pointerId); return; }
    if (pts.length < need()) { pts.push([x, y]); traced = null; draw(); step(); }
  };
  cv.onpointermove = e => { if (dragI < 0) return; const [x, y] = pos(e); pts[dragI] = [Math.max(0, Math.min(src.width, x)), Math.max(0, Math.min(src.height, y))]; draw(); };
  cv.onpointerup = () => { dragI = -1; };
  function step() {
    if (mode === 'room') return roomSay();
    if (mode === 'turn') return say(turn.cvs.length ? `${turn.cvs.length} photos. Pink = removed background. Press Cut out and carve, check the pink areas hug the thing, then Add to the plan.` : 'Put the thing on a plain background (a sheet or a wall). Walk around it at the same distance, same height, one photo every 30 to 60 degrees, going anticlockwise seen from above, starting at the front. Choose them in that order.');
    if (!src) return say('Choose a photo first.');
    if (mode === 'color') return say('Click a spot in the photo that has the colour you want, pick what to colour, then Apply. The 3D view uses flat colours (no textures yet).');
    const n = pts.length; if (mode === 'object') return say(n < 3 ? 'Click around the object to cut it out (at least 3 points, more for curves). You can drag a point to fix it. With no points the whole picture is used.' : `${n} points. Type the real size below and press Add to the plan.`); say(mode === 'plan' ? (n < 2 ? `Click two points you know the real distance between (${n + 1} of 2), for example the ends of a wall.` : 'Type the real distance below, then Place on the plan.') : (n < 4 ? `Click the corners of the floor in order, going around it (${n + 1} of 4). You can drag a point to fix it.` : 'Type the real width (corner 1 to 2). Leave the depth empty and it is worked out from the photo, or type both if you measured.'));
  }
  function load(f) {
    const url = URL.createObjectURL(f), img = new Image(); img.onload = () => { URL.revokeObjectURL(url); const k = Math.min(1, 2000 / Math.max(img.naturalWidth, img.naturalHeight)); src = el('canvas'); src.width = Math.max(1, Math.round(img.naturalWidth * k)); src.height = Math.max(1, Math.round(img.naturalHeight * k)); src.getContext('2d').drawImage(img, 0, 0, src.width, src.height);
      scale = Math.min(760 / src.width, 460 / src.height); cv.width = Math.round(src.width * scale); cv.height = Math.round(src.height * scale); pts = []; traced = null; pick = null; reliefData = null; draw(); step(); };
    img.onerror = () => { URL.revokeObjectURL(url); say('That file could not be read as a picture.'); }; img.src = url;
  }
  file.onchange = () => { if (file.files[0]) load(file.files[0]); };
  const jpeg = (c, max) => { const k = Math.min(1, max / Math.max(c.width, c.height)), o = document.createElement('canvas'); o.width = Math.round(c.width * k); o.height = Math.round(c.height * k); const x = o.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, o.width, o.height); x.drawImage(c, 0, 0, o.width, o.height); return o.toDataURL('image/jpeg', 0.82); };
  const bnd = A.bounds(), defX = bnd ? Math.round(bnd.x1 + 100) : 0, defY = bnd ? Math.round(bnd.y0) : 0;
  const sw = el('span', { class: 'hp-sw' }, 'no colour yet');
  // ---------- smart cut-out (optional download, beta) and what this PC can do ----------
  const HM = window.sma && window.sma.housemodels, SM = window.SMA_housesmart, hwP = window.sma && window.sma.ai ? window.sma.ai.hardware().catch(() => null) : Promise.resolve(null);
  const hw = el('details', { class: 'hp-hw', open: true }, el('summary', {}, 'What can this PC do?'), el('p', { class: 'hp-note' }, 'Checking your PC...'));
  hwP.then(h => { const rows = SM.report(h); hw.rows = rows; hw.replaceChildren(el('summary', {}, 'What can this PC do?'), ...rows.map(r => el('p', { class: 'hp-row ' + r.level }, el('b', {}, (r.level === 'ok' ? '✓ ' : r.level === 'warn' ? '⚠ ' : '✗ ') + r.title + ': '), r.text))); });
  let awaitClick = false;
  function smartBox(nameInput) {
    const box = el('div', { class: 'hp-smart' }), prog = el('progress', { max: 1, value: 0, hidden: true }), line = el('p', { class: 'hp-note' });
    const busy = on => { prog.hidden = !on; box.querySelectorAll('button').forEach(b => { b.disabled = on; }); }, pr = v => { prog.value = v; };
    const run = async fn => { busy(true); try { await fn(); } catch (e) { line.textContent = e.message; } busy(false); };
    async function render() {
      box.replaceChildren(el('b', {}, 'Smart cut-out (beta)'));
      if (!HM || !SM) return box.append(el('p', { class: 'hp-note' }, 'Desktop app only. Click around objects by hand below.'));
      const st = await HM.status(), have = st.files.filter(f => f.pack === 'smart').every(f => st.installed[f.name]), mb = (st.totals.smart / 1048576).toFixed(1);
      if (!have) {
        box.append(el('p', { class: 'hp-note' }, `Finds and names objects in your photos. Optional: it needs a one-time download of ${mb} MB (three small files from GitHub, checked against fixed checksums), and nothing is downloaded until you click. It uses your processor only, never your graphics card.`),
          el('button', { type: 'button', onclick: () => run(async () => { const row = (hw.rows || []).find(r => /Smart cut-out/.test(r.title)); if (row && row.level !== 'ok' && !confirm((row.level === 'no' ? 'Not recommended on this PC.\n\n' : 'Heads up.\n\n') + row.text + '\n\nDownload anyway?')) return; prog.hidden = false; line.textContent = 'Downloading...'; const off = HM.onProgress(pr); try { await HM.download('smart'); } finally { off(); } render(); }) }, 'Download smart cut-out (' + mb + ' MB)'), prog, line);
        return;
      }
      box.append(el('button', { type: 'button', title: 'Takes about 15 to 60 seconds. The window stays usable.', onclick: () => run(async () => { if (!src) throw new Error('Choose a photo first.'); line.textContent = 'Looking for the main object... this takes a little while on a processor.'; const t0 = Date.now(), o = await SM.outline(src, null, pr); if (!o) throw new Error('Nothing stood out. Click around the object by hand.'); pts = o; traced = null; draw(); step(); line.textContent = `Found it in ${Math.round((Date.now() - t0) / 1000)} s (${o.length} points). Drag points to fix them, or press "Pick another blob" and click a different object.`; }) }, 'Find the main object'),
        el('button', { type: 'button', onclick: () => { awaitClick = true; line.textContent = 'Now click the object you want (inside what the model found).'; } }, 'Pick another blob'),
        el('button', { type: 'button', onclick: () => run(async () => { if (!src) throw new Error('Choose a photo first.'); const o = pts.length >= 3 ? pts : [[0, 0], [src.width, 0], [src.width, src.height], [0, src.height]], xs = o.map(p => p[0]), ys = o.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), bw = Math.max(2, Math.max(...xs) - x0), bh = Math.max(2, Math.max(...ys) - y0), c = document.createElement('canvas'); c.width = Math.round(bw); c.height = Math.round(bh); c.getContext('2d').drawImage(src, x0, y0, bw, bh, 0, 0, c.width, c.height); line.textContent = 'Working out what it is...'; const top = await SM.name(c, pr); line.replaceChildren('It looks like: ', ...top.map(t => el('button', { type: 'button', onclick: () => { nameInput.value = t.name; } }, `${t.name} (${Math.round(t.p * 100)}%)`))); }) }, 'What is it?'),
        el('button', { type: 'button', onclick: async () => { if (confirm('Delete the downloaded smart cut-out files?')) { await HM.remove('smart'); render(); } } }, 'Remove downloads'), el('button', { type: 'button', onclick: () => HM.folder() }, 'Open folder'), prog, line);
      prog.hidden = true;
    }
    render(); return box;
  }
  let reliefData = null;
  function depthBox() {
    const box = el('div', { class: 'hp-smart' }), prog = el('progress', { max: 1, value: 0, hidden: true }), line = el('p', { class: 'hp-note' }), pr = v => { prog.value = v; };
    const run = async fn => { box.querySelectorAll('button').forEach(b => { b.disabled = true; }); prog.hidden = false; try { await fn(); } catch (e) { line.textContent = e.message; } prog.hidden = true; box.querySelectorAll('button').forEach(b => { b.disabled = false; }); };
    async function render() {
      box.replaceChildren(el('b', {}, '3D shape from the photo (beta)'));
      if (!HM || !SM) return box.append(el('p', { class: 'hp-note' }, 'Desktop app only.'));
      const st = await HM.status(), have = st.files.filter(f => f.pack === 'depth').every(f => st.installed[f.name]), mb = (st.totals.depth / 1048576).toFixed(1);
      if (!have) { box.append(el('p', { class: 'hp-note' }, `Optional extra: guesses how far away each part of the photo is, so the cut-out gets a bumpy 3D front instead of a flat card. One-time download of ${mb} MB, only when you click. Processor only, never the graphics card.`),
        el('button', { type: 'button', onclick: () => run(async () => { const row = (hw.rows || []).find(r => /3D shape/.test(r.title)); if (row && row.level !== 'ok' && !confirm((row.level === 'no' ? 'Not recommended on this PC.\n\n' : 'Heads up.\n\n') + row.text + '\n\nDownload anyway?')) return; line.textContent = 'Downloading...'; const off = HM.onProgress(pr); try { await HM.download('depth'); } finally { off(); } render(); }) }, `Download 3D shape model (${mb} MB)`), prog, line); prog.hidden = true; return; }
      box.append(el('button', { type: 'button', title: 'Takes about 10 to 40 seconds', onclick: () => run(async () => { if (!src) throw new Error('Choose a photo first.'); if (pts.length < 3) throw new Error('Outline the object first (by hand or with Find the main object).'); line.textContent = 'Working out depth...'; const t0 = Date.now(); reliefData = await SM.relief(src, pts, pr); line.textContent = `Done in ${Math.round((Date.now() - t0) / 1000)} s. The object will have a 3D front when you add it. Change the outline and press again to redo it.`; }) }, 'Make it 3D'),
        el('button', { type: 'button', onclick: () => { reliefData = null; line.textContent = 'Relief cleared: the object will be a flat card.'; } }, 'Clear relief'),
        el('button', { type: 'button', onclick: async () => { if (confirm('Delete the downloaded 3D shape model?')) { await HM.remove('depth'); render(); } } }, 'Remove download'), prog, line); prog.hidden = true;
    }
    render(); return box;
  }
  // panels per mode
  function panel() {
    pts = []; traced = null; draw(); step(); body.replaceChildren();
    if (mode === 'plan') {
      const [l1, dI] = num(`Real distance between the two points (${uname})`, '', 'e.g. 4'), inv = el('input', { type: 'checkbox' });
      const place = (walls) => { const d = parseFloat(dI.value) * U; if (pts.length < 2 || !(d > 0)) return say('Click two points and type the real distance first.'); const cmpx = d / dist(pts[0], pts[1]); return cmpx; };
      body.append(l1, el('button', { type: 'button', onclick: () => { const k = place(); if (!k) return; try { A.addUnder(jpeg(src, 1600), defX, defY, src.width * k, src.height * k, 0.7); A.focus(defX, defY, src.width * k, src.height * k); say('Placed under the plan at real size. Now trace over it, or use Trace walls.'); } catch (e) { say(e.message); } } }, 'Place on the plan'),
        el('label', { class: 'hp-chk' }, inv, ' Walls are light on a dark picture'),
        el('button', { type: 'button', onclick: () => { const k = place(); if (!k) return; traced = traceWalls(src, inv.checked); draw(); say(traced.length ? `Found ${traced.length} wall pieces (pink). Add them if they look right; text and furniture can be picked up too, so check the plan after.` : 'No walls found. Try the checkbox, or a clearer, darker drawing.'); } }, 'Find walls (preview)'),
        el('button', { type: 'button', onclick: () => { if (!traced || !traced.length) return say('Press Find walls first.'); const k = place(); if (!k) return; const sn = v => Math.round(v * k / 5) * 5; A.addWalls(traced.map(s => ({ a: [defX + sn(s.a[0]), defY + sn(s.a[1])], b: [defX + sn(s.b[0]), defY + sn(s.b[1])], t: Math.max(8, Math.min(40, Math.round(s.t * k / 5) * 5)) }))); A.focus(defX, defY, src.width * k, src.height * k); say('Walls added. You can move, resize or delete them like any other wall.'); } }, 'Add the walls'));
    } else if (mode === 'floor') {
      const [l1, wI] = num(`Real width, corner 1 to 2 (${uname})`, '', 'e.g. 4'), [l2, dI] = num(`Real depth, corner 2 to 3 (${uname}), or leave empty`, '', 'auto'), [l3, xI] = num('Put it at x (cm)', defX), [l4, yI] = num('and y (cm)', defY), name = el('input', { type: 'text', value: 'Room from photo', maxlength: 30 }), mk = el('input', { type: 'checkbox', checked: true }), tx = el('input', { type: 'checkbox', checked: true }); name.onkeydown = e => e.stopPropagation();
      body.append(l1, l2, el('button', { type: 'button', onclick: () => { if (pts.length < 4) return say('Click all four corners first.'); const r = estimateRatio(pts, src.width, src.height), w = parseFloat(wI.value); dI.value = w > 0 ? Math.round(w * r * 100) / 100 : ''; say(`From the photo the room is about ${Math.round(r * 100) / 100} times as deep as it is wide. Check it against a tape measure if you can.`); } }, 'Work out depth from the photo'), l3, l4, el('label', {}, 'Name', name), el('label', { class: 'hp-chk' }, mk, ' Also make the room (walls and floor colour)'), el('label', { class: 'hp-chk' }, tx, ' Show the photo as the floor in 3D'),
        el('button', { type: 'button', onclick: () => { const w = parseFloat(wI.value) * U; if (pts.length < 4 || !(w > 0)) return say('Click four corners and type the real width first.'); let d = parseFloat(dI.value) * U; if (!(d > 0)) d = w * estimateRatio(pts, src.width, src.height); const m = 1400 / Math.max(w, d), out = rectify(src, pts, Math.max(8, Math.round(w * m)), Math.max(8, Math.round(d * m))); if (!out) return say('Those corners do not make a rectangle. Drag them and try again.');
          const x = (parseFloat(xI.value) || 0), y = (parseFloat(yI.value) || 0); try { const uid = A.addUnder(jpeg(out, 1400), x, y, w, d, 0.85); if (mk.checked) A.addRoom(name.value || 'Room', x, y, w, d, avgColor(out), tx.checked ? uid : undefined); A.focus(x, y, w, d); say(`Placed a ${Math.round(w) / 100} × ${Math.round(d) / 100} m floor${mk.checked ? ' with walls' : ''}. Add doors, windows and furniture from the list.`); } catch (e) { say(e.message); } } }, 'Straighten and place'));
    } else if (mode === 'turn') {
      const many = el('input', { type: 'file', accept: 'image/*', multiple: true }), [l1, hI] = num('Real height of the thing (cm)', '', 'e.g. 30'), [l2, xI] = num('Put it at x (cm)', bnd ? Math.round((bnd.x0 + bnd.x1) / 2) : 0), [l3, yI] = num('and y (cm)', bnd ? Math.round((bnd.y0 + bnd.y1) / 2) : 0), [l4, zI] = num('Raise above the floor (cm)', 0), name = el('input', { type: 'text', value: 'Thing from photos', maxlength: 40 }), tol = el('input', { type: 'range', min: 8, max: 120, value: 40 }), info = el('p', { class: 'hp-note' }, '');
      name.onkeydown = e => e.stopPropagation(); turn = { cvs: turn.cvs, prep: null, hull: null };
      many.onchange = async () => { const fs = [...many.files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })).slice(0, 16); turn.cvs = []; turn.prep = null; turn.hull = null; for (const f of fs) { try { const bm = await createImageBitmap(f), k = Math.min(1, 800 / Math.max(bm.width, bm.height)), c = document.createElement('canvas'); c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height); turn.cvs.push(c); } catch (e) { say('A file could not be read as a picture: ' + f.name); } } info.textContent = 'Photos are used in file-name order, so name them 1, 2, 3...'; draw(); step(); };
      const run = () => { try { if (turn.cvs.length < 3) return say('Choose at least 3 photos first.'); turn.prep = window.SMA_househull.prepare(turn.cvs, +tol.value); const c = window.SMA_househull.carve(turn.prep, 44), cnt = window.SMA_househull.count(c.bits); turn.hull = c; draw(); info.textContent = cnt < 40 ? 'Almost nothing is left after carving: the photos do not agree (different distance, wrong order, or the thing is not in the middle).' : `Carved a shape from ${turn.prep.n} photos (${cnt} blocks).`; say(info.textContent); } catch (e) { say(e.message); } };
      tol.oninput = () => { if (turn.cvs.length) run(); };
      body.append(el('label', {}, 'Photos around the thing', many), el('label', {}, 'Background tolerance (raise it if the background is not removed, lower it if the thing is eaten)', tol), el('button', { type: 'button', onclick: run }, 'Cut out and carve'), el('label', {}, 'Name', name), l1, el('label', {}, 'Sits', el('span', {}, '')), l4, l2, l3, info,
        el('button', { type: 'button', onclick: () => { const hc = parseFloat(hI.value); if (!turn.hull || !turn.prep) return say('Press Cut out and carve first.'); if (!(hc > 0)) return say('Type the real height first.'); try { const H2 = window.SMA_househull, hl = H2.describe(turn.prep, turn.hull, hc), w = 2 * turn.prep.R * hl.sc; const id = A.addObject({ url: H2.atlas(turn.prep, 0.85), name: name.value || 'Thing from photos', mode: 'hull', hull: hl, w, d: w, h: hc, z: Math.max(0, parseFloat(zI.value) || 0), x: parseFloat(xI.value) || 0, y: parseFloat(yI.value) || 0, color: avgColor(turn.prep.cvs[0]), outline: [[0, 0], [1, 0], [1, 1], [0, 1]] }); say('Added. Open the 3D view and turn it around: it is a real 3D shape.'); } catch (e) { say(e.message); } } }, 'Add to the plan'));
      draw(); step();
    } else if (mode === 'room') {
      const many = el('input', { type: 'file', accept: 'image/*', multiple: true }), lens = el('select', {}, el('option', { value: 0.75 }, 'Phone main camera'), el('option', { value: 0.42 }, 'Ultra-wide camera'), el('option', { value: 1.5 }, 'Zoom (2x) camera'), el('option', { value: 'c' }, 'Custom...')), cust = el('input', { type: 'number', step: 'any', min: 0.2, max: 4, value: 0.75, hidden: true });
      const [l1, hI] = num('Height of the camera above the floor (cm)', rm.camH, 'about eye or chest height'), [l0, tiI] = num('Phone tipped down by (degrees, 0 = held level; 20 to 30 helps in small rooms)', 0), [l2, stI] = num('Degrees turned between photos (360 / number of photos)', '', 'auto'), [l3, anI] = num('This photo was turned this many degrees from photo 1', 0), [l4, dpI] = num('Furniture depth, front to back (cm), or empty for a guess', '', 'auto'), [lpx, pxI] = num('Where this photo was taken: cm east of the first spot (0 if you only turned)', 0), [lpy, pyI] = num('and cm south of the first spot', 0), [l5, xI] = num('Put the room at x (cm)', defX), [l6, yI] = num('and y (cm)', defY), name = el('input', { type: 'text', value: 'Room from photos', maxlength: 30 });
      name.onkeydown = e => e.stopPropagation(); cust.onkeydown = e => e.stopPropagation(); rmPrev = el('canvas', { width: 300, height: 190, class: 'hp-prev' }); const kinds = A.kinds(), kindSel = el('select', {}, el('option', { value: 'box' }, 'Plain box'), ...kinds.map(k => el('option', { value: k.k }, k.name))); kindSel.onchange = () => { rm.kind = kindSel.value; };
      rmPrev.onpointerdown = e => { if (!rm.placing || !rmT || !rm.cvs.length) return; const r = rmPrev.getBoundingClientRect(); rm.pos[rm.cur] = [Math.round(((e.clientX - r.left) * rmPrev.width / r.width - 10) / rmT.k + rmT.x0), Math.round(((e.clientY - r.top) * rmPrev.height / r.height - 10) / rmT.k + rmT.y0)]; rm.placing = false; show(); };
      const sync = () => { rm.fr = lens.value === 'c' ? (+cust.value || 0.75) : +lens.value; cust.hidden = lens.value !== 'c'; rm.camH = Math.max(30, Math.min(300, +hI.value || 140)); rm.depth = +dpI.value > 0 ? +dpI.value : 0; rm.tilt = Math.max(0, Math.min(60, +tiI.value || 0)); if (rm.cvs.length) rm.pos[rm.cur] = [+pxI.value || 0, +pyI.value || 0]; rm.yaw[rm.cur] = rm.cvs.length ? (+anI.value || 0) : 0; };
      const show = () => { if (rm.cvs.length) { anI.value = Math.round(rm.yaw[rm.cur] * 10) / 10; const o = rm.pos[rm.cur] || [0, 0]; pxI.value = Math.round(o[0]); pyI.value = Math.round(o[1]); } rm.pend = []; drawRoom(); roomSay(); roomPreview(); };
      [lens, cust, hI, dpI, tiI, pxI, pyI].forEach(i => { i.oninput = () => { sync(); roomPreview(); }; }); anI.oninput = () => { sync(); roomPreview(); };
      many.onchange = async () => { const fs = [...many.files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })).slice(0, 16); rm.cvs = []; rm.fl = []; rm.boxes = []; rm.ops = []; rm.pos = []; rm.yaw = []; rm.pend = []; rm.cur = 0; for (const f of fs) { try { const bm = await createImageBitmap(f), k = Math.min(1, 1000 / Math.max(bm.width, bm.height)), c = document.createElement('canvas'); c.width = Math.max(8, Math.round(bm.width * k)); c.height = Math.max(8, Math.round(bm.height * k)); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height); rm.cvs.push(c); rm.fl.push([]); rm.pos.push([0, 0]); } catch (e) { /* skip files that are not pictures */ } }
        const st = +stI.value > 0 ? +stI.value : 360 / Math.max(1, rm.cvs.length); rm.yaw = rm.cvs.map((_, i) => i * st); sync(); show(); };
      stI.oninput = () => { const st = +stI.value; if (st > 0) { rm.yaw = rm.cvs.map((_, i) => i * st); show(); } };
      const go = d => { sync(); rm.cur = (rm.cur + d + rm.cvs.length) % Math.max(1, rm.cvs.length); show(); }, tool = (t) => { rm.tool = t; rm.pend = []; roomSay(); drawRoom(); };
      body.append(el('label', {}, 'Photos taken turning on the spot, in order', many), el('label', {}, 'Camera', lens), cust, l1, l0, l2,
        el('div', { class: 'hp-row2' }, el('button', { type: 'button', onclick: () => go(-1) }, '◀ Previous'), el('button', { type: 'button', onclick: () => go(1) }, 'Next ▶')), l3,
        el('div', { class: 'hp-row2' }, el('button', { type: 'button', onclick: () => tool('floor') }, 'Mark wall edges'), el('button', { type: 'button', onclick: () => tool('box') }, 'Mark furniture')), el('label', {}, 'Furniture type for the next mark', kindSel),
        el('div', { class: 'hp-row2' }, el('button', { type: 'button', onclick: () => tool('door') }, 'Mark door'), el('button', { type: 'button', onclick: () => tool('window') }, 'Mark window')), l4,
        el('button', { type: 'button', onclick: () => { if (rm.pend.length) rm.pend.pop(); else if ((rm.tool === 'door' || rm.tool === 'window') && rm.ops.length && rm.ops[rm.ops.length - 1].photo === rm.cur) rm.ops.pop(); else if (rm.tool === 'box' && rm.boxes.length && rm.boxes[rm.boxes.length - 1].photo === rm.cur) rm.boxes.pop(); else rm.fl[rm.cur] && rm.fl[rm.cur].pop(); drawRoom(); roomSay(); roomPreview(); } }, 'Undo last click'), rmPrev, lpx, lpy, el('button', { type: 'button', title: 'Then click the preview where the camera was', onclick: () => { rm.placing = true; say('Click the small preview to set where this photo was taken. Loose photos from different spots work too, as long as you tell it roughly where each one was taken and which way it faced.'); } }, 'Set the spot by clicking the preview'), el('label', {}, 'Name', name), l5, l6,
        el('button', { type: 'button', onclick: () => { sync(); const m = roomModel(); if (!m.fit || m.pts.length < 8) return say('Click more wall edges first (at least 8 points, spread all the way round the room).'); if (m.fit.w < 150 || m.fit.d < 150 || m.fit.w > 3000 || m.fit.d > 3000) return say(`The room came out ${Math.round(m.fit.w)} × ${Math.round(m.fit.d)} cm, which looks wrong. Check the camera height and camera type, and that the turn angles are right.`);
          const x = parseFloat(xI.value) || 0, y = parseFloat(yI.value) || 0; try { A.addRoom(name.value || 'Room', x, y, m.fit.w, m.fit.d, '#c9a97a'); let nb = 0; for (const { g, b } of m.boxes) { const q = RM.toRoom(g.c, m.fit), c = rm.cvs[b.photo], ctx = c.getContext('2d'), u = Math.round((b.l[0] + b.r[0]) / 2), v0 = Math.round(b.top), v1 = Math.round(Math.max(b.l[1], b.r[1])), px = ctx.getImageData(Math.max(0, u - 3), Math.min(c.height - 1, v0 + Math.round((v1 - v0) * 0.3)), 6, 6).data; let r = 0, gg = 0, bb = 0; for (let i = 0; i < 24; i += 4) { r += px[i]; gg += px[i + 1]; bb += px[i + 2]; } const col = '#' + hex2(r / 6) + hex2(gg / 6) + hex2(bb / 6), rot = (((Math.round((g.ang - m.fit.a) / 5) * 5) % 360) + 360) % 360; A.addBox({ x: x + q[0], y: y + q[1], w: Math.min(g.w, 800), d: Math.min(g.d, 800), h: Math.min(g.h, 400), rot, color: col, kind: b.kind }); nb++; }
            let no = 0, bad = 0; for (const o of rm.ops) { const c = rm.cvs[o.photo], r = RM.openingFrom({ p1: o.p1, p2: o.p2, kind: o.kind, w: c.width, h: c.height, fr: rm.fr, camH: rm.camH, tilt: rm.tilt, yaw: rm.yaw[o.photo], pos: rm.pos[o.photo] || [0, 0] }, m.fit); if (r && A.addOpening({ x: x + r.x, y: y + r.y, w: r.w, h: r.h, sill: r.sill, kind: r.kind })) no++; else bad++; }
            A.focus(x, y, m.fit.w, m.fit.d); say(`Added a ${Math.round(m.fit.w)} × ${Math.round(m.fit.d)} cm room${nb ? ' and ' + nb + ' piece' + (nb > 1 ? 's' : '') + ' of furniture' : ''}${no ? ', ' + no + ' door/window' + (no > 1 ? 's' : '') : ''}${bad ? ` (${bad} door/window mark${bad > 1 ? 's' : ''} skipped: both corners must hit the same wall)` : ''}. Check it in the plan and fix anything with the normal tools.`); } catch (er) { say(er.message); } } }, 'Add to the plan'));
      drawRoom(); roomSay(); roomPreview();
    } else if (mode === 'object') {
      const [l1, wI] = num('Real width (cm)', '', 'e.g. 95'), [l2, hI] = num('Real height (cm), or empty to keep the photo proportions', '', 'auto'), [l3, dI] = num('Depth front to back (cm)', 10), [l4, zI] = num('Raise above the floor (cm)', 0), [l5, xI] = num('Put it at x (cm)', bnd ? Math.round((bnd.x0 + bnd.x1) / 2) : 0), [l6, yI] = num('and y (cm)', bnd ? Math.round((bnd.y0 + bnd.y1) / 2) : 0), name = el('input', { type: 'text', value: 'Photo object', maxlength: 40 }), bodySel = el('select', {}, el('option', { value: 'slab' }, 'Flat slab (TV, phone, box)'), el('option', { value: 'round' }, 'Rounded (teddy bear, lamp, pot)')), how = el('select', {}, el('option', { value: 'up' }, 'Stands up (TV, lamp, teddy bear...)'), el('option', { value: 'flat' }, 'Lies flat (phone on a table, rug...)')), on = el('select', {}, ...[['On the floor', 0], ['On a table (75)', 75], ['On a counter (90)', 90], ['On a bed (55)', 55], ['On a sofa (45)', 45], ['On a shelf or other: type below', null]].map(([t, v]) => el('option', { value: v ?? '' }, t)));
      name.onkeydown = e => e.stopPropagation(); on.onchange = () => { if (on.value !== '') zI.value = on.value; };
      body.append(smartBox(name), depthBox(), el('label', {}, 'Name', name), el('label', {}, 'How it sits', how), el('label', {}, 'Body behind the picture', bodySel), l1, l2, l3, el('label', {}, 'Sits', on), l4, l5, l6,
        el('button', { type: 'button', onclick: () => { if (!src) return say('Choose a photo first.'); const o = pts.length >= 3 ? pts : [[0, 0], [src.width, 0], [src.width, src.height], [0, src.height]], xs = o.map(p => p[0]), ys = o.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), bw = Math.max(1, Math.max(...xs) - x0), bh = Math.max(1, Math.max(...ys) - y0), flat = how.value === 'flat';
          let w = parseFloat(wI.value), h = parseFloat(hI.value); if (!(w > 0)) return say('Type the real width of the object in cm first.'); if (!(h > 0)) h = w * bh / bw;
          const k = Math.min(1, 512 / Math.max(bw, bh)), c = document.createElement('canvas'); c.width = Math.max(2, Math.round(bw * k)); c.height = Math.max(2, Math.round(bh * k)); const x = c.getContext('2d'); x.beginPath(); o.forEach((p, i) => x[i ? 'lineTo' : 'moveTo']((p[0] - x0) * k, (p[1] - y0) * k)); x.closePath(); x.clip(); x.drawImage(src, x0, y0, bw, bh, 0, 0, c.width, c.height);
          try { A.addObject({ url: c.toDataURL('image/png'), name: name.value || 'Photo object', mode: how.value, body: bodySel.value, relief: reliefData || undefined, w: Math.min(w, 2000), d: flat ? Math.min(h, 2000) : Math.max(1, Math.min(parseFloat(dI.value) || 10, 500)), h: flat ? 2 : Math.min(h, 1000), z: Math.max(0, parseFloat(zI.value) || 0), x: parseFloat(xI.value) || 0, y: parseFloat(yI.value) || 0, color: avgColor(c), outline: o.map(p => [(p[0] - x0) / bw, (p[1] - y0) / bh]) }); say('Added to the plan. Drag it into place, press R to turn it, and open the 3D view to see it.'); pts = []; reliefData = null; draw(); step(); } catch (e) { say(e.message); } } }, 'Add to the plan'));
    } else {
      const sel = el('select', {}, ...A.targets().map((t, i) => el('option', { value: i }, t.label)));
      body.append(el('span', {}, 'Colour from the photo: ', sw), el('label', {}, 'Colour this', sel), el('button', { type: 'button', onclick: () => { const t = A.targets()[+sel.value]; if (!pick || !t) return say(t ? 'Click a spot in the photo first.' : 'Draw a room or add furniture first.'); A.setColor(t.l, t.id, pick.hex); say('Colour applied. Open 3D view to see it.'); } }, 'Apply'));
    }
  }
  const tab = (id, label, tip) => el('button', { type: 'button', class: 'hp-tab', title: tip, onclick: () => { mode = id; [...tabs.children].forEach(b => b.classList.toggle('on', b === tabs.querySelector('[data-m=' + id + ']'))); panel(); } }, label);
  const tabs = el('div', { class: 'hp-tabs' }, ...[['plan', 'Photo of a plan', 'A photo or scan of a floor plan or sketch: two clicks set the scale'], ['floor', 'Photo of a floor', 'A photo of a room floor: four corners become a real-size room'], ['object', 'Object from a photo', 'Cut a thing out of a photo (TV, lamp, console, phone, teddy bear...) and place it as a picture-covered object'], ['room', 'Room by turning', 'Stand in the middle, turn on the spot taking photos, and click where the walls meet the floor: a real-size room and boxes for furniture'], ['turn', '3D from many photos', 'A real 3D shape carved from 6 to 12 photos taken all the way around a thing on a plain background'], ['color', 'Colours (3D beta)', 'Take floor and furniture colours from your photos']].map(([id, l, t]) => { const b = tab(id, l, t); b.dataset.m = id; if (id === mode) b.classList.add('on'); return b; }));
  const list = el('div', { class: 'hp-list' }); const unders = () => { list.replaceChildren(...H.unders.filter(u => u.fl === H.cur).map(u => { const r = el('input', { type: 'range', min: 5, max: 100, value: Math.round(u.a * 100) }); r.oninput = () => A.setAlpha(u.id, r.value / 100); return el('div', {}, 'Photo on this floor ', r, el('button', { type: 'button', onclick: () => { A.removeUnder(u.id); unders(); } }, 'Remove')); })); };
  const dlg = el('div', { id: 'hp-dlg', role: 'dialog', 'aria-label': 'Plan from photos' }, el('div', { class: 'hp-box' },
    el('div', { class: 'hp-head' }, el('b', {}, 'Plan from photos'), el('span', { class: 'hp-beta' }, 'beta'), el('span', { class: 'sp' }), el('button', { type: 'button', onclick: close, 'aria-label': 'Close' }, '✕')),
    el('p', { class: 'hp-note' }, 'Everything stays on this device. You mark the corners and give one real measurement; the photo is straightened to real size under your plan. One photo gives a flat cut-out with a body behind it; photos taken all the way around a thing give a real 3D shape. A whole room comes from photos taken turning on the spot, with you clicking where the walls meet the floor (Room by turning); photos from different spots work too when you say where each was taken (nothing is guessed from the pictures, so there is no automatic reconstruction). Doors, windows and furniture are marked by you with a few clicks.'),
    hw, file, tabs, el('div', { class: 'hp-main' }, cv, body), msg, list));
  document.body.append(dlg); dlg.addEventListener('keydown', e => { if (e.key === 'Escape') close(); }); document.addEventListener('sma-edit', unders); unders(); panel();
}
})();
