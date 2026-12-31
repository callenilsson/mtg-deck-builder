"use strict";
/* Play: real 3D dice drawn on small canvases (no library): the shapes, their numbers, turning and lighting. */
/* [die, numbers, name]: every new die takes the next color, so you can tell them apart, unless you chose one for all (UI.playDieC) */
const DIE_COLORS = [["#ece2c8", "#2b2438", "Ivory"], ["#a92a35", "#fff1dc", "Red"], ["#2b55b4", "#f2f6ff", "Blue"], ["#1b7f58", "#effff6", "Green"], ["#6d3fc0", "#f8f1ff", "Purple"], ["#d8952b", "#2d1c04", "Gold"], ["#2d3144", "#e9bd62", "Black"],
  ["#ef8fbd", "#3d1029", "Pink"], ["#17a2a4", "#effffe", "Turquoise"], ["#e2672b", "#fff4ea", "Orange"], ["#c3247c", "#fff0f8", "Magenta"], ["#8cc63f", "#16280a", "Lime"], ["#82c4ee", "#0e2a3f", "Sky blue"],
  ["#f3d649", "#3a2f05", "Yellow"], ["#b9a4ec", "#241543", "Lavender"], ["#7b4a2c", "#fdeedd", "Brown"], ["#fafaf8", "#23252e", "White"], ["#a3aab6", "#1b1e27", "Silver"]];
/* The order they are shown in, like a rainbow. (A saved game knows a color by its number above: only ever add at the end.) */
const DIE_SHOW = ["Pink", "Magenta", "Red", "Orange", "Gold", "Yellow", "Lime", "Green", "Turquoise", "Sky blue", "Blue", "Purple", "Lavender", "Brown", "Ivory", "White", "Silver", "Black"].map(n => DIE_COLORS.findIndex(c => c[2] === n));
/* scale: how big it is drawn; num: size of the numbers; tx, ty: seen a little from the front, so the value on top catches the light and you also see a side */
const DIE_LOOK = {6: {scale: 1.1, num: 0, tx: -.5, ty: .34}, 8: {scale: 1.06, num: .56, tx: -.24, ty: .16}, 10: {scale: 1.06, num: .5, tx: -.2, ty: .14}, 12: {scale: 1.02, num: .56, tx: -.2, ty: .14}, 20: {scale: 1.05, num: .52, tx: -.13, ty: .08}};
/* The die for a number: the smallest one that has it. */
const dieFor = v => v <= 6 ? 6 : v <= 8 ? 8 : v <= 10 ? 10 : v <= 12 ? 12 : 20;
const v3 = {sub: (a, b) => a.map((x, i) => x - b[i]), dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], mul: (a, k) => a.map(x => x * k), len: a => Math.hypot(...a),
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit: a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); }};
function diePoints(n){
  const P = (1 + Math.sqrt(5)) / 2, S = [-1, 1], out = [], cyc = (a, b) => S.forEach(s => S.forEach(t => out.push([0, s * a, t * b], [s * a, t * b, 0], [t * b, 0, s * a])));
  if (n === 8) return [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  if (n === 6 || n === 12) S.forEach(x => S.forEach(y => S.forEach(z => out.push([x, y, z]))));
  if (n === 12) cyc(1 / P, P);
  if (n === 20) cyc(1, P);
  if (n === 10){ const c = Math.cos(Math.PI / 5), e = (1 - c) / (1 + c); for (let i = 0; i < 10; i++) out.push([Math.cos(i * Math.PI / 5), Math.sin(i * Math.PI / 5), i % 2 ? e : -e]); out.push([0, 0, 1], [0, 0, -1]); }
  return out;
}
/* The shape: its corners (furthest one at 1), and its sides with their number, middle and which way is up. */
const DIE_GEO = {};
function dieGeo(n){
  if (DIE_GEO[n]) return DIE_GEO[n];
  let pts = diePoints(n); const faces = [], seen = new Set();
  // every flat side: three corners with all others on the same side of them
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) for (let k = j + 1; k < pts.length; k++){
    const m = v3.cross(v3.sub(pts[j], pts[i]), v3.sub(pts[k], pts[i])); if (v3.len(m) < 1e-6) continue;
    const u = v3.unit(m), d = v3.dot(u, pts[i]), side = pts.map(p => v3.dot(u, p) - d); if (side.some(x => x > 1e-4) && side.some(x => x < -1e-4)) continue;
    const on = side.map((x, q) => Math.abs(x) <= 1e-4 ? q : -1).filter(q => q >= 0), key = on.join(); if (!seen.has(key)){ seen.add(key); faces.push({i: on}); }
  }
  const R = Math.max(...pts.map(v3.len)); pts = pts.map(p => v3.mul(p, 1 / R));
  for (const f of faces){
    f.c = v3.mul(f.i.reduce((a, q) => a.map((x, k) => x + pts[q][k]), [0, 0, 0]), 1 / f.i.length);
    let m = v3.unit(v3.cross(v3.sub(pts[f.i[1]], pts[f.i[0]]), v3.sub(pts[f.i[2]], pts[f.i[0]]))); if (v3.dot(m, f.c) < 0) m = v3.mul(m, -1); f.n = m;
    const pole = n === 10 && f.i.find(q => Math.abs(pts[q][2]) > .9), a = v3.unit(v3.sub(n === 6 ? v3.mul(pts[f.i[0]].map((x, k) => x + pts[f.i[1]][k]), .5) : pts[pole || f.i[0]], f.c));
    f.up = v3.unit(v3.sub(a, v3.mul(m, v3.dot(a, m)))); f.rt = v3.unit(v3.cross(f.up, m));
    f.i.sort((p, q) => { const g = w => { const d = v3.sub(pts[w], f.c); return Math.atan2(v3.dot(d, f.up), v3.dot(d, f.rt)); }; return g(p) - g(q); });      // corners in order around it
    if (n === 6){ const mid = v3.sub(v3.mul(pts[f.i[0]].map((x, k) => x + pts[f.i[1]][k]), .5), f.c); f.up = v3.unit(mid); f.rt = v3.unit(v3.cross(f.up, m)); }
  }
  // opposite sides add up to one more than the highest number, like on real dice
  let j = 0; for (const f of faces) if (!f.v){ const o = faces.find(g => !g.v && v3.dot(f.n, g.n) < -.999), lo = j + 1, hi = n - j, up = j++ % 2; f.v = up ? hi : lo; o.v = up ? lo : hi; }
  return DIE_GEO[n] = {pts, faces, by: Object.fromEntries(faces.map(f => [f.v, f]))};
}
/* ---------------- Turning: quaternions [w, x, y, z] ---------------- */
const qAxis = (a, r) => { const u = v3.unit(a), s = Math.sin(r / 2); return [Math.cos(r / 2), u[0] * s, u[1] * s, u[2] * s]; };
const qMul = (a, b) => [a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2], a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]];
function qSlerp(a, b, t){
  let d = a.reduce((s, x, i) => s + x * b[i], 0); if (d < 0){ b = b.map(x => -x); d = -d; }
  const w = Math.acos(Math.min(1, d)), s = Math.sin(w), p = s < 1e-4 ? 1 - t : Math.sin((1 - t) * w) / s, q = s < 1e-4 ? t : Math.sin(t * w) / s, r = a.map((x, i) => x * p + b[i] * q), l = Math.hypot(...r);
  return r.map(x => x / l);
}
const qRows = ([w, x, y, z]) => [[1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)], [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)], [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]];
function qFrom(m){
  const [a, b, c] = m, t = a[0] + b[1] + c[2];
  if (t > 0){ const s = Math.sqrt(t + 1) * 2; return [s / 4, (c[1] - b[2]) / s, (a[2] - c[0]) / s, (b[0] - a[1]) / s]; }
  if (a[0] > b[1] && a[0] > c[2]){ const s = Math.sqrt(1 + a[0] - b[1] - c[2]) * 2; return [(c[1] - b[2]) / s, s / 4, (a[1] + b[0]) / s, (a[2] + c[0]) / s]; }
  if (b[1] > c[2]){ const s = Math.sqrt(1 + b[1] - a[0] - c[2]) * 2; return [(a[2] - c[0]) / s, (a[1] + b[0]) / s, s / 4, (b[2] + c[1]) / s]; }
  const s = Math.sqrt(1 + c[2] - a[0] - b[1]) * 2; return [(b[0] - a[1]) / s, (a[2] + c[0]) / s, (b[2] + c[1]) / s, s / 4];
}
/* How a die lies when it shows a value: that side towards you, its number upright, tipped a little; spin: turned a bit by hand. */
function dieRest(n, v, spin = 0){
  v = Math.min(v, n);
  const f = dieGeo(n).by[v] || dieGeo(n).by[1], k = DIE_LOOK[n];
  return qMul(qMul(qAxis([0, 0, 1], spin), qMul(qAxis([1, 0, 0], k.tx), qAxis([0, 1, 0], k.ty))), qFrom([f.rt, f.up, f.n]));
}
/* ---------------- Drawing ---------------- */
const dieRGB = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const DIE_LIGHT = v3.unit([-.42, .72, .72]), DIE_SHINE = v3.unit([-.21, .36, .9]);
const PIPS = {1: [[0, 0]], 2: [[-1, 1], [1, -1]], 3: [[-1, 1], [0, 0], [1, -1]], 4: [[-1, 1], [1, 1], [-1, -1], [1, -1]], 5: [[-1, 1], [1, 1], [0, 0], [-1, -1], [1, -1]], 6: [[-1, 1], [1, 1], [-1, 0], [1, 0], [-1, -1], [1, -1]]};
/* v: above 20 the die keeps its shape, and the side marked 20 shows that number instead. r: the die's radius on screen, box: the canvas's size (both in css px). */
function dieDraw(cv, n, q, color, r, box, v = 0){
  const px = Math.min(3, devicePixelRatio || 1), W = Math.round(box * px); if (cv.width !== W){ cv.width = cv.height = W; }
  const g = cv.getContext("2d"), geo = dieGeo(n), look = DIE_LOOK[n], R = r * look.scale * px, M = qRows(q), [base, ink] = DIE_COLORS[color % DIE_COLORS.length], rgb = dieRGB(base), dark = rgb[0] + rgb[1] + rgb[2] < 200;
  const turn = p => [v3.dot(M[0], p), v3.dot(M[1], p), v3.dot(M[2], p)], P = geo.pts.map(turn), C = W / 2;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, W); g.lineJoin = "round";
  const shade = l => `rgb(${rgb.map(c => Math.round(Math.min(255, c * Math.min(1, l) + Math.max(0, l - 1) * (255 - c)))).join()})`;
  for (const f of geo.faces){
    const m = turn(f.n); if (m[2] < .015) continue;
    const lit = .4 + .66 * Math.max(0, v3.dot(m, DIE_LIGHT)) + .55 * Math.pow(Math.max(0, v3.dot(m, DIE_SHINE)), 22) + (dark ? .12 : 0), c = turn(f.c), x = C + c[0] * R, y = C - c[1] * R;
    g.beginPath(); f.i.forEach((k, j) => g[j ? "lineTo" : "moveTo"](C + P[k][0] * R, C - P[k][1] * R)); g.closePath();
    const gr = g.createLinearGradient(x - R * .5, y - R * .6, x + R * .5, y + R * .6); gr.addColorStop(0, shade(lit * 1.1)); gr.addColorStop(1, shade(lit * .86));
    g.fillStyle = g.strokeStyle = gr; g.fill(); g.lineWidth = R * .05; g.stroke();
    g.strokeStyle = `rgba(255,255,255,${dark ? .2 : .3})`; g.lineWidth = Math.max(px * .6, R * .026); g.stroke(); if (m[2] < .12) continue;
    // the number lies flat on its side of the die
    const a = turn(f.rt), u = turn(f.up); g.save(); g.transform(a[0], -a[1], -u[0], u[1], x, y); g.fillStyle = ink; g.globalAlpha = Math.min(1, .35 + m[2]);
    if (n === 6) for (const [i, j] of PIPS[f.v]){ g.beginPath(); g.arc(i * R * .3, j * R * .3, R * .1, 0, 7); g.fill(); }
    else {
      const big = n === 20 && f.v === 20 && v > 20, txt = big ? v : f.v, s = R * look.num * (txt > 99 ? .74 : 1), dy = s * (n === 8 || n === 20 ? .1 : .05); g.font = `800 ${s}px Inter, system-ui, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(txt, 0, dy);
      if (n > 8 && (f.v === 6 || f.v === 9)) g.fillRect(-s * .24, dy + s * .42, s * .48, s * .08);
    }
    g.restore();
  }
}
