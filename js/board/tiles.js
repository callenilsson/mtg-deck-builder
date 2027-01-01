"use strict";
/* Card tiles and type boxes (HTML). The same card must give the same text as long as it looks the same: only tiles whose text changed are drawn again. */
/* srcset: normal (488px) for small cards, large (672px) when shown big or on sharp screens */
function tilePx(){ return Math.round(parseFloat($("#board").style.getPropertyValue("--tile")) || 180); }
function srcsetAttr(c){
  if ((c.custom && custPic(c)) || !c.img || !c.large || c.img === c.large) return "";
  return `srcset="${esc(c.img)} 488w, ${esc(sfPic(c.large))} 672w" sizes="(max-width:820px) 46vw, ${tilePx()}px"`;
}
function lateHTML(c, d){
  if (c.zone !== "deck" || !CAST || !CAST.ready) return "";
  const ot = castOnTime(d, c.card, CAST); if (!ot || ot.p >= .5) return "";
  return `<div class="st-row late" title="Only ${Math.round(ot.p * 100)}% chance to have the mana, in its colors, to cast it by turn ${ot.turn}. See Color balance in the commander panel.">⚠ ${Math.round(ot.p * 100)}% on time</div>`;
}
function tileStatsHTML(c, d){
  const pricey = isPricey(c.card), late = lateHTML(c, d);
  const m = edhStats(d), price = `<span class="price${pricey ? " pricey" : ""}" title="Cheapest printing (${UI.cur === "usd" ? "TCGplayer" : "Cardmarket"})${pricey ? " · expensive" : ""}">${priceText(c.card)}</span>`;
  if (!m) return `<div class="ct-stats"><div class="st-row faint">EDHREC…</div><div class="st-row">${price}</div>${late}</div>`;
  const s = statFor(m, c.card.name);
  if (!s) return `<div class="ct-stats"><div class="st-row faint" title="Not on ${esc(cmdKey(d))}'s EDHREC page">Not on EDHREC</div><div class="st-row">${price}</div>${late}</div>`;
  const pct = Math.round(s.incl * 100), syn = s.syn != null ? Math.round(s.syn * 100) : null;
  const tip = `In ${pct}% of ${cmdKey(d)} decks on EDHREC${syn != null ? `. Synergy ${syn >= 0 ? "+" : ""}${syn}%: how much more often it's played with this commander than in other decks that could play it` : ""}`;
  return `<div class="ct-stats" title="${esc(tip)}">
    <div class="st-row"><b>${pct}%</b><span class="lg">of decks</span><span class="sh">decks</span></div>
    <div class="bar"><i style="width:${pct}%"></i></div>
    <div class="st-row">${syn != null ? `<b class="syn ${syn > 0 ? "pos" : syn < 0 ? "neg" : ""}">${syn > 0 ? "+" : ""}${syn}%</b><span class="lg">synergy</span><span class="sh">syn</span>` : ""}${price}</div>${late}</div>`;
}
function qtyHTML(c){
  return `<div class="qty" title="${qOf(c)} of this artwork"><button data-act="dec" title="One fewer" aria-label="One fewer">−</button><b>${qOf(c)}</b><button data-act="inc" title="One more" aria-label="One more">+</button></div>`;
}
function tileHTML(c, over, d){
  const inDeck = c.zone === "deck";
  const lock = inDeck ? `<button data-act="lock" class="${c.locked ? "on" : ""}" title="${c.locked ? "Unlock" : "Lock as a final pick"}">${c.locked ? I.lock : I.unlock}</button>` : "";
  return `<div class="cw${over ? " over" : ""}${c.locked ? " locked" : ""}${isPricey(c.card) ? " pricey" : ""}" data-uid="${c.uid}">
    <div class="ct" data-img="${esc(largeOf(c.card))}" title="${esc(c.card.name)}">
      <span class="ct-name">${esc(c.card.name)}</span>
      ${c.card.custom ? `<span class="custom-tag" title="Custom art or name">${I.brush}</span>` : ""}
      <img src="${esc(imgOf(c.card))}" ${srcsetAttr(c.card)} alt="${esc(c.card.name)}" loading="lazy" draggable="false" onerror="this.remove()">
      ${canMulti(c.card) ? qtyHTML(c) : ""}
      ${isPricey(c.card) ? `<span class="pricey-tag" title="Expensive: ${esc(priceText(c.card))}">💎 ${esc(priceText(c.card))}</span>` : ""}
      ${c.locked ? `<i class="lk-tab" title="Locked: a final pick, stays in the deck">${I.lock}</i>` : ""}
      <div class="ct-badges">${c.focus ? `<i title="Building around this card">${I.focus}</i>` : ""}</div>
    </div>
    ${tileStatsHTML(c, d)}
    <div class="acts">
      <button data-act="focus" class="${c.focus ? "on" : ""}" title="${c.focus ? "Building around this card: click to stop" : "Build around this card: Add cards also suggests cards that work with it"}">${I.focus}</button>
      ${lock || `<span class="act-slot" aria-hidden="true"></span>`}
      <button class="del" data-act="remove" title="Delete card" ${c.locked ? "disabled" : ""}>${I.trash}</button>
    </div></div>`;
}
/* One type box, as parts: drawBoxes (board.js) puts them on the page and leaves alone what is there already. null = nothing to show. */
function boxParts(d, zone, t){
  const all = zoneItems(d, zone, t);
  const lim = d.limits[t] ?? 0;
  const overSet = new Set();
  // over the limit: counted with locked cards first, so a final pick is never the one marked over
  if (zone === "deck"){ let run = 0; for (const c of [...all].sort((a, b) => !!b.locked - !!a.locked)){ run += qOf(c); if (run > lim) overSet.add(c.uid); } }
  const fl = filtering(zone);
  const shown = fl ? all.filter(c => matchesFilter(c, zone)) : all;
  if (fl && !shown.length) return null;
  const lk = sumQ(all.filter(c => c.locked)), total = sumQ(all), shownN = sumQ(shown);
  let count;
  if (zone === "deck"){
    const cls = total > lim ? "over" : (total === lim && lim > 0 ? "met" : "");
    count = `<span class="box-count ${cls}">${fl ? `${shownN} shown · ` : ""}${total}<span class="of"> of </span>${lim}</span>`;
  } else count = `<span class="box-count">${fl ? `${shownN} of ` : ""}${total}</span>`;
  const tiles = []; let seenUnlocked = false;
  for (const c of shown){
    if (lk && !c.locked && !seenUnlocked){ seenUnlocked = true; if (shown.some(k => k.locked)) tiles.push(["sep", `<div class="lock-sep" aria-hidden="true"></div>`]); }
    tiles.push([c.uid, tileHTML(c, overSet.has(c.uid), d)]);
  }
  const folded = !!(UI.collapsed || {})[zone + ":" + t];
  tiles.push(["add", `<button class="add-tile" data-add="${t}" data-side="${zone}"><span class="card-plus-ico">+</span>Add ${PLURAL[t].toLowerCase()}</button>`]);
  return {type: t, zone, cls: `box${folded ? " collapsed" : ""}`, tiles, head: `<div class="box-head" data-fold="${zone}:${t}" title="${folded ? "Show" : "Hide"} ${PLURAL[t].toLowerCase()}"><button class="box-grip" title="Drag to reorder types" aria-label="Reorder ${t}">${I.grip}</button>
      <i class="ms ${MS[t]}"></i><h3>${PLURAL[t]}</h3><span class="box-right">${lk ? `<span class="box-lk" title="${lk} locked">${I.lock}${lk}</span>` : ""}${count}<span class="box-fold" aria-hidden="true">${I.down}</span></span></div>`};
}
