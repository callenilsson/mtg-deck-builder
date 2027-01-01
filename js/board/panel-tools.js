"use strict";
/* Search, Filter (color, mana value, role, locked/expensive/…, creature type), Order, and Move all (at the end of the Filter menu: seldom used, so it can't be hit by accident) for the pool and the deck.
   Each side has its own. */
const SORT_SHORT = {manual: "Your order", incl: "% of decks", syn: "Synergy", price: "Price ↓", cheap: "Price ↑", cmc: "Mana value", ctype: "Creature type", name: "Name"};
function renderPanelTools(d){
  if (!d) return;
  for (const z of ZONES){
    const row = document.querySelector(`.ph-tools[data-zone="${z}"]`); if (!row) continue;
    const inp = row.querySelector("[data-pfilter]"); if (inp !== document.activeElement && inp.value !== F[z].q) inp.value = F[z].q;
    const sel = row.querySelector("[data-psort]"), mode = sortOf(z); if (sel.value !== mode) sel.value = mode;
    row.querySelector(".pt-sort .pt-lbl").textContent = SORT_SHORT[mode] || "";
    row.querySelector(".pt-sort").classList.toggle("on", mode !== "manual");
    row.querySelector(".pt-sort").title = `Sorted by: ${sel.selectedOptions[0]?.textContent || "Your order"}`;
    row.querySelector(".pt-more").classList.toggle("on", hasFilters(z));
    row.querySelector(".pt-more").classList.toggle("sorted", mode !== "manual");
    row.querySelector(".pt-filter").classList.toggle("on", !!F[z].q.trim());
    fitSoon();
    row.querySelector(".pt-more").classList.toggle("filtered", !!F[z].q.trim());
  }
}
/* creature types among this side's cards, most common first */
function ctypeCounts(d, zone){
  const counts = new Map();
  for (const c of d.cards) if (c.zone === zone && /Creature/.test(c.card.type.split("//")[0])) for (const s of subtypes(c.card)) counts.set(s, (counts.get(s) || 0) + qOf(c));
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
function closePanelMenu(){ document.getElementById("panelMenu")?.remove(); document.querySelectorAll(".pt-more.open").forEach(b => b.classList.remove("open")); }
const FILTER_GROUPS = [
  {k: "colors", label: "Color", multi: true, opts: () => [..."WUBRG"].map(x => [x, `<i class="ms ms-${x.toLowerCase()} ms-cost"></i>`, COLOR_NAME[x]]).concat([["C", `<i class="ms ms-c ms-cost"></i>`, "Colorless"], ["M", "Multi", "Two or more colors"]]), test: (c, v) => colorHit(c.card, v)},
  {k: "mv", label: "Mana value", multi: true, opts: () => [["0", "0–1"], ["2", "2"], ["3", "3"], ["4", "4"], ["5", "5"], ["6", "6+"]], test: (c, v) => mvGroup(c.card) === v},
  {k: "role", label: "Role", multi: false, opts: () => ROLES.map(x => [x.k, x.label, x.tip]), test: (c, v) => rolesOf(c.card).includes(v)},
  {k: "flags", label: "Show only", multi: true, opts: () => [["locked", `${I.lock} Locked`, "Locked final picks"], ["unlocked", "Not locked"], ["pricey", "💎 Expensive", "At or above your Expensive price"], ["gc", "◆ Game Changers", "On the official Game Changers list"], ["noedh", "Not on EDHREC", "Not on this commander's EDHREC page"]], test: (c, v) => FLAG_TEST[v](c)},
];
function filterMenuHTML(d, zone){
  const f = F[zone], other = zone === "deck" ? "pool" : "deck", types = ctypeCounts(d, zone);
  const cards = d.cards.filter(c => c.zone === zone);
  const sorts = [...document.querySelector(`[data-psort="${zone}"]`).options].map(o => `<option value="${o.value}" ${o.value === sortOf(zone) ? "selected" : ""}>${o.textContent}</option>`).join("");
  // controls that stepped aside on a narrow side (search box, order) show up in this menu instead
  const row = document.querySelector(`.ph-tools[data-zone="${zone}"]`);
  const searchHidden = !row.querySelector(".pt-filter").offsetWidth, sortHidden = !row.querySelector(".pt-sort").offsetWidth;
  const groups = FILTER_GROUPS.map(g => {
    const sel = g.multi ? f[g.k] : (f[g.k] ? [f[g.k]] : []);
    const chips = g.opts().map(([v, html, tip]) => {
      const n = sumQ(cards.filter(c => g.test(c, v)));
      return `<button class="fchip ${sel.includes(v) ? "on" : ""}" data-fk="${g.k}" data-fv="${v}" title="${esc(tip || "")}" ${!n && !sel.includes(v) ? "disabled" : ""}>${html}<small>${n}</small></button>`;
    }).join("");
    return `<div class="fgroup"><span class="fg-l">${g.label}</span><div class="fg-chips">${chips}</div></div>`;
  }).join("");
  return `${searchHidden ? `<label class="pm-row" title="Search: name, type or rules text">${I.search}<input type="search" data-mfilter value="${esc(f.q)}" placeholder="Search" autocomplete="off" spellcheck="false" aria-label="Search"></label>` : ""}
    ${sortHidden ? `<label class="pm-row pm-sort" title="Order"><svg class="i" viewBox="0 0 24 24"><path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/></svg><select data-msort="${zone}" aria-label="Order">${sorts}</select></label>` : ""}
    ${groups}
    <div class="fgroup"><span class="fg-l">Creature type</span><select data-pctype="${zone}" aria-label="Creature type">
      <option value="">All creature types</option>${types.map(([s, n]) => `<option value="${esc(s)}" ${f.ctype === s ? "selected" : ""}>${esc(s)} (${n})</option>`).join("")}</select></div>
    ${hasFilters(zone) ? `<button class="fclear" data-pact="clear">${I.close}Clear filters</button>` : ""}
    <div class="menu-sep"></div><button role="menuitem" data-pact="moveAll">${zone === "deck" ? "←" : "→"}<span><b>Move all to the ${other}</b><small>${zone === "deck" ? "Unlocked cards" : "Every card"}${filtering(zone) ? ", only the ones shown" : ""}</small></span></button>`;
}
function openPanelMenu(btn){
  const zone = btn.dataset.pmore, was = document.getElementById("panelMenu");
  closePanelMenu(); if (was && was.dataset.zone === zone) return;
  const d = cur(); if (!d) return;
  const m = document.createElement("div"); m.className = "menu row-menu panel-menu"; m.id = "panelMenu"; m.dataset.zone = zone; m.setAttribute("role", "menu");
  m.innerHTML = filterMenuHTML(d, zone);
  document.body.appendChild(m);
  const place = () => {
    const r = btn.getBoundingClientRect(), mw = m.offsetWidth, mh = m.offsetHeight;
    m.style.left = Math.max(8, Math.min(innerWidth - mw - 8, r.right - mw)) + "px";
    m.style.top = (r.bottom + 4 + mh > innerHeight - 8 ? Math.max(8, r.top - mh - 4) : r.bottom + 4) + "px";
    m.style.maxHeight = (innerHeight - 16) + "px";
  };
  place();
  btn.classList.add("open");
  // filters apply at once and the menu stays open, so several can be combined
  const apply = () => { renderPanelTools(d); animateBoard(() => renderBoard()); renderStats(); const y = m.scrollTop; m.innerHTML = filterMenuHTML(d, zone); m.scrollTop = y; };
  m.addEventListener("input", e => { const i = e.target.closest("[data-mfilter]"); if (!i) return; F[zone].q = i.value; renderPanelTools(d); clearTimeout(pFiltT); pFiltT = setTimeout(renderBoard, 150); });
  m.addEventListener("change", e => {
    const so = e.target.closest("[data-msort]");
    if (so){ setSort(zone, so.value); renderPanelTools(d); animateBoard(() => renderBoard()); return; }
    const s = e.target.closest("[data-pctype]"); if (s){ F[zone].ctype = s.value; apply(); }
  });
  m.addEventListener("click", e => {
    const ch = e.target.closest("[data-fk]");
    if (ch){
      const g = FILTER_GROUPS.find(x => x.k === ch.dataset.fk), v = ch.dataset.fv, f = F[zone];
      if (!g.multi) f[g.k] = f[g.k] === v ? "" : v;
      else {
        const on = !f[g.k].includes(v);
        f[g.k] = f[g.k].filter(x => x !== v);
        if (on){ f[g.k].push(v); if (g.k === "flags"){ const other = {locked: "unlocked", unlocked: "locked"}[v]; if (other) f.flags = f.flags.filter(x => x !== other); } }
      }
      apply(); return;
    }
    const b = e.target.closest("[data-pact]"); if (!b) return;
    if (b.dataset.pact === "moveAll"){ closePanelMenu(); moveAll(zone === "deck" ? "options" : "deck"); }
    else if (b.dataset.pact === "clear"){ const q = F[zone].q; F[zone] = newFilter(); F[zone].q = q; apply(); }
  });
}
let pFiltT = 0;
$("#board").addEventListener("input", e => {
  const inp = e.target.closest("[data-pfilter]"); if (!inp) return;
  F[inp.dataset.pfilter].q = inp.value; renderPanelTools(cur());
  clearTimeout(pFiltT); pFiltT = setTimeout(renderBoard, 150);
});
$("#board").addEventListener("change", e => {
  const sel = e.target.closest("[data-psort]"); if (!sel) return;
  const z = sel.dataset.psort; setSort(z, sel.value); renderPanelTools(cur()); animateBoard(() => renderBoard());
  if (sel.value !== "manual") toast("Dragging a card switches that side back to “Your order”. Locked cards stay first.");
});
$("#board").addEventListener("click", e => {
  const b = e.target.closest("[data-pmore]"); if (b){ e.stopPropagation(); openPanelMenu(b); }
});
// (composedPath: a tapped chip may already be replaced by the redrawn menu, but it was inside it)
document.addEventListener("click", e => { if (!e.composedPath().some(n => n.id === "panelMenu" || (n.dataset && n.dataset.pmore))) closePanelMenu(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") closePanelMenu(); });
addEventListener("resize", closePanelMenu);
document.addEventListener("scroll", e => { if (!e.target.closest || !e.target.closest("#panelMenu")) closePanelMenu(); }, true);
/* Filter, sort and ⋯ sit on the title row when there's room. When the row is too full, things step aside:
   the Order and Filter labels, the card count. Still too full (phones): the tools get their own row,
   where the labels, the Order button, then the Search box step aside (they then appear in the Filter menu). */
const ONE = ["n1", "n2"], TIGHT = ["t1", "t2", "t3"];
const over = el => el.scrollWidth > el.clientWidth + 1;
function fitPanelTools(){
  const sides = [...document.querySelectorAll(".panel")].map(panel => ({panel, row: panel.querySelector(".ph-row"), tools: panel.querySelector(".ph-tools")})).filter(x => x.row && x.tools && x.panel.offsetWidth); let two = false;
  const fits = x => !x.panel.classList.contains("two") && !ONE.some(c => x.panel.classList.contains(c)) && !over(x.row); if (sides.every(fits)) return;          // everything has room already: nothing to try
  const look = x => (x.panel.className + " " + x.tools.className).split(/\s+/).sort().join(), was = sides.map(look), tops = sides.map(x => { const sc = x.panel.querySelector(".panel-scroll"); return [sc, sc.scrollTop]; });
  // both sides at once, step by step: every look after a change makes the browser lay the page out again
  const tight = (l, cls, full, on) => { for (const c of cls){ l = l.filter(full); if (!l.length) return; l.forEach(x => on(x).classList.add(c)); } };
  for (const {panel, tools} of sides){ panel.classList.remove("two", "n3", ...ONE); tools.classList.remove(...TIGHT); }
  tight(sides, ONE, x => over(x.row), x => x.panel); two = sides.some(x => over(x.row));
  // both headings are always equally tall: when one side needs a second row, the other gets it too
  if (two){
    for (const {panel} of sides){ panel.classList.remove(...ONE); panel.classList.add("two"); }
    for (const x of sides){ const q = s => x.panel.querySelector(s); x.h = q(".ph-row > h2"); x.meta = q(".ph-meta"); x.add = q(".ph-add"); }
    const n3 = sides.filter(x => x.h.scrollWidth + x.add.offsetWidth + 10 > x.row.clientWidth); n3.forEach(x => x.panel.classList.add("n3"));
    const n2 = sides.filter(x => x.h.scrollWidth + x.meta.scrollWidth + x.add.offsetWidth + 34 > x.row.clientWidth); n2.forEach(x => x.panel.classList.add("n2"));          // no room beside the title: it would make a third row
    tight(sides, TIGHT, x => over(x.tools), x => x.tools);
  }
  for (const {panel} of sides) panel.classList.toggle("tall", two);
  // trying it out makes the lists shorter for a moment, and at their end that would move them
  if (sides.every((x, i) => look(x) === was[i])) for (const [sc, y] of tops) if (Math.abs(sc.scrollTop - y) > .5) sc.scrollTop = y;
}
let fitRaf = 0;
const fitSoon = () => { if (!fitRaf) fitRaf = requestAnimationFrame(() => { fitRaf = 0; fitPanelTools(); }); };
const fitRO = new ResizeObserver(fitSoon);
// the sides resize with the divider and menus; the headings' contents grow with the interface size
document.querySelectorAll(".panel, .ph-row, .ph-tools, .ph-tools > *").forEach(el => fitRO.observe(el));
