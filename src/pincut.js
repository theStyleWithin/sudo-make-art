// Pinpoint cut-out: keep one object and remove everything around it. You point at the object (a click, or a rough box drawn around it); this
// works out the object's outline from the colours of the picture (a GrabCut-style graph cut: colour models for the object and for the
// background, and a smoothness cost that likes to break along edges), and everything outside the outline becomes transparent. Brush strokes
// ("keep this" / "remove this") fix what it got wrong, and it runs again. No model, no network: it is plain maths on the picture.
// Original code for this project. Works in the page and in node (see tools/test-pincut.js).
(function (root) {
'use strict';
const MAXD = 256, K = 5, INF = 1e9;

// ---------- colour models: a few Gaussians (diagonal) fitted by k-means ----------
function fitGMM(samples, n) { // samples: Float32Array of r,g,b triples
  const m = samples.length / 3, k = Math.max(1, Math.min(K, Math.floor(m / 30))); if (!m) return null;
  const step = Math.max(1, Math.floor(m / 3000)), pts = []; for (let i = 0; i < m; i += step) pts.push(i * 3);
  const cen = []; for (let c = 0; c < k; c++) { const p = pts[Math.floor((c + 0.5) * pts.length / k)]; cen.push([samples[p], samples[p + 1], samples[p + 2]]); }
  const asg = new Int32Array(pts.length);
  for (let it = 0; it < 8; it++) {
    for (let i = 0; i < pts.length; i++) { const p = pts[i]; let b = 0, bd = 1e30; for (let c = 0; c < k; c++) { const dr = samples[p] - cen[c][0], dg = samples[p + 1] - cen[c][1], db = samples[p + 2] - cen[c][2], d = dr * dr + dg * dg + db * db; if (d < bd) { bd = d; b = c; } } asg[i] = b; }
    const sum = cen.map(() => [0, 0, 0, 0]); for (let i = 0; i < pts.length; i++) { const s = sum[asg[i]], p = pts[i]; s[0] += samples[p]; s[1] += samples[p + 1]; s[2] += samples[p + 2]; s[3]++; }
    for (let c = 0; c < k; c++) if (sum[c][3]) cen[c] = [sum[c][0] / sum[c][3], sum[c][1] / sum[c][3], sum[c][2] / sum[c][3]];
  }
  const comps = []; for (let c = 0; c < k; c++) { let cnt = 0; const v = [0, 0, 0]; for (let i = 0; i < pts.length; i++) if (asg[i] === c) { const p = pts[i]; cnt++; for (let q = 0; q < 3; q++) { const d = samples[p + q] - cen[c][q]; v[q] += d * d; } } if (!cnt) continue; comps.push({ w: cnt / pts.length, mu: cen[c], var: v.map(x => Math.max(30, x / cnt)) }); }
  for (const c of comps) { c.lc = Math.log(c.w) - 0.5 * (Math.log(c.var[0]) + Math.log(c.var[1]) + Math.log(c.var[2])); c.iv = c.var.map(x => 1 / x); }
  return comps;
}
function negLog(g, r, gg, b) { // -ln of the mixture density (up to a constant shared by both models)
  let best = -1e30; const t = new Array(g.length);
  for (let i = 0; i < g.length; i++) { const c = g[i], dr = r - c.mu[0], dg = gg - c.mu[1], db = b - c.mu[2]; const v = c.lc - 0.5 * (dr * dr * c.iv[0] + dg * dg * c.iv[1] + db * db * c.iv[2]); t[i] = v; if (v > best) best = v; }
  let s = 0; for (let i = 0; i < t.length; i++) s += Math.exp(t[i] - best); return -(best + Math.log(s));
}

// ---------- max flow (Dinic), arcs in typed arrays ----------
function maxflowSide(N, S, T, arcs) { // arcs: { from, to, cap } -> Uint8Array: 1 for nodes still reachable from S (the object side)
  const M = arcs.n * 2, head = new Int32Array(N + 2).fill(-1), nxt = new Int32Array(M), to = new Int32Array(M), cap = new Float32Array(M);
  for (let i = 0; i < arcs.n; i++) { const u = arcs.from[i], v = arcs.to[i]; to[2 * i] = v; cap[2 * i] = arcs.cap[i]; nxt[2 * i] = head[u]; head[u] = 2 * i; to[2 * i + 1] = u; cap[2 * i + 1] = arcs.rcap[i]; nxt[2 * i + 1] = head[v]; head[v] = 2 * i + 1; }
  const level = new Int32Array(N + 2), cur = new Int32Array(N + 2), queue = new Int32Array(N + 2), stackE = new Int32Array(N + 2), stackN = new Int32Array(N + 2);
  const bfs = () => { level.fill(-1); level[S] = 0; let qh = 0, qt = 0; queue[qt++] = S; while (qh < qt) { const u = queue[qh++]; for (let e = head[u]; e !== -1; e = nxt[e]) if (cap[e] > 1e-6 && level[to[e]] < 0) { level[to[e]] = level[u] + 1; queue[qt++] = to[e]; } } return level[T] >= 0; };
  while (bfs()) {
    for (let i = 0; i < N + 2; i++) cur[i] = head[i];
    for (;;) { // find augmenting paths in the level graph without recursion
      let sp = 0; stackN[0] = S; let found = false;
      while (sp >= 0) {
        const u = stackN[sp]; if (u === T) { found = true; break; }
        let advanced = false;
        for (; cur[u] !== -1; cur[u] = nxt[cur[u]]) { const e = cur[u], v = to[e]; if (cap[e] > 1e-6 && level[v] === level[u] + 1) { stackE[sp] = e; stackN[++sp] = v; advanced = true; break; } }
        if (!advanced) { level[u] = -1; sp--; if (sp >= 0) cur[stackN[sp]] = nxt[cur[stackN[sp]]]; }
      }
      if (!found) break;
      let f = INF; for (let i = 0; i < sp; i++) f = Math.min(f, cap[stackE[i]]);
      for (let i = 0; i < sp; i++) { cap[stackE[i]] -= f; cap[stackE[i] ^ 1] += f; }
    }
  }
  const side = new Uint8Array(N + 2); let qh = 0, qt = 0; queue[qt++] = S; side[S] = 1;
  while (qh < qt) { const u = queue[qh++]; for (let e = head[u]; e !== -1; e = nxt[e]) if (cap[e] > 1e-6 && !side[to[e]]) { side[to[e]] = 1; queue[qt++] = to[e]; } }
  return side;
}

// ---------- the cut-out ----------
// rgba: Uint8ClampedArray (W*H*4). hints: { box?: {x0,y0,x1,y1}, fg?: [[x,y,r]...], bg?: [[x,y,r]...], radius?: number } in picture pixels.
// Returns { alpha: Uint8ClampedArray(W*H), covered: fraction of the picture kept }.
function segment(rgba, W, H, hints, opts) {
  opts = opts || {}; hints = hints || {}; const sc = Math.min(1, MAXD / Math.max(W, H)), w = Math.max(8, Math.round(W * sc)), h = Math.max(8, Math.round(H * sc)), N = w * h, fx = W / w, fy = H / h;
  // a smaller copy (average of the pixels each small pixel covers); see-through pixels count as the colour they would show on white
  const R = new Float32Array(N), G = new Float32Array(N), B = new Float32Array(N);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let r = 0, g = 0, b = 0, c = 0; const x0 = Math.floor(x * fx), x1 = Math.max(x0 + 1, Math.floor((x + 1) * fx)), y0 = Math.floor(y * fy), y1 = Math.max(y0 + 1, Math.floor((y + 1) * fy));
    for (let yy = y0; yy < y1 && yy < H; yy++) for (let xx = x0; xx < x1 && xx < W; xx++) { const p = (yy * W + xx) * 4, a = rgba[p + 3] / 255; r += rgba[p] * a + 255 * (1 - a); g += rgba[p + 1] * a + 255 * (1 - a); b += rgba[p + 2] * a + 255 * (1 - a); c++; }
    const i = y * w + x; R[i] = r / c; G[i] = g / c; B[i] = b / c; }
  // what is certain: 1 = object, 2 = background, 0 = to be worked out
  const sure = new Uint8Array(N), disc = (cx, cy, rad, v) => { const X = cx / fx, Y = cy / fy, r = Math.max(1.5, rad / Math.max(fx, fy)); for (let y = Math.max(0, Math.floor(Y - r)); y <= Math.min(h - 1, Math.ceil(Y + r)); y++) for (let x = Math.max(0, Math.floor(X - r)); x <= Math.min(w - 1, Math.ceil(X + r)); x++) if ((x - X) ** 2 + (y - Y) ** 2 <= r * r) sure[y * w + x] = v; };
  const box = hints.box ? { x0: hints.box.x0 / fx, y0: hints.box.y0 / fy, x1: hints.box.x1 / fx, y1: hints.box.y1 / fy } : null;
  const probFG = new Uint8Array(N); // the starting guess for the object's colours
  if (box) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const inb = x >= box.x0 && x <= box.x1 && y >= box.y0 && y <= box.y1; if (!inb) sure[y * w + x] = 2; else probFG[y * w + x] = 1; }
    if (!(hints.fg && hints.fg.length)) { const cx = (hints.box.x0 + hints.box.x1) / 2, cy = (hints.box.y0 + hints.box.y1) / 2; disc(cx, cy, Math.min(hints.box.x1 - hints.box.x0, hints.box.y1 - hints.box.y0) * 0.08, 1); } }
  else { const ring = Math.max(2, Math.round(Math.min(w, h) * 0.03)); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x < ring || y < ring || x >= w - ring || y >= h - ring) sure[y * w + x] = 2; }
  for (const f of hints.fg || []) disc(f[0], f[1], f[2], 1);
  if (!box && !(hints.fg && hints.fg.length)) { const m = Math.min(W, H); disc(W / 2, H / 2, m * 0.05, 1); }
  for (const f of hints.bg || []) disc(f[0], f[1], f[2], 2);
  // a click with no box: the object is the colour under the click (and what is like it); the starting guess is a disc of that size
  // only the first point is the click; later ones are brush strokes
  if (!box) { const rad = (hints.radius || Math.min(W, H) * 0.12) / Math.max(fx, fy); const cs = hints.fg && hints.fg.length ? hints.fg.slice(0, 1) : [[W / 2, H / 2]]; for (const c of cs) { const X = c[0] / fx, Y = c[1] / fy; for (let y = Math.max(0, Math.floor(Y - rad)); y <= Math.min(h - 1, Math.ceil(Y + rad)); y++) for (let x = Math.max(0, Math.floor(X - rad)); x <= Math.min(w - 1, Math.ceil(X + rad)); x++) if ((x - X) ** 2 + (y - Y) ** 2 <= rad * rad) probFG[y * w + x] = 1; } }
  for (let i = 0; i < N; i++) if (sure[i] === 1) probFG[i] = 1; else if (sure[i] === 2) probFG[i] = 0;
  // edge weights: neighbours that look alike are expensive to separate
  let sumd = 0, cnt = 0; const nb = [[1, 0], [0, 1], [1, 1], [-1, 1]];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (const [dx, dy] of nb) { const x2 = x + dx, y2 = y + dy; if (x2 < 0 || y2 < 0 || x2 >= w || y2 >= h) continue; const i = y * w + x, j = y2 * w + x2; sumd += (R[i] - R[j]) ** 2 + (G[i] - G[j]) ** 2 + (B[i] - B[j]) ** 2; cnt++; }
  const beta = 1 / (2 * (sumd / Math.max(1, cnt)) + 1e-6), gamma = opts.smooth == null ? 40 : opts.smooth;
  const pairs = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (const [dx, dy] of nb) { const x2 = x + dx, y2 = y + dy; if (x2 < 0 || y2 < 0 || x2 >= w || y2 >= h) continue; const i = y * w + x, j = y2 * w + x2, d = (R[i] - R[j]) ** 2 + (G[i] - G[j]) ** 2 + (B[i] - B[j]) ** 2; pairs.push(i, j, gamma * Math.exp(-beta * d) / (dx && dy ? 1.4142 : 1)); }
  const nP = pairs.length / 3; let label = probFG.slice(); let side = null;
  const total = (opts.iterations || 4) + (box ? 0 : 2); let widened = false;
  for (let it = 0; it < total; it++) {
    // a click only knows the colours under the target circle, so after the first rounds the object's rim (an outline, a thin dark line) is brought into its colour model too
    if (!box && !widened && it === (opts.iterations || 4) - 1) { widened = true; const grow = Math.max(2, Math.round(Math.min(w, h) * 0.025)), g2 = label.slice(); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (!label[y * w + x]) continue; for (let dy = -grow; dy <= grow; dy++) for (let dx = -grow; dx <= grow; dx++) { const x2 = x + dx, y2 = y + dy; if (x2 >= 0 && y2 >= 0 && x2 < w && y2 < h && dx * dx + dy * dy <= grow * grow && sure[y2 * w + x2] !== 2) g2[y2 * w + x2] = 1; } } label = g2; }
    const fgS = [], bgS = []; for (let i = 0; i < N; i++) (label[i] ? fgS : bgS).push(R[i], G[i], B[i]);
    const gf = fitGMM(new Float32Array(fgS)), gb = fitGMM(new Float32Array(bgS)); if (!gf || !gb) break;
    const S = N, T = N + 1, arcs = { n: nP + N, from: new Int32Array(nP + N), to: new Int32Array(nP + N), cap: new Float32Array(nP + N), rcap: new Float32Array(nP + N) };
    for (let k = 0; k < nP; k++) { arcs.from[k] = pairs[k * 3]; arcs.to[k] = pairs[k * 3 + 1]; arcs.cap[k] = arcs.rcap[k] = pairs[k * 3 + 2]; }
    const dF = new Float32Array(N), dB = new Float32Array(N); for (let i = 0; i < N; i++) { dF[i] = negLog(gf, R[i], G[i], B[i]); dB[i] = negLog(gb, R[i], G[i], B[i]); }
    for (let i = 0; i < N; i++) { const a = nP + i; arcs.from[a] = S; arcs.to[a] = i; arcs.rcap[a] = 0; // one arc per pixel: from the source (object) with the cost of calling it background, or into the sink with the cost of calling it object
      if (sure[i] === 1) arcs.cap[a] = INF; else if (sure[i] === 2) { arcs.from[a] = i; arcs.to[a] = T; arcs.cap[a] = INF; } else { const diff = dB[i] - dF[i]; if (diff >= 0) arcs.cap[a] = diff; else { arcs.from[a] = i; arcs.to[a] = T; arcs.cap[a] = -diff; } } }
    side = maxflowSide(N, S, T, arcs); let changed = 0; for (let i = 0; i < N; i++) { const v = side[i] ? 1 : 0; if (v !== label[i]) changed++; label[i] = v; }
    if (changed < N * 0.002 && (box || widened)) break;
  }
  // keep only the part of the object that is joined to what you pointed at (specks elsewhere that look like it are dropped)
  if (opts.connected !== false) { const seen = new Uint8Array(N), q = new Int32Array(N); let qh = 0, qt = 0; for (let i = 0; i < N; i++) if (sure[i] === 1 && label[i]) { seen[i] = 1; q[qt++] = i; }
    if (!qt) for (let i = 0; i < N; i++) if (label[i]) { seen[i] = 1; q[qt++] = i; break; }
    while (qh < qt) { const i = q[qh++], x = i % w, y = (i - x) / w; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x2 = x + dx, y2 = y + dy; if (x2 < 0 || y2 < 0 || x2 >= w || y2 >= h) continue; const j = y2 * w + x2; if (label[j] && !seen[j]) { seen[j] = 1; q[qt++] = j; } } }
    for (let i = 0; i < N; i++) label[i] = seen[i]; }
  // fill small holes inside the object (a gap in the hair, a hole the cut did not mean to make): background pieces that do not touch the picture's edge and are small
  if (opts.fillHoles !== false) { const seen = new Uint8Array(N), q = new Int32Array(N); const maxHole = Math.max(30, N * 0.004);
    for (let s = 0; s < N; s++) { if (label[s] || seen[s]) continue; let qh = 0, qt = 0, edge = false; q[qt++] = s; seen[s] = 1; while (qh < qt) { const i = q[qh++], x = i % w, y = (i - x) / w; if (x === 0 || y === 0 || x === w - 1 || y === h - 1) edge = true;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x2 = x + dx, y2 = y + dy; if (x2 < 0 || y2 < 0 || x2 >= w || y2 >= h) continue; const j = y2 * w + x2; if (!label[j] && !seen[j]) { seen[j] = 1; q[qt++] = j; } } }
      if (!edge && qt <= maxHole && !hints.bg) for (let k = 0; k < qt; k++) label[q[k]] = 1; } }
  // up to the full size: smooth the small mask, then sharpen the edge with the picture's own colours
  const soft = new Float32Array(N); for (let i = 0; i < N; i++) soft[i] = label[i];
  const alpha = new Uint8ClampedArray(W * H); let kept = 0;
  for (let y = 0; y < H; y++) { const gy = Math.min(h - 1.001, Math.max(0, (y + 0.5) / fy - 0.5)), y0 = Math.floor(gy), ty = gy - y0;
    for (let x = 0; x < W; x++) { const gx = Math.min(w - 1.001, Math.max(0, (x + 0.5) / fx - 0.5)), x0 = Math.floor(gx), tx = gx - x0, i = y0 * w + x0;
      const m = soft[i] * (1 - tx) * (1 - ty) + soft[i + 1] * tx * (1 - ty) + soft[i + w] * (1 - tx) * ty + soft[i + w + 1] * tx * ty; const a = m <= 0.02 ? 0 : m >= 0.98 ? 255 : Math.round(255 * (m * m * (3 - 2 * m))); alpha[y * W + x] = a; if (a > 127) kept++; } }
  return { alpha, covered: kept / (W * H), small: { w, h, label } };
}
const api = { segment, fitGMM, negLog };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SMA_PINCUT = api;
})(typeof window !== 'undefined' ? window : globalThis);
