#!/usr/bin/env node
'use strict';
// Checks the pinpoint cut-out maths (src/pincut.js) on made-up pictures with a known answer.
const P = require('../src/pincut.js');
let bad = 0; const t = (name, ok, extra) => { if (ok) console.log('ok    ' + name + (extra ? '  ' + extra : '')); else { bad++; console.log('FAIL  ' + name + (extra ? '\n        ' + extra : '')); } };
let seed = 7; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const W = 360, H = 270;
function scene(kind) {
  const px = new Uint8ClampedArray(W * H * 4), truth = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, d = Math.hypot(x - 180, y - 135); let r, g, b, inside = false;
    if (kind === 'plain') { r = 60 + 90 * x / W; g = 120 + 60 * y / H; b = 200; }          // a gradient sky
    else { const n = Math.sin(x * 0.2) * Math.sin(y * 0.17); r = 90 + 50 * n; g = 150 + 40 * n; b = 90 + 30 * n; } // a leafy, patterned background
    if (d < 80) { inside = true; r = 245; g = 215; b = 40; if (d > 74) { r = 30; g = 25; b = 25; } else if (Math.hypot(x - 150, y - 120) < 22) { r = 210; g = 40; b = 60; } }
    if (Math.hypot(x - 40, y - 40) < 14) { r = 245; g = 215; b = 40; } // a yellow speck that is not part of the object
    r += (rnd() - 0.5) * 14; g += (rnd() - 0.5) * 14; b += (rnd() - 0.5) * 14;
    px[i * 4] = r; px[i * 4 + 1] = g; px[i * 4 + 2] = b; px[i * 4 + 3] = 255; truth[i] = inside ? 1 : 0;
  }
  return { px, truth };
}
const iou = (alpha, truth) => { let a = 0, b = 0; for (let i = 0; i < truth.length; i++) { const m = alpha[i] > 127 ? 1 : 0; if (m && truth[i]) a++; if (m || truth[i]) b++; } return a / b; };
for (const kind of ['plain', 'patterned']) {
  const { px, truth } = scene(kind);
  let t0 = Date.now(), r = P.segment(px, W, H, { fg: [[180, 135, 6]], radius: 90 });
  t(kind + ': a click with the target circle covering the object', iou(r.alpha, truth) > 0.93, 'IoU ' + iou(r.alpha, truth).toFixed(3) + ', ' + (Date.now() - t0) + ' ms');
  r = P.segment(px, W, H, { fg: [[180, 135, 6]], radius: 40 });
  t(kind + ': a click with a small circle still finds the whole object (the rim is brought in)', iou(r.alpha, truth) > 0.93, 'IoU ' + iou(r.alpha, truth).toFixed(3));
  t(kind + ': the yellow speck is not kept', r.alpha[40 * W + 40] < 128);
  t0 = Date.now(); r = P.segment(px, W, H, { box: { x0: 70, y0: 25, x1: 290, y1: 245 } });
  t(kind + ': a rough box round the object', iou(r.alpha, truth) > 0.93, 'IoU ' + iou(r.alpha, truth).toFixed(3) + ', ' + (Date.now() - t0) + ' ms');
}
// a correction: the first try with a tiny click may take the dark outline only; "keep this" strokes bring the middle back
{ const { px, truth } = scene('plain'); const r = P.segment(px, W, H, { fg: [[180, 135, 6], [180, 58, 5], [103, 135, 5]], bg: [[300, 200, 10]], radius: 40 }); t('a small click plus keep strokes on the outline', iou(r.alpha, truth) > 0.93, 'IoU ' + iou(r.alpha, truth).toFixed(3)); }
{ const { px } = scene('plain'); const r = P.segment(px, W, H, { fg: [[180, 135, 6]], radius: 40 }); let soft = 0; for (let i = 0; i < r.alpha.length; i++) if (r.alpha[i] > 8 && r.alpha[i] < 247) soft++; t('the edge is soft only over a thin band', soft > 100 && soft < W * H * 0.03, soft + ' soft pixels'); }
{ const px = new Uint8ClampedArray(W * H * 4).fill(255); const r = P.segment(px, W, H, { fg: [[180, 135, 6]] }); t('a blank picture does not crash', r.alpha.length === W * H); }
process.exit(bad ? 1 : 0);
