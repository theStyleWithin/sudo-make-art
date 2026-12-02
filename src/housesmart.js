// Smart cut-out for Sudo Make House (optional download, beta): find the main object in a photo, outline it, and name it. CPU only, everything local.
// Original code for this project. Models are run by src/onnx.js in a Worker.
(() => {
'use strict';
const SEG = 256, CLS = 224, MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];
let worker = null, next = 1; const waits = new Map(), loaded = new Set();
function ask(msg, transfer, onProgress) {
  if (!worker) { worker = new Worker('src/onnxworker.js'); worker.onmessage = e => { const m = e.data, w = waits.get(m.id); if (!w) return; if (m.progress != null) { if (w.p) w.p(m.progress); return; } waits.delete(m.id); m.error ? w.rej(new Error(m.error)) : w.res(m); }; worker.onerror = e => { for (const w of waits.values()) w.rej(new Error(e.message || 'The model worker failed')); waits.clear(); }; }
  return new Promise((res, rej) => { const id = next++; waits.set(id, { res, rej, p: onProgress }); worker.postMessage({ ...msg, id }, transfer || []); });
}
async function ensure(name) { if (loaded.has(name)) return; const bytes = await window.sma.housemodels.read(name); await ask({ cmd: 'load', name, bytes }, [bytes.buffer]); loaded.add(name); }
function tensor(cv, size, norm) { // canvas stretched to size x size -> NCHW float tensor
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); x.drawImage(cv, 0, 0, size, size); const d = x.getImageData(0, 0, size, size).data, a = new Float32Array(3 * size * size); let mx = 1;
  if (norm === 'max') { mx = 1; for (let i = 0; i < d.length; i += 4) mx = Math.max(mx, d[i], d[i + 1], d[i + 2]); }
  for (let i = 0; i < size * size; i++) for (let k = 0; k < 3; k++) a[k * size * size + i] = ((d[i * 4 + k] / (norm === 'max' ? mx : 255)) - MEAN[k]) / STD[k];
  return { d: [1, 3, size, size], a };
}
// the main object as a yes/no grid (SEG x SEG), from the model's soft mask
async function mask(cv, onProgress) {
  await ensure('u2netp.onnx'); const r = await ask({ cmd: 'run', name: 'u2netp.onnx', input: tensor(cv, SEG, 'max') }, null, onProgress), a = r.out.a; let lo = Infinity, hi = -Infinity;
  for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; } const g = new Uint8Array(SEG * SEG); for (let i = 0; i < g.length; i++) g[i] = (a[i] - lo) / (hi - lo || 1) > 0.5 ? 1 : 0; return g;
}
function component(g, W, H, click) { // the blob under the click, else the biggest one
  const lab = new Int32Array(W * H), sizes = [0]; let n = 0;
  for (let s = 0; s < W * H; s++) { if (!g[s] || lab[s]) continue; n++; let cnt = 0; const st = [s]; lab[s] = n; while (st.length) { const p = st.pop(); cnt++; const x = p % W, y = (p / W) | 0; if (x > 0 && g[p - 1] && !lab[p - 1]) { lab[p - 1] = n; st.push(p - 1); } if (x < W - 1 && g[p + 1] && !lab[p + 1]) { lab[p + 1] = n; st.push(p + 1); } if (y > 0 && g[p - W] && !lab[p - W]) { lab[p - W] = n; st.push(p - W); } if (y < H - 1 && g[p + W] && !lab[p + W]) { lab[p + W] = n; st.push(p + W); } } sizes[n] = cnt; }
  let pick = 0; if (click) { const cx = Math.max(0, Math.min(W - 1, Math.round(click[0]))), cy = Math.max(0, Math.min(H - 1, Math.round(click[1]))); pick = lab[cy * W + cx]; }
  if (!pick) { let b = 0; for (let i = 1; i <= n; i++) if (sizes[i] > b) { b = sizes[i]; pick = i; } } if (!pick) return null;
  const out = new Uint8Array(W * H); for (let i = 0; i < out.length; i++) out[i] = lab[i] === pick ? 1 : 0; return out;
}
function trace(m, W, H) { // outer boundary, Moore neighbour tracing; returns [[x, y], ...] in grid corners
  let sx = -1, sy = -1; outer: for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y * W + x]) { sx = x; sy = y; break outer; } if (sx < 0) return [];
  const dirs = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && m[y * W + x], pts = []; let x = sx, y = sy, d = 6, guard = 0;
  do { pts.push([x + 0.5, y + 0.5]); let found = false; for (let k = 0; k < 8; k++) { const nd = (d + 6 + k) % 8, nx = x + dirs[nd][0], ny = y + dirs[nd][1]; if (on(nx, ny)) { x = nx; y = ny; d = nd; found = true; break; } } if (!found) break; } while ((x !== sx || y !== sy) && ++guard < W * H * 4);
  return pts;
}
function simplify(pts, maxN) { // Douglas-Peucker on a closed outline, raising the tolerance until it has at most maxN points
  const dp = (a, eps) => { if (a.length < 3) return a; const [p, q] = [a[0], a[a.length - 1]], dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1; let md = 0, mi = 0; for (let i = 1; i < a.length - 1; i++) { const d = Math.abs(dy * a[i][0] - dx * a[i][1] + q[0] * p[1] - q[1] * p[0]) / L; if (d > md) { md = d; mi = i; } } if (md <= eps) return [p, q]; return [...dp(a.slice(0, mi + 1), eps).slice(0, -1), ...dp(a.slice(mi), eps)]; };
  if (pts.length < 4) return pts; let far = 0, fd = 0; pts.forEach((p, i) => { const d = Math.hypot(p[0] - pts[0][0], p[1] - pts[0][1]); if (d > fd) { fd = d; far = i; } });
  for (let eps = 0.8; eps < 60; eps *= 1.3) { const r = [...dp(pts.slice(0, far + 1), eps).slice(0, -1), ...dp([...pts.slice(far), pts[0]], eps).slice(0, -1)]; if (r.length <= maxN) return r; } return pts.slice(0, maxN);
}
// outline of the main object (or the one under click) in the photo's own pixels
let cache = { cv: null, g: null };
async function outline(cv, click, onProgress) {
  const g = cache.cv === cv ? cache.g : await mask(cv, onProgress); cache = { cv, g };
  const sc = [cv.width / SEG, cv.height / SEG], comp = component(g, SEG, SEG, click ? [click[0] / sc[0], click[1] / sc[1]] : null); if (!comp) return null;
  const pts = simplify(trace(comp, SEG, SEG), 48); return pts.length >= 3 ? pts.map(p => [p[0] * sc[0], p[1] * sc[1]]) : null;
}
// what is it? top three names from the 1000 everyday things the second model knows (crop to the object first)
let labels = null;
async function name(cv, onProgress) {
  await ensure('squeezenet1.1-7.onnx'); if (!labels) labels = new TextDecoder().decode(await window.sma.housemodels.read('synset.txt')).split('\n').filter(Boolean).map(l => l.replace(/^n\d+\s+/, '').split(',')[0]);
  const r = await ask({ cmd: 'run', name: 'squeezenet1.1-7.onnx', input: tensor(cv, CLS, '255') }, null, onProgress), a = r.out.a; let m = -Infinity; for (const v of a) m = Math.max(m, v); let s = 0; const e = Array.from(a, v => { const x = Math.exp(v - m); s += x; return x; });
  return e.map((v, i) => ({ name: labels[i] || 'object ' + i, p: v / s })).sort((x, y) => y.p - x.p).slice(0, 3);
}
// ---------- 3D shape: how far away each part of the photo is (MiDaS small), turned into a coarse relief grid for one object ----------
const RG = 32; let dcache = { cv: null, g: null };
async function depthMap(cv, onProgress) {
  if (dcache.cv === cv) return dcache.g; await ensure('midas-small.onnx'); const t = tensor(cv, SEG, '255'), r = await ask({ cmd: 'run', name: 'midas-small.onnx', input: t }, null, onProgress); dcache = { cv, g: r.out.a }; return r.out.a;
}
const inside = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
// returns base64 of (RG+1)^2 bytes: 255 = nearest to the camera, 0 = farthest, within the object's bounding box (pts in photo pixels)
async function relief(cv, pts, onProgress) {
  const d = await depthMap(cv, onProgress), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), bw = Math.max(2, Math.max(...xs) - x0), bh = Math.max(2, Math.max(...ys) - y0);
  const samp = (x, y) => { const gx = Math.max(0, Math.min(SEG - 1, x / cv.width * SEG - 0.5)), gy = Math.max(0, Math.min(SEG - 1, y / cv.height * SEG - 0.5)), ix = Math.floor(gx), iy = Math.floor(gy), jx = Math.min(SEG - 1, ix + 1), jy = Math.min(SEG - 1, iy + 1), fx = gx - ix, fy = gy - iy; return (d[iy * SEG + ix] * (1 - fx) + d[iy * SEG + jx] * fx) * (1 - fy) + (d[jy * SEG + ix] * (1 - fx) + d[jy * SEG + jx] * fx) * fy; };
  const raw = [], inn = [], n1 = RG + 1; for (let gy = 0; gy < n1; gy++) for (let gx = 0; gx < n1; gx++) { const x = x0 + gx / RG * bw, y = y0 + gy / RG * bh, v = samp(x, y); raw.push(v); if (inside(pts, x, y)) inn.push(v); }
  const sorted = (inn.length > 8 ? inn : raw).slice().sort((a, b) => a - b), lo = sorted[Math.floor(sorted.length * 0.05)], hi = sorted[Math.floor(sorted.length * 0.95)], span = hi - lo || 1, bytes = new Uint8Array(raw.length);
  const nrm = raw.map(v => Math.max(0, Math.min(1, (v - lo) / span))), sm = nrm.map((v, i) => { const x = i % n1, y = (i / n1) | 0; let t = 0, c = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < n1 && yy < n1) { t += nrm[yy * n1 + xx]; c++; } } return t / c; }); // a light blur so single noisy cells do not become spikes
  sm.forEach((v, i) => { bytes[i] = Math.round(v * 255); }); let bin = ''; bytes.forEach(b => { bin += String.fromCharCode(b); }); return btoa(bin);
}
// ---------- what this PC can do ----------
function report(hw) { // hw from sma.ai.hardware() (null when not the desktop app)
  const rows = [], add = (level, title, text) => rows.push({ level, title, text });
  add('ok', 'Photo of a plan, photo of a floor, colours, textures, cut-outs you outline yourself', 'Light work for any PC. No graphics card needed.');
  add('ok', 'Trace walls from a plan photo, rounded and flat object bodies', 'A few seconds of CPU.');
  if (!hw) { add('no', 'Smart cut-out and naming (beta)', 'Desktop app only. Outline objects by hand instead.'); }
  else {
    const free = hw.ramFree / 1024, cores = hw.cores; let level = 'ok', text = `Optional download, about 9.6 MB. Uses only your processor (never the graphics card), about half a gigabyte of memory, and one core for roughly 15 to 60 seconds per photo. Your PC: ${cores} cores, ${free.toFixed(1)} GB memory free.`;
    if (free < 1) { level = 'no'; text = `Not recommended: it needs about half a gigabyte of free memory and your PC has ${free.toFixed(1)} GB free. Close other programs first, or outline objects by hand.`; }
    else if (free < 2 || cores < 4) { level = 'warn'; text = `Works but will be slow and may make the PC sluggish while it runs: ${cores} cores, ${free.toFixed(1)} GB memory free. About 9.6 MB to download. You can outline objects by hand instead.`; }
    add(level, 'Smart cut-out and naming (beta)', text);
  }
  if (hw) { const free = hw.ramFree / 1024; add(free < 1 ? 'no' : free < 2 || hw.cores < 4 ? 'warn' : 'ok', '3D shape from a photo (beta)', `Optional download of 66.8 MB (MiDaS small). Gives a cut-out a relief shape. Processor only, never the graphics card, about 0.4 GB of memory and roughly 10 to 40 seconds per photo. Your PC: ${hw.cores} cores, ${free.toFixed(1)} GB memory free.` + (free < 1 ? ' Not recommended with this little free memory.' : free < 2 || hw.cores < 4 ? ' It will be slow on this PC.' : '')); }
  const g = hw && hw.gpu; add('no', 'Full photo-to-3D AI models (not included)', 'These run on the graphics card, need roughly 8 GB of video memory, and keep it at 100% for a while. ' + (hw ? (g ? `Your graphics card: ${g.name}, ${(g.vramTotal / 1024).toFixed(1)} GB. ` + (g.vramTotal < 8000 ? 'We recommend against installing one on this PC: it could freeze games, video and the desktop while it runs.' : 'Possible on this PC, but it is not part of this app; close games and video editors first if you try one.') : 'We could not read your graphics card, so we cannot say whether it would cope. When in doubt, do not install one.') : 'Not available here.'));
  return rows;
}
window.SMA_housesmart = { outline, name, relief, report, simplify, trace, component, status: () => window.sma && window.sma.housemodels ? window.sma.housemodels.status() : null };
})();
