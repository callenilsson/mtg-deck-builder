"use strict";
/* Changing cards in a deck: lock, build around, move between pool and deck, copies, remove. */
function findCard(u){ const d = cur(); return d && d.cards.find(c => c.uid === u); }
function toggleLock(u){ const c = findCard(u); if (!c || guard()) return; animateBoard(() => { c.locked = !c.locked; toLockEdge(cur(), c); touch(cur()); renderBoard(); renderHeader(); }); }
/* Locked cards come first in each section: a card just locked goes after the last locked one, a card just unlocked right after them too (first of the rest). */
function toLockEdge(d, c){
  const same = k => k !== c && k.zone === c.zone && k.bucket === c.bucket;
  d.cards.splice(d.cards.indexOf(c), 1);
  let j = -1; d.cards.forEach((k, i) => { if (same(k) && k.locked) j = i; });
  if (j < 0){ j = d.cards.findIndex(same); if (j < 0) j = d.cards.length; } else j++;
  d.cards.splice(j, 0, c);
}
function toggleFocus(u){ const c = findCard(u); if (!c || guard()) return; c.focus = !c.focus; touch(cur()); renderBoard(); renderHeader(); toast(c.focus ? `Building around ${c.card.name}: Add cards now also suggests cards for it` : `No longer building around ${c.card.name}`); }
function moveOther(u){ const c = findCard(u); if (c) moveZone(u, c.zone === "deck" ? "options" : "deck"); }
function moveZone(u, zone){
  const d = cur(), c = findCard(u); if (!c || c.zone === zone || guard(d)) return;
  if (c.locked && zone !== "deck"){ toast("Locked cards stay in the deck. Unlock it first to move it."); return; }
  // it joins the end of its type on the other side; that side scrolls to show it landing
  animateBoard(() => { c.zone = zone; d.cards.splice(d.cards.indexOf(c), 1); d.cards.push(c); touch(d); renderAll(); }, {reveal: u});
  if (zoneHidden(zone)) toast(`${c.card.name} moved to the ${zone === "deck" ? "deck" : "card pool"}`);
  limitWarn(c);
}
function moveAll(zone){
  const d = cur(); if (!d || guard(d)) return;
  const from = zone === "deck" ? "options" : "deck", fl = filtering(from);
  const pick = () => d.cards.filter(c => c.zone === from && !c.locked && (!fl || matchesFilter(c, from)));
  const list = pick(), n = sumQ(list), to = zone === "deck" ? "deck" : "card pool";
  if (!list.length){ toast(zone === "deck" ? "The card pool is empty" : "No unlocked cards in the deck"); return; }
  // a safety question first: one tap could otherwise undo a lot of sorting
  confirmTwice([{title: `Move ${n} card${n > 1 ? "s" : ""} to the ${to}?`,
    text: `${fl ? "Only the cards shown by your search or filter" : `Every ${zone === "deck" ? "card in the card pool" : "unlocked card in the deck (locked ones stay)"}`} will move to the ${to}.`,
    yes: `Move ${n} card${n > 1 ? "s" : ""}`, safe: true}], () => {
    const now = pick(); if (!now.length) return;
    animateBoard(() => { now.forEach(c => c.zone = zone); touch(d); renderAll(); });
    toast(`Moved ${sumQ(now)} card${sumQ(now) > 1 ? "s" : ""} to the ${to}${fl ? " (only cards matching the filter)" : ""}`);
  });
}
function limitWarn(c){
  const d = cur(); if (c.zone !== "deck") return;
  const n = sumQ(d.cards.filter(k => k.zone === "deck" && k.bucket === c.bucket));
  if (n > (d.limits[c.bucket] ?? 0)) toast(`Over your ${PLURAL[c.bucket].toLowerCase()} limit: ${n} of ${d.limits[c.bucket]}`);
}
function removeCard(u, ask = true){
  const d = cur(), c = findCard(u); if (!c || guard(d)) return;
  if (c.locked){ toast("Unlock this card before removing it"); return; }
  const go = () => { animateBoard(() => { d.cards.splice(d.cards.indexOf(c), 1); touch(d); renderAll(); }); toast(`${c.card.name} removed`); };
  if (!ask) return go();
  confirmTwice([{title: `Remove ${esc(c.card.name)}?`, text: `It leaves the ${c.zone === "deck" ? "deck" : "card pool"}. You can add it again later from Add cards.`, yes: "Remove card"}], go);
}
function changeQty(u, delta){
  const d = cur(); if (guard(d)) return;
  const c = findCard(u) || (d.tokens || []).find(k => k.uid === u); if (!c) return;
  const n = qOf(c) + delta;
  if (n < 1){ if (d.cards.includes(c)) removeCard(u); else removeToken(u); return; }
  c.qty = n; touch(d); renderBoard(); renderHeader();
}
