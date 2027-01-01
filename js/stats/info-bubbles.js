"use strict";
/* The "?" buttons: explanation bubbles for every stat. */
/* A small "?" beside each stats title: tap to read how that part works (works on phones, unlike hover text). */
const INFO_OPEN = new Set();
const INFO = {
  types: sg => `<p>How many cards of each type you have, and how many you're aiming for.</p>
    <ul><li><b>Deck</b> cards of this type in your deck</li>
    <li><b>🔒</b> locked final picks</li>
    <li><b>Limit</b> your goal; with your commander, the limits add up to 100</li>
    <li><b>Suggested</b> what decks like yours have on average</li>
    <li><b>Without lands / All cards</b> the totals with your commander. </li><li><b>Tokens</b> how many lie beside your deck. They aren't part of the 100, so they don't count in the totals</li></ul>
    <p class="tip">The suggested numbers come from EDHREC, a site that collects Commander decks: the theme there that best matches your cards${sg ? ` (now: ${esc(sg.short)})` : ""}, with lands adjusted to your mana curve. <b>Use suggested numbers</b> copies them into your limits.</p>`,
  power: () => `<ul><li><b>Colored numbers</b> how many cards have each color</li>
    <li><b>◆ Game Changers</b> cards on the official list of the strongest Commander cards. Even one makes a deck play at a higher power level.</li></ul>
    <p class="tip">Click Game Changers to see which cards.</p>`,
  sim: () => `<p>The app plays your deck by itself, thousands of times, and counts what happens. It always plays the same simple way, so you can compare your deck before and after a change.</p>
    <ul><li><b>Every turn</b> a land, then ramp, your commander as soon as it can be paid, then the most expensive card that still fits</li>
    <li><b>First hand</b> kept with 2 to 4 lands; the first new hand is free, as in Commander</li>
    <li><b>Too little mana</b> fewer than 4 on turn 4, with your mana rocks, mana creatures and land search</li><li><b>Too many lands</b> 7 or more of the cards drawn by turn 5</li></ul>
    <p class="tip">Nobody else is at the table and most card texts are skipped. Trust it for lands, colors, ramp and when you get your cards; it can’t say who wins.</p>`,
  pricey: () => `<p>Marks cards that cost a lot, as a hint they may be too strong for a casual table.</p>
    <ul><li><b>Price</b> the card's cheapest printing (Cardmarket €, TCGplayer $), not the artwork you picked</li>
    <li><b>Marked</b> purple outline and price tag, here and in Add cards</li>
    <li><b>Number on the right</b> how many in this deck and pool</li></ul>
    <p class="tip">Each deck has its own limit.</p>`,
  build: () => `<p>Get suggestions for cards that work with a card you like, not only with your commander.</p>
    <ul><li><b>Add a card</b> press the two circles under it</li>
    <li><b>Add cards</b> then also suggests cards that EDHREC players run together with it</li>
    <li><b>Remove</b> with its ×, here or in Add cards</li></ul>`,
};
function infoBtn(k){ return `<button class="info-q" data-info="${k}" aria-label="How is this worked out?">?</button>`; }
function infoText(){ return ""; }
/* the explanation floats in a bubble above everything (nothing below moves) */
let infoPin = false, infoFor = null;
function infoArg(k){ if (k !== "types") return undefined; const d = cur(); const key = d && suggestKey(d); return key && SUGG[key] && !SUGG[key].loading ? SUGG[key] : null; }
function showInfo(btn, pin){
  const k = btn.dataset.info; let pop = document.getElementById("infoPop");
  if (!pop){ pop = document.createElement("div"); pop.id = "infoPop"; pop.setAttribute("role", "tooltip"); document.body.appendChild(pop); }
  pop.innerHTML = INFO[k](infoArg(k)); pop.hidden = false; infoFor = btn; infoPin = !!pin;
  document.querySelectorAll(".info-q.on").forEach(b => b.classList.remove("on")); btn.classList.add("on");
  const r = btn.getBoundingClientRect(), w = Math.min(300, innerWidth - 16);
  pop.style.width = w + "px";
  const left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2));
  pop.style.maxHeight = (innerHeight - 16) + "px";
  const h = pop.offsetHeight, below = r.bottom + 8 + h <= innerHeight - 8, above = r.top - 8 - h >= 8;
  pop.style.left = left + "px";
  pop.style.top = (below ? r.bottom + 8 : above ? r.top - 8 - h : Math.max(8, innerHeight - 8 - h)) + "px";
  pop.style.setProperty("--ax", (r.left + r.width / 2 - left) + "px"); pop.classList.toggle("above", !below);
}
function hideInfo(){ const pop = document.getElementById("infoPop"); if (pop) pop.hidden = true; infoPin = false; infoFor = null; document.querySelectorAll(".info-q.on").forEach(b => b.classList.remove("on")); }
document.addEventListener("click", e => {
  const b = e.target.closest("[data-info]");
  if (b){ e.preventDefault(); e.stopPropagation(); if (infoFor === b && infoPin) hideInfo(); else showInfo(b, true); return; }
  if (!e.target.closest("#infoPop")) hideInfo();
}, true);
document.addEventListener("pointerover", e => { if (e.pointerType !== "mouse") return; const b = e.target.closest("[data-info]"); if (b && !infoPin) showInfo(b, false); });
document.addEventListener("pointerout", e => { if (e.pointerType !== "mouse") return; const b = e.target.closest("[data-info]"); if (b && !infoPin && !(e.relatedTarget && b.contains(e.relatedTarget))) hideInfo(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") hideInfo(); });
document.addEventListener("scroll", () => { if (infoFor) hideInfo(); }, true);
addEventListener("resize", hideInfo);
