"use strict";
/* Search, Filter (creature type, role), Move all and Order in the heading of the card pool and of the deck.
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
    row.querySelector(".pt-more").classList.toggle("on", !!(F[z].ctype || F[z].role));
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
function openPanelMenu(btn){
  const zone = btn.dataset.pmore, was = document.getElementById("panelMenu");
  closePanelMenu(); if (was && was.dataset.zone === zone) return;
  const d = cur(); if (!d) return;
  const other = zone === "deck" ? "card pool" : "deck", f = F[zone], types = ctypeCounts(d, zone);
  const m = document.createElement("div"); m.className = "menu row-menu panel-menu"; m.id = "panelMenu"; m.dataset.zone = zone; m.setAttribute("role", "menu");
  const sorts = [...document.querySelector(`[data-psort="${zone}"]`).options].map(o => `<option value="${o.value}" ${o.value === sortOf(zone) ? "selected" : ""}>${o.textContent}</option>`).join("");
  // controls that stepped aside on a narrow side (search box, order button) show up in this menu instead
  const row = document.querySelector(`.ph-tools[data-zone="${zone}"]`);
  const searchHidden = !row.querySelector(".pt-filter").offsetWidth, sortHidden = !row.querySelector(".pt-sort").offsetWidth, moveHidden = !row.querySelector(".pt-move").offsetWidth;
  m.innerHTML = `${searchHidden ? `<label class="pm-row" title="Search: name, type or rules text">${I.search}<input type="search" data-mfilter value="${esc(f.q)}" placeholder="Search" autocomplete="off" spellcheck="false" aria-label="Search"></label>` : ""}
    ${sortHidden ? `<label class="pm-row pm-sort" title="Sort this side"><svg class="i" viewBox="0 0 24 24"><path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/></svg><select data-msort="${zone}" aria-label="Order">${sorts}</select></label>` : ""}
    <label class="pm-row" title="Show only creatures of this type"><svg class="i" viewBox="0 0 24 24"><path d="M4 5h16l-6 7.5V19l-4 1.5v-8z"/></svg><select data-pctype="${zone}" aria-label="Creature type">
      <option value="">All creature types</option>${types.map(([s, n]) => `<option value="${esc(s)}" ${f.ctype === s ? "selected" : ""}>${esc(s)} (${n})</option>`).join("")}</select></label>
    ${f.role ? `<button role="menuitem" data-pact="clearRole">${I.close}<span><b>Show all roles</b><small>Now only ${esc(ROLES.find(x => x.k === f.role).label.toLowerCase())} cards</small></span></button>` : ""}
    ${moveHidden ? `<div class="menu-sep"></div>
    <button role="menuitem" data-pact="moveAll">${zone === "deck" ? "←" : "→"}<span><b>Move all to the ${other}</b><small>${zone === "deck" ? "Unlocked cards" : "Every card"}${filtering(zone) ? ", only the ones shown" : ""}</small></span></button>` : ""}`;
  document.body.appendChild(m);
  const r = btn.getBoundingClientRect(), mw = m.offsetWidth, mh = m.offsetHeight;
  m.style.left = Math.max(8, Math.min(innerWidth - mw - 8, r.right - mw)) + "px";
  m.style.top = (r.bottom + 4 + mh > innerHeight - 8 ? Math.max(8, r.top - mh - 4) : r.bottom + 4) + "px";
  btn.classList.add("open");
  m.addEventListener("input", e => { const i = e.target.closest("[data-mfilter]"); if (!i) return; F[zone].q = i.value; renderPanelTools(d); clearTimeout(pFiltT); pFiltT = setTimeout(renderBoard, 150); });
  m.addEventListener("change", e => {
    const so = e.target.closest("[data-msort]");
    if (so){ setSort(zone, so.value); closePanelMenu(); renderPanelTools(d); animateBoard(() => renderBoard()); return; }
    const s = e.target.closest("[data-pctype]"); if (!s) return; F[zone].ctype = s.value; closePanelMenu(); renderPanelTools(d); animateBoard(() => renderBoard()); renderStats(); });
  m.addEventListener("click", e => {
    const b = e.target.closest("[data-pact]"); if (!b) return; closePanelMenu();
    if (b.dataset.pact === "moveAll") moveAll(zone === "deck" ? "options" : "deck");
    else if (b.dataset.pact === "clearRole"){ F[zone].role = ""; renderPanelTools(d); animateBoard(() => renderBoard()); renderStats(); }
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
  const b = e.target.closest("[data-pmore]"); if (b){ e.stopPropagation(); openPanelMenu(b); return; }
  const mv = e.target.closest("[data-pmove]"); if (mv) moveAll(mv.dataset.pmove === "deck" ? "options" : "deck");
});
document.addEventListener("click", e => { if (!e.target.closest("#panelMenu, [data-pmore]")) closePanelMenu(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") closePanelMenu(); });
addEventListener("resize", closePanelMenu);
document.addEventListener("scroll", e => { if (!e.target.closest || !e.target.closest("#panelMenu")) closePanelMenu(); }, true);
/* Filter, sort and ⋯ sit on the title row when there's room. When the row is too full, things step aside:
   the Order and Filter labels, the type-jump icons, the card count. Still too full (phones): the tools get their own row,
   where the labels, the Order and Move buttons, then the Search box step aside (they then appear in the Filter menu). */
const ONE = ["n1", "n2", "n3"], TIGHT = ["t1", "t2", "t3"];
const over = el => el.scrollWidth > el.clientWidth + 1;
function fitPanelTools(){
  document.querySelectorAll(".panel").forEach(panel => {
    const row = panel.querySelector(".ph-row"), tools = panel.querySelector(".ph-tools"); if (!row || !tools) return;
    panel.classList.remove("two", ...ONE); tools.classList.remove(...TIGHT);
    for (const c of ONE){ if (!over(row)) break; panel.classList.add(c); }
    if (!over(row)) return;
    panel.classList.remove(...ONE); panel.classList.add("two");
    for (const c of TIGHT){ if (!over(tools)) break; tools.classList.add(c); }
  });
}
let fitRaf = 0;
const fitSoon = () => { if (!fitRaf) fitRaf = requestAnimationFrame(() => { fitRaf = 0; fitPanelTools(); }); };
const fitRO = new ResizeObserver(fitSoon);
// the sides resize with the divider and menus; the headings' contents grow with the interface size
document.querySelectorAll(".panel, .ph-row, .ph-tools, .ph-tools > *").forEach(el => fitRO.observe(el));
