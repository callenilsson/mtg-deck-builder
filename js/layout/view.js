"use strict";
/* Which sides show (pool, both, or deck: the hidden one takes no room at all): the same switch at the bottom left on every screen, in the commander panel,
   its rail, or the bar at the bottom (the dock). */
const viewNow = () => UI.view === "pool" || UI.view === "deck" ? UI.view : "both";
const zoneHidden = z => viewNow() === (z === "deck" ? "pool" : "deck");
const panelOf = z => document.querySelector(`#board .panel[data-zone="${z}"]`);
function applyView(){ $("#board").dataset.view = viewNow(); markDock(); }
/* Where each side was scrolled to when it was hidden: the card at its top, found again when the side comes back (maybe at another width). */
const VIEW_AT = {};
function rememberSpot(z){
  const sc = panelOf(z).querySelector(".panel-scroll"), top = sc.getBoundingClientRect().top;
  const el = sc.scrollTop > 4 && [...sc.querySelectorAll(".cw[data-uid], .cw[data-tok]")].find(e => e.getBoundingClientRect().bottom > top + 60);
  VIEW_AT[z] = el ? {sel: el.dataset.uid ? `.cw[data-uid="${el.dataset.uid}"]` : `.cw[data-tok="${el.dataset.tok}"]`, off: el.getBoundingClientRect().top - top} : null;
}
function restoreSpot(z){
  const sc = panelOf(z).querySelector(".panel-scroll"), at = VIEW_AT[z], el = at && sc.querySelector(at.sel);
  if (!el){ sc.scrollTop = 0; return; }
  sc.scrollTop += el.getBoundingClientRect().top - sc.getBoundingClientRect().top - at.off;
}
/* Show the pool ("pool"), the deck ("deck") or both. The cards that stay glide to their new places, the side that comes back
   fades in. One side alone and both sides each remember their own card size. */
function setView(v){
  const was = viewNow(); if (v === was) return;
  const mode = x => x === "both" ? "two" : "one", hid = ZONES.filter(zoneHidden);
  ZONES.filter(z => !zoneHidden(z)).forEach(rememberSpot);
  closePanelMenu();
  splitFlip(() => keepAnchors(() => {
    if (mode(was) !== mode(v)){ UI.zooms = {...UI.zooms, [mode(was)]: UI.zoom}; UI.zoom = UI.zooms[mode(v)] || UI.zoom; }
    UI.view = v; applyView(); applyZoom(); fitPanelTools();
  }));
  for (const z of hid) if (!zoneHidden(z)){
    restoreSpot(z);
    if (!REDUCED.matches) panelOf(z).animate([{opacity: 0, transform: `translateX(${z === "deck" ? 26 : -26}px)`}, {opacity: 1, transform: "none"}], {duration: 240, easing: EASE});
  }
  saveUI(); markJump();
}
document.addEventListener("click", e => { const b = e.target.closest("[data-setview]"); if (!b) return;
  const alone = b.closest("#viewSeg") && ![...$("#viewSeg").children].some(x => x !== b && x.offsetWidth);          // a phone held sideways: one button, on to the next
  setView(alone ? {both: "deck", deck: "pool", pool: "both"}[viewNow()] : b.dataset.setview); });

/* A card that goes to the hidden side flies to that side's button, which lights up for a moment. */
const sideBtn = z => [...document.querySelectorAll(`:is(#dock,#viewSeg) [data-setview="${z === "deck" ? "deck" : "pool"}"]`)].find(b => b.offsetWidth);
function pulseSide(z){
  const b = sideBtn(z); if (!b || REDUCED.matches) return;
  b.animate([{boxShadow: "0 0 0 0 rgba(217,171,79,.9)", color: "#d9ab4f"}, {boxShadow: "0 0 0 9px rgba(217,171,79,0)"}], {duration: 650, easing: "ease-out", iterations: 2});
}
function flyAway(z, from){
  const b = sideBtn(z); if (!b || !from || !from.src) return pulseSide(z);
  const r = from.r, to = b.getBoundingClientRect(), fly = document.createElement("img");
  fly.src = from.src; fly.className = "fly";
  Object.assign(fly.style, {left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.width * 88 / 63 + "px", transformOrigin: "50% 50%"});
  document.body.appendChild(fly);
  const dx = to.left + to.width / 2 - r.left - r.width / 2, dy = to.top + to.height / 2 - r.top - r.width * 44 / 63, s = Math.min(1, to.height * .7 / (r.width * 88 / 63));
  const a = fly.animate([{transform: "none", opacity: 1}, {transform: `translate(${dx}px,${dy}px) scale(${s})`, opacity: 1, offset: .85}, {transform: `translate(${dx}px,${dy}px) scale(${s * .6})`, opacity: 0}], {duration: 460, easing: "cubic-bezier(.4,0,.2,1)"});
  a.onfinish = a.oncancel = () => { fly.remove(); pulseSide(z); };
}

/* ---------------- The dock: the bar at the bottom of every screen (only phones held sideways are too low for it) ----------------
   It replaces the folded rails, so the cards get the full width. From the left: which deck (Decks), this deck (the commander opens its panel), what you see
   (Pool / Both / Deck); on the right the tools, the sync cloud and Add. Play, Stats, Print and AI are in it on phones too. */
/* The same little picture for "what you see" everywhere (the owner's wish): both sides, the hidden one pale. Beside each other here; one above the other (rows) in Play. */
const VIEW_ICO = (a, b, rows) => { const side = (on, at) => `<rect ${rows ? `x="4" y="${at}" width="16" height="7"` : `x="${at}" y="4" width="7" height="16"`} rx="2" ${on ? 'fill="currentColor"' : 'opacity=".45"'}/>`; return `<svg class="i" viewBox="0 0 24 24">${side(a, 3.5)}${side(b, 13.5)}</svg>`; };
const VIEW_SEG = [["pool", "Pool", "Only the pool", 1, 0], ["both", "Both", "Pool and deck side by side", 1, 1], ["deck", "Deck", "Only the deck", 0, 1]];
const segHTML = () => VIEW_SEG.map(([k, t, tip, a, b]) => `<button data-setview="${k}" title="${tip}" aria-label="${tip}">${VIEW_ICO(a, b)}<span>${t}</span></button>`).join("");
$("#viewSeg").innerHTML = segHTML();
function renderDock(d){
  const {n} = deckTotals(d);
  const fresh = setHTML($("#dock"), `${decksBtnHTML("dk-decks")}<button class="dk-cmd" id="dockPanel" title="${esc(d.commander.name)}: commander and card types" aria-label="Commander and card types">
      <img src="${esc(artPic(d.commander))}" alt=""><span class="dk-n ${n === 100 ? "full" : n > 100 ? "over" : ""}"><b>${n}</b><i>/100</i></span></button>
    <div class="seg" role="group" aria-label="Show">${segHTML()}</div>
    <div class="dk-end"><div class="dk-acts">${["play", "stats", "print", "ai"].map(quickAct).join("")}</div><button class="rail-sync" data-syncpop hidden></button></div>`);
  markDock(); if (fresh) fitDock();
}
function markDock(){
  const dock = $("#dock"), d = cur(), v = viewNow();
  dock.hidden = !(isDock() && d && d.commander); $("#viewSeg").hidden = isDock() || !(d && d.commander);
  document.querySelectorAll(":is(#dock,#viewSeg) [data-setview]").forEach(b => { b.classList.toggle("on", b.dataset.setview === v); b.setAttribute("aria-pressed", String(b.dataset.setview === v)); });
  const open = isDock() && panelOpen(), p = $("#dockPanel"); if (p){ p.classList.toggle("on", open); p.setAttribute("aria-expanded", String(open)); }
}
$("#dock").addEventListener("click", e => { if (e.target.closest("#dockPanel")) setMini(panelOpen()); });
/* Every button is always in the bar, on every phone and at every interface size (the owner's wish). Only the width of the screen decides how tightly it is packed:
   less air, no "/100", a dot on Decks instead of the cloud, narrower tools, pictures instead of Pool / Both / Deck, tools without words, no count. So nothing comes or goes when the interface gets bigger.
   The bar follows the interface size as far as there is room in one row; where that would leave it much too small, the tools get a row of their own. */
const DOCK_TIGHT = ["ks", "k2", "k3", "kt", "k4", "kw", "k5"], DOCK_REF = .75;
function fitDock(){
  const dock = $("#dock"); if (!dock.clientWidth) return document.documentElement.style.setProperty("--dockH", "0px");
  const tops = [...document.querySelectorAll("#board .panel-scroll")].map(e => [e, e.scrollTop]);      // (while it is measured the bar is lower for a moment: lists at their end would slip)
  const want = Math.max(.7, Math.min(1.4, (+UI.uiz || 100) / 100)), zoom = z => { dock.style.setProperty("--dkz", z); return z; };
  const pack = l => { for (const c of l){ if (!over(dock)) break; dock.classList.add(c); } }, grow = () => { let z = zoom(want); while (over(dock) && z > .5) z = zoom(z * Math.min(.99, dock.clientWidth / dock.scrollWidth)); return z; };
  dock.classList.remove(...DOCK_TIGHT, "two"); zoom(DOCK_REF); pack(DOCK_TIGHT); let z = grow(); if (z < want && !dock.classList.contains("ks")){ dock.classList.add("ks"); z = grow(); }
  if (z < want * .68){ dock.classList.remove(...DOCK_TIGHT); dock.classList.add("two"); zoom(want); pack(["ks", "k2"]); grow(); }
  document.documentElement.style.setProperty("--dockH", Math.round(dock.getBoundingClientRect().height) + "px");   // messages at the bottom sit above it
  for (const [e, y] of tops) if (Math.abs(e.scrollTop - y) > .5) e.scrollTop = y;
}
new ResizeObserver(() => requestAnimationFrame(fitDock)).observe($("#dock")); document.fonts?.addEventListener?.("loadingdone", fitDock);
