// Own tiny library: a real 3D shape from photos taken all the way around a thing ("visual hull" carving).
// Photos go around the thing at equal steps, same distance and height, thing in the middle, plain background.
// Every photo is cut out (the plain background is removed); a block of voxels is then carved away wherever any photo
// says "empty", and what is left is the shape. Nothing is downloaded and nothing leaves the device.
(function () {
'use strict';
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s); };

// mask of the thing: colour of the picture edge = background; flood from the edge; everything not reached is the thing
function key(cv, tol) {
  const w = cv.width, h = cv.height, d = cv.getContext('2d').getImageData(0, 0, w, h).data, med = c => { const a = []; for (let x = 0; x < w; x++) { a.push(d[x * 4 + c], d[((h - 1) * w + x) * 4 + c]); } for (let y = 0; y < h; y++) { a.push(d[y * w * 4 + c], d[(y * w + w - 1) * 4 + c]); } a.sort((p, q) => p - q); return a[a.length >> 1]; };
  const bg = [med(0), med(1), med(2)], bgm = new Uint8Array(w * h), st = [];
  const near = i => Math.max(Math.abs(d[i * 4] - bg[0]), Math.abs(d[i * 4 + 1] - bg[1]), Math.abs(d[i * 4 + 2] - bg[2])) <= tol;
  const push = i => { if (!bgm[i] && near(i)) { bgm[i] = 1; st.push(i); } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); } for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  while (st.length) { const i = st.pop(), x = i % w; if (x > 0) push(i - 1); if (x < w - 1) push(i + 1); if (i >= w) push(i - w); if (i < w * (h - 1)) push(i + w); }
  const m = new Uint8Array(w * h); for (let i = 0; i < m.length; i++) m[i] = bgm[i] ? 0 : 1;
  // keep only the biggest piece (drops specks and shadows that are separate)
  const lab = new Int32Array(w * h); let best = 0, bestN = 0, n = 0;
  for (let s = 0; s < m.length; s++) { if (!m[s] || lab[s]) continue; n++; let c = 0; lab[s] = n; st.push(s); while (st.length) { const i = st.pop(); c++; const x = i % w; for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i >= w ? i - w : -1, i < w * (h - 1) ? i + w : -1]) if (j >= 0 && m[j] && !lab[j]) { lab[j] = n; st.push(j); } } if (c > bestN) { bestN = c; best = n; } }
  for (let i = 0; i < m.length; i++) m[i] = lab[i] === best ? 1 : 0;
  return m;
}
function bbox(m, w, h) { let x0 = w, x1 = -1, y0 = h, y1 = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y * w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return x1 < 0 ? null : { x0, x1: x1 + 1, y0, y1: y1 + 1 }; }

// canvases -> everything the carving needs (all pictures scaled to the same size)
function prepare(canvases, tol, W) {
  W = W || 200; const n = canvases.length; if (n < 3) throw new Error('Use at least 3 photos (6 to 12 is much better).'); if (n > 16) throw new Error('Use 16 photos at most.');
  const cw = W, ch = Math.max(8, Math.round(W * canvases[0].height / canvases[0].width)), cvs = [], masks = [], bb = [];
  for (const c of canvases) { const o = document.createElement('canvas'); o.width = cw; o.height = ch; o.getContext('2d').drawImage(c, 0, 0, cw, ch); const m = key(o, tol), b = bbox(m, cw, ch); if (!b || (b.x1 - b.x0) * (b.y1 - b.y0) < 20) throw new Error('A photo shows nothing different from its background. Use a plain background, or raise the tolerance.'); cvs.push(o); masks.push(m); bb.push(b); }
  // the turning axis is the same in every photo: its picture column is the average of the middles (the lopsided parts cancel out going round), the floor line is the average bottom
  const u0 = bb.reduce((s, b) => s + (b.x0 + b.x1) / 2, 0) / n, bot = bb.reduce((s, b) => s + b.y1, 0) / n, hz = bot - bb.reduce((s, b) => s + b.y0, 0) / n, R = Math.max(...bb.map(b => Math.max(b.x1 - u0, u0 - b.x0)));
  return { n, cw, ch, cvs, masks, bb, vs: bb.map(() => [u0, bot]), hz, R };
}
// the voxel block
function carve(p, G) {
  G = G || 44; const bits = new Uint8Array(G * G * G), { n, cw, ch, masks, vs, hz, R } = p, cs = [], sn = [];
  for (let i = 0; i < n; i++) { const t = i * 2 * Math.PI / n; cs.push(Math.cos(t)); sn.push(Math.sin(t)); }
  for (let k = 0; k < G; k++) { const z = (k + 0.5) * hz / G; for (let j = 0; j < G; j++) { const y = -R + (j + 0.5) * 2 * R / G; for (let i = 0; i < G; i++) { const x = -R + (i + 0.5) * 2 * R / G; let ok = 1; for (let v = 0; v < n && ok; v++) { const u = Math.round(vs[v][0] + x * cs[v] + y * sn[v] - 0.5), w = Math.round(vs[v][1] - z - 0.5); if (u < 0 || w < 0 || u >= cw || w >= ch || !masks[v][w * cw + u]) ok = 0; } bits[(k * G + j) * G + i] = ok; } } }
  return { g: G, bits };
}
const pack = (g, bits) => { const u = new Uint8Array(Math.ceil(g * g * g / 8)); for (let i = 0; i < bits.length; i++) if (bits[i]) u[i >> 3] |= 1 << (i & 7); return b64(u); };
function unpack(g, s) { const bin = atob(s), bits = new Uint8Array(g * g * g); for (let i = 0; i < bits.length; i++) bits[i] = (bin.charCodeAt(i >> 3) >> (i & 7)) & 1; return bits; }
function count(bits) { let c = 0; for (let i = 0; i < bits.length; i++) c += bits[i]; return c; }

// hull = { g, bits (base64), n, cw, ch, vs:[[cx,bottom]...], R, hz, sc (cm per picture pixel) } -> { pos, uv } (the atlas is the n pictures side by side)
function build(h) {
  const G = h.g, bits = unpack(G, h.bits), n = h.n, R = h.R, hz = h.hz, sc = h.sc, pos = [], uv = [];
  const on = (i, j, k) => i >= 0 && j >= 0 && k >= 0 && i < G && j < G && k < G && bits[(k * G + j) * G + i];
  const dx = 2 * R / G, dz = hz / G;
  const pick = (nx, ny) => { if (!nx && !ny) return 0; let b = 0, bd = -2; for (let v = 0; v < n; v++) { const t = v * 2 * Math.PI / n, d = nx * Math.sin(t) - ny * Math.cos(t); if (d > bd) { bd = d; b = v; } } return b; };
  const P = (v, x, y, z) => { const t = v * 2 * Math.PI / n, u = Math.max(0.5, Math.min(h.cw - 0.5, h.vs[v][0] + x * Math.cos(t) + y * Math.sin(t))), w = Math.max(0.5, Math.min(h.ch - 0.5, h.vs[v][1] - z)); return [(v * h.cw + u) / (n * h.cw), w / h.ch]; };
  const quad = (c, nx, ny, nz) => { const v = pick(nx, ny), t = c.map(q => P(v, q[0], q[1], q[2])); for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(c[i][0] * sc, c[i][1] * sc, c[i][2] * sc); uv.push(t[i][0], t[i][1]); } };
  for (let k = 0; k < G; k++) for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
    if (!bits[(k * G + j) * G + i]) continue;
    const x0 = -R + i * dx, x1 = x0 + dx, y0 = -R + j * dx, y1 = y0 + dx, z0 = k * dz, z1 = z0 + dz;
    // corners counter-clockwise seen from outside
    if (!on(i + 1, j, k)) quad([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], 1, 0, 0);
    if (!on(i - 1, j, k)) quad([[x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]], -1, 0, 0);
    if (!on(i, j + 1, k)) quad([[x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1]], 0, 1, 0);
    if (!on(i, j - 1, k)) quad([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], 0, -1, 0);
    if (!on(i, j, k + 1)) quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], 0, 0, 1);
    if (!on(i, j, k - 1)) quad([[x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0]], 0, 0, -1);
  }
  return { pos: new Float32Array(pos), uv: new Float32Array(uv) };
}
// the pictures side by side
function atlas(p, quality) { const a = document.createElement('canvas'); a.width = p.cw * p.n; a.height = p.ch; const c = a.getContext('2d'); p.cvs.forEach((v, i) => c.drawImage(v, i * p.cw, 0)); return a.toDataURL('image/jpeg', quality || 0.85); }
// plain-data description of a carved hull, ready to keep in the house file; heightCm = real height of the thing
function describe(p, c, heightCm) { return { g: c.g, bits: pack(c.g, c.bits), n: p.n, cw: p.cw, ch: p.ch, vs: p.vs.map(v => [Math.round(v[0] * 10) / 10, Math.round(v[1] * 10) / 10]), R: Math.round(p.R * 10) / 10, hz: Math.round(p.hz * 10) / 10, sc: heightCm / p.hz }; }
// make sure a hull read from a file is sane (it comes from a file, so it is not trusted)
function clean(h) {
  if (!h || typeof h !== 'object') return null; const N = (v, a, b) => { v = +v; return isFinite(v) ? Math.max(a, Math.min(b, v)) : null; };
  const g = N(h.g, 8, 64), n = N(h.n, 3, 16), cw = N(h.cw, 8, 512), ch = N(h.ch, 8, 1024), R = N(h.R, 1, 1024), hz = N(h.hz, 1, 1024), sc = N(h.sc, 0.0001, 100);
  if ([g, n, cw, ch, R, hz, sc].some(v => v === null) || typeof h.bits !== 'string' || !/^[A-Za-z0-9+/=]*$/.test(h.bits) || h.bits.length > 60000 || !Array.isArray(h.vs) || h.vs.length !== Math.round(n)) return null;
  const vs = h.vs.map(v => [N(v && v[0], 0, 512), N(v && v[1], 0, 1024)]); if (vs.some(v => v[0] === null || v[1] === null)) return null;
  const gi = Math.round(g); if (Math.ceil(gi * gi * gi / 8) > atob(h.bits).length) return null;
  return { g: gi, bits: h.bits, n: Math.round(n), cw: Math.round(cw), ch: Math.round(ch), vs, R, hz, sc };
}
window.SMA_househull = { key, prepare, carve, build, atlas, describe, clean, count, unpack };
})();
