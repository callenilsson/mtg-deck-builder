"use strict";
/* Which cards show and in what order, separately for the card pool and the deck: filter, sort, locked first. */
const ZONES = ["options", "deck"];
// filters are for now only (not kept); the sort of each side is a screen preference
const F = {options: {q: "", ctype: "", role: ""}, deck: {q: "", ctype: "", role: ""}};
if (!UI.sorts) UI.sorts = {options: UI.sort || "manual", deck: UI.sort || "manual"};
delete UI.sort;
const sortOf = zone => UI.sorts[zone] || "manual";
function setSort(zone, v){ UI.sorts = {...UI.sorts, [zone]: v}; saveUI(); }
const filtering = zone => !!(F[zone].q.trim() || F[zone].ctype || F[zone].role);
function matchesFilter(c, zone){
  const f = F[zone], q = f.q.trim().toLowerCase();
  if (q && !(`${c.card.name}\n${c.card.type}\n${c.card.text}`.toLowerCase().includes(q))) return false;
  if (f.ctype && !subtypes(c.card).includes(f.ctype)) return false;
  if (f.role && !rolesOf(c.card).includes(f.role)) return false;
  return true;
}
/* the deck stats' "show only these" (a creature type or a role) applies to both sides */
function toggleStatFilter(key, v){
  const on = F.deck[key] === v ? "" : v;
  ZONES.forEach(z => F[z][key] = on);
  renderPanelTools(cur()); animateBoard(() => renderBoard()); renderStats();
  return on;
}
function sortVal(c, m, mode){
  switch (mode){
    case "incl": { const s = statFor(m, c.card.name); return s ? -s.incl : 1; }
    case "syn": { const s = statFor(m, c.card.name); return s && s.syn != null ? -s.syn : 9; }
    case "price": { const p = priceOf(c.card); return p ? -p.v : 1; }
    case "cheap": { const p = priceOf(c.card); return p ? p.v : 1e9; }
    case "cmc": return c.card.cmc || 0;
    case "name": return c.card.name.toLowerCase();
    case "ctype": return (subtypes(c.card)[0] || "~").toLowerCase() + "|" + c.card.name.toLowerCase();
    default: return 0;
  }
}
/* Locked cards always come first; within each group, your order or the chosen sort. */
function zoneItems(d, zone, t){
  const items = d.cards.filter(c => c.zone === zone && c.bucket === t);
  const m = edhStats(d);
  const mode = sortOf(zone);
  const keyed = items.map((c, i) => ({c, i, k: mode === "manual" ? 0 : sortVal(c, m, mode)}));
  keyed.sort((a, b) => (b.c.locked - a.c.locked) || (a.k < b.k ? -1 : a.k > b.k ? 1 : 0) || a.i - b.i);
  return keyed.map(x => x.c);
}
