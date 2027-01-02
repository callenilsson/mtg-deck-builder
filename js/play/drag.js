"use strict";
/* Play: fingers and mouse on the table. Tap = pick and bring to the front, double tap = tap / untap (or play from the hand),
   hold or right-click = everything you can do with it, drag = put it anywhere. Dice: dice.js, cards on cards: links.js. */
let PD = null;            // the press or drag going on: {id, pile, x0, y0, moved, over, slot, o (the point of the card under the finger)}
let plTapped = {id: 0, t: 0}, plHoldT = 0, plPeekT = 0;
const plMid = () => ({x: PG.W0 / 2, y: PG.H0 / 2});
const plRot = (v, deg) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return {x: v.x * c - v.y * s, y: v.x * s + v.y * c}; };
const plAt = e => ({x: e.clientX - PG.ox, y: e.clientY - PG.oy});
/* Where a card is for what a press on it does: one of the library that lies spread out is "look", never the library itself (a tap there draws). */
const plPickZone = id => PLT && PLT.ids.includes(id) ? PLT.z === "lib" ? "look" : PLT.z : plZoneOf(id);
/* What is under the pointer: a card, a pile, or nothing. */
function plPick(e){
  if (e.pointerType === "mouse" && plSel && plHov === plSel && plHovAt(e)[0] === plSel) return {id: plSel, zone: plPickZone(plSel)};          // the card the mouse made big, also where it grew away from under it
  const el = e.target.closest(".pc"), p = plAt(e), R = 88 / 63;
  const card = el && plC(+el.dataset.pc) && {id: +el.dataset.pc, zone: plPickZone(+el.dataset.pc)}; if (card && !(el._busy > performance.now())) return card;       // (a card still on its way never catches a tap meant for the pile below it)
  for (const k in PG.pile){ const q = PG.pile[k]; if (Math.abs(p.x - q.x) < PG.pw / 2 + 4 && Math.abs(p.y - q.y) < PG.pw * R / 2 + 4) return {id: k === "lib" ? PL.z.lib[0] || 0 : 0, zone: k, pile: true}; }
  // zoomed out far a card is smaller than a fingertip: the nearest one counts
  if (!card && PG.bw < 34 && plInBf(p)){ let best = null, far = 18; for (const id of [...PL.z.bf].reverse()){ const q = plBfPos(plC(id)), d = Math.max(0, Math.hypot(q.x - p.x, q.y - p.y) - PG.bw / 2); if (d < far){ far = d; best = id; } } if (best) return {id: best, zone: "bf"}; }
  if (!card && PL_ROW.on() && plInRow(plGrown) && p.y > PG.hand.y + 4 && p.x < PG.hand.x + PG.hand.w) return {id: plGrown, zone: plPickZone(plGrown)};          // (between the cards of a long row that opened up: still the row, so a finger goes on turning it there)
  return card || null;
}
/* Which place a card would land in if let go here. */
function plOver(p){
  const g = PG, R = 88 / 63, m = g.mode === "port" ? 10 : 8;
  for (const k in g.pile){ const q = g.pile[k]; if (Math.abs(p.x - q.x) < g.pw / 2 + m && Math.abs(p.y - q.y) < g.pw * R / 2 + m) return k; }
  if (plPileOut()){ const q = $("#plTokBar").getBoundingClientRect(), x = p.x + g.ox, y = p.y + g.oy; if (x > q.left - 10 && x < q.right + 10 && y > q.top - 8) return "hand"; }          // (the bar under an open graveyard)
  const h = g.hand; if (p.y > h.y + 4 && p.x > h.x - 4 && p.x < h.x + h.w + 4) return PLT ? "fan" : "hand";
  return "bf";
}
/* While dragging: the size it will have on the table or in the hand; over a pile a little smaller than in the hand, never tiny, so nothing jumps under your finger. */
const plDragScale = z => (z === "bf" ? PG.bw : z === "hand" || z === "fan" ? PG.hw : Math.min(PG.hw, Math.max(PG.bw, PG.pw * 1.25)) * .92) / PG.W0;
const plZoneScale = z => (z === "bf" ? PG.bw : z === "hand" ? PG.hw : PG.pw) / PG.W0;
/* A second tap, soon and at the same place as the last one on a card. */
const plTwice = e => plTapped.id && performance.now() - plTapped.t < 340 && Math.hypot(e.clientX - plTapped.x, e.clientY - plTapped.y) < 26 && plC(plTapped.id);
function plDown(e){
  if (!PL) return;
  // the first tap closed a big card: the second one still means that card, not the button or die that was behind it
  const again = plTapped.big && plTwice(e) && !(e.pointerType === "mouse" && e.button) && !PD && !DD && !PZ;
  if (again) plSkipClick = performance.now() + 400;
  else {
    if (plDieDown(e)){ plPeekOff(); return; }
    if (e.target.closest("button,input,.pl-panel,.pl-look,.pl-tools,.pl-pickbar")) return;
  }
  plPeekOff(); plDieSelect(0);
  if (e.pointerType === "mouse" && e.button !== 0){ if (e.button === 1 && !PD && !DD && !PZ){ e.preventDefault(); plPan(e); } return; }        // the wheel pressed down moves the table, also over cards
  if (e.pointerType === "touch" && plPinchStart()) return;
  if (PD || DD || PZ || !e.isPrimary) return;                       // one finger at a time
  if (e.target.closest("#plShade")){ plPanelClose(); return; }
  // the second tap of two means the same card, also when that card is just growing away from under your finger
  const near = plTwice(e), hit = near ? {id: plTapped.id, zone: plPickZone(plTapped.id)} : plPick(e);
  if (near){ clearTimeout(plGrowT); clearTimeout(plToolsT); if (hit.zone === "bf") plGrow(0); }          // so on the table the zoom never gets in the way of a double tap
  plDownT = performance.now();
  if (!hit){ const had = !!plSel; plSelect(0); plPanStart(e); if (had){ plEmpty = null; if (PZ) PZ.had = true; } return; }          // (had: this tap only makes the big card small again)
  if (e.pointerType === "mouse") plSkimOff(); const caught = plTurnCatch(hit);                         // a finger on a row that still glides only stops it
  PD = {caught, twice: !!near, pid: e.pointerId, id: hit.id, zone: hit.zone, pile: hit.pile, x0: e.clientX, y0: e.clientY, moved: false, mod: e.shiftKey || e.ctrlKey || e.metaKey, slop: e.pointerType === "mouse" ? 4 : 7};
  if (hit.zone === "bf" && !PLS && plFront(hit.id)) plLayout();
  // holding a card shows it just like a tap does (moving on then drags it)
  if (hit.zone === "lib"){ clearTimeout(plHoldT); plHoldT = setTimeout(() => { if (PD && !PD.moved){ PD.peek = true; PD.slop = 12; plLibTools(); navigator.vibrate?.(8); } }, 330); return; }
  clearTimeout(plHoldT); if (!caught && hit.id && (!hit.pile || hit.zone === "cz") && (!(hit.zone === "gy" || hit.zone === "ex") || plInFan(hit.id)) && e.pointerType !== "mouse") plHoldT = setTimeout(() => { if (PD && !PD.moved && !PLS){ PD.peek = true; PD.slop = 12; plTapped.id = 0; if (plSel !== PD.id && !plRowGo(PD.id)) plSelect(PD.id); } }, 260);
}
function plMenuFor(h){
  if (h.zone === "lib") plLibTools(); else if (h.zone === "tk" && h.id >= 0) plTokToggle(); else if ((h.zone === "gy" || h.zone === "ex") && !plInFan(h.id)) plPileOpen(h.zone); else if (h.id) plSelect(h.id);
}
/* The card lifts and hangs from the exact point you hold, whatever size it takes over the hand, table or piles. */
function plLift(e){
  if (PD.id < 0){ const t = PLE.get(PD.id)._t; PD.start = {x: t.x, y: t.y, s: t.s}; PD.card = plC(PD.id).card; PD.id = 0; plSelect(0); } else if (PLT && PLT.z === "tk" && PD.zone !== "tk") plTokClose();
  if (PD.card && !PD.id) PD.card = plTokKeep(PD.card);
  if (PD.card && !PD.id){ PL.undo.push(plSnap()); PL.key = null; PL.tok = PD.card; PD.id = plMake(PD.card, {tok: true}).id; PD.born = true; }        // a new token off the pile
  const k = plC(PD.id); if (!k){ PD = null; return; }
  clearTimeout(plHoldT); plPeekOff(); if (PLS && !(PD.zone === "bf" && PLS.has(PD.id))) plPickEnd(); PD.moved = true; plSelect(0); plToolsHide(); plHideSnack(); if (plPileOut()) plFanBar();
  let el = PLE.get(PD.id);
  if (!el){                                           // from the library or a list
    el = plNewEl(k); const p = PD.start || plPileAt(PD.zone) || {...plAt(e), s: PG.pw / PG.W0}; el._zone = PD.zone; el._down = PD.zone === "lib" && !PD.start; el.classList.toggle("down", el._down);
    el.classList.add("still"); plPut(el, {x: p.x, y: p.y, r: 0, s: p.s}); el.offsetWidth; el.classList.remove("still");
  }
  if (el._gone){ clearTimeout(el._gone); el._gone = 0; }
  clearTimeout(el._zT); el._zT = 0;
  const r = el._in.getBoundingClientRect(), t = el._t, c = {x: r.left + r.width / 2 - PG.ox, y: r.top + r.height / 2 - PG.oy}, m = plMid(), p = {x: PD.x0 - PG.ox, y: PD.y0 - PG.oy};
  const v = plRot({x: p.x - c.x, y: p.y - c.y}, -t.r);
  PD.o = {x: plClamp(0, m.x + v.x / t.s, PG.W0), y: plClamp(0, m.y + v.y / t.s, PG.H0)};
  PD.r = PD.zone === "bf" && k.tap ? 90 : 0; PD.over = null; PD.el = el; PD.host = PD.zone === "bf" ? k.on : 0; PD.mates = PD.zone === "bf" ? plMates(PD.id) : [];
  plWait(el, 0); el._sh.style.transformOrigin = el._in.style.transformOrigin = `${PD.o.x}px ${PD.o.y}px`;
  el.className = "pc drag" + (el._down ? " down" : "") + (PD.r ? " tapped" : ""); el.style.zIndex = 3000;
  $("#play").classList.add("dragging");
  plFollow(e); plLayout(); plMarks();
}
function plFollow(e){
  const p = plAt(e), el = PD.el, over = plOver(p);
  el.style.transform = `translate(${p.x - PD.o.x}px,${p.y - PD.o.y}px)`;
  let relay = false;
  if (over !== PD.over){
    relay = over === "hand" || PD.over === "hand"; PD.over = over;
    PD.s = plDragScale(over) * 1.06 * (over === "bf" && PD.r ? PL_TAP : 1); PD.now = over === "bf" ? PD.r : 0; el._in.style.transform = `rotate(${PD.now}deg) scale(${PD.s})`; plShade(el, PD.now, PD.s, 1);
    document.querySelectorAll("#plStage .over").forEach(x => x.classList.remove("over"));
    const mark = over === "hand" ? $(plPileOut() ? "#plTokBar" : "#play .pl-handzone") : over === "fan" ? plPileOut() && PD.zone !== PLT.z ? $("#play .pl-handzone") : null : over === "bf" ? null : $(`#plStage [data-pz="${over}"]`); if (mark) mark.classList.add("over");
  }
  if (over === "hand" && plPileOut()) PD.slot = PL.z.hand.length;
  else if (over === "hand"){                               // the hand makes room where it would go
    const n = PL.z.hand.filter(id => id !== PD.id).length, pos = plTokPos(n + 1); let s = 0; while (s < n && p.x > (pos[s].x + pos[s + 1].x) / 2) s++;
    if (s !== PD.slot || relay){ PD.slot = s; relay = true; }
  }
  if (over === "fan" && PLT.set){ const n = PLT.ids.filter(id => id !== PD.id).length, pos = plTokPos(n + 1); let s = 0; while (s < n && p.x > (pos[s].x + pos[s + 1].x) / 2) s++; if (s !== PD.slot || relay){ PD.slot = s; relay = true; } }          // (Scry: the order in the row is the order on top of the library)
  const m = plMid(), q = plRot({x: (m.x - PD.o.x) * PD.s, y: (m.y - PD.o.y) * PD.s}, PD.now); PD.c = {x: p.x + q.x, y: p.y + q.y};
  plLean([el, ...(PD.zone === "bf" ? [...plHangs(PD.id), ...PD.mates.flatMap(m => [m.id, ...plHangs(m.id)])] : []).map(x => PLE.get(x)).filter(Boolean)], p);
  if (PL.dice.some(d => d.on === PD.id)) plDiceFollow(PD.id, PD.c, PD.s * PG.W0 / PG.bw, PD.now);
  plLinkFollow(); if (PD.mates.length) plMatesFollow(); else plLinkSeek(p);
  if (relay){ plLayout(); plLinkFollow(); plMatesFollow(); }
}
function plMove(e){
  if (!PD || e.pointerId !== PD.pid) return;
  if (PD.browse){ plBrowse(e); return; }
  if (!PD.moved){
    if (Math.hypot(e.clientX - PD.x0, e.clientY - PD.y0) < PD.slop) return;
    if (e.pointerType !== "mouse" && PD.id && (PD.zone === "hand" || plInFan(PD.id)) && Math.abs(e.clientX - PD.x0) > Math.abs(e.clientY - PD.y0) * 1.7){          // (clearly sideways: slanting up already takes the card you hold)
       clearTimeout(plHoldT); plTapped.id = 0; PD.browse = {low: 0, ...(plInRow(PD.id) && PL_ROW.on() ? plRowGrab(e, PD.id) : {})}; plBrowse(e); return; }
    if (!PD.id && PD.zone === "tk" && !PD.card) PD.card = plTokPile()[0];
    if (!PD.id && !PD.card){ clearTimeout(plHoldT); plPeekOff(); return; }
    plLift(e); return;
  }
  plFollow(e);
}
/* Leafing through a row (hand, tokens, graveyard, exile): a finger that slides along it shows each card big as it passes (the owner's idea); up and away takes the one you see along; let go and it stays, like after a tap.
   The mouse does this by itself (plHover). When there are more cards than fit, the row turns instead, like the slider in the card view (tokens.js: PL_ROW). */
function plBrowse(e){
  const b = PD.browse, p = plAt(e), h = PG.hand; b.low = Math.max(b.low, p.y);
  if (p.y < h.y + 4 || b.low - p.y > Math.max(34, h.h * .3)){ PD.browse = null; if (b.turn){ PD.id = plGrown || PD.id; plTurnEnd(); } PD.x0 = e.clientX; PD.y0 = e.clientY; plLift(e); return; }
  if (b.turn){ b.pts.push([performance.now(), e.clientX]); if (b.pts.length > 6) b.pts.shift(); setPos(PL_ROW, plClamp(0, b.pos - (e.clientX - b.x) / b.step, PL_ROW.count() - 1)); return; }
  const id = plRowAt(p.x); if (!id || (PD.id === id && plSel === id)) return; PD.id = id; plSelect(id); clearTimeout(plToolsT);
}
function plUp(e, cancel){
  if (!PD || (e && e.pointerId !== PD.pid)) return;
  clearTimeout(plHoldT); clearTimeout(plLinkT); const h = PD;
  if (h.browse){ PD = null; plTapped.id = 0; if (h.browse.turn) cancel ? glideTo(PL_ROW, Math.round(rowPos(PL_ROW))) : throwRow(PL_ROW, h.browse.pts, h.browse.step); else if (cancel) plSelect(0); else plToolsT = setTimeout(plToolsShow, 150); return; }
  if (!h.moved){ PD = null; if (h.caught && PL_ROW.on() && plR().pos != null){ glideTo(PL_ROW, Math.round(plR().pos)); return; } if (!h.peek && !h.caught && !cancel) plTapOn(h); return; }
  plLeanLet(); const el = h.el, link = cancel ? 0 : h.link, p = e ? plAt(e) : {x: h.x0 - PG.ox, y: h.y0 - PG.oy}, k = plC(h.id), m = plMid(), over = cancel ? null : h.over === "fan" && plPileOut() && !h.born ? PLT.z : h.over;          // (dropped among the spread-out cards: into that pile)
  // the card's middle, with the held point still under the finger
  const mid = s => { const v = plRot({x: (m.x - h.o.x) * s, y: (m.y - h.o.y) * s}, over === "bf" ? h.r : 0); return {x: p.x + v.x, y: p.y + v.y}; };
  const f1 = h.r ? PL_TAP : 1, s1 = plDragScale(h.over) * (h.over === "bf" ? f1 : 1), now = mid(s1 * 1.06), at = mid(plZoneScale("bf") * f1);
  el.classList.add("still"); el._in.style.transformOrigin = el._sh.style.transformOrigin = ""; plPut(el, {up: 1, x: now.x, y: now.y, r: h.over === "bf" ? h.r : 0, s: s1 * 1.06}); el._zone = null; el.offsetWidth; el.classList.remove("still", "drag");
  $("#play").classList.remove("dragging"); document.querySelectorAll("#plStage .over").forEach(x => x.classList.remove("over")); if (h.link) plLinkMark(0);
  PD = null; plTapped.id = 0; if (plPileOut()) plFanBar();
  if (h.panel){ if (h.born) plPanelClose(); else plPanelShow(true); }
  const act = h.born ? fn => { PL.redo = []; fn(); plLinkFix(); plDraw(); } : plAct;
  if (h.born && (!over || over === "tk" || over === "fan")){ PL.undo.pop(); PL.cards.delete(h.id); plDraw(); return; }
  if (over === "tk" && k.tok){ plRemove(h.id); return; }                 // back on the pile: gone
  if (!over || (over === "tk" && !h.mates.length) || (over === h.zone && over !== "bf" && over !== "hand")){ el._zone = h.zone; plDraw(); return; }
  // never under the piles or the bar
  const f = PG.bf, spot = {x: (plClamp(f.x, at.x, f.x + f.w) - PG.vf.x) / PG.vf.w, y: (plClamp(f.y, at.y, f.y + f.h) - PG.vf.y) / PG.vf.h};
  if (h.mates.length){                                 // all the picked cards
    const all = [h.id, ...h.mates.map(m => m.id)], on = plXY(k), dx = spot.x - on.x, dy = spot.y - on.y;
    if (over !== "bf"){ plPickEnd(); if (over === "tk"){ plAct(() => all.filter(id => plC(id).tok).forEach(id => plMoveTo([id], "gy"))); return; } plAct(() => plMoveTo(all, over)); if (over === "lib" && all.every(id => PL.z.lib.includes(id))) plLibSnack(all); return; }
    plAct(() => { for (const id of all){ const q = plC(id), p = plXY(q); Object.assign(q, {x: p.x + dx, y: p.y + dy, on: 0}); } }); return;
  }
  if (over === "bf" && link && PL.z.bf.includes(link)){ act(() => { if (h.zone !== "bf") plMoveTo([h.id], "bf", spot); plLink(h.id, link); plFront(link); }); return; }
  if (h.over === "fan" && PLT && PLT.z === "lib"){          // let go in the library's row: in Scry it goes to that place, in Search it only lies there by kind and name
    if (!PLT.set && h.zone === "look"){ el._zone = "fan"; plDraw(); return; } const row = PLT.ids.filter(id => id !== h.id), next = PLT.set && row[h.slot]; if (PLT.set) PLT.set.add(h.id); el._zone = "fan";
    act(() => { plMoveTo([h.id], "lib", "top"); if (PLT.set){ const l = PL.z.lib; l.splice(l.indexOf(h.id), 1); l.splice(next ? l.indexOf(next) : row.length, 0, h.id); } }); plFanBar(); return;
  }
  if (h.zone === "look" && PLT && PLT.set && over !== "lib"){ PLT.set.delete(h.id); const row = PLT; setTimeout(() => { if (PLT === row && !PLT.set.size) plTokClose(); }, 0); }
  if (over === "bf" && h.zone === "bf"){ plAct(() => { k.x = spot.x; k.y = spot.y; k.on = 0; plFront(h.id); }); return; }
  if (over === "hand" && h.zone === "hand"){ PL.z.hand.splice(PL.z.hand.indexOf(h.id), 1); PL.z.hand.splice(h.slot, 0, h.id); plDraw(); return; }       // only tidying the hand
  act(() => plMoveTo([h.id], over, over === "bf" ? spot : over === "hand" ? h.slot : "top"));
  if (over === "lib" && PL.z.lib.includes(h.id)) plLibSnack([h.id]);
}
/* On the library: it goes on top, with one tap to put it on the bottom or shuffle it in instead. */
let plSnackIds = [];
function plLibSnack(ids){ plSnackIds = ids; plSnack(ids.length > 1 ? `${ids.length} cards on top` : "On top of the library", [["To the bottom", "snackbottom"], ["Shuffle in", "snackshuffle"]]); }
function plTapOn(h){
  const now = performance.now(), twice = h.twice;
  if (h.zone === "bf" && h.id && (PLS || h.mod)){ if (PLS) plPickTap(h.id); else { const s = plSel; plPickStart(s && plZoneOf(s) === "bf" ? s : 0); PLS.add(h.id); plPickDraw(); } return; }
  if (PLS) plPickEnd();
  if (h.zone === "lib"){ plLibDraw(); return; }
  if (h.zone === "tk" && !h.id){ plTokToggle(); return; }
  if ((h.zone === "gy" || h.zone === "ex") && !plInFan(h.id)){ plPileOpen(h.zone); return; }
  if (!h.id){ plSelect(0); return; }
  if (twice){
    plTapped.id = 0; plSelect(0);
    if (h.zone === "bf") plTap(h.id); else plPlay(h.id);
    return;
  }
  plTapped = {id: h.id, t: now, x: h.x0, y: h.y0, big: plGrown === h.id || h.zone !== "bf"};
  if (plSel === h.id && plHov === h.id){ plHov = 0; return; }          // the mouse already showed it: now it stays until you click again or go to another card
  if (plSel === h.id){ plHovNo = h.id; plSelect(0); return; }
  if (plRowGo(h.id)){ plTapped.big = true; return; }          // (a neighbor of the big card in a long row: the row glides on to it)
  plSelect(h.id);
}
const plPlay = id => { if (id < 0){ plTokPlay(id); return; } plSelect(0); if (PLT && PLT.set && PLT.set.delete(id) && !PLT.set.size) plTokClose(); plAct(() => plMoveTo([id], "bf")); plShowCard(id); };
/* Picked: a gold edge at once, and it grows until you can read it; its buttons follow. The same on the table, in the hand, in the command zone, for tokens and in an open graveyard.
   Only on the table it waits until it can't be a double tap any more: there a double tap turns the card, and it would grow for nothing. Everywhere else it grows at once (the owner's wish: no waiting), as a double tap plays it from there anyway.
   tools false: only the edge. */
let plToolsT = 0, plGrowT = 0, plDownT = -1e4;
const PL_TWICE = 240;      // counted from the first press: by then the second press of a double tap has come
function plSelect(id, tools = true){
  clearTimeout(plToolsT); clearTimeout(plGrowT);
  const later = () => {
    if (!id || !tools){ plGrow(0); return; } if (plGrown !== id) plGrow(0);
    const go = () => { if (!PL || plSel !== id || !plC(id)) return; if (!plC(id).down) plGrow(id); plToolsT = setTimeout(plToolsShow, Math.max(150, left())); }, left = () => PL_TWICE - (performance.now() - plDownT), wait = plZoneOf(id) === "bf" ? left() : 0; wait > 0 ? plGrowT = setTimeout(go, wait) : go();
  };
  if (id === plSel){ later(); return; }
  if (id) plDieSelect(0);
  const was = plSel; plSel = id; plToolsHide();
  if (PLE.get(was)) PLE.get(was).classList.remove("sel");
  const el = PLE.get(id); if (el) el.classList.add("sel");
  later();
}
/* ---------------- Reading a card ---------------- */
addEventListener("pointerdown", e => { plClickAt = {x: e.clientX, y: e.clientY}; }, true);
let plClickAt = {x: -99, y: -99};
let plPeekAt = -1e4;       // when it was last seen
function plPeekOff(){ clearTimeout(plPeekT); if (!$("#plPeek").hidden) plPeekAt = performance.now(); plHide($("#plPeek"), "scale(.94)", 100); }
/* Mouse: rest on a pile or a card in a list for a moment and it shows big right beside it; from there on to the next card, almost at once. */
function plPeekOn(e){
  if (e.pointerType !== "mouse" || PD || DD || !PL || Math.hypot(e.clientX - plClickAt.x, e.clientY - plClickAt.y) < 5) return;       // (a card that moved under a mouse that just clicked: no)
  const el = e.target.closest(".pc, .pb, [data-pz=tk] .pl-slot"); if (!el || PZ){ return; }
  if (/^(hand|fan|bf|cz)$/.test(el._zone || "")) return;          // (those grow at their place: plHover)
  const id = +(el.dataset.pc || el.dataset.pick || 0), tok = el.dataset.tokadd != null ? PP && PP.list && PP.list[+el.dataset.tokadd] : el.classList.contains("pl-slot") ? plTokPile()[0] : null, k = tok ? {card: tok} : id && plC(id);
  plPeekOff(); if (!k || k.down || (id && id === plGrown) || (el._down && el._zone === "lib")) return;
  plPeekT = setTimeout(() => {
    const p = $("#plPeek"); if (PD || DD || PZ || !PL || !el.isConnected || (id && id === plGrown)) return;
    const w = Math.min(PG.up, innerWidth * .4), h = w * 88 / 63, b = (el._in || el).getBoundingClientRect(), s = plBeside(b, w, h);
    p.innerHTML = plCardBig(k); p.style.setProperty("--w0", w + "px"); Object.assign(p.style, {left: s.x + "px", top: s.y + "px"}); plShow(p); if (!REDUCED.matches) p.animate([{opacity: 0, transform: `translate(${s.dx * -10}px,${s.dy * -10}px) scale(.95)`}, {opacity: 1, transform: "none"}], {duration: 130, easing: EASE});
  }, performance.now() - plPeekAt < 260 ? 70 : 340);
}
/* The mouse on a card = a click on it, everywhere (the owner's wish: no difference): it grows at its place, with its buttons, and closes when you leave it. A click only makes it stay.
   In the hand (and what lies spread out there) the place in the row counts, not the big card lying over its neighbors, so you can go along the row. On the table a big card stays while you move over it to its buttons;
   resting on a neighbor under it goes on to that one. Piles and lists, where a click does something else, show the card beside them (plPeekOn). */
let plHov = 0, plHovNo = 0, plHovWant = 0, plHovT = 0;          // shown by the mouse; just closed with a click (not again right away); the one coming next
function plUnder(p){          // the card on the table at this place, as if none were big
  for (const id of [...PL.z.bf].reverse()){ const k = plC(id), q = plBfPos(k), w = PG.bw * plTapS(k) / 2, h = w * 88 / 63; if (Math.abs(p.x - q.x) < (k.tap ? h : w) && Math.abs(p.y - q.y) < (k.tap ? w : h)) return k.down ? 0 : id; } return 0;
}
/* [the card the mouse means, how long to wait in ms, only once the mouse rests] */
function plHovAt(e){
  const p = plAt(e), h = PG.hand, open = plSel, t = e.target, el = t.closest(".pc"), on = +(el && el.dataset.pc || 0), over = open && on === open, zone = open ? plZoneOf(open) : "", table = zone === "bf" || zone === "cz";
  if (open && (t.closest("#plTools") || t.closest(".die") && plGrown === open)) return [open];
  if (over && zone === "cz" && plHov === open){          // the big commander lies over the other piles and Next turn: going there closes it
    const at = (q, w, h) => Math.abs(p.x - q.x) < w / 2 && Math.abs(p.y - q.y) < h / 2; if (Object.keys(PG.pile).some(k => k !== "cz" && at(PG.pile[k], PG.pw, PG.pw * 88 / 63))) return [0, 40];
    const r = $("#plGame").getBoundingClientRect(); if (e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom) return [0, 180, true];
  }
  if (over && table){ const u = plHov === open && zone === "bf" ? plUnder(p) : 0; return u && u !== open ? [u, 330, true] : [open]; }
  if (t.closest("button, .pl-tokbar, .pl-keep, .pl-snack, .pl-bar, .pl-game")) return [0, 90];
  if (plSkimOn(p) && plGrown && plInRow(plGrown)) return [plGrown];
  if (p.y > h.y + 4 && (!el || /^(hand|fan)$/.test(el._zone || ""))){ const ids = plR().ids, i = plTokPos(ids.length).findIndex(q => Math.abs(q.x - p.x) <= PG.hw / 2); if (i >= 0) return [ids[i], plHov && plHov === open ? 25 : 90]; }
  if (over) return $("#plTools").hidden ? [0, 60] : [open];
  if (on && /^(bf|cz)$/.test(plZoneOf(on)) && !plC(on).down && !(el._busy > performance.now())) return [on, performance.now() - plHovAway < 260 ? 90 : 240, true];
  return [0, 90];
}
let plHovAway = -1e4;       // when the last one closed: from there on to the next, almost at once
function plHover(e){
  if (e.pointerType !== "mouse" || !PL || !PG || PD || DD || PZ || PP || PLFX || PLS || PL.closing || plHold || flowGo || e.buttons || Math.hypot(e.clientX - plClickAt.x, e.clientY - plClickAt.y) < 5) return plHoverOff();
  // a row with more cards than fit goes along with the mouse (after a moment, so that only crossing it does nothing)
  if (plSkimOn(plAt(e)) && !e.target.closest("button, .pl-tokbar, #plTools") && /^(fan|hand)?$/.test((e.target.closest(".pc") || {})._zone || "")){ const x = plAt(e).x; if (plHov && plHov === plSel || plR().want != null){ plHoverOff(); plSkim(x); } else { plR().mx0 = x; if (!plHovT){ plHovWant = 0; plHovT = setTimeout(() => { plHovT = 0; if (PL && !PD && !PZ && !PP && PL_ROW.on()) plSkim(plR().mx0); }, 90); } } return; }
  plSkimOff();
  const [id, ms = 0, rest] = plHovAt(e), mine = plHov && plHov === plSel; if (id !== plHovNo) plHovNo = 0;
  if (id === plSel || !id && !mine || id && id === plHovNo) return plHoverOff();
  if (id === plHovWant && plHovT && !rest) return;
  plHoverOff(); plHovWant = id;
  plHovT = setTimeout(() => { plHovT = 0; if (!PL || PD || DD || PZ || PP || PLFX || PL.closing || id && !plC(id)) return; if (!id) plHovAway = performance.now(); plHov = id; plSelect(id); }, ms);
}
function plHoverOff(){ clearTimeout(plHovT); plHovT = 0; }
/* A place of w × h right next to the box b, never over it: above cards at the bottom of the screen, else to the right, or the left. */
function plBeside(b, w, h){
  const W = innerWidth, H = innerHeight, m = 12, x = b.left + b.width / 2, y = b.top + b.height / 2, at = {
    up: [plClamp(8, x - w / 2, W - w - 8), b.top - m - h, 0, -1], right: [b.right + m, plClamp(8, y - h / 2, H - h - 8), 1, 0], left: [b.left - m - w, plClamp(8, y - h / 2, H - h - 8), -1, 0]};
  const fits = {up: at.up[1] >= 8, right: at.right[0] + w <= W - 8, left: at.left[0] >= 8}, k = (y > H * .7 ? ["up", "right", "left"] : ["right", "left", "up"]).find(k => fits[k]) || (x < W / 2 ? "right" : "left");
  return {x: plClamp(8, at[k][0], W - w - 8), y: Math.max(8, at[k][1]), dx: at[k][2], dy: at[k][3]};
}
/* ---------------- Zooming and moving the table ---------------- */
let PZ = null;            // two fingers: {a, b, d, mid, cam}; or one finger / the mouse on the empty table: {pan, pid, x, y, cam}
const plPts = new Map();  // the fingers on the screen
const plTwo = () => { const [a, b] = [...plPts.values()]; return {d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mid: {x: (a.x + b.x) / 2 - PG.ox, y: (a.y + b.y) / 2 - PG.oy}}; };
function plPinchStart(){
  if (plPts.size !== 2 || PP || (PD && PD.moved) || (DD && DD.moved)) return false;
  clearTimeout(plHoldT); clearTimeout(plBoxT); plPeekOff(); PD = null; DD = null; if (plR().pos != null) plTurnEnd(); plSelect(0); if (PZ && PZ.box) plBoxEnd(); PZ = {...plTwo(), cam: {...PCAM}}; return true;
}
function plPanStart(e){
  const now = performance.now(), again = plEmpty && now - plEmpty.t < 320 && Math.hypot(e.clientX - plEmpty.x, e.clientY - plEmpty.y) < 30; plEmpty = {t: now, x: e.clientX, y: e.clientY};
  const p = plAt(e), f = PG.bf; if (p.x < f.x || p.x > f.x + f.w || p.y < f.y || p.y > f.y + f.h) return;
  if (PLS || e.shiftKey){ PZ = {pan: true, box: true, pid: e.pointerId, x: e.clientX, y: e.clientY, cam: {...PCAM}}; return; }
  if (again){ plEmpty = null; plCamHome() && !plCamOut() ? plCamAt(2.2, p) : plCamFit(); plCamDraw(true, true); return; }          // double tap on the empty table: everything in view again, or closer
  plPan(e, true);
}
let plBoxT = 0;
function plPan(e, box){ PZ = {pan: true, pid: e.pointerId, x: e.clientX, y: e.clientY, cam: {...PCAM}}; clearTimeout(plBoxT); if (box) plBoxT = setTimeout(plBoxHold, 300); }
const plWheelWas = {t: 0, d: 0}; let plEmpty = null, plCamRaf = 0, plWheelT = 0;
function plZoomWire(){
  const root = $("#play"), frame = () => { if (!plCamRaf) plCamRaf = requestAnimationFrame(() => { plCamRaf = 0; if (PL && PZ) plCamDraw(); }); };
  root.addEventListener("pointerdown", e => { if (e.pointerType === "touch" && !e.target.closest(".pl-bar,.pl-panel,.pl-look")){ if (e.isPrimary) plPts.clear(); plPts.set(e.pointerId, {x: e.clientX, y: e.clientY}); } }, true);
  addEventListener("pointermove", e => {
    if (plPts.has(e.pointerId)) plPts.set(e.pointerId, {x: e.clientX, y: e.clientY}); if (!PZ || !PL) return;
    if (PZ.pan){ if (e.pointerId !== PZ.pid) return; if (PZ.box){ plBoxMove(e); return; } PCAM.u = PZ.cam.u - (e.clientX - PZ.x) / (PG.bf.w * PCAM.z); PCAM.v = PZ.cam.v - (e.clientY - PZ.y) / (PG.bf.h * PCAM.z); if (Math.hypot(e.clientX - PZ.x, e.clientY - PZ.y) > 6){ PZ.on = true; clearTimeout(plBoxT); plEmpty = null; $("#play").classList.add("dragging"); } if (!PZ.on) return; }
    else { if (plPts.size < 2) return; const t = plTwo(); plCamAt(PZ.cam.z * t.d / PZ.d, PZ.mid, PZ.cam, t.mid); }
    frame();
  });
  const up = e => { plPts.delete(e.pointerId); if (PZ && (PZ.pan ? e.pointerId === PZ.pid : plPts.size < 2)){ clearTimeout(plBoxT); const tapped = PZ.pan && !PZ.on; if (PZ.pan && !PZ.on && !PZ.box && !PZ.had) plTokClose(); const moved = (!PZ.pan || PZ.on) && !PZ.box; if (PZ.box) plBoxEnd(); if (tapped && PLS) plPickEnd(); PZ = null; plTapped.id = 0; $("#play").classList.remove("dragging"); if (moved && PL && !PL.closing) plCamDraw(true); } };
  addEventListener("pointerup", up); addEventListener("pointercancel", up);
  root.addEventListener("wheel", e => {
    if (!PL || PP || PLFX || (PD && PD.moved) || e.target.closest(".die,.pl-panel,.pl-look,.pl-bar,.pl-game")) return; e.preventDefault(); plPeekOff();
    const p = plAt(e), g = PG;
    // two fingers on a trackpad move the table, pinching them or a mouse wheel zooms
    if (!e.ctrlKey && plSkimOn(p)){ const d = (e.deltaX || e.deltaY) * (e.deltaMode ? 40 : 1), now = performance.now(); if (now - plWheelWas.t > 200) plWheelWas.d = 0; plWheelWas.t = now; plWheelWas.d += d; const n = Math.trunc(plWheelWas.d / 40); if (!n) return; plWheelWas.d = Math.abs(d) >= 40 ? 0 : plWheelWas.d - n * 40; clearTimeout(plHovT); plHovT = 0; plR().mx = p.x; plSkim(null, Math.abs(d) >= 40 ? Math.sign(d) : n); return; }          // (one notch of a wheel, or a bit of a trackpad swipe = one card)
    if (plSel) plSelect(0);
    if (!e.ctrlKey && !e.deltaMode && (e.deltaX || Math.abs(e.deltaY) < 40)){ PCAM.u += e.deltaX / (g.bf.w * PCAM.z); PCAM.v += e.deltaY / (g.bf.h * PCAM.z); }
    else plCamAt(PCAM.z * Math.exp(-plClamp(-120, e.deltaY * (e.deltaMode ? 24 : 1), 120) * (e.ctrlKey ? .012 : .0022)), p); plCamDraw(); clearTimeout(plWheelT); plWheelT = setTimeout(() => { if (PL && !PL.closing) plCamDraw(true); }, 160);
  }, {passive: false});
}
/* The library: a tap draws a card. */
function plLibDraw(){ if (!REDUCED.matches && PL.z.lib.length) $('#plStage [data-pz="lib"] .pl-slot').animate([{transform: "scale(.94)"}, {transform: "none"}], {duration: 160, easing: "ease-out"}); plDrawCards(1); }
/* What else a pile can do, right above it. Mill and Exile take one card with every press. */
function plStrip(of, html, q){          // q: {x, y (its middle), w, h}
  const t = $("#plLibTools"), same = !t.hidden && t._of === of; if (same){ plLibToolsHide(); return; } plSelect(0); plDieSelect(0); plHideSnack(); t._of = of; t.innerHTML = html;
  plShow(t); const w = t.offsetWidth, h = t.offsetHeight;  t.style.left = plClamp(PG.ox + 6, PG.ox + q.x - w / 2, PG.ox + PG.W - w - 6) + "px"; t.style.top = plClamp(6, PG.oy + q.y - q.h / 2 - h - 16, PG.oy + PG.H - h - 6) + "px";
  if (!REDUCED.matches) t.animate([{opacity: 0, transform: "translateY(8px) scale(.95)"}, {opacity: 1, transform: "none"}], {duration: 140, easing: "ease-out"});
}
const plLibTools = () => plStrip("lib", plBtn("liblook", PL_ICO.look, "Scry", "Look at the top card, or more, and choose where it goes") + plBtn("libtop:gy", PL_ICO.gy, "Mill", "The top card to the graveyard. Press again for the next one") + plBtn("libtop:ex", PL_ICO.ex, "Exile", "Exile the top card. Press again for the next one") + plBtn("search", I.search, "Search", "Search the whole library") + plBtn("shuffle", PL_ICO.shuf, "Shuffle", "Shuffle the library"), {...PG.pile.lib, w: PG.pw, h: PG.pw * 88 / 63});
const plHandTools = () => plStrip("hand", plBtn("hand:sort", PL_ICO.sort, "Sort", "Lands first, then by cost") + plBtn("hand:gy", PL_ICO.gy, "Discard all", "Your whole hand to the graveyard") + plBtn("hand:mix", PL_ICO.shuf, "Shuffle in", "Shuffle your whole hand into the library"), {x: parseFloat($("#plHandBtn").style.left), y: PG.hand.y + PG.hand.h / 2, w: PG.hw, h: PG.hand.h - 16});
const plLibToolsHide = () => plHide($("#plLibTools"), "scale(.95)", 90);
function plWire(){
  const root = $("#play"); plZoomWire(); plDiceWire();
  root.addEventListener("pointerdown", e => { if (!e.target.closest("#plLibTools,[data-pa=libmenu],[data-pa=handmenu],[data-pa=\"pile:lib\"]")) plLibToolsHide(); }, true);
  root.addEventListener("pointerdown", plDown);
  root.addEventListener("pointermove", plHover); root.addEventListener("pointerleave", () => { plHoverOff(); if (plHov && plHov === plSel && !PD) plSelect(0); });
  root.addEventListener("pointerover", plPeekOn); root.addEventListener("pointerout", e => { if (e.target.closest(".pc, .pb, .pl-slot")) plPeekOff(); });
  root.addEventListener("contextmenu", e => {
    if (e.target.closest("input")) return; e.preventDefault(); if (!PL || PLFX || e.target.closest(".pl-panel,.pl-look,.pl-tools,.pl-bar,.pl-game,.pl-pickbar") || (PD && PD.moved)) return;
    const hit = plPick(e); clearTimeout(plHoldT); if (hit && HOVER.matches && !(PD && PD.peek) && !DD && !e.target.closest(".die")){ PD = null; plTapped.id = 0; plMenuFor(hit); }
  });
  addEventListener("pointermove", plMove);
  addEventListener("pointerup", e => plUp(e)); addEventListener("pointercancel", e => plUp(e, true));
  addEventListener("touchmove", e => { if (((PD && (PD.moved || PD.peek)) || DD || PZ || (plGrab && plGrab.held)) && e.cancelable) e.preventDefault(); }, {passive: false});
}
