"use strict";
/* Play: the lands share one pile, like on a real table: the ones you can use upright, the tapped ones sideways next to them.
   Tap the pile to choose which lands to tap. They can also be spread out on the table in rows (UI.playLoose), and one land can lie anywhere: drag it out. PL.z.ld keeps them in the order they came. */
const plInPlay = () => [...PL.z.bf, ...PL.z.ld];
const plLandAt = () => { const a = UI.playLands || {x: 0, y: 1}, g = PG, w = g.lw, h = w * 88 / 63, full = w * 1.45 + h * .8; return {x: g.vf.x + 6 + a.x * Math.max(0, g.vf.w - full - 12), y: g.vf.y + 6 + a.y * Math.max(0, g.vf.h - h - g.lc - 14)}; };
/* The room the pile takes (and is kept free for it), on the stage. */
function plLandBox(){ const p = plLandAt(), w = PG.lw, h = w * 88 / 63; return {x: p.x, y: p.y, w: w * 1.45 + h * .8, h: h + PG.lc + 4}; }
/* A few cards to show for a group: one of each name first, so you see which colors are there. */
function plLandShow(ids, max){
  if (ids.length <= max) return ids; const names = new Set(), pick = new Set();
  for (const id of ids){ const n = plC(id).card.name; if (pick.size < max && !names.has(n)){ names.add(n); pick.add(id); } }
  for (const id of ids) if (pick.size < max) pick.add(id);
  return ids.filter(id => pick.has(id));
}
/* Where the shown lands lie. */
function plLandWant(w, dragging){
  const g = PG, at = plLandAt(), W = g.lw, H = W * 88 / 63, step = W * .15, all = PL.z.ld.filter(id => id !== dragging), up = plLandShow(all.filter(id => !plC(id).tap), 4), tp = plLandShow(all.filter(id => plC(id).tap), 4), s = W / g.W0;
  up.forEach((id, i) => w.set(id, {x: at.x + W / 2 + i * step, y: at.y + H / 2, r: 0, s, z: 10 + i, down: false, zone: "ld"}));
  const x0 = up.length ? at.x + (up.length - 1) * step + W * .74 : at.x;
  tp.forEach((id, i) => w.set(id, {x: x0 + H / 2, y: at.y + H - W / 2 - (tp.length - 1 - i) * step * .8, r: 90, s, z: 4 + i, down: false, zone: "ld"}));
}
function plLandMarks(){
  const el = $("#plLands"), n = PL.z.ld.length, up = PL.z.ld.filter(id => !plC(id).tap).length, drag = PD && PD.moved && plLand(plC(PD.id)), b = plLandBox();
  el.hidden = !n && !drag; el.classList.toggle("empty", !n); el.classList.toggle("done", n > 0 && !up);
  Object.assign(el.style, {left: b.x + "px", top: b.y + "px", width: PG.lw + "px", height: PG.lw * 88 / 63 + "px"});
  $("#plLands .ld-chip").innerHTML = n ? `<b>${up}</b>${up < n ? `<span>of ${n}</span>` : ""}<span>land${(up < n ? n : up) === 1 ? "" : "s"}</span>` : "<span>Lands</span>";
}
/* Spread out: rows just below the starting part of the table, the same names together. Gives each land its place. */
function plLandRows(ids){
  const g = PG, w = g.bw1 / g.bf.w, h = g.bw1 * 88 / 63 / g.bf.h, sorted = [...ids].sort((a, b) => plName(plC(a)).localeCompare(plName(plC(b))) || a - b); let x = w * .75, y = 1 + h * .62, was = null;
  for (const id of sorted){ const n = plName(plC(id)); if (was != null) x += n === was ? w * .74 : w * 1.5; if (x > 1 - w * .72){ x = w * .75; y += h * 1.12; } Object.assign(plC(id), {x, y}); was = n; }
}
const plLoose = () => PL.z.bf.filter(id => plLand(plC(id)));
function plLandSpread(){ const ids = [...PL.z.ld]; UI.playLoose = true; saveUI(); plPanelClose(); if (!ids.length) return; plAct(() => { plMoveTo(ids, "bf"); plLandRows(plLoose()); }); plCamFit(); plCamDraw(true, true); }
function plLandCollect(){ UI.playLoose = false; saveUI(); const ids = plLoose(); if (ids.length) plAct(() => plMoveTo(ids, "ld")); if (!plCamOut() && PCAM.z < 1){ plCamFit(); plCamDraw(true, true); } }
/* Playing a land: onto the pile, or into the rows. */
function plLandPlay(id){ plAct(() => { if (UI.playLoose){ plMoveTo([id], "bf"); plLandRows(plLoose()); } else plMoveTo([id], "ld"); }); plShowCard(id); }
/* ---------------- The list ---------------- */
const plLandSort = () => [...PL.z.ld].sort((a, b) => plName(plC(a)).localeCompare(plName(plC(b))) || a - b);
const plLandHead = () => { const n = PL.z.ld.length, up = PL.z.ld.filter(id => !plC(id).tap).length; return `<b>${up}</b> of ${n} untapped`; };
function plLandsHTML(){
  const ids = plLandSort(), loose = plLoose().length;
  return plHead("Lands", plLandHead()) + `<div class="pp-body"><div class="ld-grid">${ids.map(id => { const k = plC(id); return `<button class="ld ${k.tap ? "tap" : ""}" data-pick="${id}" title="${esc(plName(k))}" aria-pressed="${k.tap}"><span class="pb-n">${esc(plName(k))}</span>${plImg(k) ? `<img src="${esc(plImg(k))}" alt="${esc(plName(k))}" draggable="false" onerror="this.remove()">` : ""}</button>`; }).join("")}</div></div>
    <div class="pp-foot"><button class="btn sm" data-pa="ldall:1">${PL_ICO.tap}Tap all</button><button class="btn sm" data-pa="ldall:0">${PL_ICO.untap}Untap all</button>${ids.length ? `<button class="btn sm" data-pa="ldspread" title="Lay them all out on the table in rows">Spread out</button>` : ""}${loose ? `<button class="btn sm" data-pa="ldgather" title="Puts the lands lying loose on the table on the pile">Collect ${loose}</button>` : ""}
      <span class="pp-hint">Tap a land to turn it. ${HOVER.matches ? "Drag" : "Hold and drag"} one out to put it somewhere else.</span></div>`;
}
/* Turning lands only turns them: the list isn't redrawn, so every card glides. */
function plLandsPatch(){
  const els = [...document.querySelectorAll("#plPanel .ld")], ids = plLandSort(); if (els.length !== ids.length || els.some((e, i) => +e.dataset.pick !== ids[i])) return false;
  if (!!$('#plPanel [data-pa="ldgather"]') !== !!plLoose().length) return false;
  els.forEach(e => { const t = plC(+e.dataset.pick).tap; e.classList.toggle("tap", t); e.setAttribute("aria-pressed", t); }); $("#plPanel .pp-head small").innerHTML = plLandHead(); return true;
}
/* The pile can stand anywhere on the table: drag it by its label. Its place is remembered. */
let LD = null;
function plLandDown(e){
  const c = e.target.closest(".ld-chip"); if (!c || PD || DD || !e.isPrimary || (e.pointerType === "mouse" && e.button)) return false;
  const a = plLandAt(), p = plAt(e); LD = {pid: e.pointerId, x0: e.clientX, y0: e.clientY, o: {x: p.x - a.x, y: p.y - a.y}, moved: false}; return true;
}
function plLandMove(e){
  if (!LD || e.pointerId !== LD.pid) return; if (!LD.moved && Math.hypot(e.clientX - LD.x0, e.clientY - LD.y0) < 6) return;
  if (!LD.moved){ LD.moved = true; plSelect(0); plDieSelect(0); plTrayClose(); }
  const p = plAt(e), g = PG, b = plLandBox(); UI.playLands = {x: (p.x - LD.o.x - g.vf.x - 6) / Math.max(1, g.vf.w - b.w - 12), y: (p.y - LD.o.y - g.vf.y - 6) / Math.max(1, g.vf.h - b.h - 10)};
  plLayout({drag: true}); plLandMarks();
}
function plLandUp(e, cancel){ if (!LD || e.pointerId !== LD.pid) return; const h = LD; LD = null; if (h.moved) saveUI(); else if (!cancel) plPanelOpen({kind: "lands"}); }
function plLandsWire(){ addEventListener("pointermove", plLandMove); addEventListener("pointerup", e => plLandUp(e)); addEventListener("pointercancel", e => plLandUp(e, true)); }
