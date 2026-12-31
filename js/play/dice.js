"use strict";
/* Play: dice on the table. They mean whatever you want, like in real life: put one anywhere, or on a card (then it moves with the card).
   PL.dice: {id, v: number (1–999), c: color, s: the kind you chose or rolled (else the shape follows the number: dieFor), x, y: 0–1 on the battlefield, on: card id or 0, dx, dy: where on that card, in card widths}. */
const PLD = new Map();    // die id -> its element
let plDieSel = 0, plDiePad = false, DD = null;      // the picked die, its numbers shown?, the die being pressed or dragged
let plRollNext = null;    // {id, from: {x, y}}: the next change of this die is a roll
const plDieKind = d => d.s || dieFor(d.v);
const plDie = id => PL.dice.find(d => d.id === id);
const plDieNew = o => ({id: ++PL.seq, v: 1, c: DIE_COLORS[UI.playDieC] ? UI.playDieC : PL.dieC = (PL.dieC == null ? 0 : PL.dieC + 1) % DIE_COLORS.length, x: .5, y: .5, on: 0, dx: 0, dy: 0, ...o});
const plDieBox = () => PG.dr * 2.7;
const plDieSpin = id => (((id * 53) % 9) - 4) * .035;
/* A card's middle on the stage and the turn of an offset on it. */
function plOnCard(k, dx, dy){ if (k.id === plGrown){ const g = plGrownAt(k.id); return {x: g.x + dx * PG.up, y: g.y + dy * PG.up}; } const p = plBfPos(k), w = PG.bw * plTapS(k), q = plRot({x: dx * w, y: dy * w}, k.tap ? 90 : 0); return {x: p.x + q.x, y: p.y + q.y}; }
function plDiePos(d){
  const g = PG, k = d.on && plC(d.on); if (k) return plOnCard(k, d.dx, d.dy);
  return {x: g.vf.x + d.x * g.vf.w, y: g.vf.y + d.y * g.vf.h};
}
/* ---------------- Drawing and moving them ---------------- */
function plDiceLayout(still){
  const ids = new Set(PL.dice.map(d => d.id));
  for (const [id, el] of [...PLD]) if (!ids.has(id)){
    PLD.delete(id); DIE_FX.delete(el); const gone = () => el.remove(); if (still || REDUCED.matches) gone(); else el.animate([{opacity: 1, scale: 1}, {opacity: 0, scale: .4}], {duration: 170, easing: "ease-in", fill: "forwards"}).onfinish = gone;
  }
  PL.dice.forEach((d, i) => {
    let el = PLD.get(d.id); const held = DD && DD.id === d.id && DD.moved, fresh = !el;
    if (fresh){
      el = document.createElement("div"); el.className = "die"; el.dataset.die = d.id; el.innerHTML = '<i></i><canvas></canvas>'; el._sh = el.firstChild; el._cv = el.lastChild;
      PLD.set(d.id, el); $("#plStage").appendChild(el);
    }
    const card = d.on && PD && PD.moved && PD.id === d.on;
    el.classList.toggle("still", !!still || held || card || fresh); el.classList.toggle("sel", d.id === plDieSel); el.style.zIndex = held || card ? 3010 + i : d.on && d.on === plGrown ? 714 + i : 420 + Math.min(i, 40);
    if (!held && !card) plDiePut(el, plDiePos(d));
    const sig = [plDieKind(d), d.v, d.c, PG.dr.toFixed(1)].join(), roll = plRollNext && plRollNext.id === d.id ? plRollNext : null; if (sig === el._sig && !roll) return;
    const was = el._q, before = el._n, turn = el._v !== d.v || roll || (el._kind && el._kind !== plDieKind(d)); el._sig = sig; el._v = d.v; el._kind = plDieKind(d); el._to = dieRest(el._kind, d.v, plDieSpin(d.id));
    if (roll) plRollNext = null;
    if (REDUCED.matches || still || (!roll && !was) || !turn){ DIE_FX.delete(el); el._q = el._to; el._n = el._kind; plDieLift(el, 0, 0, 0); plDiePaint(el, d); }
    else plDieRun(el, d, roll, was, before);
  });
}
function plDiePut(el, p){ el._p = p; el.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`; }
const plDiePaint = (el, d) => dieDraw(el._cv, el._n, el._q, d.c, PG.dr, plDieBox(), d.v);
function plDieLift(el, x, y, up){ el._cv.style.transform = `translate(${x.toFixed(1)}px,${(y - up).toFixed(1)}px)`; el._sh.style.transform = `translate(${(x + up * .28).toFixed(1)}px,${(y + up * .22).toFixed(1)}px) scale(${(1 + up / PG.dr * .12).toFixed(3)})`; el._sh.style.opacity = (1 / (1 + up / PG.dr * .7)).toFixed(3); }
/* One loop for every die that is moving. A roll tumbles across the table and bounces out; another value simply turns up. */
const DIE_FX = new Map(); let dieRaf = 0;
function plDieRun(el, d, roll, was, before){
  const t0 = performance.now(); el.classList.toggle("rolling", !!roll);
  if (roll){
    el._n = el._kind; const to = plDiePos(d), a = Math.random() * 6.3, far = PG.dr * 3.2, from = roll.from ? {x: roll.from.x - to.x, y: roll.from.y - to.y} : {x: Math.cos(a) * far, y: Math.sin(a) * far * .6}, len = Math.hypot(from.x, from.y) || 1;
    if (!roll.from){ from.x = plClamp(-to.x + PG.dr, from.x, PG.W - to.x - PG.dr); from.y = plClamp(-to.y + PG.bf.y + PG.dr, from.y, PG.bf.y + PG.bf.h - to.y - PG.dr); }
    const axis = [-from.y / len + plRnd(-.35, .35), -from.x / len + plRnd(-.35, .35), plRnd(-.5, .5)], turns = plRnd(1.9, 2.8) * 6.283;
    DIE_FX.set(el, {t0, ms: 900, d, step(t){
      const e = 1 - Math.pow(1 - t, 3); el._q = qMul(qAxis(axis, turns * (1 - e)), el._to);
      const hop = Math.abs(Math.sin(Math.PI * 2.5 * Math.pow(t, .82))) * Math.pow(1 - t, 1.4) * PG.dr * 2.3; plDieLift(el, from.x * (1 - e), from.y * (1 - e), hop);
    }});
  } else if (before !== el._kind) DIE_FX.set(el, {t0, ms: 460, d, step(t){          // another shape: it spins up, and lands as the new die
    const half = t < .5, a = half ? t * t * 4 : (1 - t) * (1 - t) * 4; el._n = half ? before : el._kind; el._q = qMul(qAxis([.5, half ? 1 : -1, .15], a * 2.6), half ? was : el._to); plDieLift(el, 0, 0, Math.sin(Math.PI * t) * PG.dr * .8);
  }});
  else DIE_FX.set(el, {t0, ms: 300, d, step(t){ el._n = el._kind; el._q = qSlerp(was, el._to, t < .5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t)); plDieLift(el, 0, 0, Math.sin(Math.PI * t) * PG.dr * .35); }});
  if (!dieRaf) dieRaf = requestAnimationFrame(plDieTick);
}
function plDieTick(now){
  dieRaf = 0;
  for (const [el, f] of [...DIE_FX]){
    if (!PL || !el.isConnected){ DIE_FX.delete(el); continue; }
    const t = Math.max(0, Math.min(1, (now - f.t0) / f.ms)); f.step(t); if (t >= 1){ el._q = el._to; el._n = el._kind; plDieLift(el, 0, 0, 0); el.classList.remove("rolling"); DIE_FX.delete(el); } plDiePaint(el, f.d);
  }
  if (DIE_FX.size) dieRaf = requestAnimationFrame(plDieTick);
}
function plDiceClear(){ PLD.forEach(el => el.remove()); PLD.clear(); DIE_FX.clear(); plDieSel = 0; plDiePad = false; DD = null; plRollNext = null; const s = $("#plDieTools"); if (s) s.hidden = true; }
/* Dice on a card you drag hang on to it. s: the card's size now, compared to on the battlefield. */
function plDiceFollow(id, c, s, r){
  for (const d of PL.dice) if (d.on === id){ const q = plRot({x: d.dx * PG.bw * s, y: d.dy * PG.bw * s}, r), el = PLD.get(d.id); if (el){ el.classList.add("still"); plDiePut(el, {x: c.x + q.x, y: c.y + q.y}); } }
}
/* ---------------- What you can do ---------------- */
/* The Dice button: a new die rolls onto the picked card, or onto the first free place. card: put it on this one. */
function plDieGive(card = 0){
  const b = $("#plDiceBtn").getBoundingClientRect(), on = card && plZoneOf(card) === "bf" ? card : 0; let o;
  if (on){ const used = PL.dice.filter(d => d.on === on), at = [[.24, .4], [-.24, .4], [.24, -.02], [-.24, -.02], [0, .2]]; const [dx, dy] = at.find(([x, y]) => !used.some(d => Math.hypot(d.dx - x, d.dy - y) < .25)) || [plRnd(-.3, .3), plRnd(-.4, .4)]; o = {on, dx, dy}; }
  else { const p = plDieFree(); o = {x: (p.x - PG.vf.x) / PG.vf.w, y: (p.y - PG.vf.y) / PG.vf.h}; }
  plPeekOff(); plHideSnack(); plPanelClose(); plSelect(0); plDieSelect(0);
  const d = plDieNew(o); plRollNext = {id: d.id, from: {x: b.left + b.width / 2 - PG.ox, y: b.top + b.height / 2 - PG.oy}}; plAct(() => { PL.dice.push(d); }); plDiceBtnDraw(true); plDieSelect(d.id, 760);
}
function plDieFree(){
  const g = PG, st = g.dr * 2.5, boxes = PL.z.bf.map(id => { const k = plC(id), p = plBfPos(k), w = k.tap ? g.bh : g.bw, h = k.tap ? g.bw : g.bh; return {x: p.x, y: p.y, w, h}; }), dice = PL.dice.map(plDiePos);
  for (let y = g.bf.y + g.bf.h - st * .6; y > g.bf.y + g.dr; y -= st) for (let x = g.bf.x + g.bf.w - st * .6; x > g.bf.x + g.bf.w * .3; x -= st)
    if (!boxes.some(b => Math.abs(b.x - x) < b.w / 2 + g.dr && Math.abs(b.y - y) < b.h / 2 + g.dr) && !dice.some(p => Math.hypot(p.x - x, p.y - y) < g.dr * 2.2)) return {x, y};
  return {x: g.bf.x + g.bf.w * plRnd(.4, .85), y: g.bf.y + g.bf.h * plRnd(.3, .7)};
}
const plDieUp1 = id => { const d = plDie(id); if (d) plDieSet(d.v + 1, d); };
function plDieSet(v, d = plDie(plDieSel)){ if (!d) return; v = plClamp(1, v, 999); if (v !== d.v) plAct(() => { d.v = v; if (d.s && v > d.s) delete d.s; }, "die:" + d.id); }
/* Another kind of die, with the same number if it has it. */
function plDieKindSet(n){ const d = plDie(plDieSel); if (!d) return; plDiePad = false; if (plDieKind(d) !== n || !d.s) plAct(() => { d.s = n; if (n < 20) d.v = Math.min(d.v, n); }); plDieTools(); }
/* Rolls the die you see. */
function plDieRoll(id = plDieSel){ const d = plDie(id); if (!d) return; plDiePad = false; const n = plDieKind(d), v = 1 + Math.floor(Math.random() * n); plRollNext = {id}; $("#plDieTools").hidden = true; plAct(() => { d.v = v; d.s = n; }, "roll:" + id); plDieSelect(id, 940, true); }
function plDieColor(i){ const d = plDie(plDieSel); if (!d || !DIE_COLORS[i]) return; const all = UI.playDieC === d.c; if (d.c !== i) plAct(() => { d.c = i; }, "color:" + d.id); if (all){ UI.playDieC = i; saveUI(); plDiceBtnDraw(); } plDieTools(); }
/* One color for every new die, or a different one each time again. */
function plDieColorNew(){ const d = plDie(plDieSel); if (!d) return; if (UI.playDieC === d.c) delete UI.playDieC; else UI.playDieC = d.c; saveUI(); plDiceBtnDraw(); plDieTools(); }
/* The heap you take dice from: in front lies the die you get, in its color, then the ones after it. pop: a new one takes the place of the one you took. */
function plDiceBtnDraw(pop){
  const b = $("#plDiceBtn"), next = k => DIE_COLORS[UI.playDieC] ? UI.playDieC : ((PL && PL.dieC != null ? PL.dieC : -1) + 1 + k) % DIE_COLORS.length;
  b.querySelectorAll("canvas").forEach((cv, i) => { const k = 2 - i; dieDraw(cv, 6, dieRest(6, [1, 5, 3][k], [.06, -.5, .55][k]), next(k), 24, 64); });
  if (pop && !REDUCED.matches) b.querySelector("canvas:last-of-type").animate([{scale: .3, opacity: 0}, {scale: 1.12, opacity: 1, offset: .7}, {scale: 1}], {duration: 260, easing: "ease-out"});
}
function plDieDrop(id = plDieSel){ plDieSelect(0); plAct(() => { PL.dice = PL.dice.filter(d => d.id !== id); }); }
/* ---------------- The picked die and its buttons ---------------- */
let plDieT = 0;
function plDieSelect(id, wait = 0, again){
  clearTimeout(plDieT); if (id === plDieSel && !again) return; if (id !== plDieSel) plDiePad = false;
  PLD.get(plDieSel)?.classList.remove("sel"); plDieSel = id; plHide($("#plDieTools"), "scale(.95)", 90); if (!id) return;
  PLD.get(id)?.classList.add("sel"); if (wait && !REDUCED.matches) plDieT = setTimeout(() => plDieTools(true), wait); else plDieTools(true);
}
function plDieTools(anim){
  const t = $("#plDieTools"), d = PL && plDie(plDieSel); if (!d || PP || (DD && DD.moved)){ t.hidden = true; return; }
  const b = (pa, html, tip, cls = "") => `<button data-pa="${pa}" class="${cls}" title="${tip}" aria-label="${tip}">${html}</button>`;
  const kind = plDieKind(d); t.innerHTML = `<div class="dt-row">${b("dieset:-1", "−", "One less", "dt-s")}${b("diepad", d.v, "Choose the number", "dt-v" + (plDiePad === "n" ? " on" : ""))}${b("dieset:1", "+", "One more (or double tap the die)", "dt-s")}<i></i>${b("diekinds", `<canvas class="dt-kind" data-k="${kind}"></canvas><small>d${kind}</small>`, "Another kind of die", "dt-b" + (plDiePad === "k" ? " on" : ""))}${b("diecolors", `<span class="dt-dot" style="--c:${DIE_COLORS[d.c][0]}"></span><small>Color</small>`, "Another color", "dt-b" + (plDiePad === "c" ? " on" : ""))}${b("dieroll", `${PL_ICO.roll}<small>Roll</small>`, `Roll this d${kind}`, "dt-b")}${b("diedrop", `${I.trash}<small>Remove</small>`, "Take it off the table", "dt-b")}</div>
    ${plDiePad === "n" ? `<div class="dt-pad">${Array.from({length: 20}, (_, i) => `<button data-pa="dieval:${i + 1}" class="${i + 1 === d.v ? "on" : ""}">${i + 1}</button>`).join("")}</div><div class="dt-pad dt-more">${[-10, 10, 20].map(n => `<button data-pa="dieset:${n}">${n > 0 ? "+" : "−"}${Math.abs(n)}</button>`).join("")}</div>` : ""}
    ${plDiePad === "k" ? `<div class="dt-pad dt-kinds">${[6, 8, 10, 12, 20].map(n => `<button data-pa="diekind:${n}" class="${n === kind ? "on" : ""}" title="A ${n}-sided die" aria-label="A ${n}-sided die"><canvas class="dt-kind" data-k="${n}"></canvas><small>d${n}</small></button>`).join("")}</div>` : ""}
    ${plDiePad === "c" ? `<div class="dt-pad dt-colors">${DIE_SHOW.map(i => [DIE_COLORS[i], i]).map(([[c, , name], i]) => `<button data-pa="diecolor:${i}" class="${i === d.c ? "on" : ""}" style="--c:${c}" title="${name}" aria-label="${name}"></button>`).join("")}</div>
      <button class="dt-new ${UI.playDieC === d.c ? "on" : ""}" data-pa="diecolornew" aria-pressed="${UI.playDieC === d.c}"><i></i>All new dice in this color</button>` : ""}`;
  t.querySelectorAll("canvas").forEach(cv => dieDraw(cv, +cv.dataset.k, dieRest(+cv.dataset.k, +cv.dataset.k === 6 ? 5 : +cv.dataset.k), d.c, 26, 64));
  plShow(t); const p = plDiePos(d), r = {width: t.offsetWidth, height: t.offsetHeight}, up = PG.oy + p.y - PG.dr * 1.25 - r.height - 6;
  t.style.left = plClamp(PG.ox + 6, PG.ox + p.x - r.width / 2, PG.ox + PG.W - r.width - 6) + "px"; t.style.top = (up >= PG.oy + PG.bf.y - 2 ? up : Math.min(PG.oy + p.y + PG.dr * 1.25 + 6, PG.oy + PG.H - r.height - 4)) + "px";
  if (anim === true && !REDUCED.matches) t.animate([{opacity: 0, transform: "scale(.94)"}, {opacity: 1, transform: "none"}], {duration: 120, easing: "ease-out"});
}
/* ---------------- Fingers and mouse ---------------- */
/* The card on the battlefield under a point (the front one). */
function plCardAt(p, not = 0){
  for (const id of [...PL.z.bf].reverse()){ const k = plC(id); if (id === not || (not && k.on === not)) continue; const c = plBfPos(k), f = plTapS(k) / 2, w = (k.tap ? PG.bh : PG.bw) * f, h = (k.tap ? PG.bw : PG.bh) * f; if (Math.abs(p.x - c.x) < w && Math.abs(p.y - c.y) < h) return id; }
  return 0;
}
/* Returns true when the press is on a die, or on the Dice button (a tap adds one, dragging puts it where you want). */
function plDieDown(e){
  const el = e.target.closest(".die"), b = e.target.closest("#plDiceBtn"); if (!el && !b) return false;
  if (PD || DD || !e.isPrimary || (e.pointerType === "mouse" && e.button)) return true;
  DD = {pid: e.pointerId, id: el ? +el.dataset.die : 0, born: !!b, x0: e.clientX, y0: e.clientY, moved: false, slop: e.pointerType === "mouse" ? 4 : 7};
  if (el){ const p = el._p, a = plAt(e); DD.o = {x: a.x - p.x, y: a.y - p.y}; } else { const q = b.querySelector("canvas:last-of-type").getBoundingClientRect(); DD.o = {x: plClamp(-PG.dr, e.clientX - q.left - q.width / 2, PG.dr), y: plClamp(-PG.dr, e.clientY - q.top - q.height / 2, PG.dr)}; }
  return true;
}
function plDieMove(e){
  if (!DD || e.pointerId !== DD.pid) return; const p = plAt(e);
  if (!DD.moved){
    if (Math.hypot(e.clientX - DD.x0, e.clientY - DD.y0) < DD.slop) return;
    plHideSnack(); plDieSelect(0); plSelect(0); DD.moved = true;
    if (DD.born){ const d = plDieNew(); DD.id = d.id; $("#plDiceBtn").classList.add("taken"); $("#plDiceBtn").classList.remove("nudge"); if (!UI.playDieDrag){ UI.playDieDrag = true; saveUI(); } plAct(() => { PL.dice.push(d); }); }
    if (DD.born && !REDUCED.matches) PLD.get(DD.id)._cv.animate([{scale: .85}, {scale: 1.14, offset: .5}, {scale: 1}], {duration: 160, easing: EASE});
    PLD.get(DD.id).classList.add("still", "drag"); PLD.get(DD.id).style.zIndex = 3050; $("#play").classList.add("dragging");
  }
  const el = PLD.get(DD.id), at = DD.at = {x: p.x - DD.o.x, y: p.y - DD.o.y}; if (!el) return;
  plDiePut(el, at); plDieLift(el, 0, 0, PG.dr * .45);
  const over = plInBf(at) ? plCardAt(at) : 0; if (over !== DD.over){ PLE.get(DD.over)?.classList.remove("die-over"); PLE.get(over)?.classList.add("die-over"); DD.over = over; }
}
const plInBf = p => p.x > PG.bf.x - 6 && p.x < PG.bf.x + PG.bf.w + 6 && p.y > PG.bf.y - PG.dr && p.y < PG.bf.y + PG.bf.h + PG.dr * .6;
function plDieUp(e, cancel){
  if (!DD || (e && e.pointerId !== DD.pid)) return; const h = DD; DD = null;
  if (!h.moved){
    if (cancel) return; if (h.born){ plDieGive(plSel); return; }
    const now = performance.now(); if (plTapped.id === "die" + h.id && now - plTapped.t < 340){ plTapped.t = now; plDieUp1(h.id); return; }          // two quick taps: one up, and every quick one after that too
    plTapped = {id: "die" + h.id, t: now}; plSelect(0); if (plDieSel === h.id) plDieSelect(0); else plDieSelect(h.id); return;
  }
  const el = PLD.get(h.id), d = plDie(h.id); if (h.born){ $("#plDiceBtn").classList.remove("taken"); if (cancel) PL.dieC--; plDiceBtnDraw(true); } $("#play").classList.remove("dragging"); PLE.get(h.over)?.classList.remove("die-over"); if (!d || !el){ plLayout(); return; }
  el.classList.remove("drag"); plDieLift(el, 0, 0, 0);
  const btn = $("#plDiceBtn").getBoundingClientRect(), away = !plInBf(h.at) || (Math.abs(h.at.x + PG.ox - btn.left - btn.width / 2) < btn.width / 2 && Math.abs(h.at.y + PG.oy - btn.top - btn.height / 2) < btn.height / 2);
  if (cancel || away){
    if (h.born){ PL.undo.pop(); PL.dice = PL.dice.filter(x => x !== d); plDraw(); } else if (cancel) plDraw(); else plAct(() => { PL.dice = PL.dice.filter(x => x !== d); });
    return;
  }
  const put = () => {
    PL.dice.push(PL.dice.splice(PL.dice.indexOf(d), 1)[0]);
    if (h.over){ const k = plC(h.over), c = plBfPos(k), q = plRot({x: h.at.x - c.x, y: h.at.y - c.y}, k.tap ? -90 : 0); Object.assign(d, {on: h.over, dx: q.x / PG.bw / plTapS(k), dy: q.y / PG.bw / plTapS(k)}); }
    else Object.assign(d, {on: 0, x: (h.at.x - PG.vf.x) / PG.vf.w, y: (h.at.y - PG.vf.y) / PG.vf.h});
  };
  if (h.born){ put(); plDraw(); plDieSelect(d.id); } else plAct(put);
}
function plDiceWire(){
  addEventListener("pointermove", plDieMove); addEventListener("pointerup", e => plDieUp(e)); addEventListener("pointercancel", e => plDieUp(e, true));
  // the mouse wheel turns a die to the next number
  $("#play").addEventListener("wheel", e => { const el = e.target.closest(".die"); if (!el || Math.abs(e.deltaY) < 4) return; e.preventDefault(); const now = performance.now(); if (now - (el._wh || 0) < 90) return; el._wh = now; plSelect(0); plDieSelect(+el.dataset.die); plDieSet(plDie(plDieSel).v + (e.deltaY < 0 ? 1 : -1)); }, {passive: false});
  $("#plDiceBtn").addEventListener("click", e => { if (e.detail === 0) plDieGive(plSel); });      // keyboard
}
