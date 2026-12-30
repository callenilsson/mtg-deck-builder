"use strict";
/* Play: fingers and mouse on the table. Tap = pick and bring to the front, double tap = tap / untap (or play from the hand),
   hold or right-click = everything you can do with it, drag = put it anywhere. */
let PD = null;            // the press or drag going on: {id, pile, x0, y0, moved, over, slot, o (the point of the card under the finger)}
let plTapped = {id: 0, t: 0}, plHoldT = 0, plPeekT = 0;
const plMid = () => ({x: PG.W0 / 2, y: PG.H0 / 2});
const plRot = (v, deg) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return {x: v.x * c - v.y * s, y: v.x * s + v.y * c}; };
const plAt = e => ({x: e.clientX - PG.ox, y: e.clientY - PG.oy});
/* What is under the pointer: a card, a pile, or nothing. */
function plPick(e){
  const el = e.target.closest(".pc"), p = plAt(e), R = 88 / 63;
  if (el && PL.cards.has(+el.dataset.pc)) return {id: +el.dataset.pc, zone: plZoneOf(+el.dataset.pc)};
  for (const k in PG.pile){ const q = PG.pile[k]; if (Math.abs(p.x - q.x) < PG.pw / 2 + 4 && Math.abs(p.y - q.y) < PG.pw * R / 2 + 4) return {id: k === "lib" ? PL.z.lib[0] || 0 : 0, zone: k, pile: true}; }
  return null;
}
/* Which place a card would land in if let go here. */
function plOver(p){
  const g = PG, R = 88 / 63, m = g.mode === "port" ? 10 : 8;
  for (const k in g.pile){ const q = g.pile[k]; if (Math.abs(p.x - q.x) < g.pw / 2 + m && Math.abs(p.y - q.y) < g.pw * R / 2 + m) return k; }
  const h = g.hand; if (p.y > h.y + 4 && p.x > h.x - 4 && p.x < h.x + h.w + 4) return "hand";
  return "bf";
}
const plZoneScale = z => (z === "bf" ? PG.bw : z === "hand" ? PG.hw : PG.pw) / PG.W0;
function plDown(e){
  if (!PL || e.target.closest("button,input,.pl-panel,.pl-look,.pl-tools")) return;
  plPeekOff();
  if (e.pointerType === "mouse" && e.button !== 0) return;
  if (PD || !e.isPrimary) return;                       // one finger at a time
  if (e.target.closest("#plShade")){ plPanelClose(); return; }
  const hit = plPick(e);
  if (!hit){ plSelect(0); return; }
  PD = {pid: e.pointerId, id: hit.id, zone: hit.zone, pile: hit.pile, x0: e.clientX, y0: e.clientY, moved: false, slop: e.pointerType === "mouse" ? 4 : 7};
  if (hit.zone === "bf" && plFront(hit.id)) plLayout();
  clearTimeout(plHoldT); plHoldT = setTimeout(() => { if (PD && !PD.moved){ const h = PD; PD = null; plTapped.id = 0; plMenuFor(h); } }, 480);
}
function plMenuFor(h){
  if (h.zone === "lib") plPanelOpen({kind: "lib"});
  else if (h.id){ if (h.zone === "gy" || h.zone === "ex") plSelect(0); else plSelect(h.id, false); plPanelOpen({kind: "card", id: h.id}); }
}
/* The card lifts and hangs from the exact point you hold, whatever size it takes over the hand, table or piles. */
function plLift(e){
  const k = plC(PD.id); if (!k){ PD = null; return; }
  clearTimeout(plHoldT); PD.moved = true; plSelect(0); plToolsHide(); plHideSnack();
  let el = PLE.get(PD.id);
  if (!el){                                           // from the library or a list
    el = plNewEl(k); const p = PD.start || {...PG.pile[PD.zone] || plAt(e), s: PG.pw / PG.W0}; el._zone = PD.zone; el._down = PD.zone === "lib" && !PD.start; el.classList.toggle("down", el._down);
    el.classList.add("still"); plPut(el, {x: p.x, y: p.y, r: 0, s: p.s}); el.offsetWidth; el.classList.remove("still");
  }
  if (el._gone){ clearTimeout(el._gone); el._gone = 0; }
  clearTimeout(el._zT); el._zT = 0;
  const r = el._in.getBoundingClientRect(), t = el._t, c = {x: r.left + r.width / 2 - PG.ox, y: r.top + r.height / 2 - PG.oy}, m = plMid(), p = {x: PD.x0 - PG.ox, y: PD.y0 - PG.oy};
  const v = plRot({x: p.x - c.x, y: p.y - c.y}, -t.r);
  PD.o = {x: plClamp(0, m.x + v.x / t.s, PG.W0), y: plClamp(0, m.y + v.y / t.s, PG.H0)};
  PD.r = PD.zone === "bf" ? t.r : 0; PD.over = null; PD.el = el;
  el.style.transitionDelay = el._in.style.transitionDelay = ""; el._in.style.transformOrigin = `${PD.o.x}px ${PD.o.y}px`;
  el.className = "pc drag" + (el._down ? " down" : "") + (k.tap && PD.zone === "bf" ? " tapped" : ""); el.style.zIndex = 3000;
  $("#play").classList.add("dragging");
  plFollow(e); plLayout(); plMarks();
}
function plFollow(e){
  const p = plAt(e), el = PD.el, over = plOver(p);
  el.style.transform = `translate(${p.x - PD.o.x}px,${p.y - PD.o.y}px)`;
  let relay = false;
  if (over !== PD.over){
    relay = over === "hand" || PD.over === "hand"; PD.over = over;
    el._in.style.transform = `rotate(${over === "bf" ? PD.r : 0}deg) scale(${plZoneScale(over) * 1.06})`;
    document.querySelectorAll("#plStage .over").forEach(x => x.classList.remove("over"));
    const mark = over === "hand" ? $("#play .pl-handzone") : over === "bf" ? null : $(`#plStage [data-pz="${over}"]`); if (mark) mark.classList.add("over");
  }
  if (over === "hand"){                               // the hand makes room where it would go
    const n = PL.z.hand.filter(id => id !== PD.id).length, pos = plHandPos(n + 1); let s = 0; while (s < n && p.x > (pos[s].x + pos[s + 1].x) / 2) s++;
    if (s !== PD.slot || relay){ PD.slot = s; relay = true; }
  }
  if (relay) plLayout();
}
function plMove(e){
  if (!PD || e.pointerId !== PD.pid) return;
  if (!PD.moved){
    if (Math.hypot(e.clientX - PD.x0, e.clientY - PD.y0) < PD.slop) return;
    if (!PD.id || PD.wait){ if (!PD.id) clearTimeout(plHoldT); return; }
    plLift(e); return;
  }
  plFollow(e);
}
function plUp(e, cancel){
  if (!PD || (e && e.pointerId !== PD.pid)) return;
  clearTimeout(plHoldT); const h = PD;
  if (!h.moved){ PD = null; if (!cancel) plTapOn(h); return; }
  const el = h.el, p = e ? plAt(e) : {x: h.x0 - PG.ox, y: h.y0 - PG.oy}, k = plC(h.id), over = cancel ? null : h.over, m = plMid();
  // the card's middle, with the held point still under the finger
  const mid = s => { const v = plRot({x: (m.x - h.o.x) * s, y: (m.y - h.o.y) * s}, over === "bf" ? h.r : 0); return {x: p.x + v.x, y: p.y + v.y}; };
  const s1 = plZoneScale(h.over) , now = mid(s1 * 1.06), at = mid(plZoneScale("bf"));
  el.classList.add("still"); el._in.style.transformOrigin = ""; plPut(el, {x: now.x, y: now.y, r: h.over === "bf" ? h.r : 0, s: s1 * 1.06}); el._zone = null; el.offsetWidth; el.classList.remove("still", "drag");
  $("#play").classList.remove("dragging"); document.querySelectorAll("#plStage .over").forEach(x => x.classList.remove("over"));
  PD = null; plTapped.id = 0;
  if (h.panel) plPanelShow(true);
  if (!over || (over === h.zone && over !== "bf" && over !== "hand")){ el._zone = h.zone; plDraw(); return; }
  const spot = {x: plClamp(0, (at.x - PG.bf.x) / PG.bf.w, 1), y: plClamp(0, (at.y - PG.bf.y) / PG.bf.h, 1)};
  if (over === "bf" && h.zone === "bf"){ plAct(() => { k.x = spot.x; k.y = spot.y; plFront(h.id); }); return; }
  if (over === "hand" && h.zone === "hand"){ PL.z.hand.splice(PL.z.hand.indexOf(h.id), 1); PL.z.hand.splice(h.slot, 0, h.id); plDraw(); return; }       // only tidying the hand
  plAct(() => plMoveTo([h.id], over, over === "bf" ? spot : over === "hand" ? h.slot : "top"));
  if (over === "lib") plLibSnack([h.id]);
}
/* On the library: it goes on top, with one tap to put it on the bottom or shuffle it in instead. */
let plSnackIds = [];
function plLibSnack(ids){ plSnackIds = ids; plSnack(ids.length > 1 ? `${ids.length} cards on top` : "On top of the library", [["To the bottom", "snackbottom"], ["Shuffle in", "snackshuffle"]]); }
function plTapOn(h){
  const now = performance.now(), twice = h.id && plTapped.id === h.id && now - plTapped.t < 340;
  if (h.zone === "lib"){ plDrawCards(1); return; }
  if (h.zone === "gy" || h.zone === "ex"){ if (PL.z[h.zone].length) plPanelOpen({kind: "browse", zone: h.zone}); return; }
  if (!h.id){ plSelect(0); return; }
  if (twice){
    plTapped.id = 0; plToolsHide();
    if (h.zone === "bf") plTap(h.id); else plPlay(h.id);
    return;
  }
  plTapped = {id: h.id, t: now};
  if (plSel === h.id && h.zone !== "bf"){ plSelect(0); plTapped = {id: h.id, t: now}; return; }
  plSelect(h.id);
}
const plPlay = id => { plSelect(0); plAct(() => plMoveTo([id], "bf")); };
/* Picked: a gold edge at once; its buttons a moment later, so a double tap never makes them flash. */
let plToolsT = 0;
function plSelect(id, tools = true){
  clearTimeout(plToolsT);
  if (id === plSel){ if (id && tools) plToolsT = setTimeout(plToolsShow, 260); return; }
  const was = plSel; plSel = id; plToolsHide();
  if (PLE.get(was)) PLE.get(was).classList.remove("sel");
  const el = PLE.get(id); if (el) el.classList.add("sel");
  if ((was && plZoneOf(was) === "hand") || (id && plZoneOf(id) === "hand")) plLayout();
  if (id && tools) plToolsT = setTimeout(plToolsShow, 260);
}
/* Mouse only: rest on a card and it shows big on the other side of the screen. */
function plPeekOff(){ clearTimeout(plPeekT); const p = $("#plPeek"); if (p) p.hidden = true; }
function plPeekOn(e){
  if (e.pointerType !== "mouse" || PD || !PL) return;
  const el = e.target.closest(".pc, .pb"); if (!el){ return; }
  const id = +(el.dataset.pc || el.dataset.pick || 0), k = id && plC(id); plPeekOff(); if (!k || (el._down && el._zone === "lib")) return;
  plPeekT = setTimeout(() => {
    const src = plLarge(k), p = $("#plPeek"); if (!src || PD || !PL) return;
    const w = Math.min(320, innerWidth * .28), right = e.clientX < innerWidth / 2;
    p.src = src; Object.assign(p.style, {width: w + "px", left: right ? innerWidth - w - 24 + "px" : "24px", top: Math.max(16, (innerHeight - w * 88 / 63) / 2) + "px"}); p.hidden = false;
  }, 650);
}
function plWire(){
  const root = $("#play");
  root.addEventListener("pointerdown", plDown);
  root.addEventListener("pointerover", plPeekOn); root.addEventListener("pointerout", e => { if (e.target.closest(".pc, .pb")) plPeekOff(); });
  root.addEventListener("contextmenu", e => {
    if (e.target.closest("input")) return; e.preventDefault(); if (!PL || PLFX || e.target.closest(".pl-panel,.pl-look,.pl-tools,.pl-bar") || (PD && PD.moved)) return;
    const hit = plPick(e); clearTimeout(plHoldT); if (hit && (PD || HOVER.matches)){ PD = null; plTapped.id = 0; plMenuFor(hit); }
  });
  addEventListener("pointermove", plMove);
  addEventListener("pointerup", e => plUp(e)); addEventListener("pointercancel", e => plUp(e, true));
  addEventListener("touchmove", e => { if (PD && PD.moved && e.cancelable) e.preventDefault(); }, {passive: false});
}
