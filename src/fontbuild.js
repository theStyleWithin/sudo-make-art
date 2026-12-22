// Sudo Make Font, the engine: turns pictures of letters into a real TrueType (.ttf) font. Everything happens on this computer.
//   1. trace(): a picture (ink amounts 0..1) becomes closed outlines (marching squares on a lightly blurred copy, then simplified)
//   2. place(): each outline is sized and sat on the baseline the way that kind of letter sits in a font
//   3. buildTTF(): writes the font file itself (head, hhea, maxp, OS/2, hmtx, cmap, loca, glyf, name, post)
// Original code. No libraries.
(function (root) {
'use strict';

// ---------- 1. tracing ----------
function boxBlur(src, w, h, r) { // r pixels, two passes of a box blur (close to a gentle Gaussian)
  if (r < 1) return src;
  let a = src, b = new Float32Array(w * h);
  for (let pass = 0; pass < 2; pass++) {
    const k = 1 / (2 * r + 1);
    for (let y = 0; y < h; y++) { let s = 0; const o = y * w; for (let x = -r; x <= r; x++) s += a[o + Math.min(w - 1, Math.max(0, x))]; for (let x = 0; x < w; x++) { b[o + x] = s * k; s += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; } }
    const c = new Float32Array(w * h);
    for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += b[Math.min(h - 1, Math.max(0, y)) * w + x]; for (let y = 0; y < h; y++) { c[y * w + x] = s * k; s += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x]; } }
    a = c;
  }
  return a;
}
// outlines of everything at or above `level`. field: w*h numbers (pixel centres at whole numbers). Returns loops of [x, y] (y down), closed.
function marching(field, w, h, level) {
  const W = w + 2, H = h + 2, f = new Float32Array(W * H); // a border of zeros so every outline closes
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) f[(y + 1) * W + x + 1] = field[y * w + x];
  const segs = [], pt = new Map();
  const eh = (x, y) => 'h' + x + ',' + y, ev = (x, y) => 'v' + x + ',' + y;
  const at = (x, y) => f[y * W + x];
  const point = key => { // where on the edge the level is crossed
    let p = pt.get(key); if (p) return p;
    const t = key[0], [x, y] = key.slice(1).split(',').map(Number);
    if (t === 'h') { const a = at(x, y), b = at(x + 1, y); p = [x + (level - a) / (b - a), y]; } else { const a = at(x, y), b = at(x, y + 1); p = [x, y + (level - a) / (b - a)]; }
    pt.set(key, p); return p;
  };
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    const tl = at(x, y) >= level, tr = at(x + 1, y) >= level, br = at(x + 1, y + 1) >= level, bl = at(x, y + 1) >= level;
    const c = (tl ? 8 : 0) | (tr ? 4 : 0) | (br ? 2 : 0) | (bl ? 1 : 0); if (c === 0 || c === 15) continue;
    const T = eh(x, y), R = ev(x + 1, y), B = eh(x, y + 1), L = ev(x, y);
    const centre = (at(x, y) + at(x + 1, y) + at(x + 1, y + 1) + at(x, y + 1)) / 4 >= level;
    switch (c) {
      case 1: case 14: segs.push([L, B]); break; case 2: case 13: segs.push([B, R]); break; case 3: case 12: segs.push([L, R]); break;
      case 4: case 11: segs.push([T, R]); break; case 6: case 9: segs.push([T, B]); break; case 7: case 8: segs.push([T, L]); break;
      case 5: if (centre) segs.push([T, L], [B, R]); else segs.push([T, R], [L, B]); break;
      case 10: if (centre) segs.push([T, R], [L, B]); else segs.push([T, L], [B, R]); break;
    }
  }
  const at2 = new Map(); // edge key -> segments touching it
  segs.forEach((s, i) => { for (const k of s) { if (!at2.has(k)) at2.set(k, []); at2.get(k).push(i); } });
  const used = new Uint8Array(segs.length), loops = [];
  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue; used[i] = 1; const start = segs[i][0]; let cur = segs[i][1]; const keys = [start, cur];
    for (let guard = 0; guard < 4e6; guard++) {
      if (cur === start) break;
      const nxt = (at2.get(cur) || []).find(j => !used[j]); if (nxt === undefined) break;
      used[nxt] = 1; const s = segs[nxt]; cur = s[0] === cur ? s[1] : s[0]; keys.push(cur);
    }
    if (keys.length > 3 && keys[keys.length - 1] === start) { keys.pop(); loops.push(keys.map(k => { const p = point(k); return [p[0] - 1, p[1] - 1]; })); } // undo the border
  }
  return loops;
}
const area = poly => { let s = 0; for (let i = 0, n = poly.length; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
function dp(pts, tol) { // Douglas-Peucker on an open run of points (keeps both ends)
  const n = pts.length; if (n < 3) return pts.slice();
  const keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1; const stack = [[0, n - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(); let best = -1, bi = -1; const ax = pts[a][0], ay = pts[a][1], dx = pts[b][0] - ax, dy = pts[b][1] - ay, len = Math.hypot(dx, dy) || 1e-9;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx) / len; if (d > best) { best = d; bi = i; } }
    if (best > tol) { keep[bi] = 1; stack.push([a, bi], [bi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
function simplifyClosed(poly, tol) {
  if (poly.length < 6 || tol <= 0) return poly;
  let fi = 0, far = -1; for (let i = 1; i < poly.length; i++) { const d = Math.hypot(poly[i][0] - poly[0][0], poly[i][1] - poly[0][1]); if (d > far) { far = d; fi = i; } }
  const a = dp(poly.slice(0, fi + 1), tol), b = dp(poly.slice(fi).concat([poly[0]]), tol);
  return a.slice(0, -1).concat(b.slice(0, -1));
}
// ink: w*h amounts 0..1 (1 = ink). opts: level (0..1), blur (pixels), tol (pixels), speck (smallest area kept, in pixels squared)
function trace(ink, w, h, opts) {
  opts = opts || {}; const level = opts.level == null ? 0.5 : opts.level, r = Math.round(opts.blur || 0), tol = opts.tol == null ? 0.7 : opts.tol, speck = opts.speck == null ? 6 : opts.speck;
  const field = boxBlur(ink, w, h, r);
  let loops = marching(field, w, h, level).map(l => simplifyClosed(l, tol)).filter(l => l.length >= 3 && Math.abs(area(l)) >= speck);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const l of loops) for (const p of l) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
  return { loops, bbox: loops.length ? { x0, y0, x1, y1 } : null, w, h };
}
function inside(poly, x, y) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }

// ---------- 2. where each kind of letter sits ----------
const CAP = 700, XH = 500, ASC = 730, DESC = -200;
// kind of letter -> top and bottom of its ink, in font units (1000 to the em). 'own' = sized to those; 'rel' = sized with the common scale and anchored
function plan(ch) {
  if (/[A-Z0-9]/.test(ch)) return { fit: [CAP, 0] };
  if ('acemnorsuvwxz'.includes(ch)) return { fit: [XH, 0] };
  if ('bdfhkli'.includes(ch)) return { fit: [ASC, 0] };
  if (ch === 't') return { fit: [640, 0] };
  if ('gpqy'.includes(ch)) return { fit: [XH, DESC] };
  if (ch === 'j') return { fit: [ASC, DESC] };
  if ('!?&@#$%'.includes(ch)) return { fit: [CAP, 0] };
  if ('()[]{}'.includes(ch)) return { fit: [760, -160] };
  if ('/\\|'.includes(ch)) return { fit: [760, -140] };
  if (ch === '.') return { rel: 'bottom', at: 0 };
  if (ch === ',') return { rel: 'bottom', at: -130 };
  if (ch === ':') return { rel: 'bottom', at: 0 };
  if (ch === ';') return { rel: 'bottom', at: -130 };
  if ("'\"`^*".includes(ch)) return { rel: 'top', at: CAP };
  if (ch === '_') return { rel: 'bottom', at: -140 };
  if ('-+=~<>'.includes(ch)) return { rel: 'middle', at: 300 };
  return { fit: [CAP, 0] };
}
// glyphs: [{ ch, trace }] (trace as returned by trace()). set: { spacing, spaceWidth, mode: 'fit' | 'keep', baseline (0..1 of the picture height, for 'keep'), sidebearing }
// Returns [{ ch, cp, adv, contours: [[ [x,y] ... ]] }] in font units, y up, outer outlines clockwise and holes counter-clockwise.
function place(glyphs, set) {
  set = set || {}; const side = set.sidebearing == null ? 55 : set.sidebearing, keep = set.mode === 'keep';
  const live = glyphs.filter(g => g.trace && g.trace.bbox);
  // the common scale (units per pixel), taken from your capitals and digits, so small marks keep their size next to your letters
  const scales = live.filter(g => plan(g.ch).fit && /[A-Z0-9]/.test(g.ch)).map(g => (CAP - 0) / (g.trace.bbox.y1 - g.trace.bbox.y0)).sort((a, b) => a - b);
  const all = live.filter(g => plan(g.ch).fit).map(g => { const p = plan(g.ch).fit; return (p[0] - p[1]) / (g.trace.bbox.y1 - g.trace.bbox.y0); }).sort((a, b) => a - b);
  const common = scales.length ? scales[scales.length >> 1] : all.length ? all[all.length >> 1] : 1;
  const out = [];
  for (const g of live) {
    const t = g.trace, bb = t.bbox, p = plan(g.ch); let s, ty; // font y = ty - py * s
    if (keep) { s = 1000 / t.h; ty = (set.baseline == null ? 0.8 : set.baseline) * t.h * s; }
    else if (p.fit) { s = (p.fit[0] - p.fit[1]) / (bb.y1 - bb.y0); ty = p.fit[0] + bb.y0 * s; }
    else { s = common; ty = p.rel === 'bottom' ? p.at + bb.y1 * s : p.rel === 'top' ? p.at + bb.y0 * s : p.at + ((bb.y0 + bb.y1) / 2) * s; }
    const ox = side - bb.x0 * s;
    let loops = t.loops.map(l => l.map(q => [q[0] * s + ox, ty - q[1] * s]));
    // outer outlines clockwise (negative area, y up), holes counter-clockwise
    const polys = t.loops;
    loops = loops.map((l, i) => { let depth = 0; const probe = polys[i][0]; for (let j = 0; j < polys.length; j++) if (j !== i && inside(polys[j], probe[0], probe[1])) depth++; const hole = depth % 2 === 1, a = area(l); return (hole ? a < 0 : a > 0) ? l.slice().reverse() : l; });
    const round = loops.map(l => { const r = []; for (const q of l) { const x = Math.round(q[0]), y = Math.round(q[1]); const last = r[r.length - 1]; if (!last || last[0] !== x || last[1] !== y) r.push([x, y]); } while (r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1]) r.pop(); return r; }).filter(l => l.length >= 3);
    const width = (bb.x1 - bb.x0) * s;
    out.push({ ch: g.ch, cp: g.ch.codePointAt(0), adv: Math.max(50, Math.round(width + 2 * side + (set.spacing || 0))), contours: round });
  }
  if (set.spaceWidth !== 0) out.push({ ch: ' ', cp: 32, adv: set.spaceWidth || 300, contours: [] });
  return out;
}

// ---------- 3. the font file ----------
class Out {
  constructor() { this.b = []; }
  u8(v) { this.b.push(v & 255); return this; } u16(v) { this.b.push((v >> 8) & 255, v & 255); return this; } i16(v) { return this.u16(v & 0xffff); }
  u32(v) { this.b.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255); return this; } i32(v) { return this.u32(v >>> 0); }
  tag(s) { for (let i = 0; i < 4; i++) this.b.push(s.charCodeAt(i)); return this; }
  i64(v) { const hi = Math.floor(v / 4294967296), lo = v >>> 0; return this.u32(hi).u32(lo); }
  get length() { return this.b.length; }
  pad4() { while (this.b.length % 4) this.b.push(0); return this; }
}
function checksum(bytes) { let s = 0; for (let i = 0; i < bytes.length; i += 4) s = (s + (((bytes[i] || 0) << 24) | ((bytes[i + 1] || 0) << 16) | ((bytes[i + 2] || 0) << 8) | (bytes[i + 3] || 0))) >>> 0; return s; }
function nameRecords(family, style, copyright) {
  const ps = (family + '-' + style).replace(/[^A-Za-z0-9-]/g, '').slice(0, 60) || 'Font-Regular';
  return [[0, copyright], [1, family], [2, style], [3, family + ';SudoMakeArt;1.0'], [4, family + (style === 'Regular' ? '' : ' ' + style)], [5, 'Version 1.000'], [6, ps]];
}
// glyphs: [{ cp, adv, contours }] without .notdef (added here). info: { family, style, copyright, ascender, descender }
function buildTTF(glyphs, info) {
  info = info || {}; const upm = 1000, family = (info.family || 'My Font').slice(0, 60), style = info.style || 'Regular';
  const asc = info.ascender == null ? 800 : info.ascender, desc = info.descender == null ? -200 : info.descender, copyright = info.copyright || 'Made with Sudo Make Art';
  const list = glyphs.slice().sort((a, b) => a.cp - b.cp).filter((g, i, a) => i === 0 || g.cp !== a[i - 1].cp);
  const notdef = { cp: -1, adv: 600, contours: [[[80, 0], [80, 700], [520, 700], [520, 0]].reverse(), [[130, 50], [470, 50], [470, 650], [130, 650]]] };
  const all = [notdef, ...list], n = all.length;
  // glyf + loca
  const glyf = new Out(), loca = []; let xMin = 1e9, yMin = 1e9, xMax = -1e9, yMax = -1e9, maxPts = 0, maxCont = 0, advMax = 0, minLsb = 1e9, minRsb = 1e9, xExt = -1e9, widthSum = 0;
  const lsbs = [];
  for (const g of all) {
    loca.push(glyf.length); advMax = Math.max(advMax, g.adv); widthSum += g.adv;
    const cs = g.contours.filter(c => c.length >= 3); if (!cs.length) { lsbs.push(0); continue; }
    let gx0 = 1e9, gy0 = 1e9, gx1 = -1e9, gy1 = -1e9, pts = 0; for (const c of cs) for (const p of c) { gx0 = Math.min(gx0, p[0]); gy0 = Math.min(gy0, p[1]); gx1 = Math.max(gx1, p[0]); gy1 = Math.max(gy1, p[1]); pts++; }
    xMin = Math.min(xMin, gx0); yMin = Math.min(yMin, gy0); xMax = Math.max(xMax, gx1); yMax = Math.max(yMax, gy1); maxPts = Math.max(maxPts, pts); maxCont = Math.max(maxCont, cs.length);
    lsbs.push(gx0); minLsb = Math.min(minLsb, gx0); minRsb = Math.min(minRsb, g.adv - gx1); xExt = Math.max(xExt, gx1);
    glyf.i16(cs.length).i16(gx0).i16(gy0).i16(gx1).i16(gy1);
    let e = -1; for (const c of cs) { e += c.length; glyf.u16(e); }
    glyf.u16(0); // no hinting instructions
    const flat = cs.flat(), flags = [], xs = [], ys = []; let px = 0, py = 0;
    for (const p of flat) { const dx = p[0] - px, dy = p[1] - py; px = p[0]; py = p[1]; let f = 1; if (dx === 0) f |= 0x10; if (dy === 0) f |= 0x20; flags.push(f); if (dx !== 0) xs.push(dx); if (dy !== 0) ys.push(dy); }
    flags.forEach(f => glyf.u8(f)); xs.forEach(v => glyf.i16(v)); ys.forEach(v => glyf.i16(v)); glyf.pad4();
  }
  loca.push(glyf.length);
  if (xMin > xMax) { xMin = yMin = 0; xMax = yMax = 0; }
  const T = {};
  const now = Math.floor(Date.now() / 1000) + 2082844800; // seconds since 1904
  T['head'] = new Out().i32(0x00010000).i32(0x00010000).u32(0).u32(0x5F0F3CF5).u16(0x000B).u16(upm).i64(now).i64(now).i16(xMin).i16(yMin).i16(xMax).i16(yMax).u16(0).u16(8).i16(2).i16(1).i16(0);
  T['hhea'] = new Out().i32(0x00010000).i16(asc).i16(desc).i16(0).u16(advMax).i16(minLsb > 1e8 ? 0 : minLsb).i16(minRsb > 1e8 ? 0 : minRsb).i16(xExt < -1e8 ? 0 : xExt).i16(1).i16(0).i16(0).i16(0).i16(0).i16(0).i16(0).i16(0).u16(n);
  T['maxp'] = new Out().i32(0x00010000).u16(n).u16(maxPts).u16(maxCont).u16(0).u16(0).u16(2).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0);
  const hmtx = new Out(); all.forEach((g, i) => hmtx.u16(g.adv).i16(lsbs[i])); T['hmtx'] = hmtx;
  const lc = new Out(); loca.forEach(v => lc.u32(v)); T['loca'] = lc; T['glyf'] = glyf;
  const cps = list.map(g => g.cp), first = cps.length ? cps[0] : 32, last = cps.length ? cps[cps.length - 1] : 32;
  T['OS/2'] = new Out().u16(3).i16(Math.round(widthSum / n)).u16(400).u16(5).u16(0).i16(650).i16(600).i16(0).i16(75).i16(650).i16(600).i16(0).i16(350).i16(50).i16(300).i16(0);
  for (let i = 0; i < 10; i++) T['OS/2'].u8(0);
  T['OS/2'].u32(1).u32(0).u32(0).u32(0).tag('SMAK').u16(0x00C0).u16(Math.min(first, 0xFFFF)).u16(Math.min(last, 0xFFFF)).i16(asc).i16(desc).i16(0).u16(Math.max(asc, yMax)).u16(Math.max(-desc, -Math.min(0, yMin))).u32(1).u32(0).i16(XH).i16(CAP).u16(0).u16(32).u16(1);
  // cmap: format 4, one segment per run of neighbouring characters
  const segs = []; list.forEach((g, i) => { const gid = i + 1, s = segs[segs.length - 1]; if (s && g.cp === s.end + 1 && gid === s.gid + (s.end - s.start) + 1) s.end = g.cp; else segs.push({ start: g.cp, end: g.cp, gid }); });
  segs.push({ start: 0xFFFF, end: 0xFFFF, gid: 0, last: true });
  const sc = segs.length, sub = new Out(); const es = 2 * (1 << Math.floor(Math.log2(sc)));
  sub.u16(4).u16(16 + sc * 8).u16(0).u16(sc * 2).u16(es).u16(Math.floor(Math.log2(sc))).u16(sc * 2 - es);
  segs.forEach(s => sub.u16(s.end)); sub.u16(0); segs.forEach(s => sub.u16(s.start)); segs.forEach(s => sub.u16(s.last ? 1 : (s.gid - s.start) & 0xffff)); segs.forEach(() => sub.u16(0));
  const cm = new Out().u16(0).u16(2).u16(0).u16(3).u32(20).u16(3).u16(1).u32(20); cm.b.push(...sub.b); T['cmap'] = cm;
  // name: Windows (UTF-16) and Mac (ASCII) copies
  const recs = nameRecords(family, style, copyright), nm = new Out(), strs = new Out(), rows = [];
  for (const [plat, enc, lang] of [[1, 0, 0], [3, 1, 0x409]]) for (const [id, text] of recs) {
    const off = strs.length; if (plat === 3) for (const ch of text) { const c = ch.codePointAt(0); if (c > 0xFFFF) { const d = c - 0x10000; strs.u16(0xD800 + (d >> 10)).u16(0xDC00 + (d & 1023)); } else strs.u16(c); } else for (const ch of text) strs.u8(ch.charCodeAt(0) < 128 ? ch.charCodeAt(0) : 63);
    rows.push([plat, enc, lang, id, strs.length - off, off]);
  }
  nm.u16(0).u16(rows.length).u16(6 + rows.length * 12); rows.forEach(r => nm.u16(r[0]).u16(r[1]).u16(r[2]).u16(r[3]).u16(r[4]).u16(r[5])); nm.b.push(...strs.b); T['name'] = nm;
  T['post'] = new Out().i32(0x00030000).i32(0).i16(-100).i16(50).u32(0).u32(0).u32(0).u32(0).u32(0);
  // assemble: tables sorted by tag, each padded to 4 bytes
  const tags = Object.keys(T).sort(), nt = tags.length, sr = 16 * (1 << Math.floor(Math.log2(nt)));
  const dir = new Out().u32(0x00010000).u16(nt).u16(sr).u16(Math.floor(Math.log2(nt))).u16(nt * 16 - sr);
  let off = 12 + nt * 16; const bodies = [], offs = {};
  for (const t of tags) { const len = T[t].b.length; T[t].pad4(); offs[t] = off; const bytes = Uint8Array.from(T[t].b); bodies.push(bytes); dir.tag(t).u32(checksum(bytes)).u32(off).u32(len); off += bytes.length; }
  const file = new Uint8Array(off); file.set(Uint8Array.from(dir.b), 0); let o = 12 + nt * 16; for (const b of bodies) { file.set(b, o); o += b.length; }
  const adj = (0xB1B0AFBA - checksum(file)) >>> 0, ho = offs['head'] + 8; file[ho] = adj >>> 24; file[ho + 1] = (adj >>> 16) & 255; file[ho + 2] = (adj >>> 8) & 255; file[ho + 3] = adj & 255;
  return file;
}

const api = { trace, place, buildTTF, plan, marching, simplifyClosed, area };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SMA_FONTBUILD = api;
})(typeof window !== 'undefined' ? window : globalThis);
