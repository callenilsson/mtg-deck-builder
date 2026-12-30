"use strict";
/* Play: cards that belong together (an equipment on a creature, or anything on anything: the player decides). k.on = the card it hangs on, 0 = none.
   They peek out above that card and follow it everywhere. No chains: everything hangs on the same front card. In PL.z.bf they lie right before
   (= behind) it, the one furthest out first. Attach: hold a dragged card still over another one, or the Attach button. Pull it off to let go. */
let PLK = 0;              // choosing what to attach this card to
const plHost = k => { const h = k && k.on && plC(k.on); return h && PL.z.bf.includes(h.id) ? h : null; };
const plRoot = id => { const h = plHost(plC(id)); return h ? h.id : id; };
const plHangs = id => PL.z.bf.filter(x => plC(x).on === id);
/* How far above its card it lies, in card heights. */
function plHangUp(k){ const a = plHangs(k.on); return (a.length - a.indexOf(k.id)) * Math.min(.2, .9 / a.length); }
/* A card's place on the table (0–1), also when it hangs on another one. */
function plXY(k){ const h = plHost(k); return h ? {x: h.x, y: h.y - plHangUp(k) * PG.bw1 * 88 / 63 / PG.bf.h} : {x: k.x, y: k.y}; }
/* Keeps every group together, after each change. */
function plLinkFix(){
  const a = PL.z.bf, on = new Map(); for (const id of a){ const k = plC(id); if (!k.on) continue; if (!plHost(k) || k.on === id){ k.on = 0; continue; } if (!on.has(k.on)) on.set(k.on, []); on.get(k.on).push(id); }
  if (on.size) PL.z.bf = a.flatMap(id => plC(id).on ? [] : [...(on.get(id) || []), id]);
}
function plLink(id, to){
  to = plRoot(to); if (to === id || plC(id).on === to) return; const g = [...plHangs(id), id], first = plHangs(to)[0] || to;
  PL.z.bf = PL.z.bf.filter(x => !g.includes(x)); for (const x of g){ plC(x).on = to; } PL.z.bf.splice(PL.z.bf.indexOf(first), 0, ...g); plGlow(to);
}
function plGlow(id){ const el = PLE.get(id); if (el && !REDUCED.matches) el._in.animate([{filter: "none"}, {filter: "brightness(1.25) drop-shadow(0 0 calc(9px * var(--ks)) rgba(217,171,79,.95))", offset: .3}, {filter: "none"}], {duration: 520, easing: "ease-out"}); }
/* Everything that hangs on a card stays where it is when the card leaves. */
function plLetGo(id){ const l = plHangs(id).map(x => [plC(x), plXY(plC(x))]); for (const [k, p] of l) Object.assign(k, p, {on: 0}); }
/* Lets go of one card: to a free place right next to where it was. */
const plUnlink = id => plAct(() => { const k = plC(id), p = plXY(k); k.on = 0; Object.assign(k, plFreeSpot(k, p)); });
const plUnlinkAll = id => plAct(() => { for (const x of plHangs(id)){ const k = plC(x), p = plXY(k); k.on = 0; Object.assign(k, plFreeSpot(k, p)); } });
/* ---------------- Choosing the other card ---------------- */
function plLinkStart(id){ plPanelClose(); plSelect(id, false); plToolsHide(); plHideSnack(); plSnack("Tap the card it belongs to", [["Cancel", "linkoff"]], true); PLK = id; $("#play").classList.add("linking"); }
function plLinkOff(){ PLK = 0; $("#play").classList.remove("linking"); }
function plLinkTo(id, to){ if (plRoot(to) === id){ toast(`${plName(plC(to))} is already attached to it`); return; } plSelect(0); plAct(() => plLink(id, to)); }
/* ---------------- While dragging ---------------- */
let plLinkT = 0;
/* Held still over another card: it lights up, and letting go attaches. Over the card it came from: at once. */
function plLinkSeek(p){
  let to = PD.over === "bf" ? plCardAt(p, PD.id) : 0; if (to) to = plRoot(to); if (to === PD.id) to = 0;
  if (PD.link && to !== PD.link) plLinkMark(0);
  if (!to){ clearTimeout(plLinkT); PD.near = 0; return; }
  if (PD.link === to) return; if (PD.host === to){ plLinkMark(to); return; }
  if (PD.near === to && Math.hypot(p.x - PD.np.x, p.y - PD.np.y) < 12) return;
  PD.near = to; PD.np = p; clearTimeout(plLinkT); plLinkT = setTimeout(() => { if (PD && PD.moved && PD.near === to){ plLinkMark(to); navigator.vibrate?.(8); } }, 260);
}
function plLinkMark(to){
  const was = PD.link; PD.link = to; if (was) PLE.get(was)?.classList.remove("die-over"); if (to) PLE.get(to)?.classList.add("die-over");
  if (to) plSnack(`Let go to attach to ${plName(plC(to))}`, [], true); else plHideSnack();
}
/* What hangs on the dragged card comes along. */
function plLinkFollow(){
  if (PD.zone !== "bf") return;
  plHangs(PD.id).forEach((x, i) => { const el = PLE.get(x), k = plC(x); if (!el || !el._t) return; const p = plBfPos(k); el.classList.add("still"); el.style.zIndex = 2900 + i; plPut(el, {...el._t, x: p.x, y: p.y}); if (PL.dice.some(d => d.on === x)) plDiceFollow(x, p, plTapS(k), k.tap ? 90 : 0); });
}
