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
const tileHeight = e => { if (!e || !e.offsetHeight) return 0; const h = e.getBoundingClientRect().height; return Math.abs(h - e.offsetHeight) < 1 ? h : e.offsetHeight; };
function forgetTileHeights(){ document.querySelectorAll(TILE_SEL).forEach(e => e.style.removeProperty("--h")); }
/* Puts both sides' boxes on the page. A tile that would look exactly the same stays the very element it was (its picture, size and layout are kept), so locking or moving
   one card only draws that card, not the whole deck again. */
const newEl = html => { const t = document.createElement("template"); t.innerHTML = html; return t.content.firstElementChild; };
function putInOrder(host, want){
  const keep = new Set(want); for (const e of [...host.children]) if (!keep.has(e)) e.remove();
  want.forEach((el, i) => { const at = host.children[i]; if (at === el) return; if (at && at.nextElementSibling === el) host.appendChild(at); else host.insertBefore(el, at || null); });          // (one card that went further down: it steps out, instead of all others passing it)
}
function drawBoxes(sides){
  const have = new Map(); document.querySelectorAll(TILE_SEL).forEach(e => have.set(tileKey(e), e));
  // a picture that didn't load is tried again
  const same = (el, h) => el && el._h === h && el.querySelector(".ct img"), tall = new Map();
  for (const [, boxes] of sides) for (const b of boxes) for (const [k, h] of b.tiles || []){ const el = have.get(k); if (el && !same(el, h)){ const y = tileHeight(el); if (y) tall.set(k, y); } }          // (all measured before the first change)
  for (const [host, boxes] of sides){
    const old = new Map([...host.children].map(e => [e.dataset.type, e]));
    putInOrder(host, boxes.map(b => {
      if (b.note) return newEl(b.note);
      let box = old.get(b.type); if (!box || !box._grid){ box = document.createElement("div"); box.dataset.type = b.type; box.dataset.zone = b.zone; box._grid = document.createElement("div"); box._grid.className = "grid"; box.append(newEl(b.head), box._grid); box._head = b.head; }
      if (box.className !== b.cls) box.className = b.cls;
      if (box._head !== b.head){ box._head = b.head; box.firstElementChild.replaceWith(newEl(b.head)); }
      const own = new Map(); for (const e of box._grid.children) if (e._k) own.set(e._k, e);          // the dashed line and the Add tile
      putInOrder(box._grid, b.tiles.map(([k, h]) => {
        const small = k === "sep" || k === "add"; let el = small ? own.get(k) : have.get(k); if (small && el) return el;
        if (!small && same(el, h)){ have.delete(k); if (el.className !== el._c) el.className = el._c; }
        else { el = newEl(h); el._h = h; el._c = el.className; if (small) el._k = k; else { have.delete(k); if (tall.has(k)) el.style.setProperty("--h", tall.get(k) + "px"); } }
        if (LANDING.has(k)) el.classList.add("landing"); return el;
      }));
      return box;
    }));
  }
}
let CAST = null;
/* moved: the card that changes place itself (locked, dropped), so nothing is held by it. */
function renderBoard(moved){
  const d = cur(); if (!d || !d.commander) return;
  // another deck or a new order starts fresh; everything else keeps your place
  const places = ZONES.filter(z => DRAWN.id === d.id && DRAWN[z] === sortOf(z)).map(z => [z, placesOn(z, moved)]);
  DRAWN.id = d.id; for (const z of ZONES) DRAWN[z] = sortOf(z);
  CAST = castCtx(d);      // shared mana counts for the "often late" marks
  const boxes = z => { const l = d.typeOrder.map(t => boxParts(d, z, t)).filter(Boolean); if (!l.length) l.push({note: `<div class="empty-note">No cards match the filter.</div>`}); const t = tokenBoxParts(d, z); if (t) l.push(t); return l; };
  drawBoxes([[$("#optBoxes"), boxes("options")], [$("#deckBoxes"), boxes("deck")]]);
  const pool = d.cards.filter(c => c.zone === "options"), deck = d.cards.filter(c => c.zone === "deck");
  const pv = sumPrice(cardsQ(pool)), dv = sumPrice([...cmdrs(d), ...cardsQ(deck)]);   // deck value includes the commander, same as the commander panel
  const pc = list => sumQ(list.filter(c => isPricey(c.card))), po = pc(pool), pd = pc(deck);
  const sym = UI.cur === "usd" ? "$" : "€";
  setHTML($("#optMeta"), `${sumQ(pool)} cards · ${fmtMoney(pv.tot, pv.sym)}${po ? ` · <span class="ph-pricey" title="${po} cards at ${sym}${priceyTh(d)} or more">💎 ${po}</span>` : ""}`);
  setHTML($("#deckMeta"), `<span title="With your commander">${inDeckCount(d)} cards</span> · ${fmtMoney(dv.tot, dv.sym)}${pd ? ` · <span class="ph-pricey" title="${pd} cards at ${sym}${priceyTh(d)} or more">💎 ${pd}</span>` : ""}`);
  $("#chipPool").textContent = sumQ(pool); $("#chipDeck").textContent = inDeckCount(d);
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
