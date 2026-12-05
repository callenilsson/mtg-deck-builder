"use strict";
/* Which cards show and in what order, separately for the card pool and the deck: filter, sort, locked first. */
const ZONES = ["options", "deck"];
// filters are for now only (not kept); the sort of each side is a screen preference
// q: search text · ctype: creature type · role: ramp/draw/… · colors: W U B R G, C (colorless), M (multicolor; any of)
// mv: mana value groups "0" (0–1), "2"…"5", "6" (6+) (any of) · flags: locked, unlocked, pricey, gc, noedh (all of)
const newFilter = () => ({q: "", ctype: "", role: "", colors: [], mv: [], flags: []});
const F = {options: newFilter(), deck: newFilter()};
if (!UI.sorts) UI.sorts = {options: UI.sort || "manual", deck: UI.sort || "manual"};
delete UI.sort;
const sortOf = zone => UI.sorts[zone] || "manual";
function setSort(zone, v){ UI.sorts = {...UI.sorts, [zone]: v}; saveUI(); }
const hasFilters = zone => { const f = F[zone]; return !!(f.ctype || f.role || f.colors.length || f.mv.length || f.flags.length); };
const filtering = zone => !!(F[zone].q.trim() || hasFilters(zone));
const mvGroup = card => { const v = Math.floor(card.cmc || 0); return v <= 1 ? "0" : v >= 6 ? "6" : String(v); };
const colorHit = (card, x) => { const ci = card.ci || []; return x === "C" ? !ci.length : x === "M" ? ci.length > 1 : ci.includes(x); };
const FLAG_TEST = {locked: c => !!c.locked, unlocked: c => !c.locked, pricey: c => isPricey(c.card), gc: c => isGC(c.card),
  noedh: c => { const d = cur(); return !!d && !statFor(edhStats(d), c.card.name); }};
function matchesFilter(c, zone){
  const f = F[zone], q = f.q.trim().toLowerCase();
  if (q && !(`${c.card.name}\n${c.card.type}\n${c.card.text}`.toLowerCase().includes(q))) return false;
  if (f.ctype && !subtypes(c.card).includes(f.ctype)) return false;
  if (f.role && !rolesOf(c.card).includes(f.role)) return false;
  if (f.colors.length && !f.colors.some(x => colorHit(c.card, x))) return false;
  if (f.mv.length && !f.mv.includes(mvGroup(c.card))) return false;
  if (f.flags.length && !f.flags.every(k => FLAG_TEST[k](c))) return false;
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
/* "Your order": exactly where you put the cards (locked ones too). Any other order: locked cards first, then the sort. */
function zoneItems(d, zone, t){
  const items = d.cards.filter(c => c.zone === zone && c.bucket === t);
  const m = edhStats(d);
  const mode = sortOf(zone);
  const keyed = items.map((c, i) => ({c, i, k: mode === "manual" ? 0 : sortVal(c, m, mode)}));
  keyed.sort((a, b) => (mode === "manual" ? 0 : b.c.locked - a.c.locked) || (a.k < b.k ? -1 : a.k > b.k ? 1 : 0) || a.i - b.i);
  return keyed.map(x => x.c);
}
