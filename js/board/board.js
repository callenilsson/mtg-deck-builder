"use strict";
/* renderBoard(): both panels, keeping your place in each, and scrolling to a card after adding it. */
/* A redraw never moves what you are looking at: the topmost card you can see that is still on its side afterwards stays where it is on
   screen. Cards are only estimated in size until drawn, so the place is held a moment longer: a ResizeObserver runs after the real sizes
   are known but before anything is painted, so no jump ever shows. */
const HOLD = {};      // per side: {u: card, y: its place on screen, top: scroll position, max: the furthest it can scroll, until}
const DRAWN = {};     // what was drawn last: id of the deck, and each side's order
const scrollOf = z => panelOf(z).querySelector(".panel-scroll");
/* Where a card rests on screen: its running glide taken off. */
function restTop(el){
  const t = getComputedStyle(el).transform;
  return el.getBoundingClientRect().top - (t === "none" ? 0 : new DOMMatrixReadOnly(t).m42);
}
/* The cards a side can hold its place by, best first: the ones you can see from the top down, then the ones above, nearest first. */
function placesOn(z, moved){
  const sc = scrollOf(z), seen = [], above = []; if (!sc.clientHeight) return seen;
  const bottom = sc.getBoundingClientRect().bottom, h = HOLD[z], he = h && tileOf(h.u);
  // scrolling only goes in whole pixels, so a held place can be half a pixel off: take that off here, or many quick redraws creep
  let slip = he && he.offsetHeight ? restTop(he) - h.y : 0; if (Math.abs(slip) > 1) slip = 0;
  for (const box of sc.querySelectorAll(".box:not(.collapsed)")){
    const line = box.querySelector(".box-head").getBoundingClientRect().bottom + 8;
    for (const el of box.querySelectorAll(".cw")){
      const u = tileKey(el); if (u === moved) continue;
      const y = restTop(el) - slip; if (y > bottom) return [...seen, ...above];
      if (y + el.offsetHeight > line) seen.push({u, y}); else above.unshift({u, y});
    }
  }
  return [...seen, ...above];
}
function keepPlace(z, places){
  const at = places.find(p => { const el = tileOf(p.u); return el && el.offsetHeight && el.closest(".panel").dataset.zone === z; });
  if (!at){ delete HOLD[z]; return; }
  HOLD[z] = {...at, until: performance.now() + 600}; holdPlace(z);
}
function holdPlace(z){
  const h = HOLD[z], sc = scrollOf(z), el = tileOf(h.u); if (!el || !el.offsetHeight) return;
  const by = restTop(el) - h.y; if (Math.abs(by) > .5) sc.scrollTop += by;
  h.top = sc.scrollTop; h.max = sc.scrollHeight - sc.clientHeight;
}
{
  const ro = new ResizeObserver(() => { for (const z in HOLD){
    // you scrolled meanwhile: let go (at the end of a list it's the browser: the list was shorter for a moment while sizes settled)
    const h = HOLD[z], off = Math.abs(scrollOf(z).scrollTop - h.top);
    if (performance.now() > h.until || off > (h.top > h.max - 100 ? 100 : .5)) delete HOLD[z]; else holdPlace(z);
  } });
  document.querySelectorAll("#board .panel-scroll > *").forEach(e => ro.observe(e));
}
/* Every card keeps the height it had (its real one once drawn), so a redraw lays both lists out exactly as they were. Sizes changed: forget. */
function tileHeights(){ return new Map([...document.querySelectorAll(TILE_SEL)].filter(e => e.offsetHeight).map(e => { const h = e.getBoundingClientRect().height; return [tileKey(e), Math.abs(h - e.offsetHeight) < 1 ? h : e.offsetHeight]; })); }
function forgetTileHeights(){ document.querySelectorAll(TILE_SEL).forEach(e => e.style.removeProperty("--h")); }
let CAST = null;
/* moved: the card that changes place itself (locked, dropped), so nothing is held by it. */
function renderBoard(moved){
  const d = cur(); if (!d || !d.commander) return;
  // another deck or a new order starts fresh; everything else keeps your place
  const places = ZONES.filter(z => DRAWN.id === d.id && DRAWN[z] === sortOf(z)).map(z => [z, placesOn(z, moved)]);
  DRAWN.id = d.id; for (const z of ZONES) DRAWN[z] = sortOf(z);
  const tall = tileHeights();
  CAST = castCtx(d);      // shared mana counts for the "often late" marks
  $("#optBoxes").innerHTML = (d.typeOrder.map(t => boxHTML(d, "options", t)).join("") || `<div class="empty-note">No cards match the filter.</div>`) + tokenBoxHTML(d, "options");
  $("#deckBoxes").innerHTML = (d.typeOrder.map(t => boxHTML(d, "deck", t)).join("") || `<div class="empty-note">No cards match the filter.</div>`) + tokenBoxHTML(d, "deck");
  document.querySelectorAll(TILE_SEL).forEach(e => { const h = tall.get(tileKey(e)); if (h) e.style.setProperty("--h", h + "px"); });
  const pool = d.cards.filter(c => c.zone === "options"), deck = d.cards.filter(c => c.zone === "deck");
  const pv = sumPrice(cardsQ(pool)), dv = sumPrice([...cmdrs(d), ...cardsQ(deck)]);   // deck value includes the commander, same as the commander panel
  const pc = list => sumQ(list.filter(c => isPricey(c.card))), po = pc(pool), pd = pc(deck);
  const sym = UI.cur === "usd" ? "$" : "€";
  $("#optMeta").innerHTML = `${sumQ(pool)} cards · ${fmtMoney(pv.tot, pv.sym)}${po ? ` · <span class="ph-pricey" title="${po} cards at ${sym}${priceyTh(d)} or more">💎 ${po}</span>` : ""}`;
  $("#deckMeta").innerHTML = `${sumQ(deck)} cards · ${fmtMoney(dv.tot, dv.sym)}${pd ? ` · <span class="ph-pricey" title="${pd} cards at ${sym}${priceyTh(d)} or more">💎 ${pd}</span>` : ""}`;
  $("#chipPool").textContent = sumQ(pool); $("#chipDeck").textContent = sumQ(deck);
  renderJump();
  renderPanelTools(d);
  updateZoomMax();
  for (const [z, list] of places) keepPlace(z, list);
}
let revealAfterAdd = null;
function revealCard(u){
  const el = tileOf(u) || tileOf("tok:" + u); if (!el) return;
  if (!el.offsetWidth){ pulseSide(el.closest(".panel").dataset.zone); return; }      // added to the side that is hidden
  const box = el.closest(".box"); if (box && box.classList.contains("collapsed")) setFolded(`${box.dataset.zone}:${box.dataset.type}`, false);
  delete HOLD[el.closest(".panel").dataset.zone];
  el.scrollIntoView({block: "center", behavior: REDUCED.matches ? "auto" : "smooth"});
  setTimeout(() => el.querySelector(".ct")?.animate([{boxShadow: "0 0 0 0 rgba(217,171,79,.9)"}, {boxShadow: "0 0 0 10px rgba(217,171,79,0)"}], {duration: 900, iterations: 2}), 350);
}
