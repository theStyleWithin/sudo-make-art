// A tiny ONNX reader and CPU runner, written for this project (no outside library). It reads the plain ONNX data format (protobuf: numbers and
// operator names, never code) and runs the handful of operators that small image models need. It only ever uses the CPU, never the graphics card.
// Used by Sudo Make House for the optional smart cut-out. Runs in a Worker (src/onnxworker.js) or in Node for tests.
(() => {
'use strict';
// ---------- protobuf ----------
function reader(b) { let i = 0; const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const r = { get pos() { return i; }, set pos(v) { i = v; }, eof: () => i >= b.length,
    varint() { let v = 0n, s = 0n, c; do { c = b[i++]; v |= BigInt(c & 0x7f) << s; s += 7n; } while (c & 0x80 && i < b.length); return v; },
    num() { return Number(r.varint()); },        // unsigned, fine below 2^53
    snum() { return Number(BigInt.asIntN(64, r.varint())); },
    f32() { const v = dv.getFloat32(i, true); i += 4; return v; },
    bytes() { const n = r.num(); const s = b.subarray(i, i + n); i += n; return s; },
    skip(w) { if (w === 0) r.varint(); else if (w === 1) i += 8; else if (w === 2) { const n = r.num(); i += n; } else if (w === 5) i += 4; else throw new Error('bad wire type'); } };
  return r; }
const str = u => new TextDecoder().decode(u);
function* fields(b) { const r = reader(b); while (!r.eof()) { const k = r.num(), f = Math.floor(k / 8), w = k & 7; yield { f, w, r }; } }
function packedInts(u) { const r = reader(u), out = []; while (!r.eof()) out.push(r.snum()); return out; }
function parseTensor(b) {
  const t = { name: '', d: [], type: 1, raw: null, fl: [], il: [] };
  for (const { f, w, r } of fields(b)) {
    if (f === 1) { if (w === 2) t.d.push(...packedInts(r.bytes())); else t.d.push(r.snum()); }
    else if (f === 2) t.type = r.num();
    else if (f === 4) { if (w === 2) { const u = r.bytes(), dv = new DataView(u.buffer, u.byteOffset, u.byteLength); for (let i = 0; i + 4 <= u.length; i += 4) t.fl.push(dv.getFloat32(i, true)); } else t.fl.push(r.f32()); }
    else if (f === 5 || f === 7) { if (w === 2) t.il.push(...packedInts(r.bytes())); else t.il.push(r.snum()); }
    else if (f === 8) t.name = str(r.bytes());
    else if (f === 9) t.raw = r.bytes();
    else r.skip(w);
  }
  const n = t.d.reduce((a, c) => a * c, 1); let a;
  if (t.type === 1) { a = new Float32Array(n); if (t.raw) { const dv = new DataView(t.raw.buffer, t.raw.byteOffset, t.raw.byteLength); for (let i = 0; i < n; i++) a[i] = dv.getFloat32(i * 4, true); } else a.set(t.fl); }
  else if (t.type === 7 || t.type === 6) { a = new Float64Array(n); if (t.raw) { const dv = new DataView(t.raw.buffer, t.raw.byteOffset, t.raw.byteLength), sz = t.type === 7 ? 8 : 4; for (let i = 0; i < n; i++) a[i] = t.type === 7 ? Number(dv.getBigInt64(i * 8, true)) : dv.getInt32(i * 4, true); } else a.set(t.il); }
  else throw new Error('Unsupported tensor type ' + t.type);
  return { d: t.d, a, name: t.name, int: t.type !== 1 };
}
function parseAttr(b) {
  const a = { name: '', f: undefined, i: undefined, s: undefined, t: undefined, floats: [], ints: [] };
  for (const { f, w, r } of fields(b)) {
    if (f === 1) a.name = str(r.bytes()); else if (f === 2) a.f = r.f32(); else if (f === 3) a.i = r.snum(); else if (f === 4) a.s = str(r.bytes()); else if (f === 5) a.t = parseTensor(r.bytes());
    else if (f === 7) { if (w === 2) { const u = r.bytes(), dv = new DataView(u.buffer, u.byteOffset, u.byteLength); for (let i = 0; i + 4 <= u.length; i += 4) a.floats.push(dv.getFloat32(i, true)); } else a.floats.push(r.f32()); }
    else if (f === 8) { if (w === 2) a.ints.push(...packedInts(r.bytes())); else a.ints.push(r.snum()); }
    else r.skip(w);
  }
  return a;
}
function parseModel(bytes) {
  const g = { nodes: [], init: new Map(), inputs: [], outputs: [] }; let graph = null;
  for (const { f, w, r } of fields(bytes)) { if (f === 7) graph = r.bytes(); else r.skip(w); }
  if (!graph) throw new Error('This is not an ONNX model file.');
  const vi = u => { for (const { f, w, r } of fields(u)) { if (f === 1) return str(r.bytes()); r.skip(w); } return ''; };
  for (const { f, w, r } of fields(graph)) {
    if (f === 1) { const n = { op: '', inputs: [], outputs: [], at: {} }; for (const x of fields(r.bytes())) { if (x.f === 1) n.inputs.push(str(x.r.bytes())); else if (x.f === 2) n.outputs.push(str(x.r.bytes())); else if (x.f === 4) n.op = str(x.r.bytes()); else if (x.f === 5) { const a = parseAttr(x.r.bytes()); n.at[a.name] = a; } else x.r.skip(x.w); } g.nodes.push(n); }
    else if (f === 5) { const t = parseTensor(r.bytes()); g.init.set(t.name, t); }
    else if (f === 11) g.inputs.push(vi(r.bytes())); else if (f === 12) g.outputs.push(vi(r.bytes())); else r.skip(w);
  }
  g.inputs = g.inputs.filter(n => !g.init.has(n)); return g;
}
// ---------- operators ----------
const prod = d => d.reduce((a, c) => a * c, 1), T = (d, a, int) => ({ d, a, int: !!int });
const attrI = (n, k, def) => n.at[k] && n.at[k].i !== undefined ? n.at[k].i : def, attrInts = (n, k, def) => n.at[k] && n.at[k].ints.length ? n.at[k].ints : def, attrS = (n, k, def) => n.at[k] && n.at[k].s !== undefined ? n.at[k].s : def;
function conv(x, w, b, n) {
  const [, C, H, W] = x.d, [OC, CG, KH, KW] = w.d, grp = attrI(n, 'group', 1), [sy, sx] = attrInts(n, 'strides', [1, 1]), [dy, dx] = attrInts(n, 'dilations', [1, 1]), pads = attrInts(n, 'pads', [0, 0, 0, 0]);
  const OH = Math.floor((H + pads[0] + pads[2] - dy * (KH - 1) - 1) / sy) + 1, OW = Math.floor((W + pads[1] + pads[3] - dx * (KW - 1) - 1) / sx) + 1, out = new Float32Array(OC * OH * OW), xa = x.a, wa = w.a, ocg = OC / grp;
  if (KH === 3 && KW === 3 && sx === 1 && sy === 1) { // the common 3x3 case: nine taps per pass over a row, which is what keeps this usable on a CPU
    const zero = new Float32Array(W), xl = Math.max(0, pads[1]), xr = Math.min(OW - 1, W - 1 - 2 * dx + pads[1]);
    for (let oc = 0; oc < OC; oc++) { const g = Math.floor(oc / ocg), ob = oc * OH * OW, bv = b ? b.a[oc] : 0;
      for (let oy = 0; oy < OH; oy++) { const orow = ob + oy * OW; if (bv) out.fill(bv, orow, orow + OW);
        for (let c = 0; c < CG; c++) { const ib = (g * CG + c) * H * W, wb = (oc * CG + c) * 9, w0 = wa[wb], w1 = wa[wb + 1], w2 = wa[wb + 2], w3 = wa[wb + 3], w4 = wa[wb + 4], w5 = wa[wb + 5], w6 = wa[wb + 6], w7 = wa[wb + 7], w8 = wa[wb + 8];
          const y0 = oy - pads[0], y1 = y0 + dy, y2 = y1 + dy, A0 = y0 >= 0 && y0 < H ? xa : zero, A1 = y1 >= 0 && y1 < H ? xa : zero, A2 = y2 >= 0 && y2 < H ? xa : zero, r0 = A0 === xa ? ib + y0 * W - pads[1] : -pads[1], r1 = A1 === xa ? ib + y1 * W - pads[1] : -pads[1], r2 = A2 === xa ? ib + y2 * W - pads[1] : -pads[1];
          for (let ox = xl; ox <= xr; ox++) { const q0 = r0 + ox, q1 = r1 + ox, q2 = r2 + ox; out[orow + ox] += w0 * A0[q0] + w1 * A0[q0 + dx] + w2 * A0[q0 + 2 * dx] + w3 * A1[q1] + w4 * A1[q1 + dx] + w5 * A1[q1 + 2 * dx] + w6 * A2[q2] + w7 * A2[q2 + dx] + w8 * A2[q2 + 2 * dx]; }
          const edge = ox => { let acc = 0; for (let ky = 0; ky < 3; ky++) { const iy = oy - pads[0] + ky * dy; if (iy < 0 || iy >= H) continue; for (let kx = 0; kx < 3; kx++) { const ix = ox - pads[1] + kx * dx; if (ix >= 0 && ix < W) acc += wa[wb + ky * 3 + kx] * xa[ib + iy * W + ix]; } } out[orow + ox] += acc; };
          for (let ox = 0; ox < xl && ox < OW; ox++) edge(ox); for (let ox = Math.max(xr + 1, xl); ox < OW; ox++) edge(ox); } } }
    return T([1, OC, OH, OW], out); }
  for (let oc = 0; oc < OC; oc++) { const g = Math.floor(oc / ocg), ob = oc * OH * OW; if (b) { const bv = b.a[oc]; if (bv) out.fill(bv, ob, ob + OH * OW); }
    for (let c = 0; c < CG; c++) { const ib = (g * CG + c) * H * W;
      for (let ky = 0; ky < KH; ky++) for (let kx = 0; kx < KW; kx++) { const wv = wa[((oc * CG + c) * KH + ky) * KW + kx]; if (wv === 0) continue;
        const off = kx * dx - pads[1], lo = Math.max(0, Math.ceil(-off / sx)), hi = Math.min(OW - 1, Math.floor((W - 1 - off) / sx)); if (hi < lo) continue;
        for (let oy = 0; oy < OH; oy++) { const iy = oy * sy - pads[0] + ky * dy; if (iy < 0 || iy >= H) continue; const orow = ob + oy * OW, irow = ib + iy * W + off;
          if (sx === 1) for (let ox = lo; ox <= hi; ox++) out[orow + ox] += wv * xa[irow + ox]; else for (let ox = lo; ox <= hi; ox++) out[orow + ox] += wv * xa[irow + ox * sx]; } } } }
  return T([1, OC, OH, OW], out);
}
function pool(x, n, avg) {
  const [, C, H, W] = x.d, [KH, KW] = attrInts(n, 'kernel_shape', [2, 2]), [sy, sx] = attrInts(n, 'strides', [1, 1]), pads = attrInts(n, 'pads', [0, 0, 0, 0]), ceil = attrI(n, 'ceil_mode', 0), cip = attrI(n, 'count_include_pad', 0);
  const od = (L, K, s, p0, p1) => { const v = (L + p0 + p1 - K) / s; return (ceil ? Math.ceil(v) : Math.floor(v)) + 1; }, OH = od(H, KH, sy, pads[0], pads[2]), OW = od(W, KW, sx, pads[1], pads[3]), out = new Float32Array(C * OH * OW);
  for (let c = 0; c < C; c++) for (let oy = 0; oy < OH; oy++) for (let ox = 0; ox < OW; ox++) { let m = avg ? 0 : -Infinity, cnt = 0;
    for (let ky = 0; ky < KH; ky++) { const iy = oy * sy - pads[0] + ky; if (iy < 0 || iy >= H) continue; for (let kx = 0; kx < KW; kx++) { const ix = ox * sx - pads[1] + kx; if (ix < 0 || ix >= W) continue; const v = x.a[(c * H + iy) * W + ix]; if (avg) m += v; else if (v > m) m = v; cnt++; } }
    out[(c * OH + oy) * OW + ox] = avg ? m / (cip ? KH * KW : cnt || 1) : m; }
  return T([1, C, OH, OW], out);
}
function resize(x, scales, sizes, n, legacyCtm) {
  const [N, C, H, W] = x.d, mode = attrS(n, 'mode', 'nearest'), ctm = attrS(n, 'coordinate_transformation_mode', legacyCtm || 'half_pixel'); let OH, OW;
  if (sizes && sizes.a.length) { OH = sizes.a[2]; OW = sizes.a[3]; } else { OH = Math.floor(H * scales.a[2]); OW = Math.floor(W * scales.a[3]); }
  const coord = (o, L, OL) => { const sc = OL / L; if (ctm === 'align_corners') return OL > 1 ? o * (L - 1) / (OL - 1) : 0; if (ctm === 'asymmetric') return o / sc; if (ctm === 'pytorch_half_pixel') return OL > 1 ? (o + 0.5) / sc - 0.5 : 0; return (o + 0.5) / sc - 0.5; };
  const out = new Float32Array(N * C * OH * OW), ys = [], xs = [];
  for (let o = 0; o < OH; o++) ys.push(coord(o, H, OH)); for (let o = 0; o < OW; o++) xs.push(coord(o, W, OW));
  for (let p = 0; p < N * C; p++) { const ib = p * H * W, ob = p * OH * OW;
    for (let oy = 0; oy < OH; oy++) for (let ox = 0; ox < OW; ox++) { let v;
      if (mode === 'nearest') { const iy = Math.min(H - 1, Math.max(0, Math.floor(ys[oy] + 0.5 - (ys[oy] % 1 === 0.5 ? 1 : 0)))), ix = Math.min(W - 1, Math.max(0, Math.floor(xs[ox] + 0.5 - (xs[ox] % 1 === 0.5 ? 1 : 0)))); v = x.a[ib + iy * W + ix]; }
      else { const fy = Math.min(H - 1, Math.max(0, ys[oy])), fx = Math.min(W - 1, Math.max(0, xs[ox])), y0 = Math.floor(fy), x0 = Math.floor(fx), y1 = Math.min(H - 1, y0 + 1), x1 = Math.min(W - 1, x0 + 1), ay = fy - y0, ax = fx - x0;
        v = (x.a[ib + y0 * W + x0] * (1 - ax) + x.a[ib + y0 * W + x1] * ax) * (1 - ay) + (x.a[ib + y1 * W + x0] * (1 - ax) + x.a[ib + y1 * W + x1] * ax) * ay; }
      out[ob + oy * OW + ox] = v; } }
  return T([N, C, OH, OW], out);
}
const strides = d => { const s = new Array(d.length); let a = 1; for (let i = d.length - 1; i >= 0; i--) { s[i] = a; a *= d[i]; } return s; };
function concat(ins, axis) {
  const d0 = ins[0].d, ax = axis < 0 ? axis + d0.length : axis, od = d0.slice(); od[ax] = ins.reduce((s, t) => s + t.d[ax], 0);
  const outer = prod(d0.slice(0, ax)), inner = prod(d0.slice(ax + 1)), out = new (ins[0].a.constructor)(prod(od)); let off = 0;
  for (let o = 0; o < outer; o++) { off = o * od[ax] * inner; for (const t of ins) { const len = t.d[ax] * inner; out.set(t.a.subarray(o * len, (o + 1) * len), off); off += len; } }
  return T(od, out, ins[0].int);
}
function slice(x, starts, ends, axes, steps) {
  const r = x.d.length, st = new Array(r).fill(0), en = x.d.slice(), sp = new Array(r).fill(1);
  starts.a.forEach((s, k) => { const ax = axes ? (axes.a[k] < 0 ? axes.a[k] + r : axes.a[k]) : k, L = x.d[ax], step = steps ? steps.a[k] : 1; let s0 = s < 0 ? s + L : s, e0 = ends.a[k]; e0 = e0 < 0 ? e0 + L : e0; st[ax] = Math.max(0, Math.min(L, s0)); en[ax] = Math.max(0, Math.min(L, e0)); sp[ax] = step; });
  const od = x.d.map((L, i) => Math.max(0, Math.ceil((en[i] - st[i]) / sp[i]))), out = new x.a.constructor(prod(od)), xs = strides(x.d), idx = new Array(r).fill(0); let o = 0;
  const total = prod(od); for (let n = 0; n < total; n++) { let p = 0; for (let i = 0; i < r; i++) p += (st[i] + idx[i] * sp[i]) * xs[i]; out[o++] = x.a[p]; for (let i = r - 1; i >= 0; i--) { if (++idx[i] < od[i]) break; idx[i] = 0; } }
  return T(od, out, x.int);
}
function binary(a, b, f) {
  if (a.a.length === b.a.length && a.d.length === b.d.length) { const o = new Float32Array(a.a.length); for (let i = 0; i < o.length; i++) o[i] = f(a.a[i], b.a[i]); return T(a.d, o, a.int); }
  const r = Math.max(a.d.length, b.d.length), pad = d => [...new Array(r - d.length).fill(1), ...d], ad = pad(a.d), bd = pad(b.d), od = ad.map((v, i) => Math.max(v, bd[i])), as = strides(ad), bs = strides(bd), out = new Float32Array(prod(od)), idx = new Array(r).fill(0);
  for (let n = 0; n < out.length; n++) { let pa = 0, pb = 0; for (let i = 0; i < r; i++) { pa += (ad[i] === 1 ? 0 : idx[i]) * as[i]; pb += (bd[i] === 1 ? 0 : idx[i]) * bs[i]; } out[n] = f(a.a[pa], b.a[pb]); for (let i = r - 1; i >= 0; i--) { if (++idx[i] < od[i]) break; idx[i] = 0; } }
  return T(od, out, a.int);
}
const OPS = {
  Conv: (n, i) => conv(i[0], i[1], i[2], n), Relu: (n, i) => { const o = new Float32Array(i[0].a.length), a = i[0].a; for (let k = 0; k < o.length; k++) o[k] = a[k] > 0 ? a[k] : 0; return T(i[0].d, o); },
  Sigmoid: (n, i) => { const o = new Float32Array(i[0].a.length), a = i[0].a; for (let k = 0; k < o.length; k++) o[k] = 1 / (1 + Math.exp(-a[k])); return T(i[0].d, o); },
  MaxPool: (n, i) => pool(i[0], n, false), AveragePool: (n, i) => pool(i[0], n, true), GlobalAveragePool: (n, i) => { const [, C, H, W] = i[0].d, o = new Float32Array(C); for (let c = 0; c < C; c++) { let s = 0; for (let k = 0; k < H * W; k++) s += i[0].a[c * H * W + k]; o[c] = s / (H * W); } return T([1, C, 1, 1], o); },
  Concat: (n, i) => concat(i, attrI(n, 'axis', 1)), Add: (n, i) => binary(i[0], i[1], (a, b) => a + b), Mul: (n, i) => binary(i[0], i[1], (a, b) => a * b),
  Sub: (n, i) => binary(i[0], i[1], (a, b) => a - b), Div: (n, i) => binary(i[0], i[1], (a, b) => a / b),
  Clip: (n, i) => { const lo = i[1] ? i[1].a[0] : (n.at.min && n.at.min.f !== undefined ? n.at.min.f : -Infinity), hi = i[2] ? i[2].a[0] : (n.at.max && n.at.max.f !== undefined ? n.at.max.f : Infinity), a = i[0].a, o = new Float32Array(a.length); for (let k = 0; k < o.length; k++) o[k] = a[k] < lo ? lo : a[k] > hi ? hi : a[k]; return T(i[0].d, o); },
  BatchNormalization: (n, i) => { const [x, sc, bi, mu, va] = i, eps = n.at.epsilon && n.at.epsilon.f !== undefined ? n.at.epsilon.f : 1e-5, C = x.d[1], HW = x.a.length / C / x.d[0], o = new Float32Array(x.a.length); for (let c = 0; c < C; c++) { const k = sc.a[c] / Math.sqrt(va.a[c] + eps), b0 = bi.a[c] - mu.a[c] * k; for (let q = c * HW; q < (c + 1) * HW; q++) o[q] = x.a[q] * k + b0; } return T(x.d, o); },
  Squeeze: (n, i) => { const axes = i[1] ? Array.from(i[1].a) : attrInts(n, 'axes', null), r = i[0].d.length, set = new Set(axes ? axes.map(a => a < 0 ? a + r : a) : []); return T(i[0].d.filter((v, k) => axes ? !set.has(k) : v !== 1), i[0].a, i[0].int); },
  Pad: (n, i) => { const x = i[0], pads = i[1] ? Array.from(i[1].a) : attrInts(n, 'pads', []), cv = i[2] ? i[2].a[0] : 0, mode = attrS(n, 'mode', 'constant'), r = x.d.length, od = x.d.map((v, k) => v + pads[k] + pads[k + r]), out = new Float32Array(prod(od)), xs = strides(x.d), idx = new Array(r).fill(0);
    const src = (k, v) => { const L = x.d[k]; let q = v - pads[k]; if (q >= 0 && q < L) return q; if (mode === 'constant') return -1; if (mode === 'edge') return q < 0 ? 0 : L - 1; if (L === 1) return 0; const P = 2 * (L - 1); q = ((q % P) + P) % P; return q < L ? q : P - q; };
    for (let t = 0; t < out.length; t++) { let p = 0, ok = true; for (let k = 0; k < r; k++) { const q = src(k, idx[k]); if (q < 0) { ok = false; break; } p += q * xs[k]; } out[t] = ok ? x.a[p] : cv; for (let k = r - 1; k >= 0; k--) { if (++idx[k] < od[k]) break; idx[k] = 0; } } return T(od, out); },
  Dropout: (n, i) => i[0], Identity: (n, i) => i[0], Constant: n => { const t = n.at.value && n.at.value.t; if (!t) throw new Error('Unsupported Constant'); return T(t.d, t.a, t.int); },
  Shape: (n, i) => T([i[0].d.length], Float64Array.from(i[0].d), true),
  Gather: (n, i) => { const x = i[0], idx = i[1], ax = attrI(n, 'axis', 0); if (ax !== 0) throw new Error('Gather: only axis 0'); const inner = prod(x.d.slice(1)), out = new x.a.constructor(idx.a.length * inner); idx.a.forEach((k, j) => { const kk = k < 0 ? k + x.d[0] : k; out.set(x.a.subarray(kk * inner, (kk + 1) * inner), j * inner); }); return T([...idx.d, ...x.d.slice(1)], out, x.int); },
  Unsqueeze: (n, i) => { const axes = i[1] ? Array.from(i[1].a) : attrInts(n, 'axes', []), d = i[0].d.slice(), r = d.length + axes.length; for (const a0 of axes.map(a => a < 0 ? a + r : a).sort((a, b) => a - b)) d.splice(a0, 0, 1); return T(d, i[0].a, i[0].int); },
  Slice: (n, i) => slice(i[0], i[1], i[2], i[3], i[4]),
  Cast: (n, i) => { const to = attrI(n, 'to', 1), a = i[0].a; if (to === 7 || to === 6) { const o = new Float64Array(a.length); for (let k = 0; k < o.length; k++) o[k] = Math.trunc(a[k]); return T(i[0].d, o, true); } const o = new Float32Array(a.length); o.set(a); return T(i[0].d, o); },
  Resize: (n, i) => i.length === 2 ? resize(i[0], i[1], null, n, 'asymmetric') : resize(i[0], i[2], i[3], n),
  Reshape: (n, i) => { const d = Array.from(i[1].a), src = i[0].d; let neg = -1; const nd = d.map((v, k) => v === 0 ? src[k] : v); nd.forEach((v, k) => { if (v === -1) neg = k; }); if (neg >= 0) nd[neg] = prod(src) / prod(nd.filter((_, k) => k !== neg)); return T(nd, i[0].a, i[0].int); },
  Flatten: (n, i) => { const ax = attrI(n, 'axis', 1); return T([prod(i[0].d.slice(0, ax)), prod(i[0].d.slice(ax))], i[0].a, i[0].int); },
  Softmax: (n, i) => { const x = i[0], L = x.d[x.d.length - 1], o = new Float32Array(x.a.length); for (let r = 0; r < x.a.length / L; r++) { let m = -Infinity; for (let k = 0; k < L; k++) m = Math.max(m, x.a[r * L + k]); let s = 0; for (let k = 0; k < L; k++) { o[r * L + k] = Math.exp(x.a[r * L + k] - m); s += o[r * L + k]; } for (let k = 0; k < L; k++) o[r * L + k] /= s; } return T(x.d, o); },
};
// load(bytes) -> { inputs, outputs, run(feeds, onProgress) } ; feeds: { name: { d: [..], a: Float32Array } }, returns { name: { d, a } }
function load(bytes) {
  const g = parseModel(bytes), unknown = [...new Set(g.nodes.filter(n => !OPS[n.op]).map(n => n.op))]; if (unknown.length) throw new Error('This model needs operators this tool does not have: ' + unknown.join(', '));
  const last = new Map(); g.nodes.forEach((n, k) => n.inputs.forEach(x => last.set(x, k)));
  return { inputs: g.inputs, outputs: g.outputs, ops: g.nodes.length,
    run(feeds, onProgress) {
      const env = new Map(g.init); for (const [k, v] of Object.entries(feeds)) env.set(k, v);
      g.nodes.forEach((n, k) => { const ins = n.inputs.map(x => x === '' ? undefined : env.get(x)); if (ins.some((v, j) => v === undefined && n.inputs[j] !== '')) throw new Error('Model graph is broken at ' + n.op);
        const out = OPS[n.op](n, ins); n.outputs.forEach(o => env.set(o, out));
        for (const x of n.inputs) if (x && last.get(x) === k && !g.init.has(x) && !g.outputs.includes(x) && !(x in feeds)) env.delete(x);
        if (onProgress && k % 8 === 0) onProgress((k + 1) / g.nodes.length); });
      const res = {}; for (const o of g.outputs) res[o] = env.get(o); return res; } };
}
const api = { load, parseModel };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else self.SMA_ONNX = api;
})();
