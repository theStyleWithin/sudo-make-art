// Own tiny library: a room and its furniture from loose photos ("structure from motion"), all on the CPU and all on this device.
// 1 find and describe small corners in every photo, 2 match them between photos, 3 solve where each photo was taken from,
// 4 triangulate a cloud of 3D points, 5 find the floor and ceiling (this gives the real scale: a ceiling is about 2.4 m),
// the walls (the room's rectangle) and the lumps in the middle (furniture boxes).
// It needs photos of a room with some texture on the walls and floor, walked around, each one overlapping the next.
// Original code for this project. Runs in a Worker (src/housesfmworker.js) or in plain Node for tests.
(function (root) {
'use strict';

// ---------- tiny linear algebra ----------
function eigSym(A, n) { // Jacobi: symmetric n x n (flat) -> { w: eigenvalues, V: flat, column j = eigenvector j }
  const a = Float64Array.from(A), V = new Float64Array(n * n); for (let i = 0; i < n; i++) V[i * n + i] = 1;
  for (let sweep = 0; sweep < 40; sweep++) {
    let off = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += a[i * n + j] * a[i * n + j]; if (off < 1e-24) break;
    for (let p = 0; p < n - 1; p++) for (let q = p + 1; q < n; q++) {
      const apq = a[p * n + q]; if (Math.abs(apq) < 1e-300) continue;
      const th = (a[q * n + q] - a[p * n + p]) / (2 * apq), t = (th >= 0 ? 1 : -1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < n; k++) { const x = a[k * n + p], y = a[k * n + q]; a[k * n + p] = c * x - s * y; a[k * n + q] = s * x + c * y; }
      for (let k = 0; k < n; k++) { const x = a[p * n + k], y = a[q * n + k]; a[p * n + k] = c * x - s * y; a[q * n + k] = s * x + c * y; }
      for (let k = 0; k < n; k++) { const x = V[k * n + p], y = V[k * n + q]; V[k * n + p] = c * x - s * y; V[k * n + q] = s * x + c * y; }
    }
  }
  const w = new Float64Array(n); for (let i = 0; i < n; i++) w[i] = a[i * n + i]; return { w, V };
}
const mul3 = (A, B) => { const C = new Float64Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[i * 3 + j] = A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]; return C; };
const tr3 = A => Float64Array.of(A[0], A[3], A[6], A[1], A[4], A[7], A[2], A[5], A[8]);
const mv3 = (A, v) => [A[0] * v[0] + A[1] * v[1] + A[2] * v[2], A[3] * v[0] + A[4] * v[1] + A[5] * v[2], A[6] * v[0] + A[7] * v[1] + A[8] * v[2]];
const det3 = A => A[0] * (A[4] * A[8] - A[5] * A[7]) - A[1] * (A[3] * A[8] - A[5] * A[6]) + A[2] * (A[3] * A[7] - A[4] * A[6]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = a => Math.hypot(a[0], a[1], a[2]);
const unit = a => { const n = norm(a) || 1; return [a[0] / n, a[1] / n, a[2] / n]; };
function rodrigues(w) { const th = Math.hypot(w[0], w[1], w[2]); if (th < 1e-12) return Float64Array.of(1, 0, 0, 0, 1, 0, 0, 0, 1); const k = [w[0] / th, w[1] / th, w[2] / th], c = Math.cos(th), s = Math.sin(th), v = 1 - c;
  return Float64Array.of(c + k[0] * k[0] * v, k[0] * k[1] * v - k[2] * s, k[0] * k[2] * v + k[1] * s, k[1] * k[0] * v + k[2] * s, c + k[1] * k[1] * v, k[1] * k[2] * v - k[0] * s, k[2] * k[0] * v - k[1] * s, k[2] * k[1] * v + k[0] * s, c + k[2] * k[2] * v); }
function solveN(A, b, n) { // gaussian elimination with pivoting
  const M = Float64Array.from(A), x = Float64Array.from(b);
  for (let c = 0; c < n; c++) { let p = c, best = Math.abs(M[c * n + c]); for (let r = c + 1; r < n; r++) if (Math.abs(M[r * n + c]) > best) { best = Math.abs(M[r * n + c]); p = r; } if (best < 1e-14) return null;
    if (p !== c) { for (let k = 0; k < n; k++) { const t = M[c * n + k]; M[c * n + k] = M[p * n + k]; M[p * n + k] = t; } const t = x[c]; x[c] = x[p]; x[p] = t; }
    for (let r = c + 1; r < n; r++) { const f = M[r * n + c] / M[c * n + c]; if (!f) continue; for (let k = c; k < n; k++) M[r * n + k] -= f * M[c * n + k]; x[r] -= f * x[c]; } }
  for (let c = n - 1; c >= 0; c--) { let s = x[c]; for (let k = c + 1; k < n; k++) s -= M[c * n + k] * x[k]; x[c] = s / M[c * n + c]; } return x;
}
function svd3(M) { // M = U diag(s) V^T for a 3 x 3 (U, V proper rotations), singular values descending
  const { w, V } = eigSym(mul3(tr3(M), M), 3), idx = [0, 1, 2].sort((a, b) => w[b] - w[a]), Vs = new Float64Array(9), s = [0, 0, 0];
  idx.forEach((k, j) => { for (let i = 0; i < 3; i++) Vs[i * 3 + j] = V[i * 3 + k]; s[j] = Math.sqrt(Math.max(0, w[k])); });
  const col = j => [Vs[j], Vs[3 + j], Vs[6 + j]], u0 = s[0] > 1e-12 ? mv3(M, col(0)).map(x => x / s[0]) : [1, 0, 0]; let u1 = s[1] > 1e-12 ? mv3(M, col(1)).map(x => x / s[1]) : null;
  if (!u1) { const t = Math.abs(u0[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]; u1 = unit(cross(u0, t)); } const u2 = cross(u0, u1), U = Float64Array.of(u0[0], u1[0], u2[0], u0[1], u1[1], u2[1], u0[2], u1[2], u2[2]);
  if (det3(Vs) < 0) { Vs[2] = -Vs[2]; Vs[5] = -Vs[5]; Vs[8] = -Vs[8]; } return { U, s, V: Vs };
}

// ---------- images: corners and descriptors ----------
function mulberry(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const PAT = (() => { const r = mulberry(12345), g = () => { let s = 0; for (let i = 0; i < 6; i++) s += r(); return Math.max(-13, Math.min(13, Math.round((s - 3) * 6.5))); }, p = new Int8Array(256 * 4); for (let i = 0; i < p.length; i++) p[i] = g(); return p; })();
function boxBlur(src, w, h, rad) { // separable box blur -> Float32Array
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h), k = 2 * rad + 1;
  for (let y = 0; y < h; y++) { let s = 0; const o = y * w; for (let x = -rad; x <= rad; x++) s += src[o + Math.min(w - 1, Math.max(0, x))]; for (let x = 0; x < w; x++) { tmp[o + x] = s / k; s += src[o + Math.min(w - 1, x + rad + 1)] - src[o + Math.max(0, x - rad)]; } }
  for (let x = 0; x < w; x++) { let s = 0; for (let y = -rad; y <= rad; y++) s += tmp[Math.min(h - 1, Math.max(0, y)) * w + x]; for (let y = 0; y < h; y++) { out[y * w + x] = s / k; s += tmp[Math.min(h - 1, y + rad + 1) * w + x] - tmp[Math.max(0, y - rad) * w + x]; } }
  return out;
}
function resizeG(g, w, h, nw, nh) { const o = new Uint8Array(nw * nh), sx = w / nw, sy = h / nh; for (let y = 0; y < nh; y++) { const fy = Math.min(h - 1.001, (y + 0.5) * sy - 0.5), y0 = Math.max(0, fy | 0), ty = Math.max(0, fy - y0); for (let x = 0; x < nw; x++) { const fx = Math.min(w - 1.001, (x + 0.5) * sx - 0.5), x0 = Math.max(0, fx | 0), tx = Math.max(0, fx - x0); o[y * nw + x] = (g[y0 * w + x0] * (1 - tx) + g[y0 * w + x0 + 1] * tx) * (1 - ty) + (g[(y0 + 1) * w + x0] * (1 - tx) + g[(y0 + 1) * w + x0 + 1] * tx) * ty + 0.5; } } return o; }
function detect(img, maxKp) { // { n, kp: Float32Array xy in the photo's pixels, d: Uint32Array 8 words each, col: Uint8Array rgb }
  const levels = [[1, 0.5], [0.7071, 0.3], [0.5, 0.2]], kx = [], ky = [], ds = [], sc = [], lv = [];
  for (const [s, share] of levels) {
    const w = Math.round(img.w * s), h = Math.round(img.h * s); if (w < 80 || h < 80) continue; const g = s === 1 ? img.gray : resizeG(img.gray, img.w, img.h, w, h), gs = boxBlur(g, w, h, 2), gb = boxBlur(g, w, h, 1);
    const Ixx = new Float32Array(w * h), Iyy = new Float32Array(w * h), Ixy = new Float32Array(w * h);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, ix = (gb[i + 1] - gb[i - 1]) * 0.5, iy = (gb[i + w] - gb[i - w]) * 0.5; Ixx[i] = ix * ix; Iyy[i] = iy * iy; Ixy[i] = ix * iy; }
    const Sxx = boxBlur(Ixx, w, h, 2), Syy = boxBlur(Iyy, w, h, 2), Sxy = boxBlur(Ixy, w, h, 2), R = new Float32Array(w * h); let mx = 0;
    for (let i = 0; i < R.length; i++) { const r = Sxx[i] * Syy[i] - Sxy[i] * Sxy[i] - 0.04 * (Sxx[i] + Syy[i]) * (Sxx[i] + Syy[i]); R[i] = r; if (r > mx) mx = r; }
    const M = 20, cand = []; for (let y = M; y < h - M; y++) for (let x = M; x < w - M; x++) { const i = y * w + x, r = R[i]; if (r < mx * 0.00003) continue; if (r > R[i - 1] && r >= R[i + 1] && r > R[i - w] && r >= R[i + w] && r > R[i - w - 1] && r >= R[i + w + 1] && r > R[i - w + 1] && r >= R[i + w - 1]) cand.push(i); }
    cand.sort((a, b) => R[b] - R[a]); const cell = 6, gw = Math.ceil(w / cell), occ = new Uint8Array(gw * Math.ceil(h / cell)), want = Math.round(maxKp * share); let got = 0;
    for (const i of cand) { if (got >= want) break; const x = i % w, y = (i / w) | 0, cx = (x / cell) | 0, cy = (y / cell) | 0; let bad = false; for (let dy = -1; dy <= 1 && !bad; dy++) for (let dx = -1; dx <= 1; dx++) if (occ[(cy + dy) * gw + cx + dx]) { bad = true; break; } if (bad) continue; occ[cy * gw + cx] = 1; got++;
      let m01 = 0, m10 = 0; for (let dy = -9; dy <= 9; dy++) for (let dx = -9; dx <= 9; dx++) if (dx * dx + dy * dy <= 81) { const v = gs[(y + dy) * w + x + dx]; m10 += dx * v; m01 += dy * v; }
      const ang = Math.round(Math.atan2(m01, m10) / (Math.PI / 15)) * (Math.PI / 15), c = Math.cos(ang), sn = Math.sin(ang), d = new Uint32Array(8);
      for (let b = 0; b < 256; b++) { const x1 = PAT[b * 4], y1 = PAT[b * 4 + 1], x2 = PAT[b * 4 + 2], y2 = PAT[b * 4 + 3], a = gs[(y + Math.round(sn * x1 + c * y1)) * w + x + Math.round(c * x1 - sn * y1)], bb = gs[(y + Math.round(sn * x2 + c * y2)) * w + x + Math.round(c * x2 - sn * y2)]; if (a < bb) d[b >> 5] |= 1 << (b & 31); }
      kx.push(x / s); ky.push(y / s); ds.push(d); sc.push(s); lv.push(R[i]); }
  }
  const n = kx.length, kp = new Float32Array(n * 2), d = new Uint32Array(n * 8), col = new Uint8Array(n * 3);
  for (let i = 0; i < n; i++) { kp[i * 2] = kx[i]; kp[i * 2 + 1] = ky[i]; d.set(ds[i], i * 8); const px = Math.min(img.w - 1, Math.max(0, Math.round(kx[i]))), py = Math.min(img.h - 1, Math.max(0, Math.round(ky[i]))); if (img.rgb) { const o = (py * img.w + px) * 3; col[i * 3] = img.rgb[o]; col[i * 3 + 1] = img.rgb[o + 1]; col[i * 3 + 2] = img.rgb[o + 2]; } else { const v = img.gray[py * img.w + px]; col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = v; } }
  return { n, kp, d, col };
}
const POP = (() => { const t = new Uint8Array(65536); for (let i = 1; i < 65536; i++) t[i] = t[i >> 1] + (i & 1); return t; })();
function match(A, B) { // mutual best matches that pass the ratio test -> Int32Array [ia, ib, ...]
  const out = [], ba = new Int32Array(A.n).fill(-1), bb = new Int32Array(B.n).fill(-1), db = new Int32Array(B.n).fill(999), ad = new Int32Array(A.n);
  for (let i = 0; i < A.n; i++) { let b1 = 999, b2 = 999, bi = -1; const o = i * 8;
    for (let j = 0; j < B.n; j++) { const p = j * 8; let d = 0; for (let k = 0; k < 8; k++) { const x = A.d[o + k] ^ B.d[p + k]; d += POP[x & 0xffff] + POP[x >>> 16]; } if (d < b1) { b2 = b1; b1 = d; bi = j; } else if (d < b2) b2 = d; if (d < db[j]) { db[j] = d; bb[j] = i; } }
    if (b1 <= 80 && b1 < 0.85 * b2) { ba[i] = bi; ad[i] = b1; } }
  for (let i = 0; i < A.n; i++) if (ba[i] >= 0 && bb[ba[i]] === i) out.push(i, ba[i]); return Int32Array.from(out);
}

// ---------- two photos: the essential matrix ----------
function enforceE(E) { const { U, V } = svd3(E); return mul3(mul3(U, Float64Array.of(1, 0, 0, 0, 1, 0, 0, 0, 0)), tr3(V)); }
function fitE(x1, x2, idx) { // 8-point on the chosen correspondences (normalised camera coordinates), with Hartley's conditioning
  const nrm = (x) => { let mx = 0, my = 0; for (const k of idx) { mx += x[k * 2]; my += x[k * 2 + 1]; } mx /= idx.length; my /= idx.length; let d = 0; for (const k of idx) d += Math.hypot(x[k * 2] - mx, x[k * 2 + 1] - my); d /= idx.length; const sc = d > 1e-12 ? Math.SQRT2 / d : 1; return { mx, my, sc }; };
  const a = nrm(x1), b = nrm(x2), AtA = new Float64Array(81), r = new Float64Array(9);
  for (const k of idx) { const p = (x1[k * 2] - a.mx) * a.sc, q = (x1[k * 2 + 1] - a.my) * a.sc, c = (x2[k * 2] - b.mx) * b.sc, d = (x2[k * 2 + 1] - b.my) * b.sc; r[0] = c * p; r[1] = c * q; r[2] = c; r[3] = d * p; r[4] = d * q; r[5] = d; r[6] = p; r[7] = q; r[8] = 1; for (let i = 0; i < 9; i++) for (let j = i; j < 9; j++) AtA[i * 9 + j] += r[i] * r[j]; }
  for (let i = 0; i < 9; i++) for (let j = 0; j < i; j++) AtA[i * 9 + j] = AtA[j * 9 + i];
  const { w, V } = eigSym(AtA, 9); let m = 0; for (let i = 1; i < 9; i++) if (w[i] < w[m]) m = i; const En = new Float64Array(9); for (let i = 0; i < 9; i++) En[i] = V[i * 9 + m];
  const T1 = Float64Array.of(a.sc, 0, -a.sc * a.mx, 0, a.sc, -a.sc * a.my, 0, 0, 1), T2 = Float64Array.of(b.sc, 0, -b.sc * b.mx, 0, b.sc, -b.sc * b.my, 0, 0, 1);
  return enforceE(mul3(mul3(tr3(T2), En), T1));
}
function sampson(E, x1, x2, k) { const a = x1[k * 2], b = x1[k * 2 + 1], c = x2[k * 2], d = x2[k * 2 + 1], ex = E[0] * a + E[1] * b + E[2], ey = E[3] * a + E[4] * b + E[5], ez = E[6] * a + E[7] * b + E[8], fx = E[0] * c + E[3] * d + E[6], fy = E[1] * c + E[4] * d + E[7], num = c * ex + d * ey + ez; return num * num / (ex * ex + ey * ey + fx * fx + fy * fy + 1e-18); }
function ransacE(x1, x2, n, thr, iters, rnd) { // thr in normalised units; MSAC scoring, then local refinement with a shrinking threshold
  if (n < 12) return null; const t2 = thr * thr; let best = null, bestCost = Infinity, bestIn = 0, need = iters;
  for (let it = 0; it < need; it++) { const idx = new Set(); while (idx.size < 8) idx.add((rnd() * n) | 0); const E = fitE(x1, x2, [...idx]); let cost = 0, c = 0; for (let k = 0; k < n; k++) { const e = sampson(E, x1, x2, k); if (e < t2) { cost += e; c++; } else cost += t2; }
    if (cost < bestCost) { bestCost = cost; best = E; bestIn = c; const w = Math.max(0.02, bestIn / n); need = Math.min(iters, Math.max(150, Math.ceil(Math.log(0.01) / Math.log(1 - Math.pow(w, 8))))); } }
  if (!best) return null; let E = best, inl = [];
  for (const mul of [4, 3, 2, 1.5, 1.2, 1]) { inl = []; const tt = t2 * mul * mul; for (let k = 0; k < n; k++) if (sampson(E, x1, x2, k) < tt) inl.push(k); if (inl.length < 12) return null; E = fitE(x1, x2, inl); }
  inl = []; for (let k = 0; k < n; k++) if (sampson(E, x1, x2, k) < t2) inl.push(k); return inl.length >= 12 ? { E, inl } : null;
}
function fitH(x1, x2, idx) { // homography x2 ~ H x1 (4 or more correspondences), Hartley-conditioned
  const nrm = x => { let mx = 0, my = 0; for (const k of idx) { mx += x[k * 2]; my += x[k * 2 + 1]; } mx /= idx.length; my /= idx.length; let d = 0; for (const k of idx) d += Math.hypot(x[k * 2] - mx, x[k * 2 + 1] - my); d /= idx.length; return { mx, my, sc: d > 1e-12 ? Math.SQRT2 / d : 1 }; };
  const a = nrm(x1), b = nrm(x2), AtA = new Float64Array(81), r = new Float64Array(9);
  for (const k of idx) { const p = (x1[k * 2] - a.mx) * a.sc, q = (x1[k * 2 + 1] - a.my) * a.sc, u = (x2[k * 2] - b.mx) * b.sc, v = (x2[k * 2 + 1] - b.my) * b.sc;
    r.set([p, q, 1, 0, 0, 0, -u * p, -u * q, -u]); for (let i = 0; i < 9; i++) for (let j = i; j < 9; j++) AtA[i * 9 + j] += r[i] * r[j]; r.set([0, 0, 0, p, q, 1, -v * p, -v * q, -v]); for (let i = 0; i < 9; i++) for (let j = i; j < 9; j++) AtA[i * 9 + j] += r[i] * r[j]; }
  for (let i = 0; i < 9; i++) for (let j = 0; j < i; j++) AtA[i * 9 + j] = AtA[j * 9 + i];
  const { w, V } = eigSym(AtA, 9); let m = 0; for (let i = 1; i < 9; i++) if (w[i] < w[m]) m = i; const Hn = new Float64Array(9); for (let i = 0; i < 9; i++) Hn[i] = V[i * 9 + m];
  const T1 = Float64Array.of(a.sc, 0, -a.sc * a.mx, 0, a.sc, -a.sc * a.my, 0, 0, 1), T2i = Float64Array.of(1 / b.sc, 0, b.mx, 0, 1 / b.sc, b.my, 0, 0, 1); return mul3(mul3(T2i, Hn), T1);
}
function errH(H, x1, x2, k) { const a = x1[k * 2], b = x1[k * 2 + 1], z = H[6] * a + H[7] * b + H[8]; if (Math.abs(z) < 1e-12) return 1e9; const u = (H[0] * a + H[1] * b + H[2]) / z - x2[k * 2], v = (H[3] * a + H[4] * b + H[5]) / z - x2[k * 2 + 1]; return u * u + v * v; }
function ransacH(x1, x2, n, thr, iters, rnd) { // how many matches one flat surface explains
  if (n < 12) return []; const t2 = thr * thr; let best = 0, bH = null;
  for (let it = 0; it < iters; it++) { const idx = new Set(); while (idx.size < 4) idx.add((rnd() * n) | 0); const H = fitH(x1, x2, [...idx]); let c = 0; for (let k = 0; k < n; k++) if (errH(H, x1, x2, k) < t2) c++; if (c > best) { best = c; bH = H; } }
  if (!bH) return []; for (let r = 0; r < 2; r++) { const inl = []; for (let k = 0; k < n; k++) if (errH(bH, x1, x2, k) < t2) inl.push(k); if (inl.length < 8) break; bH = fitH(x1, x2, inl); } const inl = []; for (let k = 0; k < n; k++) if (errH(bH, x1, x2, k) < t2) inl.push(k); return inl;
}
function skew(t) { return Float64Array.of(0, -t[2], t[1], t[2], 0, -t[0], -t[1], t[0], 0); }
function refineRT(pose, x1, x2, inl, iters) { // polish a two-photo pose: Gauss-Newton on the Sampson error, 5 numbers (turn, and where the move points)
  let R = pose.R, t = unit(pose.t); const K = inl.length, resid = (R2, t2) => { const E = mul3(skew(t2), R2), r = new Float64Array(K); for (let q = 0; q < K; q++) { const k = inl[q], a = x1[k * 2], b = x1[k * 2 + 1], c = x2[k * 2], d = x2[k * 2 + 1], ex = E[0] * a + E[1] * b + E[2], ey = E[3] * a + E[4] * b + E[5], ez = E[6] * a + E[7] * b + E[8], fx = E[0] * c + E[3] * d + E[6], fy = E[1] * c + E[4] * d + E[7], num = c * ex + d * ey + ez, v = num / Math.sqrt(ex * ex + ey * ey + fx * fx + fy * fy + 1e-18); r[q] = Math.abs(v) > 0.01 ? Math.sign(v) * 0.01 : v; } return r; };
  const apply = (p) => { const a = Math.abs(t[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], e1 = unit(cross(t, a)), e2 = cross(t, e1), tn = unit([t[0] + p[3] * e1[0] + p[4] * e2[0], t[1] + p[3] * e1[1] + p[4] * e2[1], t[2] + p[3] * e1[2] + p[4] * e2[2]]); return [mul3(rodrigues([p[0], p[1], p[2]]), R), tn]; };
  let lam = 1e-3, r0 = resid(R, t), c0 = r0.reduce((s, v) => s + v * v, 0);
  for (let it = 0; it < iters; it++) { const J = [], h = 1e-6; for (let a = 0; a < 5; a++) { const p = [0, 0, 0, 0, 0]; p[a] = h; const [R2, t2] = apply(p), r1 = resid(R2, t2); J.push(Float64Array.from(r1, (v, q) => (v - r0[q]) / h)); }
    const H = new Float64Array(25), g = new Float64Array(5); for (let a = 0; a < 5; a++) { for (let q = 0; q < K; q++) g[a] += J[a][q] * r0[q]; for (let b = 0; b < 5; b++) { let sm = 0; for (let q = 0; q < K; q++) sm += J[a][q] * J[b][q]; H[a * 5 + b] = sm; } }
    let improved = false; for (let tries = 0; tries < 6; tries++) { const Hd = Float64Array.from(H); for (let a = 0; a < 5; a++) Hd[a * 5 + a] *= 1 + lam; const d = solveN(Hd, Float64Array.from(g, v => -v), 5); if (!d) { lam *= 10; continue; } const [R2, t2] = apply(Array.from(d)), r1 = resid(R2, t2), c1 = r1.reduce((s, v) => s + v * v, 0); if (c1 < c0) { R = R2; t = t2; r0 = r1; c0 = c1; lam = Math.max(1e-7, lam / 5); improved = true; break; } lam *= 10; }
    if (!improved) break; }
  return { R, t };
}
// Starting pose of two photos taken by someone walking round a room: both photos are upright and at about the same height, so the turn is
// mostly about the vertical axis and the move is mostly sideways. Searching that small space is steady even when the walls are flat (where the
// ordinary method cannot tell the answers apart); the result is then polished with all five numbers free.
function planarStart(x1, x2, n, thr, rnd) {
  const t2 = thr * thr, E0 = (psi, phi) => { const c = Math.cos(psi), s = Math.sin(psi), R = Float64Array.of(c, 0, s, 0, 1, 0, -s, 0, c); return { R, E: mul3(skew([Math.sin(phi), 0, Math.cos(phi)]), R) }; };
  const sub = []; const step = Math.max(1, Math.floor(n / 220)); for (let k = 0; k < n; k += step) sub.push(k);
  let best = null, bc = Infinity;
  for (let a = -60; a <= 60; a += 1.5) for (let b = 0; b < 360; b += 2) { const { R, E } = E0(a * Math.PI / 180, b * Math.PI / 180); let cost = 0; for (const k of sub) { const e = sampson(E, x1, x2, k); cost += e < t2 ? e : t2; if (cost >= bc) break; } if (cost < bc) { bc = cost; best = { R, t: [Math.sin(b * Math.PI / 180), 0, Math.cos(b * Math.PI / 180)] }; } }
  if (!best) return null; let pose = best, inl = [];
  for (const mul of [4, 2.5, 1.5, 1]) { const E = mul3(skew(pose.t), pose.R), lim = t2 * mul * mul; inl = []; for (let k = 0; k < n; k++) if (sampson(E, x1, x2, k) < lim) inl.push(k); if (inl.length < 12) return null; pose = refineRT(pose, x1, x2, inl, 12); }
  const E = mul3(skew(pose.t), pose.R); inl = []; for (let k = 0; k < n; k++) if (sampson(E, x1, x2, k) < t2) inl.push(k); if (inl.length < 15) return null;
  // which way is forward: keep the sign that puts most points in front of both photos
  let bestSign = 1, bcnt = -1; for (const sg of [1, -1]) { const tt = pose.t.map(v => v * sg); let c = 0; for (const k of inl.slice(0, 80)) { const a = [x1[k * 2], x1[k * 2 + 1], 1], b = [x2[k * 2], x2[k * 2 + 1], 1], Ra = mv3(pose.R, a), m = [-tt[0], -tt[1], -tt[2]], A11 = dot(Ra, Ra), A12 = -dot(Ra, b), A22 = dot(b, b), r1 = dot(Ra, m), r2 = -dot(b, m), dd = A11 * A22 - A12 * A12; if (Math.abs(dd) < 1e-14) continue; const l1 = (r1 * A22 - A12 * r2) / dd, l2 = (A11 * r2 - A12 * r1) / dd; if (l1 > 0 && l2 > 0) c++; } if (c > bcnt) { bcnt = c; bestSign = sg; } }
  return { R: pose.R, t: pose.t.map(v => v * bestSign), inl };
}
const W3 = Float64Array.of(0, -1, 0, 1, 0, 0, 0, 0, 1);
function poseFromE(E, x1, x2, inl) { // R, t (camera 2 = R * camera 1 + t, |t| = 1) with the points in front of both
  const { U, V } = svd3(E), Vt = tr3(V), R1 = mul3(mul3(U, W3), Vt), R2 = mul3(mul3(U, tr3(W3)), Vt), t = [U[2], U[5], U[8]]; let best = null, bc = -1;
  for (const R of [R1, R2]) for (const sg of [1, -1]) { const tt = [t[0] * sg, t[1] * sg, t[2] * sg]; let c = 0;
    for (const k of inl.slice(0, 80)) { const a = [x1[k * 2], x1[k * 2 + 1], 1], b = [x2[k * 2], x2[k * 2 + 1], 1], Ra = mv3(R, a), m = [-tt[0], -tt[1], -tt[2]];
      // l1 * Ra - l2 * b = -t  (least squares for l1, l2)
      const A11 = dot(Ra, Ra), A12 = -dot(Ra, b), A22 = dot(b, b), r1 = dot(Ra, m), r2 = -dot(b, m), dd = A11 * A22 - A12 * A12; if (Math.abs(dd) < 1e-14) continue; const l1 = (r1 * A22 - A12 * r2) / dd, l2 = (A11 * r2 - A12 * r1) / dd; if (l1 > 0 && l2 > 0) c++; }
    if (c > bc) { bc = c; best = { R, t: tt }; } }
  return best;
}

// ---------- the model ----------
const proj = (cam, X) => { const c = mv3(cam.R, X); return [c[0] + cam.t[0], c[1] + cam.t[1], c[2] + cam.t[2]]; };
const centre = cam => { const r = mv3(tr3(cam.R), cam.t); return [-r[0], -r[1], -r[2]]; };
function triangulate(views) { // views: [{cam, x, y}] normalised; least squares point closest to all the rays -> { X, maxAngle } or null
  const A = new Float64Array(9), b = new Float64Array(3), rays = []; for (const v of views) { const c = centre(v.cam), d = unit(mv3(tr3(v.cam.R), [v.x, v.y, 1])); rays.push([c, d]);
    for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) A[i * 3 + j] += (i === j ? 1 : 0) - d[i] * d[j]; b[i] += (1 - d[i] * d[i]) * c[i] - d[i] * (d[(i + 1) % 3] * c[(i + 1) % 3] + d[(i + 2) % 3] * c[(i + 2) % 3]); } }
  const X = solveN(A, b, 3); if (!X) return null; let ang = 0; for (let i = 0; i < rays.length; i++) for (let j = i + 1; j < rays.length; j++) ang = Math.max(ang, Math.acos(Math.min(1, Math.max(-1, dot(rays[i][1], rays[j][1])))));
  return { X: [X[0], X[1], X[2]], ang };
}
function pnp(X, x, idx) { // 6+ points -> { R, t } by the direct linear method
  const AtA = new Float64Array(144), r = new Float64Array(12);
  for (const k of idx) { const P = X[k], u = x[k * 2], v = x[k * 2 + 1];
    r.set([P[0], P[1], P[2], 1, 0, 0, 0, 0, -u * P[0], -u * P[1], -u * P[2], -u]); for (let i = 0; i < 12; i++) for (let j = i; j < 12; j++) AtA[i * 12 + j] += r[i] * r[j];
    r.set([0, 0, 0, 0, P[0], P[1], P[2], 1, -v * P[0], -v * P[1], -v * P[2], -v]); for (let i = 0; i < 12; i++) for (let j = i; j < 12; j++) AtA[i * 12 + j] += r[i] * r[j]; }
  for (let i = 0; i < 12; i++) for (let j = 0; j < i; j++) AtA[i * 12 + j] = AtA[j * 12 + i];
  const { w, V } = eigSym(AtA, 12); let m = 0; for (let i = 1; i < 12; i++) if (w[i] < w[m]) m = i; const p = []; for (let i = 0; i < 12; i++) p.push(V[i * 12 + m]);
  let M = Float64Array.of(p[0], p[1], p[2], p[4], p[5], p[6], p[8], p[9], p[10]), t = [p[3], p[7], p[11]]; if (det3(M) < 0) { M = M.map(v => -v); t = t.map(v => -v); } // the matrix is only known up to a sign
  const { U, s, V: Vv } = svd3(M), sc = (s[0] + s[1] + s[2]) / 3; if (sc < 1e-12) return null; const R = mul3(U, tr3(Vv)), tt = t.map(v => v / sc);
  let front = 0; for (const k of idx) if (proj({ R, t: tt }, X[k])[2] > 0) front++; if (front < idx.length * 0.7) return null;
  return { R: Float64Array.from(R), t: tt };
}
function flatness(Xs, idx) { /* true when the points lie (almost) on one plane: the direct method cannot place a camera from those */ const m = [0, 0, 0]; for (const k of idx) for (let a = 0; a < 3; a++) m[a] += Xs[k][a] / idx.length; const C = new Float64Array(9); for (const k of idx) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) C[a * 3 + b] += (Xs[k][a] - m[a]) * (Xs[k][b] - m[b]); const w = eigSym(C, 3).w, mx = Math.max(w[0], w[1], w[2]), mn = Math.min(w[0], w[1], w[2]); return mn / (mx || 1); }
function planarPnp(Xs, xy, idx) { // the same job when the known points lie on one flat surface (a wall): from the plane-to-picture homography
  const len = idx.length, m = [0, 0, 0]; for (const k of idx) for (let a = 0; a < 3; a++) m[a] += Xs[k][a] / len; const C = new Float64Array(9); for (const k of idx) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) C[a * 3 + b] += (Xs[k][a] - m[a]) * (Xs[k][b] - m[b]);
  const { w, V } = eigSym(C, 3), order = [0, 1, 2].sort((p, q) => w[q] - w[p]), col = j => [V[j], V[3 + j], V[6 + j]], u = col(order[0]), v = col(order[1]), nn = cross(u, v), P = new Float64Array(len * 2), Q = new Float64Array(len * 2);
  idx.forEach((k, q) => { const d = [Xs[k][0] - m[0], Xs[k][1] - m[1], Xs[k][2] - m[2]]; P[q * 2] = dot(u, d); P[q * 2 + 1] = dot(v, d); Q[q * 2] = xy[k * 2]; Q[q * 2 + 1] = xy[k * 2 + 1]; });
  const H = fitH(P, Q, idx.map((_, q) => q)); let h1 = [H[0], H[3], H[6]], h2 = [H[1], H[4], H[7]], h3 = [H[2], H[5], H[8]]; const lam = (norm(h1) + norm(h2)) / 2; if (lam < 1e-12) return null; const sg = h3[2] < 0 ? -1 : 1; h1 = h1.map(a => sg * a / lam); h2 = h2.map(a => sg * a / lam); h3 = h3.map(a => sg * a / lam);
  const r3 = cross(h1, h2), { U, V: Vv } = svd3(Float64Array.of(h1[0], h2[0], r3[0], h1[1], h2[1], r3[1], h1[2], h2[2], r3[2])), Rp = mul3(U, tr3(Vv)), Bt = Float64Array.of(u[0], u[1], u[2], v[0], v[1], v[2], nn[0], nn[1], nn[2]), R = mul3(Rp, Bt), Rm = mv3(R, m);
  return { R, t: [h3[0] - Rm[0], h3[1] - Rm[1], h3[2] - Rm[2]] };
}
function reproj(cam, X, x, y) { const c = proj(cam, X); if (c[2] <= 1e-9) return 1e9; return Math.hypot(c[0] / c[2] - x, c[1] / c[2] - y); }
function refinePose(cam, Xs, xy, iters) { // Gauss-Newton on 6 numbers (small turn, shift); xy: flat normalised; returns the cost
  let cost = 0;
  for (let it = 0; it < iters; it++) { const H = new Float64Array(36), g = new Float64Array(6); cost = 0;
    for (let k = 0; k < Xs.length; k++) { const c = proj(cam, Xs[k]); if (c[2] < 1e-6) continue; const iz = 1 / c[2], rx = c[0] * iz - xy[k * 2], ry = c[1] * iz - xy[k * 2 + 1], w = Math.min(1, 0.02 / Math.max(1e-9, Math.hypot(rx, ry))); cost += w * (rx * rx + ry * ry);
      // d(c)/d(omega) = -[c]x, d(c)/d(t) = I ; projection derivative
      const J = [[iz, 0, -c[0] * iz * iz], [0, iz, -c[1] * iz * iz]], dc = [[0, c[2], -c[1]], [-c[2], 0, c[0]], [c[1], -c[0], 0]]; // columns of -[c]x as rows for omega
      for (let r = 0; r < 2; r++) { const row = new Float64Array(6); for (let a = 0; a < 3; a++) { row[a] = J[r][0] * dc[0][a] + J[r][1] * dc[1][a] + J[r][2] * dc[2][a]; row[3 + a] = J[r][a]; } const res = r ? ry : rx; for (let i = 0; i < 6; i++) { g[i] += w * row[i] * res; for (let j = 0; j < 6; j++) H[i * 6 + j] += w * row[i] * row[j]; } } }
    for (let i = 0; i < 6; i++) H[i * 6 + i] += 1e-9 + H[i * 6 + i] * 1e-3; const d = solveN(H, Float64Array.from(g, v => -v), 6); if (!d) break;
    const dR = rodrigues([d[0], d[1], d[2]]); cam.R = mul3(dR, cam.R); const nt = mv3(dR, cam.t); cam.t = [nt[0] + d[3], nt[1] + d[4], nt[2] + d[5]]; if (Math.hypot(d[0], d[1], d[2], d[3], d[4], d[5]) < 1e-9) break; }
  return cost;
}
function refinePoint(pt, views, iters) { // views: [{cam,x,y}]
  let X = pt.slice(); for (let it = 0; it < iters; it++) { const H = new Float64Array(9), g = new Float64Array(3);
    for (const v of views) { const c = proj(v.cam, X); if (c[2] < 1e-6) return null; const iz = 1 / c[2], rx = c[0] * iz - v.x, ry = c[1] * iz - v.y, w = Math.min(1, 0.02 / Math.max(1e-9, Math.hypot(rx, ry))), R = v.cam.R, J = [[iz, 0, -c[0] * iz * iz], [0, iz, -c[1] * iz * iz]];
      for (let r = 0; r < 2; r++) { const row = [0, 1, 2].map(a => J[r][0] * R[a] + J[r][1] * R[3 + a] + J[r][2] * R[6 + a]), res = r ? ry : rx; for (let i = 0; i < 3; i++) { g[i] += w * row[i] * res; for (let j = 0; j < 3; j++) H[i * 3 + j] += w * row[i] * row[j]; } } }
    for (let i = 0; i < 3; i++) H[i * 3 + i] += 1e-9; const d = solveN(H, [-g[0], -g[1], -g[2]], 3); if (!d) break; X = [X[0] + d[0], X[1] + d[1], X[2] + d[2]]; if (Math.hypot(d[0], d[1], d[2]) < 1e-9) break; } return X;
}

// ---------- the whole thing ----------
// imgs: [{ w, h, gray: Uint8Array, rgb?: Uint8Array }]   opt: { focal (fraction of the long side, or 0 to find it), maxKp }
function reconstruct(imgs, opt, report) {
  opt = opt || {}; report = report || (() => {}); const n = imgs.length; if (n < 3) throw new Error('Use at least 3 photos (10 to 30 is much better).'); const rnd = mulberry(99);
  const F = []; for (let i = 0; i < n; i++) { report(`Looking at photo ${i + 1} of ${n}`, 0.2 * i / n); F.push(detect(imgs[i], opt.maxKp || 1000)); }
  // candidate pairs (every pair, or neighbours when there are many photos) and their raw matches
  const pairs = []; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (n <= 16 || j - i <= 8 || i + n - j <= 8) pairs.push([i, j]);
  const raw = new Map(); let pi = 0; for (const [i, j] of pairs) { report(`Comparing photos ${i + 1} and ${j + 1}`, 0.2 + 0.3 * pi++ / pairs.length); const m = match(F[i], F[j]); if (m.length >= 25) raw.set(i * n + j, m); }
  if (!raw.size) throw new Error('No two photos share enough detail. Walk around the room and take photos that overlap, with some texture in view (pictures, patterned floor, furniture).');
  const cx = i => imgs[i].w / 2, cy = i => imgs[i].h / 2, longSide = i => Math.max(imgs[i].w, imgs[i].h);
  const norm = (frac) => F.map((f, i) => { const s = frac * longSide(i), o = new Float32Array(f.n * 2); for (let k = 0; k < f.n; k++) { o[k * 2] = (f.kp[k * 2] - cx(i)) / s; o[k * 2 + 1] = (f.kp[k * 2 + 1] - cy(i)) / s; } return o; });
  const coords = (X, i, j, m) => { const a = new Float64Array(m.length), b = new Float64Array(m.length); for (let k = 0; k < m.length / 2; k++) { a[k * 2] = X[i][m[k * 2] * 2]; a[k * 2 + 1] = X[i][m[k * 2] * 2 + 1]; b[k * 2] = X[j][m[k * 2 + 1] * 2]; b[k * 2 + 1] = X[j][m[k * 2 + 1] * 2 + 1]; } return [a, b]; };
  // the camera's focal length: try some and keep the one that explains the best pair(s) best
  let frac = opt.focal || 0; const top = [...raw.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 3);
  if (!frac) { let bs = -1; for (const f of [0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.9, 1.0, 1.1, 1.25, 1.4, 1.6]) { report('Working out the camera', 0.5); const X = norm(f); let sc = 0; for (const [key, m] of top) { const i = (key / n) | 0, j = key % n, [a, b] = coords(X, i, j, m), thr1 = 1 / (f * Math.max(imgs[i].w, imgs[i].h)), r = ransacE(a, b, m.length / 2, thr1, 400, rnd); if (r) sc += r.inl.length; } sc *= Math.exp(-Math.pow(Math.log(f / 0.75), 2) / (2 * 0.35 * 0.35)); /* phones are mostly near 0.75 */ if (opt.debug) console.log('focal', f, 'score', Math.round(sc)); if (sc > bs) { bs = sc; frac = f; } } }
  const X = norm(frac), ver = new Map(); // verified matches
  pi = 0; for (const [key, m] of raw) { const i = (key / n) | 0, j = key % n; report(`Checking photos ${i + 1} and ${j + 1}`, 0.5 + 0.15 * pi++ / raw.size); const [a, b] = coords(X, i, j, m), th = 2 / (frac * longSide(i)), r = ransacE(a, b, m.length / 2, th, 300, rnd), hc = ransacH(a, b, m.length / 2, th, 200, rnd), flat = !r || hc.length > 1.15 * r.inl.length;
    if (flat && hc.length >= 15) { /* mostly one flat wall: the matches are good, but the two-photo geometry is not reliable, so keep them without a pose */ const v = new Int32Array(hc.length * 2); hc.forEach((k, q) => { v[q * 2] = m[k * 2]; v[q * 2 + 1] = m[k * 2 + 1]; }); ver.set(key, { m: v, E: null, a, b, inl: null, flat: true }); } else if (r && r.inl.length >= 15) { const v = new Int32Array(r.inl.length * 2); r.inl.forEach((k, q) => { v[q * 2] = m[k * 2]; v[q * 2 + 1] = m[k * 2 + 1]; }); ver.set(key, { m: v, E: r.E, a, b, inl: r.inl }); } }
  if (opt.debug) console.log('raw pairs',raw.size,'verified',ver.size,'frac',frac,[...ver.entries()].map(([k,v])=>((k/n)|0)+'-'+(k%n)+':'+(v.inl?v.inl.length:'flat '+v.m.length/2)).join(' '));
  if (!ver.size) throw new Error('The photos do not line up with each other. Take photos from different spots while turning, with plenty of overlap.');
  const cams = new Array(n).fill(null), obsPt = F.map(f => new Int32Array(f.n).fill(-1)), pts = [], thr = 3 / (frac * Math.max(imgs[0].w, imgs[0].h)), view = (i, k) => ({ cam: cams[i], x: X[i][k * 2], y: X[i][k * 2 + 1] });
  const addPoint = (P, obs) => { const id = pts.length; let r = 0, g = 0, b = 0; for (const [i, k] of obs) { obsPt[i][k] = id; r += F[i].col[k * 3]; g += F[i].col[k * 3 + 1]; b += F[i].col[k * 3 + 2]; } pts.push({ X: P, obs: obs.slice(), col: [r / obs.length, g / obs.length, b / obs.length] }); return id; };
  const okPoint = (P, obs, minAng) => { for (const [i, k] of obs) if (reproj(cams[i], P, X[i][k * 2], X[i][k * 2 + 1]) > thr) return false; return true; };
  // start from the pair that has many matches and enough sideways movement
  let started = false, bestInit = null;
  for (const [key, m] of [...raw.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 16)) {
    const i = (key / n) | 0, j = key % n, [a, b] = coords(X, i, j, m), th = 2 / (frac * longSide(i)), pose = planarStart(a, b, m.length / 2, th, rnd); if (!pose) continue;
    cams[i] = { R: Float64Array.of(1, 0, 0, 0, 1, 0, 0, 0, 1), t: [0, 0, 0] }; cams[j] = { R: pose.R, t: pose.t }; const good = [], angs = [];
    for (const q of pose.inl) { const ki = m[q * 2], kj = m[q * 2 + 1], tr = triangulate([view(i, ki), view(j, kj)]); if (!tr) continue; const ci = proj(cams[i], tr.X), cj = proj(cams[j], tr.X); if (ci[2] <= 0 || cj[2] <= 0 || !okPoint(tr.X, [[i, ki], [j, kj]])) continue; good.push([tr.X, [[i, ki], [j, kj]]]); angs.push(tr.ang); }
    angs.sort((p, q) => p - q); const med = angs.length ? angs[angs.length >> 1] : 0, score = good.length * Math.min(1, med / (4 * Math.PI / 180)); if (opt.debug) console.log('init try', i, j, 'inliers', pose.inl.length, 'good', good.length, 'median angle', (med * 180 / Math.PI).toFixed(1), 'score', score.toFixed(0));
    if (good.length >= 25 && med > 1.0 * Math.PI / 180 && (!bestInit || score > bestInit.score)) bestInit = { i, j, pose, good, score }; cams[i] = cams[j] = null; }
  if (bestInit) { const { i, j, pose, good } = bestInit; cams[i] = { R: Float64Array.of(1, 0, 0, 0, 1, 0, 0, 0, 1), t: [0, 0, 0] }; cams[j] = { R: pose.R, t: pose.t }; for (const [P, o] of good) addPoint(P, o); started = true; }
  if (!started) throw new Error('Could not start: the photos were all taken from nearly the same spot. Move around the room between photos.');
  const refineAll = rounds => { for (let r = 0; r < rounds; r++) {
      for (let p = 0; p < pts.length; p++) { const vs = pts[p].obs.filter(([i]) => cams[i]).map(([i, k]) => view(i, k)); if (vs.length < 2) continue; const q = refinePoint(pts[p].X, vs, 3); if (q) pts[p].X = q; }
      for (let i = 0; i < n; i++) { if (!cams[i] || i === first) continue; const Xs = [], xy = []; for (const pt of pts) for (const [ii, k] of pt.obs) if (ii === i) { Xs.push(pt.X); xy.push(X[i][k * 2], X[i][k * 2 + 1]); } if (Xs.length >= 8) refinePose(cams[i], Xs, xy, 3); } } };
  // match a photo's corners straight against the corners that made the known 3D points (finds placements the photo-pair links miss)
  const pointMatches = i => { const P = pts.length, out = []; if (!P) return out; const ds = new Uint32Array(P * 8); for (let p = 0; p < P; p++) { const [ii, k] = pts[p].obs[0]; ds.set(F[ii].d.subarray(k * 8, k * 8 + 8), p * 8); }
    const best = new Int32Array(F[i].n).fill(-1), bd = new Int32Array(P).fill(999), bq = new Int32Array(P).fill(-1);
    for (let k = 0; k < F[i].n; k++) { let b1 = 999, b2 = 999, bp = -1; const o = k * 8; for (let p = 0; p < P; p++) { let d = 0; for (let w = 0; w < 8; w++) { const x = F[i].d[o + w] ^ ds[p * 8 + w]; d += POP[x & 0xffff] + POP[x >>> 16]; } if (d < b1) { b2 = b1; b1 = d; bp = p; } else if (d < b2) b2 = d; if (d < bd[p]) { bd[p] = d; bq[p] = k; } } if (b1 <= 80 && b1 < 0.85 * b2) best[k] = bp; }
    for (let k = 0; k < F[i].n; k++) if (best[k] >= 0 && bq[best[k]] === k) out.push([k, best[k]]); return out; };
  if (opt.debug) { const ids = cams.map((c, q) => c ? q : -1).filter(q => q >= 0); console.log('init cams', ids, 'points', pts.length); for (const j of ids) for (let i = 0; i < n; i++) { if (cams[i]) continue; const v = ver.get(Math.min(i, j) * n + Math.max(i, j)); if (!v) continue; let hit = 0, tot = v.m.length / 2; for (let q = 0; q < tot; q++) { const kj = i < j ? v.m[q * 2 + 1] : v.m[q * 2]; if (obsPt[j][kj] >= 0) hit++; } let withKp = 0; for (let k = 0; k < F[j].n; k++) if (obsPt[j][k] >= 0) withKp++; console.log('  pair', i, j, 'matches', tot, 'of which on known points', hit, '| photo', j, 'has', withKp, 'known-point keypoints of', F[j].n); } }
  const first = cams.findIndex(c => c); let reg = cams.filter(Boolean).length;
  for (;;) { // add the photo that sees the most known points
    let bi = -1, bc = 8, bl = null; const cand = []; for (let i = 0; i < n; i++) { if (cams[i]) continue; let links = 0; for (let j = 0; j < n; j++) if (cams[j] && ver.has(Math.min(i, j) * n + Math.max(i, j))) links += ver.get(Math.min(i, j) * n + Math.max(i, j)).m.length; if (links) cand.push([links, i]); } cand.sort((p, q) => q[0] - p[0]);
    for (const [, i] of cand.slice(0, 4)) { const l = []; for (let j = 0; j < n; j++) { if (!cams[j]) continue; const v = ver.get(Math.min(i, j) * n + Math.max(i, j)); if (!v) continue; for (let q = 0; q < v.m.length / 2; q++) { const ki = i < j ? v.m[q * 2] : v.m[q * 2 + 1], kj = i < j ? v.m[q * 2 + 1] : v.m[q * 2], p = obsPt[j][kj]; if (p >= 0) l.push([ki, p, 0]); } } const nPair = l.length; if (nPair < 25) for (const e of pointMatches(i)) l.push([e[0], e[1], 1]); if (opt.debug) console.log('  photo', i, 'pair-derived correspondences', nPair, 'plus descriptor ones', l.length - nPair); const seen = new Map(); for (const [k, p, src] of l) if (!seen.has(k)) seen.set(k, [p, src]); const list = [...seen.entries()].map(([k, v]) => [k, v[0], v[1]]), score = list.filter(e => !e[2]).length + 0.2 * list.filter(e => e[2]).length; if (score > bc) { bc = score; bi = i; bl = list; } }
    if (bi < 0) break; if (opt.debug) console.log('next photo',bi,'with',bc,'known points');
    report(`Placing photo ${bi + 1}`, 0.65 + 0.25 * reg / n);
    const Xs = bl.map(([k, p]) => pts[p].X), xy = new Float64Array(bl.length * 2); bl.forEach(([k], q) => { xy[q * 2] = X[bi][k * 2]; xy[q * 2 + 1] = X[bi][k * 2 + 1]; });
    const t2 = thr * thr * 1.5, tryPnp = (pool, iters) => { let b = null, cnt0 = 0; if (pool.length < 8) return { best: null, bn: 0 };
      for (let it = 0; it < iters; it++) { const idx = new Set(); while (idx.size < 6) idx.add(pool[(rnd() * pool.length) | 0]); const ia = [...idx], fl = flatness(Xs, ia); if (fl > 0.02 && fl < 0.08) continue; const c = fl <= 0.02 ? planarPnp(Xs, xy, ia) : pnp(Xs, xy, ia); if (!c) continue; let cnt = 0; for (const q of pool) { const e = reproj(c, Xs[q], xy[q * 2], xy[q * 2 + 1]); if (e * e < t2 * 4) cnt++; } if (cnt > cnt0) { cnt0 = cnt; b = c; } } return { best: b, bn: cnt0 }; };
    const allQ = bl.map((_, q) => q), pairQ = allQ.filter(q => !bl[q][2]); let { best, bn } = tryPnp(pairQ, 700); if (bn < 12) { const r = tryPnp(allQ, 1200); if (r.bn > bn) ({ best, bn } = r); }
    if (opt.debug) console.log('  pnp inliers', bn, 'of', bl.length, '(from pair links:', pairQ.length + ')');
    if (!best || bn < 20 || bn < 0.4 * Math.min(bl.length, 120)) { cams[bi] = null; ver.forEach((v, key) => { if (((key / n) | 0) === bi || key % n === bi) ver.delete(key); }); continue; }
    let cam = best, inl = []; for (let r = 0; r < 3; r++) { inl = []; for (let q = 0; q < bl.length; q++) if (reproj(cam, Xs[q], xy[q * 2], xy[q * 2 + 1]) < thr * 2) inl.push(q); if (inl.length < 8) break; refinePose(cam, inl.map(q => Xs[q]), inl.flatMap(q => [xy[q * 2], xy[q * 2 + 1]]), 6); }
    cams[bi] = cam; reg++; for (const q of inl) { const [k, p] = bl[q]; if (obsPt[bi][k] < 0) { pts[p].obs.push([bi, k]); obsPt[bi][k] = p; } }
    // new points between this photo and the ones already placed
    for (let j = 0; j < n; j++) { if (!cams[j] || j === bi) continue; const v = ver.get(Math.min(bi, j) * n + Math.max(bi, j)); if (!v) continue; for (let q = 0; q < v.m.length / 2; q++) { const ki = bi < j ? v.m[q * 2] : v.m[q * 2 + 1], kj = bi < j ? v.m[q * 2 + 1] : v.m[q * 2]; if (obsPt[bi][ki] >= 0 || obsPt[j][kj] >= 0) continue; const tr = triangulate([view(bi, ki), view(j, kj)]); if (!tr || tr.ang < 0.5 * Math.PI / 180) continue; const c1 = proj(cams[bi], tr.X), c2 = proj(cams[j], tr.X); if (c1[2] <= 0 || c2[2] <= 0 || !okPoint(tr.X, [[bi, ki], [j, kj]])) continue; addPoint(tr.X, [[bi, ki], [j, kj]]); } }
    refineAll(reg < 6 || reg % 4 === 0 ? 3 : 1);
    if (opt.onStep) opt.onStep(cams, bi, pts);
  }
  refineAll(6);
  // keep the points that hold up
  const keep = []; for (const pt of pts) { const obs = pt.obs.filter(([i, k]) => cams[i] && reproj(cams[i], pt.X, X[i][k * 2], X[i][k * 2 + 1]) < thr * 1.5); if (obs.length < 2) continue; const vs = obs.map(([i, k]) => view(i, k)), t = triangulate(vs); if (!t || t.ang < 1 * Math.PI / 180) continue; keep.push({ X: pt.X, col: pt.col, nobs: obs.length }); }
  return { n, cams, pts: keep, frac, placed: cams.filter(Boolean).length, sizes: imgs.map(i => [i.w, i.h]) };
}

// ---------- the room ----------
const pct = (a, p) => { const s = Float64Array.from(a).sort(); return s[Math.min(s.length - 1, Math.max(0, Math.round(p * (s.length - 1))))]; };
// model -> { room: {w, d} in cm, items: [{x, y, w, d, h, color}] (x, y = centre, in the room's corner frame), scale, notes, view }
function layout(model, opt) {
  opt = opt || {}; const wallH = opt.wallH || 240, notes = [], cams = model.cams.filter(Boolean), P = model.pts; if (P.length < 60) throw new Error('Only ' + P.length + ' points could be worked out. Use more photos with more texture in view.');
  let up = [0, 0, 0]; for (const c of cams) { up[0] -= c.R[3]; up[1] -= c.R[4]; up[2] -= c.R[5]; } up = unit(up); // cameras are held upright, so their "up" averages to the room's up
  const a = Math.abs(up[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], e1 = unit(cross(up, a)), e2 = cross(up, e1), U = P.map(p => [dot(p.X, e1), dot(p.X, e2), dot(p.X, up)]), CZ = cams.map(c => dot(centre(c), up)), camMean = CZ.reduce((s, v) => s + v, 0) / CZ.length;
  const zs = U.map(p => p[2]), lo = pct(zs, 0.02), hi = pct(zs, 0.98), nb = 48, bw = (hi - lo) / nb, hist = new Float64Array(nb); for (const z of zs) { const b = Math.min(nb - 1, Math.max(0, Math.floor((z - lo) / bw))); hist[b]++; }
  const sm = Float64Array.from(hist, (v, i) => (hist[Math.max(0, i - 1)] + 2 * v + hist[Math.min(nb - 1, i + 1)]) / 4), med = pct(sm, 0.5) || 1;
  const peak = (a0, a1) => { let b = a0; for (let i = a0; i < a1; i++) if (sm[i] > sm[b]) b = i; return sm[b] > Math.max(6, 1.7 * med) ? lo + (b + 0.5) * bw : null; };
  const refineZ = z => { if (z === null) return null; const near = zs.filter(v => Math.abs(v - z) < 1.6 * bw); return near.reduce((s, v) => s + v, 0) / near.length; };
  let floor = refineZ(peak(0, Math.floor(nb * 0.4))), ceil = refineZ(peak(Math.ceil(nb * 0.6), nb));
  if (floor === null) { floor = pct(zs, 0.03); notes.push('No clear floor was found; the lowest points were used.'); }
  let scale = opt.scale || 0, how = 'you gave the size';
  if (!scale) { if (ceil !== null && ceil - floor > 0.35 * (hi - lo) && ceil > floor) { scale = wallH / (ceil - floor); how = `from the ceiling height (${Math.round(wallH)} cm)`; } else { const h = camMean - floor; if (h <= 0) throw new Error('Could not tell which way is up. Hold the camera upright and take more photos.'); scale = 150 / h; how = 'from an assumed camera height of 150 cm (no ceiling found)'; notes.push('The ceiling was not seen, so the size is an estimate: type a real measurement to correct it.'); ceil = floor + wallH / scale; } }
  else if (ceil === null || ceil <= floor) ceil = floor + wallH / scale;
  const H = ceil - floor, cm = v => v * scale, wz = U.filter(p => p[2] > floor + 0.15 * H && p[2] < ceil - 0.15 * H);
  if (wz.length < 40) throw new Error('Too few points on the walls. Photograph the walls too, not only the floor.');
  // the way the walls run: local normals, voted at four times the angle so that 0, 90, 180 and 270 degrees agree
  const step = Math.max(1, Math.floor(wz.length / 1200)), tr = []; let sx = 0, sy = 0;
  for (let i = 0; i < wz.length; i += step) { const p = wz[i], nn = []; for (const q of wz) { const dx = q[0] - p[0], dy = q[1] - p[1]; nn.push([dx * dx + dy * dy, dx, dy]); } nn.sort((u, v) => u[0] - v[0]); const k = Math.min(nn.length, 12); let mx = 0, my = 0; for (let j = 0; j < k; j++) { mx += nn[j][1]; my += nn[j][2]; } mx /= k; my /= k; let a11 = 0, a12 = 0, a22 = 0; for (let j = 0; j < k; j++) { const dx = nn[j][1] - mx, dy = nn[j][2] - my; a11 += dx * dx; a12 += dx * dy; a22 += dy * dy; }
    const tt = a11 + a22; if (tt < 1e-12) continue; const dd = Math.sqrt((a11 - a22) * (a11 - a22) + 4 * a12 * a12), l1 = (tt + dd) / 2, l2 = (tt - dd) / 2, lin = 1 - l2 / Math.max(1e-18, l1), th = 0.5 * Math.atan2(2 * a12, a11 - a22); sx += lin * lin * Math.cos(4 * th); sy += lin * lin * Math.sin(4 * th); }
  const theta = Math.atan2(sy, sx) / 4, c = Math.cos(-theta), s = Math.sin(-theta), R2 = p => [p[0] * c - p[1] * s, p[0] * s + p[1] * c];
  const W = wz.map(R2), u0 = pct(W.map(p => p[0]), 0.02), u1 = pct(W.map(p => p[0]), 0.98), v0 = pct(W.map(p => p[1]), 0.02), v1 = pct(W.map(p => p[1]), 0.98), rw = cm(u1 - u0), rd = cm(v1 - v0);
  if (rw < 80 || rd < 80) throw new Error('The room came out smaller than 80 cm, so the photos did not cover enough of it.');
  // furniture: lumps that stand on the floor, away from the walls
  const gridCm = 12, g = gridCm / scale, margin = 18 / scale, items = [], inner = U.map((p, i) => [R2(p), p[2], model.pts[i].col]).filter(([q, z]) => z > floor + 0.025 * H && z < floor + 0.8 * H && q[0] > u0 + margin && q[0] < u1 - margin && q[1] > v0 + margin && q[1] < v1 - margin);
  const gw = Math.ceil((u1 - u0) / g) + 1, cell = new Map(); inner.forEach((e, i) => { const key = Math.floor((e[0][1] - v0) / g) * gw + Math.floor((e[0][0] - u0) / g); (cell.get(key) || cell.set(key, []).get(key)).push(i); });
  const seen = new Set(); for (const key of cell.keys()) { if (seen.has(key)) continue; const stack = [key], members = []; seen.add(key);
    while (stack.length) { const kk = stack.pop(); members.push(...cell.get(kk)); const cy = Math.floor(kk / gw), cx2 = kk % gw; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nk = (cy + dy) * gw + cx2 + dx; if (cx2 + dx < 0 || cx2 + dx >= gw) continue; if (cell.has(nk) && !seen.has(nk)) { seen.add(nk); stack.push(nk); } } }
    if (members.length < 14) continue; const mu = members.map(i => inner[i][0][0]), mv = members.map(i => inner[i][0][1]), mz = members.map(i => inner[i][1]), x0 = pct(mu, 0.05), x1 = pct(mu, 0.95), y0 = pct(mv, 0.05), y1 = pct(mv, 0.95), top = pct(mz, 0.95) - floor;
    const w = cm(x1 - x0), d = cm(y1 - y0), h = cm(top); if (w < 20 || d < 20 || h < 15 || w * d > 0.6 * rw * rd) continue; const col = [0, 1, 2].map(ch => Math.round(pct(members.map(i => inner[i][2][ch]), 0.5)));
    items.push({ x: cm((x0 + x1) / 2 - u0), y: cm((y0 + y1) / 2 - v0), w, d, h: Math.min(h, wallH), color: '#' + col.map(v => v.toString(16).padStart(2, '0')).join('') }); }
  items.sort((p, q) => q.w * q.d - p.w * p.d);
  // a flat view for drawing (cm, in the room's corner frame)
  const top = U.map(p => { const q = R2(p); return [cm(q[0] - u0), cm(q[1] - v0), cm(p[2] - floor)]; }), camsTop = cams.map(cam => { const C = centre(cam), q = R2([dot(C, e1), dot(C, e2)]); return [cm(q[0] - u0), cm(q[1] - v0)]; });
  return { room: { w: rw, d: rd, h: cm(H) }, items: items.slice(0, 12), scale, how, notes, nPoints: P.length, placed: model.placed, total: model.n, view: { pts: top, cams: camsTop } };
}
const api = { reconstruct, layout, detect, match, eigSym, svd3, fitE, sampson, ransacE, poseFromE, refineRT, pnp, planarPnp, rodrigues, proj, flatness };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SMA_HOUSESFM = api;
})(typeof self !== 'undefined' ? self : this);
