// Sudo Make House: guided room from photos. You stand still in the middle of the room and turn on the spot, taking photos
// at equal steps with the phone held upright and level. In each photo you click where the walls meet the floor (and, for
// furniture, the two floor corners of its front and the top). Because the camera height and the lens are known, every
// floor click turns into a real position on the floor. Nothing here guesses at 3D from many photos: it is plain geometry.
// Original code for this project.
(function () {
'use strict';
const D2R = Math.PI / 180;
// picture size w x h, lens as a fraction of the long side (phone main camera about 0.75), eye height camH (cm), photo turned yawDeg clockwise (seen from above),
// phone tipped down tiltDeg (0 = level). Click (u, v) on the floor -> [x, y] in cm on the plan (x right, y down on the screen), camera at 0,0.
// Returns null at or above the horizon.
function floorPoint(u, v, w, h, fr, camH, yawDeg, tiltDeg) {
  const f = fr * Math.max(w, h), a = (u - w / 2) / f, b = (v - h / 2) / f, th = (tiltDeg || 0) * D2R, yd = b * Math.cos(th) + Math.sin(th), zz = Math.cos(th) - b * Math.sin(th); if (!(yd > 0.02) || !(zz > 0.02)) return null;
  const t = camH / yd, z = zz * t, x = a * t; if (z > 5000) return null; const y = yawDeg * D2R, s = Math.sin(y), c = Math.cos(y);
  return [x * c + z * s, x * s - z * c]; // east, then screen-down (= minus north)
}
// height of something standing on the floor: its base at picture row vb, its top at row vt
function heightAt(vb, vt, w, h, fr, camH, tiltDeg) {
  const f = fr * Math.max(w, h), th = (tiltDeg || 0) * D2R, ydz = r => { const b = (r - h / 2) / f; return [b * Math.cos(th) + Math.sin(th), Math.cos(th) - b * Math.sin(th)]; };
  const [yb, zb] = ydz(vb), [yt, zt] = ydz(vt); if (!(yb > 0.02) || !(zb > 0.02) || !(zt > 0.02)) return 0; return camH - camH * zb / yb * yt / zt;
}
// the top click sits over the front edge: cut its line of sight with the upright plane through the two floor corners (exact for any tilt)
function topHeight(p, l, r) {
  const A = floorPoint(l[0], l[1], p.w, p.h, p.fr, p.camH, 0, p.tilt), B = floorPoint(r[0], r[1], p.w, p.h, p.fr, p.camH, 0, p.tilt); if (!A || !B) return 0;
  const f = p.fr * Math.max(p.w, p.h), th = (p.tilt || 0) * D2R, u = p.topU != null ? p.topU : (l[0] + r[0]) / 2, a = (u - p.w / 2) / f, b = (p.top - p.h / 2) / f, yd = b * Math.cos(th) + Math.sin(th), zz = Math.cos(th) - b * Math.sin(th);
  const Ax = A[0], Az = -A[1], dx = B[0] - A[0], dz = -B[1] - Az, det = -a * dz + dx * zz; if (Math.abs(det) < 1e-9) return 0; const t = (-Ax * dz + dx * Az) / det; if (!(t > 0)) return 0; const hh = p.camH - yd * t; return hh > 0 && hh < 1000 ? hh : 0;
}
// the walls are straight: find the turn (0..89 degrees) that makes a box around the clicks smallest
function fitRoom(pts) {
  if (pts.length < 3) return null; let best = null;
  for (let a = 0; a < 90; a++) { const t = a * D2R, c = Math.cos(t), s = Math.sin(t); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of pts) { const x = p[0] * c + p[1] * s, y = -p[0] * s + p[1] * c; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const A = (x1 - x0) * (y1 - y0); if (!best || A < best.A - 1e-6) best = { a, A, x0, y0, w: x1 - x0, d: y1 - y0 }; }
  return best;
}
const toRoom = (p, fit) => { const t = fit.a * D2R, c = Math.cos(t), s = Math.sin(t); return [p[0] * c + p[1] * s - fit.x0, -p[0] * s + p[1] * c - fit.y0]; };
// a piece of furniture from three clicks in one photo: left and right floor corners of its front, and a row at its top
function boxFrom(p) { // p = { l:[u,v], r:[u,v], top:v, depth, w, h, fr, camH, yaw }
  const A = floorPoint(p.l[0], p.l[1], p.w, p.h, p.fr, p.camH, p.yaw, p.tilt), B = floorPoint(p.r[0], p.r[1], p.w, p.h, p.fr, p.camH, p.yaw, p.tilt); if (!A || !B) return null;
  const wd = Math.hypot(A[0] - B[0], A[1] - B[1]); if (wd < 5) return null; const mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2, m = Math.hypot(mx, my) || 1, ex = (B[0] - A[0]) / wd, ey = (B[1] - A[1]) / wd;
  let nx = -ey, ny = ex; if (nx * mx + ny * my < 0) { nx = -nx; ny = -ny; } // the way away from the camera
  const dp = p.depth > 0 ? p.depth : Math.max(20, wd * 0.6), hh = topHeight(p, p.l, p.r) || heightAt((p.l[1] + p.r[1]) / 2, p.top, p.w, p.h, p.fr, p.camH, p.tilt);
  return { c: [mx + nx * dp / 2, my + ny * dp / 2], w: wd, d: dp, h: Math.max(5, hh), ang: Math.atan2(ey, ex) / D2R, m };
}
// a ray through a picture point: horizontal direction on the plan (per unit t) and how far it drops per t
function rayDir(u, v, w, h, fr, tiltDeg, yawDeg) {
  const f = fr * Math.max(w, h), a = (u - w / 2) / f, b = (v - h / 2) / f, th = (tiltDeg || 0) * D2R, yd = b * Math.cos(th) + Math.sin(th), zz = Math.cos(th) - b * Math.sin(th); if (!(zz > 0.02)) return null;
  const y = yawDeg * D2R, s = Math.sin(y), c = Math.cos(y); return { dx: a * c + zz * s, dy: a * s - zz * c, yd };
}
// the room box in its own frame (corner at 0,0, size fit.w x fit.d): first wall a ray from inside meets. wall 0 = y 0, 1 = x w, 2 = y d, 3 = x 0
function wallHit(fit, ox, oy, dx, dy) {
  let best = null; const tryT = (t, wall) => { if (t > 1e-6 && (!best || t < best.t)) best = { t, wall, x: ox + dx * t, y: oy + dy * t }; };
  if (dx > 1e-9) tryT((fit.w - ox) / dx, 1); else if (dx < -1e-9) tryT(-ox / dx, 3); if (dy > 1e-9) tryT((fit.d - oy) / dy, 2); else if (dy < -1e-9) tryT(-oy / dy, 0); return best;
}
// a door or window marked by two clicks (bottom-left and top-right) in one photo, seen from camera position pos (plan cm, the same frame as the floor points)
function openingFrom(m, fit) {
  const o = toRoom(m.pos, fit), t = fit.a * D2R, c = Math.cos(t), s = Math.sin(t), hits = [];
  for (const q of [m.p1, m.p2]) { const r = rayDir(q[0], q[1], m.w, m.h, m.fr, m.tilt, m.yaw); if (!r) return null; const dx = r.dx * c + r.dy * s, dy = -r.dx * s + r.dy * c, hit = wallHit(fit, o[0], o[1], dx, dy); if (!hit) return null; hits.push({ ...hit, z: m.camH - r.yd * hit.t }); }
  if (hits[0].wall !== hits[1].wall) return null; const along = q => (hits[0].wall % 2 ? q.y : q.x), s1 = along(hits[0]), s2 = along(hits[1]), lo = Math.min(hits[0].z, hits[1].z), hi = Math.max(hits[0].z, hits[1].z);
  if (hi - lo < 20 || Math.abs(s1 - s2) < 20) return null; const door = m.kind === 'door', sill = door ? 0 : Math.max(0, lo);
  return { x: (hits[0].x + hits[1].x) / 2, y: (hits[0].y + hits[1].y) / 2, w: Math.abs(s1 - s2), h: door ? hi : hi - sill, sill, kind: door ? 'door' : 'window', wall: hits[0].wall };
}
window.SMA_houseroom = { rayDir, wallHit, openingFrom, floorPoint, heightAt, fitRoom, toRoom, boxFrom };
})();
