"use strict";
/* Play: several cards at once (attack with five, tap six lands, sweep the table). Start with Select on a card, or Shift / Ctrl + click.
   Then tap cards, or draw a box around them on the empty table; the row over the hand says what happens to all of them. Dragging one takes them all. */
let PLS = null;           // the picked cards while selecting: a Set of ids, or null
const plPicked = () => PLS ? PL.z.bf.filter(id => PLS.has(id)) : [];
function plPickStart(id){ const was = PLS; plPanelClose(); plTokClose(); plSelect(0); plDieSelect(0); plHideSnack(); PLS = was || new Set(); if (id) PLS.add(id); $("#play").classList.add("picking"); plPickDraw(); }
function plPickEnd(){ if (!PLS) return; PLS = null; $("#play").classList.remove("picking"); plHide($("#plPickBar"), "translateY(30px)", 150); PLE.forEach(el => el.classList.remove("picked")); plKeepBar(); }
function plPickTap(id){ PLS.has(id) ? PLS.delete(id) : PLS.add(id); navigator.vibrate?.(5); plPickDraw(); }
const PL_KINDS = {lands: ["Lands", k => plLand(k)], creatures: ["Creatures", k => /Creature/.test(k.card.type || "")], tokens: ["Tokens", k => k.tok], all: ["All", () => true]};
/* All of a kind; again: none of them. */
const plPickable = () => PL.o ? PL.z.bf.filter(id => plHalf(plC(id)) === PL.p) : PL.z.bf;
function plPickKind(w){ const ids = plPickable().filter(id => PL_KINDS[w][1](plC(id))), on = ids.every(id => PLS.has(id)); ids.forEach(id => on ? PLS.delete(id) : PLS.add(id)); plPickDraw(); }
function plPickDraw(){
  if (!PLS) return; for (const id of [...PLS]) if (!PL.z.bf.includes(id)) PLS.delete(id);
  PLE.forEach((el, id) => el.classList.toggle("picked", PLS.has(id))); $("#plKeep").hidden = true;
  const b = $("#plPickBar"), n = PLS.size, g = PG, bt = (w, ico, t) => plBtn("pickdo:" + w, ico, t);
  b.innerHTML = `<div class="pk-top"><b>${n ? `${n} card${n > 1 ? "s" : ""}` : "Tap cards"}</b><span>${Object.entries(PL_KINDS).filter(([, [, f]]) => plPickable().some(id => f(plC(id)))).map(([w, [t]]) => `<button data-pa="pickkind:${w}">${t}</button>`).join("")}</span><button class="pk-done" data-pa="pickend">Done</button></div>
    <div class="pk-do ${n ? "" : "off"}">${bt("tap", PL_ICO.tap, "Tap")}${bt("untap", PL_ICO.untap, "Untap")}${bt("hand", PL_ICO.hand, "Hand")}${bt("gy", PL_ICO.gy, "Graveyard")}${bt("ex", PL_ICO.ex, "Exile")}${bt("mix", PL_ICO.lib, "Shuffle in")}</div>`;
  const y = g.mode === "port" ? g.hand.y : g.hand.y - 7; Object.assign(b.style, {left: g.hand.x + "px", width: g.hand.w + "px", top: y + "px", height: g.H - y + "px"}); if (b.hidden){ plShow(b); if (!REDUCED.matches) b.animate([{opacity: 0, transform: "translateY(36px)"}, {opacity: 1, transform: "none"}], {duration: 190, easing: EASE}); }
}
function plPickDo(w){
  const ids = plPicked(); if (!ids.length) return;
  if (w === "tap" || w === "untap"){ plAct(() => ids.forEach(id => { plC(id).tap = w === "tap"; })); return; }
  plPickEnd(); plSendTo(ids, w);
}
/* ---------------- A box on the empty table ---------------- */
function plBoxMove(e){
  let el = $("#play .pl-box"); if (!el){ el = document.createElement("div"); el.className = "pl-box"; $("#plStage").appendChild(el); }
  const a = plAt({clientX: PZ.x, clientY: PZ.y}), p = plAt(e), x = Math.min(a.x, p.x), y = Math.min(a.y, p.y), w = Math.abs(a.x - p.x), h = Math.abs(a.y - p.y); Object.assign(el.style, {left: x + "px", top: y + "px", width: w + "px", height: h + "px"});
  PZ.on = w + h > 10; if (!PZ.on) return; if (!PLS) plPickStart(0); PZ.had = PZ.had || new Set(PLS);
  PLS = new Set(PZ.had); for (const id of PL.z.bf){ const k = plC(id), c = plBfPos(k), cw = (k.tap ? PG.bh : PG.bw) * .3, ch = (k.tap ? PG.bw : PG.bh) * .3; if (c.x + cw > x && c.x - cw < x + w && c.y + ch > y && c.y - ch < y + h) PLS.add(id); }
  PLE.forEach((q, id) => q.classList.toggle("picked", PLS.has(id)));
}
function plBoxEnd(){ $("#play .pl-box")?.remove(); if (PLS) plPickDraw(); }
/* ---------------- Dragging one of them takes the others along ---------------- */
function plMates(id){ if (!PLS || !PLS.has(id)) return []; const at = plBfPos(plC(id)); return plPicked().filter(x => x !== id && !PLS.has(plC(x).on)).map(x => { const p = plBfPos(plC(x)); return {id: x, dx: p.x - at.x, dy: p.y - at.y}; }); }
function plMatesFollow(){
  const put = (x, p, z) => { const el = PLE.get(x), k = plC(x); if (!el || !el._t) return; el.classList.add("still"); el.style.zIndex = z; plPut(el, {...el._t, ...p}); if (PL.dice.some(d => d.on === x)) plDiceFollow(x, p, plTapS(k), k.tap ? 90 : 0); };
  PD.mates.forEach((m, i) => { const p = {x: PD.c.x + m.dx, y: PD.c.y + m.dy}; plHangs(m.id).forEach((x, j) => put(x, {x: p.x, y: p.y - plHangUp(plC(x)) * PG.bh}, 2000 + i * 12 + j)); put(m.id, p, 2010 + i * 12); });
}
