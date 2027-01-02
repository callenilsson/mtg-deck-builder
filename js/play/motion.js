"use strict";
/* Play: how dice and a card under your finger move: with weight, as if they hung on a spring.
   Every moving die has a body (el._b): where it is compared to its place (x, y), how high (h), and how far it is turned away from the way it should lie (w, a turning vector: its direction is the axis, its length the angle).
   Springs pull all of that back to zero, so whatever happens in between, a die always ends up showing its number; and since speeds are kept, one movement flows into the next (the owner's wish: real and a little magical, but clean). */
const DIE_FX = new Map(); let dieRaf = 0, dieT = 0;      // die element -> what moves it: {el, d, b, held, ride, hop, om, ze}
const DIE_G = 70;                                        // gravity, in dice (radius) per second²
const DIE_LEAN = {6: .5, 8: .5, 10: .42, 12: .42, 20: .3};      // how far it leans at most while you drag it: never so far that another number looks at you
const qInv = ([w, x, y, z]) => [w, -x, -y, -z], qTurn = w => { const a = Math.hypot(...w); return a < 1e-5 ? [1, 0, 0, 0] : qAxis(w, a); };
const qToTurn = q => { if (q[0] < 0) q = q.map(x => -x); const s = Math.hypot(q[1], q[2], q[3]), a = 2 * Math.atan2(s, q[0]); return s < 1e-6 ? [0, 0, 0] : [q[1] / s * a, q[2] / s * a, q[3] / s * a]; };
/* One small step of a spring. om: how fast, ze: how soon it is quiet (1 = without swinging past). */
const plSpring = (x, v, to, om, ze, dt) => { v += (om * om * (to - x) - 2 * ze * om * v) * dt; return [x + v * dt, v]; };
const plDieBody = el => el._b || (el._b = {x: 0, y: 0, vx: 0, vy: 0, h: 0, vh: 0, w: [0, 0, 0], o: [0, 0, 0]});
function plDieWake(el, d){
  let f = DIE_FX.get(el); if (!f){ f = {el, d, b: plDieBody(el)}; DIE_FX.set(el, f); } f.d = d;
  if (!dieRaf){ dieT = performance.now(); dieRaf = requestAnimationFrame(plDieTick); } return f;
}
/* Lies still at once. */
function plDieStill(el, d){ DIE_FX.delete(el); el._b = null; el._q = el._to; el._n = el._kind; el.classList.remove("rolling"); plDieLift(el, 0, 0, 0); plDiePaint(el, d); }
/* Rolls like a ball in the direction it goes (on the screen: down = y). */
const dieWay = (x, y) => { const l = Math.hypot(x, y) || 1; return [y / l, x / l, 0]; };
/* A throw: tumbles through the air and lands a little before its place, then rolls the last bit. from: where it comes from (else straight up). before: it starts as this shape and lands as the new one. */
function plDieThrow(el, d, {from, was, T, spin, rem, shape}){
  const r = PG.dr, f = plDieWake(el, d), b = f.b, a = Math.random() * 6.3, way = from ? [-from.x, -from.y] : [Math.cos(a), Math.sin(a)], l = Math.hypot(...way) || 1, back = from ? 1.2 * r : shape ? 0 : .5 * r, axis = v3.unit(dieWay(...way).map((x, i) => x + (i < 2 ? plRnd(-.22, .22) : plRnd(-.25, .25))));
  const start = from || {x: b.x, y: b.y}; f.held = f.ride = null; el.classList.toggle("rolling", !shape);
  f.hop = {t: 0, T, axis, spin, rem, was, shape, x0: start.x, y0: start.y, x1: -way[0] / l * back, y1: -way[1] / l * back, go: [way[0] / l * r * (from ? 14 : 3), way[1] / l * r * (from ? 14 : 3)]};
  b.o = [0, 0, 0]; b.w = [0, 0, 0]; plDieStep(f, 0);
}
/* Another number (the same die): it hops up and turns over to it, a little too far, and lies down. */
function plDieTurn(el, d, was){
  const f = plDieWake(el, d), b = f.b, w = qToTurn(qMul(was, qInv(el._to))); f.hop = null; b.w = w; if (Math.hypot(...w) < .05) b.o = [b.o[0] - 8, b.o[1] + 4, 0];          // (above 20 the same side stays up: only a nod)
  f.om = 21; f.ze = .58; if (!f.held) b.vh = Math.max(b.vh, PG.dr * 7.6);
}
/* dt in seconds */
function plDieStep(f, dt){
  const b = f.b, r = PG.dr, hop = f.hop;
  if (hop){
    hop.t = Math.min(hop.T, hop.t + dt); const u = hop.t / hop.T; b.x = hop.x0 + (hop.x1 - hop.x0) * u; b.y = hop.y0 + (hop.y1 - hop.y0) * u; b.h = .5 * DIE_G * r * hop.T * hop.T * u * (1 - u);
    if (u >= 1){ f.hop = null; f.om = 24; f.ze = .5; b.h = 0; b.vh = .36 * DIE_G * r * hop.T / 2; [b.vx, b.vy] = hop.go; b.w = hop.axis.map(x => -x * hop.rem); b.o = hop.axis.map(x => x * hop.rem * 10); }
    return;
  }
  let to = [0, 0, 0];
  const lean = (vx, vy, k) => { const v = Math.hypot(vx, vy), a = DIE_LEAN[f.el._kind] * k * Math.tanh(v / (r * 32)), q = dieWay(vx, vy); return [q[0] * a, q[1] * a, 0]; };
  if (f.held){
    [b.x, b.vx] = plSpring(b.x, b.vx, 0, 32, .56, dt); [b.y, b.vy] = plSpring(b.y, b.vy, 0, 32, .56, dt); [b.h, b.vh] = plSpring(b.h, b.vh, r * .6, 30, .65, dt);
    const look = DIE_LOOK[f.el._kind]; to = lean(b.vx, b.vy, 1); to[0] -= look.tx * .7; to[1] -= look.ty * .7;          // (picked up, it turns its number to you: so it stays the one you see, whichever way it leans)
    to[2] = -plClamp(-.2, (f.held.x * b.vy - f.held.y * b.vx) / (r * r * 90), .2);          // (held at its edge it also turns a little)
  } else {
    [b.x, b.vx] = plSpring(b.x, b.vx, 0, 24, .78, dt); [b.y, b.vy] = plSpring(b.y, b.vy, 0, 24, .78, dt);
    if (f.ride){ const k = Math.exp(-dt / .05); f.ride.x *= k; f.ride.y *= k; if (Math.hypot(f.ride.x, f.ride.y) < r * .5) f.ride = null; else to = lean(f.ride.x, f.ride.y, .55); }
    if (b.h > 0 || b.vh > 0){ b.vh -= DIE_G * r * dt; b.h += b.vh * dt; if (b.h <= 0){ b.h = 0; b.vh = b.vh < -r * 3 ? -b.vh * .36 : 0; } }
  }
  for (let i = 0; i < 3; i++) [b.w[i], b.o[i]] = plSpring(b.w[i], b.o[i], to[i], f.held ? 23 : f.om || 24, f.held ? .36 : f.ze || .5, dt);
}
/* How it is turned right now. */
function plDieNow(f){
  const el = f.el, hop = f.hop; if (!hop){ el._n = el._kind; return qMul(qTurn(f.b.w), el._to); }
  const u = hop.t / hop.T, by = a => qTurn(hop.axis.map(x => x * a));
  if (hop.shape){ if (u < .5){ el._n = hop.shape; return qMul(by(u * u * 9.6), hop.was); } el._n = el._kind; return qMul(by(-hop.rem - (1 - u) * 4.4), el._to); }          // (the shape changes in the middle, where it turns fastest)
  const e = Math.min(1, u / .7), all = hop.spin + hop.rem; el._n = el._kind; return qMul(by(-hop.rem - hop.spin * (1 - u)), qSlerp(qMul(by(all), hop.was), el._to, e * e * (3 - 2 * e)));
}
/* How far its lowest corner sticks out: a die that stands on an edge is higher than one that lies flat. */
const dieFoot = (n, q) => { const z = qRows(q)[2]; let m = 0; for (const p of dieGeo(n).pts) m = Math.max(m, -v3.dot(z, p)); return m; };
function plDieTick(now){
  dieRaf = 0; const all = Math.min(.05, Math.max(0, (now - dieT) / 1000)), n = Math.max(1, Math.ceil(all / .004)); dieT = now;
  for (const [el, f] of [...DIE_FX]){
    if (!PL || !PG || !el.isConnected){ DIE_FX.delete(el); continue; }
    for (let i = 0; i < n; i++) plDieStep(f, all / n); const b = f.b, r = PG.dr;
    if (!f.held && !f.hop && !f.ride && !b.h && !b.vh && Math.hypot(...b.w) < .006 && Math.hypot(...b.o) < .12 && Math.hypot(b.x, b.y) < .25 && Math.hypot(b.vx, b.vy) < 6){ plDieStill(el, f.d); continue; }
    el._q = plDieNow(f); plDieLift(el, b.x, b.y, b.h + Math.max(0, dieFoot(el._n, el._q) - dieFoot(el._kind, el._to)) * r); plDiePaint(el, f.d);
  }
  if (DIE_FX.size) dieRaf = requestAnimationFrame(plDieTick);
}
/* Dragged: its place is under your finger at once, the die itself comes after it. */
function plDieCarry(el, d, at, grip){
  const f = plDieWake(el, d), p = el._p || at; f.hop = null; f.ride = null; f.held = grip; f.b.x += p.x - at.x; f.b.y += p.y - at.y; el.classList.remove("rolling"); plDiePut(el, at);
}
/* Let go: it falls, and what speed it still has makes it rock over its edge and back. */
function plDieLet(el){ const f = DIE_FX.get(el); if (!f || !f.held) return; const b = f.b, v = Math.hypot(b.vx, b.vy) / PG.dr, k = Math.min(4, v * .14); f.held = null; f.om = 25; f.ze = .42; b.vh = Math.min(0, b.vh); dieWay(b.vx, b.vy).forEach((x, i) => { b.o[i] += x * k; }); }
/* On a card that is being moved it sways a little. */
function plDieRide(el, d, p){
  if (REDUCED.matches) return; const t = performance.now(), q = el._p, dt = Math.max(8, t - (el._rt || 0)) / 1000; el._rt = t; if (!q || dt > .15 || Math.hypot(p.x - q.x, p.y - q.y) > PG.dr * 8) return;
  const f = plDieWake(el, d), r = f.ride || {x: 0, y: 0}; f.ride = {x: r.x * .6 + (p.x - q.x) / dt * .4, y: r.y * .6 + (p.y - q.y) / dt * .4}; if (!f.hop){ f.om = 22; f.ze = .42; }
}
/* ---------------- A card you drag ----------------
   It stays exactly under your finger, but leans into the way it goes, and swings back when you stop: the same springs. els: the card and what comes along with it. */
let plLean_ = null;
function plLean(els, p){
  if (REDUCED.matches) return; if (plLean_ && plLean_.els[0] !== els[0]) plLeanOff(); let L = plLean_;
  if (!L){ L = plLean_ = {els: [], x: p.x, y: p.y, vx: 0, vy: 0, w: [0, 0], o: [0, 0], t: performance.now()}; requestAnimationFrame(plLeanTick); }
  for (const el of els) if (!L.els.includes(el)){ L.els.push(el); el._f.style.transition = "none"; } L.p = p; L.held = true;
}
function plLeanLet(){ if (plLean_) plLean_.held = false; }
function plLeanOff(){ const L = plLean_; plLean_ = null; if (L) for (const el of L.els) el._f.style.transform = el._f.style.transition = ""; }
function plLeanTick(now){
  const L = plLean_; if (!L) return; if (!PL || !L.els[0].isConnected){ plLeanOff(); return; }
  const all = Math.min(.05, Math.max(.001, (now - L.t) / 1000)), n = Math.ceil(all / .005), k = 1 - Math.exp(-all / .045), v0 = PG.W0 * 7; L.t = now;
  L.vx += ((L.held ? (L.p.x - L.x) / all : 0) - L.vx) * k; L.vy += ((L.held ? (L.p.y - L.y) / all : 0) - L.vy) * k; L.x = L.p.x; L.y = L.p.y;
  const v = Math.hypot(L.vx, L.vy) || 1, a = 20 * Math.tanh(v / v0), to = [-L.vy / v * a, L.vx / v * a];
  for (let i = 0; i < n; i++) for (const j of [0, 1]) [L.w[j], L.o[j]] = plSpring(L.w[j], L.o[j], to[j], L.held ? 20 : 24, L.held ? .5 : .55, all / n);
  if (!L.held && Math.hypot(...L.w) < .15 && Math.hypot(...L.o) < 3){ plLeanOff(); return; }
  for (const el of L.els){ const q = plRot({x: L.w[0], y: L.w[1]}, -((PD && PD.el === el ? PD.now : el._ir) || 0)); el._f.style.transform = `perspective(900px) rotateX(${q.x.toFixed(2)}deg) rotateY(${q.y.toFixed(2)}deg)`; }
  requestAnimationFrame(plLeanTick);
}
