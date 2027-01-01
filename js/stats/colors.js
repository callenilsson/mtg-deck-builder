"use strict";
/* Mana sources per color and the chance to cast a card on time. */
function landColors(card, ci){
  const nm = card.name, tx = String(card.text || "").toLowerCase(), out = new Set();
  const BASIC = {Plains: "W", Island: "U", Swamp: "B", Mountain: "R", Forest: "G"};
  for (const [b, c] of Object.entries(BASIC)) if (nm === b || nm === "Snow-Covered " + b || new RegExp(`\\b${b}\\b`).test(String(card.type))) out.add(c);
  for (const m of tx.matchAll(/add ([^.\n]*)/g)) for (const c of ["w","u","b","r","g"]) if (m[1].includes(`{${c}}`)) out.add(c.toUpperCase());
  if (/mana of any (color|type)|any color|search your library for a basic land/.test(tx)) ci.forEach(c => out.add(c));
  return [...out].filter(c => ci.includes(c));
}
/* Mana sources per color: lands, mana rocks and mana creatures that make it (Treasure makers count for any color). */
function sourceColors(card, ci){
  const isLand = /\bLand\b/.test(String(card.type).split("//")[0]);
  if (isLand) return landColors(card, ci);
  if (!rolesOf(card).includes("ramp")) return [];
  const tx = String(card.text || "").toLowerCase(), out = new Set();
  if (/mana of any (color|type)|any color|treasure/.test(tx)) ci.forEach(c => out.add(c));
  for (const m of tx.matchAll(/add ([^.\n]*)/g)) for (const c of ["w","u","b","r","g"]) if (m[1].includes(`{${c}}`)) out.add(c.toUpperCase());
  return [...out].filter(c => ci.includes(c));
}
/* Castability: for every spell, the chance to have enough sources of its color by the turn matching its mana value
   (no mulligan: 7 cards + 1 every turn, the first too, as in every game with more than two players, from a 99-card deck). Goal: 90%. */
/* Chance to cast one card by the turn equal to its mana value: enough mana makers in total, and enough of each of its colors. */
function castCtx(d){
  const deck = d.cards.filter(c => c.zone === "deck"), ci = deckCI(d), src = {};
  ci.forEach(c => src[c] = 0);
  let makers = 0;
  for (const c of deck){ const cols = sourceColors(c.card, ci), q = qOf(c); if (c.bucket === "Land" || cols.length) makers += q; cols.forEach(x => src[x] += q); }
  const lands = deck.filter(c => c.bucket === "Land").reduce((a, c) => a + qOf(c), 0);
  return {N: deckN(d), src, makers, ready: !(d.limits.Land) || lands >= d.limits.Land - 2};
}
function castOnTime(d, card, ctx = castCtx(d)){
  if (!card || /\bLand\b/.test(String(card.type).split("//")[0])) return null;
  const turn = Math.max(1, Math.round(card.cmc || 0)), seen = 7 + turn;
  let p = atLeast(ctx.N, ctx.makers, seen, turn);
  const pips = {}; for (const m of String(card.mana || "").split(" // ")[0].matchAll(/\{([WUBRG])\}/g)) pips[m[1]] = (pips[m[1]] || 0) + 1;
  for (const [col, k] of Object.entries(pips)) p *= atLeast(ctx.N, ctx.src[col] || 0, seen, k);
  return {p, turn};
}
