// A small 3D toolkit for the CAD and House modes: shapes, a WebGL viewer with orbit controls and picking, and solid modelling
// (union, subtract, intersect) on triangle meshes. Z is up everywhere (like 3D printing and building plans), units are whatever
// the caller uses (millimetres in CAD, centimetres in House). Original code for this project; it needs no outside library.
(() => {
'use strict';
const D2R = Math.PI / 180, EPS = 1e-5;
// ---------- vectors and 4x4 matrices (column-major, like WebGL) ----------
const v3 = { sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len: a => Math.hypot(a[0], a[1], a[2]), norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t] };
const m4 = {
  id: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
  // translate, then rotate (degrees, X then Y then Z), then scale: the order a modeller expects
  trs(t, r, s) { const [a, b, c] = [r[0] * D2R, r[1] * D2R, r[2] * D2R], ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
    const R = [cb * cc, cb * sc, -sb, sa * sb * cc - ca * sc, sa * sb * sc + ca * cc, sa * cb, ca * sb * cc + sa * sc, ca * sb * sc - sa * cc, ca * cb];
    return new Float32Array([R[0] * s[0], R[1] * s[0], R[2] * s[0], 0, R[3] * s[1], R[4] * s[1], R[5] * s[1], 0, R[6] * s[2], R[7] * s[2], R[8] * s[2], 0, t[0], t[1], t[2], 1]); },
  persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); },
  look(e, c, up) { const z = v3.norm(v3.sub(e, c)), x = v3.norm(v3.cross(up, z)), y = v3.cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -v3.dot(x, e), -v3.dot(y, e), -v3.dot(z, e), 1]); },
  point(m, p) { return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]]; },
  dir(m, p) { return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]]; },
  inv(m) { const a = Array.from(m), o = new Array(16); const [a00, a01, a02, a03, a10, a11, a12, a13, a20, a21, a22, a23, a30, a31, a32, a33] = a;
    const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12, b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
    let d = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06; if (!d) return m4.id(); d = 1 / d;
    o[0] = (a11 * b11 - a12 * b10 + a13 * b09) * d; o[1] = (a02 * b10 - a01 * b11 - a03 * b09) * d; o[2] = (a31 * b05 - a32 * b04 + a33 * b03) * d; o[3] = (a22 * b04 - a21 * b05 - a23 * b03) * d;
    o[4] = (a12 * b08 - a10 * b11 - a13 * b07) * d; o[5] = (a00 * b11 - a02 * b08 + a03 * b07) * d; o[6] = (a32 * b02 - a30 * b05 - a33 * b01) * d; o[7] = (a20 * b05 - a22 * b02 + a23 * b01) * d;
    o[8] = (a10 * b10 - a11 * b08 + a13 * b06) * d; o[9] = (a01 * b08 - a00 * b10 - a03 * b06) * d; o[10] = (a30 * b04 - a31 * b02 + a33 * b00) * d; o[11] = (a21 * b02 - a20 * b04 - a23 * b00) * d;
    o[12] = (a11 * b07 - a10 * b09 - a12 * b06) * d; o[13] = (a00 * b09 - a01 * b07 + a02 * b06) * d; o[14] = (a31 * b01 - a30 * b03 - a32 * b00) * d; o[15] = (a20 * b03 - a21 * b01 + a22 * b00) * d; return new Float32Array(o); },
};
// ---------- meshes: flat arrays of triangles, { pos: Float32Array (x,y,z per corner, 3 corners per triangle) } ----------
const tri = (out, a, b, c) => out.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
const mesh = arr => ({ pos: arr instanceof Float32Array ? arr : new Float32Array(arr) });
function box(w = 1, d = 1, h = 1) { // centred on the origin
  const x = w / 2, y = d / 2, zl = -h / 2, zh = h / 2, o = [], P = (i, j, k) => [i ? x : -x, j ? y : -y, k ? zh : zl];
  const q = (a, b, c, e) => { tri(o, a, b, c); tri(o, a, c, e); };
  q(P(0, 0, 0), P(0, 1, 0), P(1, 1, 0), P(1, 0, 0)); q(P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1)); q(P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1)); q(P(1, 0, 0), P(1, 1, 0), P(1, 1, 1), P(1, 0, 1)); q(P(1, 1, 0), P(0, 1, 0), P(0, 1, 1), P(1, 1, 1)); q(P(0, 1, 0), P(0, 0, 0), P(0, 0, 1), P(0, 1, 1)); return mesh(o); }
function cylinder(rb = 0.5, rt = 0.5, h = 1, seg = 32) { // z from -h/2 to h/2; rt = 0 makes a cone
  const o = [], zl = -h / 2, zh = h / 2, pt = (r, a, z) => [Math.cos(a) * r, Math.sin(a) * r, z];
  for (let i = 0; i < seg; i++) { const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
    if (rt > 1e-9) { tri(o, pt(rb, a0, zl), pt(rb, a1, zl), pt(rt, a1, zh)); tri(o, pt(rb, a0, zl), pt(rt, a1, zh), pt(rt, a0, zh)); tri(o, [0, 0, zh], pt(rt, a0, zh), pt(rt, a1, zh)); } else tri(o, pt(rb, a0, zl), pt(rb, a1, zl), [0, 0, zh]);
    if (rb > 1e-9) tri(o, [0, 0, zl], pt(rb, a1, zl), pt(rb, a0, zl)); }
  return mesh(o); }
function sphere(r = 0.5, seg = 28, rings = 16) { const o = [], P = (i, j) => { const th = j / rings * Math.PI, ph = i / seg * Math.PI * 2; return [r * Math.sin(th) * Math.cos(ph), r * Math.sin(th) * Math.sin(ph), r * Math.cos(th)]; };
  for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), e = P(i, j + 1); if (j === 0) tri(o, a, e, c); else if (j === rings - 1) tri(o, a, e, b); else { tri(o, a, e, b); tri(o, b, e, c); } }
  return mesh(o); }
function torus(R = 0.35, r = 0.15, segU = 32, segV = 14) { const o = [], P = (i, j) => { const u = i / segU * Math.PI * 2, v = j / segV * Math.PI * 2; return [(R + r * Math.cos(v)) * Math.cos(u), (R + r * Math.cos(v)) * Math.sin(u), r * Math.sin(v)]; };
  for (let i = 0; i < segU; i++) for (let j = 0; j < segV; j++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), e = P(i, j + 1); tri(o, a, b, c); tri(o, a, c, e); } return mesh(o); }
function wedge(w = 1, d = 1, h = 1) { const x = w / 2, y = d / 2, z = h / 2, o = [], A = [-x, -y, -z], B = [x, -y, -z], C = [x, y, -z], E = [-x, y, -z], F = [-x, -y, z], G = [x, -y, z]; // a ramp: the roof slopes down toward +y
  tri(o, A, E, C); tri(o, A, C, B); tri(o, A, B, G); tri(o, A, G, F); tri(o, B, C, G); tri(o, A, F, E); tri(o, E, F, G); tri(o, E, G, C); return mesh(o); }
function pyramid(w = 1, d = 1, h = 1, sides = 4) { const o = [], top = [0, 0, h / 2], k = sides === 4 ? Math.SQRT2 / 2 : 0.5, P = i => [Math.cos(i / sides * Math.PI * 2 + Math.PI / sides) * w * k * (sides === 4 ? 1 : 1) , Math.sin(i / sides * Math.PI * 2 + Math.PI / sides) * d * k, -h / 2];
  for (let i = 0; i < sides; i++) { tri(o, P(i), P(i + 1), top); tri(o, [0, 0, -h / 2], P(i + 1), P(i)); } return mesh(o); }
const transform = (m, mat) => { const p = m.pos, o = new Float32Array(p.length); for (let i = 0; i < p.length; i += 3) { const q = m4.point(mat, [p[i], p[i + 1], p[i + 2]]); o[i] = q[0]; o[i + 1] = q[1]; o[i + 2] = q[2]; } return { pos: o }; };
const merge = list => { let n = 0; list.forEach(m => { n += m.pos.length; }); const o = new Float32Array(n); let at = 0; list.forEach(m => { o.set(m.pos, at); at += m.pos.length; }); return { pos: o }; };
function bounds(m) { const p = m.pos, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) { if (p[i + k] < lo[k]) lo[k] = p[i + k]; if (p[i + k] > hi[k]) hi[k] = p[i + k]; } return { lo, hi }; }
function volume(m) { const p = m.pos; let v = 0; for (let i = 0; i < p.length; i += 9) { const a = [p[i], p[i + 1], p[i + 2]], b = [p[i + 3], p[i + 4], p[i + 5]], c = [p[i + 6], p[i + 7], p[i + 8]]; v += v3.dot(a, v3.cross(b, c)) / 6; } return Math.abs(v); }
// a flat polygon (list of [x, y]) turned into triangles at height z (ear clipping; works for concave shapes too)
function polygon(pts, z = 0, up = true) {
  const n = pts.length; if (n < 3) return { pos: new Float32Array(0) }; let area = 0; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
  const idx = pts.map((_, i) => i); if (area < 0) idx.reverse(); const o = [], P = i => [pts[i][0], pts[i][1], z]; let guard = 0;
  const inside = (p, a, b, c) => { const d1 = (p[0] - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (p[1] - b[1]), d2 = (p[0] - c[0]) * (b[1] - c[1]) - (b[0] - c[0]) * (p[1] - c[1]), d3 = (p[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (p[1] - a[1]); return !(((d1 < 0) || (d2 < 0) || (d3 < 0)) && ((d1 > 0) || (d2 > 0) || (d3 > 0))); };
  while (idx.length > 3 && guard++ < 5000) { let cut = false; for (let k = 0; k < idx.length; k++) { const ia = idx[(k + idx.length - 1) % idx.length], ib = idx[k], ic = idx[(k + 1) % idx.length], a = pts[ia], b = pts[ib], c = pts[ic];
      if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) <= 1e-9) continue; let ok = true; for (const j of idx) { if (j === ia || j === ib || j === ic) continue; if (inside(pts[j], a, b, c)) { ok = false; break; } }
      if (!ok) continue; if (up) tri(o, P(ia), P(ib), P(ic)); else tri(o, P(ia), P(ic), P(ib)); idx.splice(k, 1); cut = true; break; }
    if (!cut) break; }
  if (idx.length === 3) { if (up) tri(o, P(idx[0]), P(idx[1]), P(idx[2])); else tri(o, P(idx[0]), P(idx[2]), P(idx[1])); } return mesh(o); }

// ---------- solid modelling: BSP trees on convex polygons (union, subtract, intersect) ----------
class Plane { constructor(n, w) { this.n = n; this.w = w; } static fromPoints(a, b, c) { const n = v3.norm(v3.cross(v3.sub(b, a), v3.sub(c, a))); return new Plane(n, v3.dot(n, a)); }
  flip() { this.n = v3.mul(this.n, -1); this.w = -this.w; }
  split(poly, cf, cb, f, b) { let type = 0; const types = []; for (const v of poly.v) { const t = v3.dot(this.n, v) - this.w, ty = t < -EPS ? 2 : t > EPS ? 1 : 0; type |= ty; types.push(ty); }
    if (type === 0) (v3.dot(this.n, poly.plane.n) > 0 ? cf : cb).push(poly); else if (type === 1) f.push(poly); else if (type === 2) b.push(poly);
    else { const fv = [], bv = []; for (let i = 0; i < poly.v.length; i++) { const j = (i + 1) % poly.v.length, ti = types[i], tj = types[j], vi = poly.v[i], vj = poly.v[j]; if (ti !== 2) fv.push(vi); if (ti !== 1) bv.push(vi);
        if ((ti | tj) === 3) { const t = (this.w - v3.dot(this.n, vi)) / v3.dot(this.n, v3.sub(vj, vi)), x = v3.lerp(vi, vj, t); fv.push(x); bv.push(x); } }
      const cp = () => new Plane(poly.plane.n.slice(), poly.plane.w); if (fv.length >= 3) f.push(new Poly(fv, cp())); if (bv.length >= 3) b.push(new Poly(bv, cp())); } } } // each piece gets its own copy of the plane (flipping one must not flip the others)
class Poly { constructor(v, plane) { this.v = v; this.plane = plane || Plane.fromPoints(v[0], v[1], v[2]); } flip() { this.v.reverse(); this.plane.flip(); } clone() { return new Poly(this.v.map(x => x.slice()), new Plane(this.plane.n.slice(), this.plane.w)); } }
class Node { constructor(polys) { this.plane = null; this.front = null; this.back = null; this.polys = []; if (polys) this.build(polys); }
  clone() { const n = new Node(); n.plane = this.plane && new Plane(this.plane.n.slice(), this.plane.w); n.front = this.front && this.front.clone(); n.back = this.back && this.back.clone(); n.polys = this.polys.map(p => p.clone()); return n; }
  invert() { for (const p of this.polys) p.flip(); if (this.plane) this.plane.flip(); if (this.front) this.front.invert(); if (this.back) this.back.invert(); const t = this.front; this.front = this.back; this.back = t; }
  clip(polys) { if (!this.plane) return polys.slice(); let f = [], b = []; for (const p of polys) this.plane.split(p, f, b, f, b); if (this.front) f = this.front.clip(f); b = this.back ? this.back.clip(b) : []; return f.concat(b); }
  clipTo(bsp) { this.polys = bsp.clip(this.polys); if (this.front) this.front.clipTo(bsp); if (this.back) this.back.clipTo(bsp); }
  all() { let r = this.polys.slice(); if (this.front) r = r.concat(this.front.all()); if (this.back) r = r.concat(this.back.all()); return r; }
  build(polys) { if (!polys.length) return; if (!this.plane) this.plane = new Plane(polys[0].plane.n.slice(), polys[0].plane.w); const f = [], b = []; for (const p of polys) this.plane.split(p, this.polys, this.polys, f, b); if (f.length) { if (!this.front) this.front = new Node(); this.front.build(f); } if (b.length) { if (!this.back) this.back = new Node(); this.back.build(b); } } }
function toPolys(m) { const p = m.pos, out = []; for (let i = 0; i < p.length; i += 9) { const a = [p[i], p[i + 1], p[i + 2]], b = [p[i + 3], p[i + 4], p[i + 5]], c = [p[i + 6], p[i + 7], p[i + 8]]; if (v3.len(v3.cross(v3.sub(b, a), v3.sub(c, a))) < 1e-12) continue; out.push(new Poly([a, b, c])); } return out; }
function fromPolys(polys) { const o = []; for (const p of polys) for (let i = 2; i < p.v.length; i++) { const a = p.v[0], b = p.v[i - 1], c = p.v[i]; if (v3.len(v3.cross(v3.sub(b, a), v3.sub(c, a))) > 1e-10) tri(o, a, b, c); } return mesh(o); }
const csg = {
  union(a, b) { const A = new Node(toPolys(a)), B = new Node(toPolys(b)); A.clipTo(B); B.clipTo(A); B.invert(); B.clipTo(A); B.invert(); A.build(B.all()); return fromPolys(A.all()); },
  subtract(a, b) { const A = new Node(toPolys(a)), B = new Node(toPolys(b)); A.invert(); A.clipTo(B); B.clipTo(A); B.invert(); B.clipTo(A); B.invert(); A.build(B.all()); A.invert(); return fromPolys(A.all()); },
  intersect(a, b) { const A = new Node(toPolys(a)), B = new Node(toPolys(b)); A.invert(); B.clipTo(A); B.invert(); A.clipTo(B); B.clipTo(A); A.build(B.all()); A.invert(); return fromPolys(A.all()); },
};

// ---------- the viewer ----------
const VS = 'attribute vec3 p;attribute vec3 n;attribute vec2 uv;varying vec2 vuv;uniform mat4 mvp;uniform mat4 model;varying vec3 vn;varying vec3 wp;void main(){vuv=uv;vn=mat3(model)*n;wp=(model*vec4(p,1.0)).xyz;gl_Position=mvp*vec4(p,1.0);}';
const FS = 'precision mediump float;varying vec3 vn;varying vec3 wp;uniform vec3 col;uniform float alpha;uniform float tint;uniform vec3 sun;uniform float flat_;uniform sampler2D tx;uniform float useTex;varying vec2 vuv;void main(){vec4 t=vec4(col,1.0);if(useTex>0.5){t=texture2D(tx,vuv);if(t.a<0.5)discard;}vec3 N=normalize(vn);if(!gl_FrontFacing)N=-N;float d=max(dot(N,normalize(sun)),0.0);float h=0.5+0.5*N.z;float l=0.32+0.5*d+0.22*h;if(flat_>0.5)l=1.0;vec3 c=t.rgb*l;c=mix(c,vec3(1.0,0.78,0.2),tint);gl_FragColor=vec4(c,alpha);}';
const LVS = 'attribute vec3 p;uniform mat4 mvp;void main(){gl_Position=mvp*vec4(p,1.0);}', LFS = 'precision mediump float;uniform vec4 col;void main(){gl_FragColor=col;}';
function normals(pos) { const n = new Float32Array(pos.length); for (let i = 0; i < pos.length; i += 9) { const a = [pos[i], pos[i + 1], pos[i + 2]], b = [pos[i + 3], pos[i + 4], pos[i + 5]], c = [pos[i + 6], pos[i + 7], pos[i + 8]], f = v3.norm(v3.cross(v3.sub(b, a), v3.sub(c, a))); for (let k = 0; k < 3; k++) { n[i + k * 3] = f[0]; n[i + k * 3 + 1] = f[1]; n[i + k * 3 + 2] = f[2]; } } return n; }
function createView(canvas, opts = {}) {
  const gl = canvas.getContext('webgl', { antialias: true, preserveDrawingBuffer: true, alpha: false }); if (!gl) return null;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }, prog = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); return p; };
  const P = prog(VS, FS), L = prog(LVS, LFS), U = (p, n) => gl.getUniformLocation(p, n), buf = new WeakMap();
  const view = { objects: [], lines: [], bg: opts.bg || [0.11, 0.115, 0.14], cam: { yaw: -45, pitch: 30, dist: 400, target: [0, 0, 0], fov: 45 }, walk: null, onDraw: null, flat: false };
  const bufOf = o => { let b = buf.get(o.mesh); if (!b) { b = { p: gl.createBuffer(), n: gl.createBuffer(), uv: o.mesh.uv ? gl.createBuffer() : null, count: o.mesh.pos.length / 3 }; if (b.uv) { gl.bindBuffer(gl.ARRAY_BUFFER, b.uv); gl.bufferData(gl.ARRAY_BUFFER, o.mesh.uv, gl.STATIC_DRAW); } gl.bindBuffer(gl.ARRAY_BUFFER, b.p); gl.bufferData(gl.ARRAY_BUFFER, o.mesh.pos, gl.STATIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, b.n); gl.bufferData(gl.ARRAY_BUFFER, normals(o.mesh.pos), gl.STATIC_DRAW); buf.set(o.mesh, b); } return b; };
  // a picture on a mesh: o.tex is a canvas or image, o.mesh.uv gives 2 numbers per vertex (0,0 is the picture's top left)
  const texs = new WeakMap(), texOf = src => { let t = texs.get(src); if (!t) { t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); texs.set(src, t); } return t; };
  function eyeAndMatrices() { const c = view.cam, w = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height; let e, tgt;
    if (view.walk) { const wk = view.walk; e = wk.pos; tgt = [e[0] + Math.cos(wk.yaw * D2R) * Math.cos(wk.pitch * D2R), e[1] + Math.sin(wk.yaw * D2R) * Math.cos(wk.pitch * D2R), e[2] + Math.sin(wk.pitch * D2R)]; }
    else { const cy = Math.cos(c.pitch * D2R), dir = [Math.cos(c.yaw * D2R) * cy, Math.sin(c.yaw * D2R) * cy, Math.sin(c.pitch * D2R)]; e = v3.add(c.target, v3.mul(dir, c.dist)); tgt = c.target; }
    const near = view.walk ? 5 : Math.max(0.5, c.dist / 200), far = view.walk ? 20000 : c.dist * 60 + 5000, proj = m4.persp((view.walk ? 70 : c.fov) * D2R, w / h, near, far), vw = m4.look(e, tgt, [0, 0, 1]); return { e, proj, vw, vp: m4.mul(proj, vw), w, h }; }
  view.eye = () => eyeAndMatrices().e;
  view.resize = () => { const d = window.devicePixelRatio || 1, w = Math.max(10, Math.round(canvas.clientWidth * d)), h = Math.max(10, Math.round(canvas.clientHeight * d)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } };
  view.draw = () => {
    view.resize(); gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(...view.bg, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    const { vp } = eyeAndMatrices();
    // lines (grid, build plate, outlines): list of { pts: Float32Array xyz pairs, color: [r,g,b,a] }
    gl.useProgram(L); gl.uniformMatrix4fv(U(L, 'mvp'), false, vp); const lp = gl.getAttribLocation(L, 'p');
    for (const ln of view.lines) { if (ln.hidden) continue; if (!ln.buf) { ln.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ln.buf); gl.bufferData(gl.ARRAY_BUFFER, ln.pts, gl.STATIC_DRAW); } gl.bindBuffer(gl.ARRAY_BUFFER, ln.buf); gl.enableVertexAttribArray(lp); gl.vertexAttribPointer(lp, 3, gl.FLOAT, false, 0, 0); gl.uniform4fv(U(L, 'col'), ln.color); gl.drawArrays(ln.mode === 'tris' ? gl.TRIANGLES : gl.LINES, 0, ln.pts.length / 3); }
    gl.useProgram(P); gl.uniform3fv(U(P, 'sun'), [0.4, -0.5, 0.9]); gl.uniform1f(U(P, 'flat_'), view.flat ? 1 : 0); const pp = gl.getAttribLocation(P, 'p'), pn = gl.getAttribLocation(P, 'n'), pu = gl.getAttribLocation(P, 'uv'); gl.uniform1i(U(P, 'tx'), 0);
    const order = view.objects.filter(o => !o.hidden).sort((a, b) => (a.alpha < 1) - (b.alpha < 1));
    for (const o of order) { const b = bufOf(o), model = o.model || m4.id(); gl.uniformMatrix4fv(U(P, 'mvp'), false, m4.mul(vp, model)); gl.uniformMatrix4fv(U(P, 'model'), false, model); gl.uniform3fv(U(P, 'col'), o.color || [0.7, 0.7, 0.75]); gl.uniform1f(U(P, 'alpha'), o.alpha == null ? 1 : o.alpha); gl.uniform1f(U(P, 'tint'), o.tint || 0);
      if (o.alpha != null && o.alpha < 1) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); } else gl.disable(gl.BLEND);
      gl.bindBuffer(gl.ARRAY_BUFFER, b.p); gl.enableVertexAttribArray(pp); gl.vertexAttribPointer(pp, 3, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, b.n); gl.enableVertexAttribArray(pn); gl.vertexAttribPointer(pn, 3, gl.FLOAT, false, 0, 0); const useTex = !!(o.tex && b.uv && ((o.tex.naturalWidth || o.tex.width) > 0)); gl.uniform1f(U(P, 'useTex'), useTex ? 1 : 0); if (useTex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texOf(o.tex)); gl.bindBuffer(gl.ARRAY_BUFFER, b.uv); gl.enableVertexAttribArray(pu); gl.vertexAttribPointer(pu, 2, gl.FLOAT, false, 0, 0); } else gl.disableVertexAttribArray(pu);
      gl.drawArrays(gl.TRIANGLES, 0, b.count); }
    gl.disable(gl.BLEND); if (view.onDraw) view.onDraw();
  };
  // a ray through a pixel (css coordinates inside the canvas), for picking and for dragging on the ground
  view.ray = (cx, cy) => { const { e, proj, vw } = eyeAndMatrices(), w = canvas.clientWidth, h = canvas.clientHeight, x = cx / w * 2 - 1, y = 1 - cy / h * 2, ip = m4.inv(m4.mul(proj, vw)), far = m4.point(ip, [x, y, 1]), near = m4.point(ip, [x, y, -1]); const d = v3.norm(v3.sub(far, near)); return { o: view.walk ? e : near, d }; };
  const hitTri = (o, d, a, b, c) => { const e1 = v3.sub(b, a), e2 = v3.sub(c, a), pv = v3.cross(d, e2), det = v3.dot(e1, pv); if (Math.abs(det) < 1e-12) return -1; const inv = 1 / det, tv = v3.sub(o, a), u = v3.dot(tv, pv) * inv; if (u < 0 || u > 1) return -1; const qv = v3.cross(tv, e1), v = v3.dot(d, qv) * inv; if (v < 0 || u + v > 1) return -1; const t = v3.dot(e2, qv) * inv; return t > 0 ? t : -1; };
  view.pick = (cx, cy, filter) => { const r = view.ray(cx, cy); let best = null, bt = Infinity;
    for (const ob of view.objects) { if (ob.hidden || ob.nopick || (filter && !filter(ob))) continue; const mi = m4.inv(ob.model || m4.id()), o = m4.point(mi, r.o), d = v3.norm(m4.dir(mi, r.d)), p = ob.mesh.pos;
      for (let i = 0; i < p.length; i += 9) { const t = hitTri(o, d, [p[i], p[i + 1], p[i + 2]], [p[i + 3], p[i + 4], p[i + 5]], [p[i + 6], p[i + 7], p[i + 8]]); if (t > 0) { const wp = m4.point(ob.model || m4.id(), v3.add(o, v3.mul(d, t))), tw = v3.len(v3.sub(wp, r.o)); if (tw < bt) { bt = tw; best = { obj: ob, point: wp, dist: tw }; } } } }
    return best; };
  view.ground = (cx, cy, z = 0) => { const r = view.ray(cx, cy); if (Math.abs(r.d[2]) < 1e-6) return null; const t = (z - r.o[2]) / r.d[2]; return t > 0 ? v3.add(r.o, v3.mul(r.d, t)) : null; };
  // project a point to css pixels (for labels)
  view.project = p => { const { vp } = eyeAndMatrices(), x = vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12], y = vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13], w = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15]; if (w <= 0) return null; return [(x / w * 0.5 + 0.5) * canvas.clientWidth, (0.5 - y / w * 0.5) * canvas.clientHeight]; };
  view.fit = (lo, hi) => { const c = view.cam; c.target = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2]; const r = v3.len(v3.sub(hi, lo)) / 2; c.dist = Math.max(10, r / Math.sin(c.fov * D2R / 2) * 1.05); view.draw(); };
  view.setView = name => { const c = view.cam, v = { front: [-90, 0], back: [90, 0], right: [0, 0], left: [180, 0], top: [-90, 89.9], iso: [-45, 30] }[name]; if (v) { c.yaw = v[0]; c.pitch = v[1]; view.draw(); } };
  view.png = () => { view.draw(); return canvas.toDataURL('image/png'); };
  // orbit (left or right drag), pan (middle drag, or shift + drag), zoom (wheel); a caller can claim a press first with view.claim(ev) returning true
  let drag = null; view.claim = null;
  canvas.addEventListener('pointerdown', ev => { if (view.walk && ev.button === 0) { drag = { k: 'look', x: ev.clientX, y: ev.clientY }; canvas.setPointerCapture(ev.pointerId); return; } if (view.claim && view.claim(ev)) return; if (ev.button > 2) return; drag = { k: ev.button === 1 || ev.shiftKey ? 'pan' : 'orbit', x: ev.clientX, y: ev.clientY }; canvas.setPointerCapture(ev.pointerId); ev.preventDefault(); });
  canvas.addEventListener('pointermove', ev => { if (!drag) return; const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y; drag.x = ev.clientX; drag.y = ev.clientY; const c = view.cam;
    if (drag.k === 'look') { view.walk.yaw -= dx * 0.25; view.walk.pitch = Math.max(-80, Math.min(80, view.walk.pitch - dy * 0.25)); }
    else if (drag.k === 'orbit') { c.yaw -= dx * 0.4; c.pitch = Math.max(-89, Math.min(89.9, c.pitch + dy * 0.4)); }
    else { const k = c.dist * 0.0016, yr = c.yaw * D2R, right = [-Math.sin(yr), Math.cos(yr), 0], fwd = [-Math.cos(yr), -Math.sin(yr), 0]; c.target = v3.add(c.target, v3.add(v3.mul(right, -dx * k), v3.mul(fwd, dy * k))); }
    view.draw(); });
  const end = ev => { drag = null; try { canvas.releasePointerCapture(ev.pointerId); } catch (e) { /* released */ } }; canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('wheel', ev => { ev.preventDefault(); if (view.walk) return; view.cam.dist = Math.max(5, Math.min(view.cam.dist * (ev.deltaY < 0 ? 0.9 : 1 / 0.9), 100000)); view.draw(); }, { passive: false });
  canvas.addEventListener('contextmenu', ev => ev.preventDefault());
  return view;
}
// a flat grid of lines at z = 0 (size and step in the caller's units)
const gridLines = (w, d, step, color) => { const a = []; for (let x = -w / 2; x <= w / 2 + 1e-6; x += step) a.push(x, -d / 2, 0, x, d / 2, 0); for (let y = -d / 2; y <= d / 2 + 1e-6; y += step) a.push(-w / 2, y, 0, w / 2, y, 0); return { pts: new Float32Array(a), color: color || [0.3, 0.32, 0.4, 1] }; };
const rectLines = (w, d, h, color) => { const x = w / 2, y = d / 2, a = [], E = (p, q) => a.push(...p, ...q), c = (i, j, k) => [i ? x : -x, j ? y : -y, k ? h : 0]; for (const k of [0, 1]) { E(c(0, 0, k), c(1, 0, k)); E(c(1, 0, k), c(1, 1, k)); E(c(1, 1, k), c(0, 1, k)); E(c(0, 1, k), c(0, 0, k)); } for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) E(c(i, j, 0), c(i, j, 1)); return { pts: new Float32Array(a), color: color || [0.5, 0.55, 0.9, 0.9] }; };
window.SMA_3D = { v3, m4, mesh, box, cylinder, sphere, torus, wedge, pyramid, polygon, transform, merge, bounds, volume, csg, createView, gridLines, rectLines, tri };
})();
