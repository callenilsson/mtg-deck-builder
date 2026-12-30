"use strict";
/* Play: the tokens spread out where your hand is, and work exactly like it: tap to read, double tap to play, drag anywhere.
   PLT.cards are stand-ins with ids below zero (never part of the game): every play or drag makes a new token from one, so they never run out. */
let PLT = null;           // spread out: {ids, cards: id -> stand-in, x: how far the row is slid, over: how much doesn't fit}
/* Every kind there is, in an order that stays the same. */
const plTokKinds = () => { const {own, made} = plTokens(); return [...own, ...made]; };
/* A token from outside the deck (searched, or your own) stays with the others for this game. */
function plTokKeep(card){ const l = plTokKinds(), was = l.find(c => plSameTok(c, card)); if (was) return was; PL.xt = [card, ...(PL.xt || [])]; return card; }
function plTokOpen(card){
  const l = plTokKinds(); if (!l.length){ plTokFind(); return; }
  plPanelClose(); plPickEnd(); plHideSnack(); plDieSelect(0); if (plSel) plSelect(0);
  const was = PLT, cards = new Map(l.map((c, i) => [-1 - i, {id: -1 - i, card: c, tok: true, x: 0, y: 0, tap: false, down: false, alt: false, on: 0, cast: 0}]));
  if (was) for (const [id, el] of [...PLE]) if (id < 0){ clearTimeout(el._gone); el.remove(); PLE.delete(id); }
  PLT = {ids: [...cards.keys()], cards, x: was ? was.x : 0, over: 0}; for (const id of PLT.ids) PLAT.set(id, "tk");
  $("#play").classList.add("tokens-out"); const b = $("#plTokBar"); if (b.hidden){ plShow(b); if (!REDUCED.matches) b.animate([{opacity: 0, translate: "0 14px"}, {opacity: 1, translate: "0 0"}], {duration: 200, easing: EASE}); }
  plLayout(was ? {still: true} : {}); plMarks(); if (!PL.made) plTokensFind().catch(() => {});
  const id = card && PLT.ids.find(i => cards.get(i).card === card); if (id) setTimeout(() => { if (PLT && PLT.cards === cards) plSelect(id); }, was || REDUCED.matches ? 0 : 260);
}
function plTokClose(){ if (!PLT) return; if (plSel < 0) plSelect(0); PLT = null; $("#play").classList.remove("tokens-out"); plHide($("#plTokBar"), "translateY(10px)", 120); plLayout(); plMarks(); }
const plTokToggle = () => PLT ? plTokClose() : plTokOpen();
/* The deck's tokens arrived from Scryfall while they lie there. */
function plTokFresh(){ if (PLT && plTokKinds().length !== PLT.ids.length && !(PD && PD.moved)){ const s = plSel < 0 && plC(plSel); plTokOpen(s && s.card); } }
/* Like the hand; with many kinds they keep a readable distance and the row slides sideways instead. */
function plTokPos(n){
  const g = PG, h = g.hand, step = g.hw * .62; if (n < 2 || (h.w - g.hw - 20) / (n - 1) >= step){ PLT.over = 0; return plHandPos(n); }
  PLT.over = g.hw + (n - 1) * step + 24 - h.w; PLT.x = plClamp(0, PLT.x, PLT.over); return Array.from({length: n}, (_, i) => ({x: h.x + 12 + g.hw / 2 + i * step - PLT.x, y: h.y + h.h - g.hw * 44 / 63 - g.hw * .06 - 6, r: 0}));
}
function plTokPlay(id){ const c = plC(id).card, t = PLE.get(id) && PLE.get(id)._t; plSelect(0); plAddToken(c, t); }
/* Other tokens and cards: search all of Magic, or make your own. */
function plTokFind(){
  plTokClose(); plPanelOpen({kind: "tokens", madeT: !PL.made}); const mine = PP; if (PL.made) return;
  plTokensFind().catch(() => {}).then(() => { mine.madeT = false; if (PP === mine) plPanelRefresh(); });
}
function plTokensFind(){ const g = PL, d = g.d; return deckTokens(d).then(l => { for (const q of [g, g.o]) if (q && q.d === d) q.made = l; if (PL === g && !g.closing){ plMarks(); plTokFresh(); } }); }
