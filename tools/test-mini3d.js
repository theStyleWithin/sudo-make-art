#!/usr/bin/env node
'use strict';
// Checks the 3D shapes and solid modelling in src/mini3d.js: every shape faces outward and has the right volume, and union / subtract / intersect give the right volumes.
global.window = {}; require('../src/mini3d.js'); const T = window.SMA_3D; const { v3 } = T;
let bad = 0; const t = (name, ok, extra) => { if (ok) console.log('ok    ' + name + (extra ? '  ' + extra : '')); else { bad++; console.log('FAIL  ' + name + (extra ? '\n        ' + extra : '')); } };
// the middle of all the corners is inside any convex shape, so every face should point away from it
const outward = m => { const p = m.pos, c = [0, 0, 0]; for (let i = 0; i < p.length; i += 3) { c[0] += p[i]; c[1] += p[i + 1]; c[2] += p[i + 2]; } const nv = p.length / 3; c[0] /= nv; c[1] /= nv; c[2] /= nv; let bad = 0, n = 0; for (let i = 0; i < p.length; i += 9) { const a = [p[i], p[i + 1], p[i + 2]], bb = [p[i + 3], p[i + 4], p[i + 5]], cc = [p[i + 6], p[i + 7], p[i + 8]], nrm = v3.cross(v3.sub(bb, a), v3.sub(cc, a)), cen = [(a[0] + bb[0] + cc[0]) / 3, (a[1] + bb[1] + cc[1]) / 3, (a[2] + bb[2] + cc[2]) / 3]; n++; if (v3.dot(nrm, v3.sub(cen, c)) <= 0) bad++; } return bad / n; };
const near = (a, b, tol) => Math.abs(a - b) <= tol * Math.abs(b);
const shapes = { box: [T.box(2, 3, 4), 24], cylinder: [T.cylinder(1, 1, 2, 64), Math.PI * 2], cone: [T.cylinder(1, 0, 3, 64), Math.PI * 3 / 3], sphere: [T.sphere(1, 48, 32), 4 / 3 * Math.PI], wedge: [T.wedge(2, 2, 2), 4], pyramid: [T.pyramid(2, 2, 3, 4), 4] };
for (const [k, [m, vol]] of Object.entries(shapes)) { const f = outward(m), v = T.volume(m); t(k + ' faces outward', f < 0.02, (f * 100).toFixed(1) + '% wrong'); t(k + ' volume', near(v, vol, k === 'sphere' || k === 'cylinder' || k === 'cone' ? 0.03 : 0.001), v.toFixed(3) + ' (expected about ' + vol.toFixed(3) + ')'); }
const tor = T.torus(3, 1, 48, 24); t('torus volume', near(T.volume(tor), 2 * Math.PI * Math.PI * 3 * 1, 0.04), T.volume(tor).toFixed(2) + ' vs ' + (2 * Math.PI * Math.PI * 3).toFixed(2));
const A = T.box(2, 2, 2), B = T.transform(T.box(2, 2, 2), T.m4.trs([1, 0, 0], [0, 0, 0], [1, 1, 1]));
t('union of two overlapping boxes', near(T.volume(T.csg.union(A, B)), 12, 0.001), T.volume(T.csg.union(A, B)).toFixed(3) + ' (expected 12)');
t('subtract', near(T.volume(T.csg.subtract(A, B)), 4, 0.001), T.volume(T.csg.subtract(A, B)).toFixed(3) + ' (expected 4)');
t('intersect', near(T.volume(T.csg.intersect(A, B)), 4, 0.001), T.volume(T.csg.intersect(A, B)).toFixed(3) + ' (expected 4)');
const hole = T.cylinder(0.5, 0.5, 4, 48), plate = T.box(4, 4, 1), drilled = T.csg.subtract(plate, hole);
t('a box drilled by a cylinder', near(T.volume(drilled), 16 - Math.PI * 0.25, 0.02), T.volume(drilled).toFixed(3) + ' (expected ' + (16 - Math.PI * 0.25).toFixed(3) + ')');
const sph = T.sphere(1.5, 32, 20), cut = T.csg.subtract(T.box(2, 2, 2), sph); t('a sphere cutting a box', T.volume(cut) > 0 && T.volume(cut) < 8, T.volume(cut).toFixed(3));
const tr = T.polygon([[0, 0], [4, 0], [4, 4], [2, 2], [0, 4]], 0); let a = 0; for (let i = 0; i < tr.pos.length; i += 9) { const p = tr.pos; a += ((p[i + 3] - p[i]) * (p[i + 7] - p[i + 1]) - (p[i + 6] - p[i]) * (p[i + 4] - p[i + 1])) / 2; } t('a concave polygon is filled correctly', near(a, 12, 0.001), 'area ' + a.toFixed(3) + ' (expected 12)');
const mi = T.m4.inv(T.m4.trs([3, 4, 5], [10, 20, 30], [2, 2, 2])), pt = T.m4.point(mi, T.m4.point(T.m4.trs([3, 4, 5], [10, 20, 30], [2, 2, 2]), [1, 2, 3])); t('matrix inverse', near(pt[0], 1, 1e-4) && near(pt[1], 2, 1e-4) && near(pt[2], 3, 1e-4), pt.join(','));
process.exit(bad ? 1 : 0);
