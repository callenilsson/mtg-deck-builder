"use strict";
/* Play: the row of cards at the bottom. One piece of code for everything that can lie there (the owner's wish): your hand, the tokens, the graveyard, the exiled cards, the library (Scry, Search). It always works the same way:
   slide along it and every card grows as you pass; up and away takes that card along; when there are more cards than fit, the row turns under your finger and glides on when you let go. Only the number of cards decides which of the two it is, never what it is.
   PLT (tokens.js) = what is spread out; else the row is the hand. Everything here asks plR(). */
const PLH = {z: "hand", get ids(){ return PL.z.hand; }, x: 0, over: 0};          // the hand as a row
const plR = () => PLT || PLH, plRowZone = () => PLT ? "fan" : "hand", plInRow = id => plR().ids.includes(id);
function plRowReset(){ Object.assign(PLH, {x: 0, over: 0, pos: null, fi: 0, want: null, mx: null, off: null, slip: 0}); }
/* The arc the hand lies on, for a place x on the screen: a long row that slides follows the same one. */
function plArcAt(x){ const g = PG, h = g.hand, t = plClamp(-1.3, (x - h.x - h.w / 2) / ((h.w - g.hw) / 2), 1.3); return {x, y: h.y + h.h - g.hw * 44 / 63 - g.hw * .06 - 6 + t * t * g.hw * .05, r: t * 5}; }
/* Just like the hand (the owner's wish: one logic, the same arc on every screen): the more cards, the closer together. Only when less than a fingertip of each would show does the row stay at that distance and slide sideways instead. */
const plFanStep = () => Math.max(24, PG.hw * .28);
function plTokPos(n){
  const g = PG, h = g.hand, step = plFanStep(); if (n < 2 || (h.w - g.hw - 20) / (n - 1) >= step){ plR().over = 0; return plHandPos(n); }
  plR().over = g.hw + (n - 1) * step + 24 - h.w; plR().x = plClamp(0, plR().x, plR().over); return Array.from({length: n}, (_, i) => plArcAt(h.x + 12 + g.hw / 2 + i * step - plR().x));
}
/* A long row with a big card opens up around it (the owner's wish: 80 cards lay too tight to browse): the nearest cards rise out of the row, larger and further apart the closer they are, so you see what comes next on both sides; far away the row stays as tight as it was.
   They lie like the cards in the card view's slider: the nearer to the big one, the further on top (that order stays when it closes, so nothing changes places). d = how many cards from the middle, also in between while it turns. */
const PL_LENS = {size: .62, near: .6};          // (how much of the growth is left with each card; how much more room the nearest get, in card widths)
const plLensGap = a => a * plFanStep() + PG.hw * PL_LENS.near * (1 - Math.pow(.64, a));          // from the big card's edge to the edge of the one a places away
function plLens(d, mid, big){
  const g = PG, a = Math.abs(d), q = Math.pow(PL_LENS.size, a), w = g.hw + (g.up * .94 - g.hw) * q, x = mid + Math.sign(d) * (g.up / 2 + plLensGap(a) - w / 2), t = plArcAt(x);
  return q < .015 ? {...t, s: g.hw / g.W0} : {x, y: t.y + (big.y - t.y) * q, r: t.r * (1 - q), s: w / g.W0, up: .25 * q};
}
/* Where every card of the row is now. Only a row that is too long for the screen opens up (and turns). */
function plFanAt(ids){
  const n = ids.length, at = plTokPos(n), s = PG.hw / PG.W0, gi = plGrown ? ids.indexOf(plGrown) : -1; if (!plR().over){          // a short row: the others make way for the big one, so you still see something of each
    const B = gi >= 0 && plFanBig(at[gi].x), hw = PG.hw, half = PG.up / 2, h = PG.hand, v = k => Math.max(0, Math.min(plFanStep() * 1.3, k)), gl = B && v((B.x - half - h.x - 6) / Math.max(1, gi)), gr = B && v((h.x + h.w - 6 - B.x - half) / Math.max(1, n - 1 - gi));
    return at.map((p, i) => i === gi ? B : {...p, ...(!B ? {} : {x: i < gi ? Math.min(p.x, B.x - half - (gi - i) * gl + hw / 2) : Math.max(p.x, B.x + half + (i - gi) * gr - hw / 2)}), s, up: 0, z: 690 - Math.min(i, 80)});
  }
  if (gi >= 0) plR().fi = gi; const fi = plClamp(0, plR().fi || 0, n - 1), z = i => 690 - Math.min(Math.abs(i - fi), 80); if (gi < 0) return at.map((p, i) => ({...p, s, up: 0, z: z(i)}));
  const pos = plR().pos != null ? plR().pos : gi, big = plFanBig(at[0].x + pos * plFanStep()), mid = big.x; return at.map((p, i) => i === gi ? {...big, x: mid + (gi - pos) * PG.hw * .4} : {...plLens(i - pos, mid, big), z: z(i)});
}
/* Turning a long row: only the row itself moves, nothing else is drawn. Smooth with any number of cards: only the place of the cards in sight changes, one time per picture on the screen, and each of them is a finished picture for the graphics chip (will-change in play.css). */
function plFanPlace(){
  const l = plR().ids, at = plFanAt(l), now = performance.now(); let made = 0;
  l.forEach((id, i) => { const el = PLE.get(id) || (PLT && made < 6 && plFanNear(at[i]) && ++made && plFanMake(id, at[i])); if (!el || !el._t || el._gone) return; const was = el._t, big = id === plGrown, t = {...was, ...at[i], zone: plRowZone()};
    if (big || el._soft > now){ el.classList.toggle("still", !!el._hard); plWait(el, 0); if (el.style.zIndex !== String(t.z)) el.style.zIndex = t.z; if (Math.abs(t.x - was.x) > .2 || t.s !== was.s) plPut(el, t); return; }          // (growing or shrinking: that is animated)
    if (!el.classList.contains("still")){ el.classList.add("still"); plWait(el, 0); } if (el.style.zIndex !== String(t.z)) el.style.zIndex = t.z;
    if (!plFanSeen(was) && !plFanSeen(t)){ el._t = t; el._off = true; return; } if (el._off){ el._off = false; plPut(el, t); return; }
    el._t = t; el.style.transform = plAtXY(t) + (Math.abs(t.r - el._ir) > .01 ? ` rotate(${(t.r - el._ir).toFixed(2)}deg)` : "") + (Math.abs(t.s - el._is) > .0005 ? ` scale(${(t.s / el._is).toFixed(4)})` : ""); });          // (one change per card: it leans and grows as a whole until the row stands still)
}
/* Turning a row that is too long, like the slider in the card view and with its code (swipe.js: setPos, glideTo, throwRow; the owner's idea): the card you are at is always the big one. At the start of the row that is the first card, at its end the last one,
   so every card can be reached. plR().pos = where it is while it moves (in cards), plR().fi = the big one. */
const PL_ROW = {flow: "#plStage", far: 24, on: () => !!(PL && !PL.closing && !plHold && plR().over > 0), count: () => plR().ids.length, go(i){ plR().fi = i; this.place(); }, place: () => plTurnPlace(), layout: () => plTurnEnd(true), get fi(){ return plR().fi || 0; }, get pos(){ return plR().pos != null ? plR().pos : null; }, set pos(p){ plR().pos = p; }};
const plFanBig = x => { const g = PG, h = g.hand; return {x: plClamp(h.x + g.up / 2 + 4, x, h.x + h.w - g.up / 2 - 4), y: h.y + h.h * .42 - g.up * 44 / 63, r: 0, s: g.up / g.W0, up: .55, z: 712}; };
/* How far the row has slid with card `pos` in the middle of it: with the mouse it lies under the mouse, else in the middle of the screen (at both ends of the row at its edge). plR().slip = where it really was when it began to turn (a card you tapped grows where it lies); gone after a few cards. */
function plRowX(pos){ const n = plR().ids.length - 1, h = PG.hand; return plR().mx != null ? plClamp(0, pos / n, 1) * plR().over : plClamp(0, pos * plFanStep() - (h.w / 2 - 12 - PG.hw / 2), plR().over); }
function plTurnFrom(pos){ plR().from = pos; plR().slip = plR().x - plRowX(pos); }
const plTurnAt = () => plR().pos != null ? plR().pos : plInRow(plGrown) ? plR().ids.indexOf(plGrown) : plClamp(0, plR().fi || 0, plR().ids.length - 1);
function plTurnStart(e){ const at = plTurnAt(); plR().fi = Math.round(at); plTurnFrom(at); return {turn: true, pos: at, x: e.clientX, step: plLensGap(1), pts: [[performance.now(), e.clientX]]}; }
function plTurnPlace(){
  const fi = plR().fi = PL_ROW.fi, pos = plR().pos != null ? plR().pos : fi, id = plR().ids[fi]; plR().x = plClamp(0, plRowX(pos) + (plR().slip || 0) * Math.exp(-Math.abs(pos - (plR().from || 0)) / 3), plR().over);
  if (id !== plGrown){
    const old = PLE.get(plGrown), el = PLE.get(id), now = performance.now(), hard = now - (plR().t || 0) < 150; plR().t = now; clearTimeout(plGrowT);          // (hard: one after the other so fast that none could grow: then it is there at full size at once, and the size never flickers)
    clearTimeout(plToolsT); plToolsHide(); if (plSel && PLE.get(plSel)) PLE.get(plSel).classList.remove("sel");
    if (old){ old.classList.remove("grown"); old.classList.add("quick"); old._soft = now + 190; old._hard = hard; } if (el){ el.classList.add("grown", "quick", "sel"); el._soft = now + 190; el._hard = hard; }
    plGrownWas = plGrown; plGrown = plSel = id; $("#play").classList.add("reading");
  }
  plFanPlace();
}
/* It stands still: a card like any other that you tapped. */
function plTurnEnd(tools){ plR().pos = null; plFanRest(); plLayout(); if (plGrown) plSharp(plGrown); if (tools){ clearTimeout(plToolsT); plToolsT = setTimeout(plToolsShow, 150); } }
/* A finger on it while it turns holds it right there. */
function plTurnCatch(hit){ if (!(flowGo && flowGo.F === PL_ROW)) return false; stopGlide(); return !!hit; }
const plFanRest = () => { let put = false; const l = plR().ids.map(id => PLE.get(id)).filter(Boolean); for (const el of l) if (el._t && (el._t.r !== el._ir || el._t.s !== el._is) && el.classList.contains("still")){ plPut(el, el._t); put = true; } if (put) $("#plStage").offsetWidth; for (const el of l) el.classList.remove("still"); };
/* The mouse turns it without a click (the owner's wish): the row goes along with it, so that the card under the mouse is the big one, from the first at the left end to the last at the right end. The wheel goes on by one card; what it moved stays added (plR().off) until the mouse leaves. */
const plSkimOn = p => plR().over > 0 && !plHold && p.y > PG.hand.y + 4 && p.x < PG.hand.x + PG.hand.w;
const plSkimAt = x => { const g = PG, h = g.hand; return (x - h.x - 12 - g.hw / 2) / (h.w - 24 - g.hw) * (plR().ids.length - 1); };
let plSkimRaf = 0;
function plSkim(x, step){
  const n = plR().ids.length - 1, at = plGrown || plR().pos != null ? plTurnAt() : plR().x / plR().over * n; if (x == null){ plR().want = plClamp(0, Math.round(plR().want != null ? plR().want : plGrown ? plR().fi : at) + step, n); if (plR().mx != null) plR().off = plR().want - plSkimAt(plR().mx); } else { plR().mx = x; plR().want = plClamp(0, plSkimAt(x) + (plR().off || 0), n); }
  if (plSkimRaf || (plR().pos == null && plGrown === plR().ids[Math.round(plR().want)] && Math.abs(plR().want - at) < .01)) return; let was = performance.now(); if (plR().pos == null){ plR().pos = at; plTurnFrom(at); }
  const go = now => { plSkimRaf = 0; if (!PL_ROW.on() || plR().pos == null || plR().want == null) return; const d = plR().want - plR().pos, k = REDUCED.matches ? 1 : 1 - Math.exp(-plClamp(0, now - was, 50) / 55); was = now; const end = Math.abs(d) < .03; setPos(PL_ROW, end ? plR().want : plR().pos + d * k); plHov = plGrown; if (end) plTurnEnd(true); else plSkimRaf = requestAnimationFrame(go); };
  plSkimRaf = requestAnimationFrame(go);
}
/* The mouse left it, or takes a card: the row stays as it is. */
function plSkimOff(){ if (plSkimRaf){ cancelAnimationFrame(plSkimRaf); plSkimRaf = 0; if (plR().pos != null) plTurnEnd(); } plR().want = plR().mx = plR().off = null; }
/* A long row opens at once: only the cards you see are made right away, the others a few at a time afterwards (making eighty at once let a phone stand still for a moment). */
const plFanNear = t => t.x > -PG.hw * 2 && t.x < PG.W + PG.hw * 2;
function plFanMake(id, t){ const k = plC(id); if (!k) return null; const el = plNewEl(k); el.className = "pc in-fan still"; el._zone = "fan"; el._down = false; el.style.zIndex = t.z; plPut(el, {...t, zone: "fan", down: false}); return el; }
let plFillRaf = 0;
function plFanFill(){
  cancelAnimationFrame(plFillRaf); const t0 = performance.now(), me = PLT; const go = () => { plFillRaf = 0; if (!PL || PLT !== me || !PLT) return; if (performance.now() - t0 < 620 || PD && PD.moved){ plFillRaf = requestAnimationFrame(go); return; }
    const l = PLT.ids, miss = l.filter(id => !PLE.has(id)).slice(0, 3); if (!miss.length) return; const at = plFanAt(l); miss.forEach(id => plFanMake(id, at[l.indexOf(id)])); plFillRaf = requestAnimationFrame(go); };
  plFillRaf = requestAnimationFrame(go);
}
/* A finger begins to slide along a long row: from the big card, or when none is big from the one under the finger, which grows right where it lies. So the row never jumps to somewhere else (the owner noticed it). */
function plRowGrab(e, id){ if (!plInRow(plGrown) && plR().pos == null && id) plR().fi = plR().ids.indexOf(id); return plTurnStart(e); }
/* Another card of a long row, while one is big: the row glides on to it. */
function plRowGo(id){ if (!(PL_ROW.on() && plInRow(id) && plInRow(plGrown) && plR().mx == null)) return false; plTurnFrom(plR().ids.indexOf(plGrown)); glideTo(PL_ROW, plR().ids.indexOf(id)); return true; }
/* The card of the row at this place (each card lies over the next one: what you see of a card is its right side). */
function plRowAt(x){ const ids = plR().ids, at = plTokPos(ids.length), i = at.findIndex(q => x <= q.x + PG.hw / 2); return ids[i < 0 ? ids.length - 1 : i]; }
