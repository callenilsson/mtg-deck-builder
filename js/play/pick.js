"use strict";
/* Play: several cards at once (attack with five, tap six lands, sweep the table). Hold the empty table and draw a box around them (computers also: Shift + drag, Shift + click);
   tap more cards to add them or take them out. Drag one and all of them come along, anywhere; Tap turns them all. A tap on the empty table ends it. */
let PLS = null;           // the picked cards while selecting: a Set of ids, or null
const plPicked = () => PLS ? PL.z.bf.filter(id => PLS.has(id)) : [];
function plPickStart(id){ const was = PLS; plPanelClose(); plTokClose(); plSelect(0); plDieSelect(0); plHideSnack(); PLS = was || new Set(); if (id) PLS.add(id); $("#play").classList.add("picking"); plPickDraw(); }
function plPickEnd(){ if (!PLS) return; PLS = null; $("#play").classList.remove("picking"); plHide($("#plPickBar"), "translateY(8px)", 130); PLE.forEach(el => el.classList.remove("picked")); plKeepBar(); }
function plPickTap(id){ PLS.has(id) ? PLS.delete(id) : PLS.add(id); navigator.vibrate?.(5); if (PLS.size) plPickDraw(); else plPickEnd(); }
function plPickDraw(){
  if (!PLS) return; for (const id of [...PLS]) if (!PL.z.bf.includes(id)) PLS.delete(id);
  PLE.forEach((el, id) => el.classList.toggle("picked", PLS.has(id))); $("#plKeep").hidden = true; const b = $("#plPickBar"), n = PLS.size; if (!n){ b.hidden = true; return; }
  const h = `<span><b>${n} card${n > 1 ? "s" : ""}</b><small>Drag one to move them all</small></span><button class="btn" data-pa="picktap">${plPicked().every(id => plC(id).tap) ? "Untap" : "Tap"}</button><button class="btn primary" data-pa="pickend">Done</button>`; if (b._h !== h){ b._h = h; b.innerHTML = h; }
  if (b.hidden){ plShow(b); if (!REDUCED.matches) b.animate([{opacity: 0, transform: "translate(-50%,10px)"}, {opacity: 1, transform: "translate(-50%,0)"}], {duration: 190, easing: EASE}); }
}
/* All tapped: untap them; else tap them all. */
function plPickTurn(){ const ids = plPicked(), tap = !ids.every(id => plC(id).tap); if (ids.length) plAct(() => ids.forEach(id => { plC(id).tap = tap; })); }
/* ---------------- A box on the empty table ---------------- */
/* A finger held on the empty table: from here you draw a box. */
function plBoxHold(){
  if (!PZ || !PZ.pan || PZ.on || !PL) return; PZ.box = true; plEmpty = null; navigator.vibrate?.(8); const p = plAt({clientX: PZ.x, clientY: PZ.y}), el = document.createElement("div"); el.className = "pl-box dot"; Object.assign(el.style, {left: p.x - 24 + "px", top: p.y - 24 + "px", width: "48px", height: "48px"}); $("#play .pl-box")?.remove(); $("#plStage").appendChild(el);
  if (!REDUCED.matches) el.animate([{transform: "scale(.4)", opacity: 0}, {transform: "none", opacity: 1}], {duration: 150, easing: EASE});
}
function plBoxMove(e){
  let el = $("#play .pl-box"); if (!el){ el = document.createElement("div"); el.className = "pl-box"; $("#plStage").appendChild(el); }
  if (!PZ.on && Math.abs(e.clientX - PZ.x) + Math.abs(e.clientY - PZ.y) <= 10) return;
  const a = plAt({clientX: PZ.x, clientY: PZ.y}), p = plAt(e), x = Math.min(a.x, p.x), y = Math.min(a.y, p.y), w = Math.abs(a.x - p.x), h = Math.abs(a.y - p.y); Object.assign(el.style, {left: x + "px", top: y + "px", width: w + "px", height: h + "px"});
  if (w + h > 10) PZ.on = true; if (!PZ.on) return; el.classList.remove("dot"); if (!PLS) plPickStart(0); PZ.had = PZ.had || new Set(PLS);
  PLS = new Set(PZ.had); for (const id of PL.z.bf){ const k = plC(id), c = plBfPos(k), cw = (k.tap ? PG.bh : PG.bw) * .3, ch = (k.tap ? PG.bw : PG.bh) * .3; if (c.x + cw > x && c.x - cw < x + w && c.y + ch > y && c.y - ch < y + h) PLS.add(id); }
  PLE.forEach((q, id) => q.classList.toggle("picked", PLS.has(id)));
}
function plBoxEnd(){ $("#play .pl-box")?.remove(); if (PLS && !PLS.size) plPickEnd(); else if (PLS) plPickDraw(); }
/* ---------------- Dragging one of them takes the others along ---------------- */
function plMates(id){ if (!PLS || !PLS.has(id)) return []; const at = plBfPos(plC(id)); return plPicked().filter(x => x !== id && !PLS.has(plC(x).on)).map(x => { const p = plBfPos(plC(x)); return {id: x, dx: p.x - at.x, dy: p.y - at.y}; }); }
function plMatesFollow(){
  const put = (x, p, z) => { const el = PLE.get(x), k = plC(x); if (!el || !el._t) return; el.classList.add("still", "lift"); el.style.zIndex = z; plPut(el, {...el._t, ...p, up: 1}); if (PL.dice.some(d => d.on === x)) plDiceFollow(x, p, plTapS(k), k.tap ? 90 : 0); };
  PD.mates.forEach((m, i) => { const p = {x: PD.c.x + m.dx, y: PD.c.y + m.dy}; plHangs(m.id).forEach((x, j) => put(x, {x: p.x, y: p.y - plHangUp(plC(x)) * PG.bh}, 2000 + i * 12 + j)); put(m.id, p, 2010 + i * 12); });
}
