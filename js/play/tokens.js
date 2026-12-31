"use strict";
/* Play: a pile spread out where your hand is (the tokens, the graveyard, the exiled cards), working exactly like the hand: tap to read, double tap to play, drag anywhere.
   Graveyard and exile: the cards themselves, the newest first; they lie there until you go back to the hand or drag one away. Tokens: PLT.cards are stand-ins with ids below zero (never part of the game): every play or drag makes a new token from one, so they never run out. */
let PLT = null;           // spread out: {z: "tk" | "gy" | "ex", ids, cards: id -> stand-in (tokens), x: how far the row is slid, over: how much doesn't fit}
/* Every kind there is, in an order that stays the same. */
const plTokKinds = () => { const {own, made} = plTokens(); return [...own, ...made]; };
/* A token from outside the deck (searched, or your own) stays with the others for this game. */
function plTokKeep(card){ const l = plTokKinds(), was = l.find(c => plSameTok(c, card)); if (was) return was; PL.xt = [card, ...(PL.xt || [])]; return card; }
const plInFan = id => !!PLT && PLT.ids.includes(id);
const plFanIds = () => PLT.z === "tk" ? PLT.ids : PLT.ids = [...PL.z[PLT.z]].reverse();
/* What you can do with all of it, under the cards. */
function plFanBar(){
  const b = $("#plTokBar"), bt = (pa, ico, t, tip = "") => `<button data-pa="${pa}" title="${tip || t}">${ico}${t}</button>`;
  b.innerHTML = bt("tokclose", PL_ICO.hand, "Back to hand") + (PLT.z === "tk" ? bt("tokfind", I.search, "Find or make one") : PLT.z === "gy" ? bt("fanall:mix", PL_ICO.shuf, "Shuffle all in", "Shuffle the whole graveyard into the library") + bt("fanall:ex", PL_ICO.ex, "Exile all", "Exile the whole graveyard") : "");
  if (b.hidden){ plShow(b); if (!REDUCED.matches) b.animate([{opacity: 0, translate: "0 14px"}, {opacity: 1, translate: "0 0"}], {duration: 200, easing: EASE}); }
}
function plPileOpen(z){
  if (PLT && PLT.z === z){ plTokClose(); return; } if (!PL.z[z].length) return; plTokClose(); plPanelClose(); plPickEnd(); plHideSnack(); plDieSelect(0); plSelect(0);
  PLT = {z, ids: [], x: 0, over: 0}; $("#play").classList.add("tokens-out"); plFanBar(); plLayout(); plMarks();
}
function plTokOpen(card){
  if (PLT && PLT.z !== "tk") plTokClose();
  const l = plTokKinds(); if (!l.length){ plTokFind(); return; }
  plPanelClose(); plPickEnd(); plHideSnack(); plDieSelect(0); if (plSel) plSelect(0);
  const was = PLT, cards = new Map(l.map((c, i) => [-1 - i, {id: -1 - i, card: c, tok: true, x: 0, y: 0, tap: false, down: false, alt: false, on: 0, cast: 0}]));
  if (was) for (const [id, el] of [...PLE]) if (id < 0){ clearTimeout(el._gone); el.remove(); PLE.delete(id); }
  PLT = {z: "tk", ids: [...cards.keys()], cards, x: was ? was.x : 0, over: 0}; for (const id of PLT.ids) PLAT.set(id, "tk");
  $("#play").classList.add("tokens-out"); plFanBar();
  plLayout(was ? {still: true} : {}); plMarks(); if (!PL.made) plTokensFind().catch(() => {});
  const id = card && PLT.ids.find(i => cards.get(i).card === card); if (id) setTimeout(() => { if (PLT && PLT.cards === cards) plSelect(id); }, was || REDUCED.matches ? 0 : 260);
}
function plTokClose(){ if (!PLT) return; if (plSel < 0 || plInFan(plSel)) plSelect(0); PLT = null; $("#play").classList.remove("tokens-out"); plHide($("#plTokBar"), "translateY(10px)", 120); plLayout(); plMarks(); }
const plTokToggle = () => PLT && PLT.z === "tk" ? plTokClose() : plTokOpen();
/* The deck's tokens arrived from Scryfall while they lie there. */
function plTokFresh(){ if (PLT && PLT.z === "tk" && plTokKinds().length !== PLT.ids.length && !(PD && PD.moved)){ const s = plSel < 0 && plC(plSel); plTokOpen(s && s.card); } }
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
