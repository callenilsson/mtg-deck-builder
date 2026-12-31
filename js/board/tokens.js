"use strict";
/* Tokens: one tile per artwork with a count, and the tokens your cards make. */
/* Tokens: not part of the 100, no limits, no EDHREC. One tile per artwork with a count, like basic lands. */
const tokZone = k => k.zone || "deck";
/* The same token across printings: same name and power/toughness, and the same rules text once wording
   like "Sacrifice this artifact" vs "this token" is ignored (missing text counts as a match). */
const normTokText = s => String(s || "").toLowerCase().replace(/this (artifact|creature|token|permanent|enchantment)/g, "this").replace(/\s+/g, " ").trim();
const tokKey = c => `${String(c.name).toLowerCase()}|${c.pt || ""}|${normTokText(c.text)}`;
function sameToken(a, b){
  if (String(a.name).toLowerCase() !== String(b.name).toLowerCase() || (a.pt || "") !== (b.pt || "")) return false;
  const x = normTokText(a.text), y = normTokText(b.text);
  return !x || !y || x === y;
}
/* Looking for them right now, for this side (the board may be drawn again meanwhile). */
const tokLook = {}, tokFindWord = z => tokLook[z] ? "Looking…" : "Find all";
function tokenBoxHTML(d, zone){
  const toks = (d.tokens || []).filter(k => tokZone(k) === zone);
  const fl = filtering(zone);
  const shown = fl ? toks.filter(k => matchesFilter(k, zone)) : toks;
  if (fl && !shown.length) return "";
  const fk = zone + ":Token", folded = !!(UI.collapsed || {})[fk];
  const tiles = shown.map(k => `<div class="cw tok${LANDING.has("tok:" + k.uid) ? " landing" : ""}" data-tok="${k.uid}">
      <div class="ct" data-img="${esc(largeOf(k.card))}" title="${esc(k.card.custom && k.card.custom.name ? k.card.custom.name + " (" + k.card.name + ")" : k.card.name)}"><span class="ct-name">${esc(k.card.name)}</span>
        ${k.card.custom ? `<span class="custom-tag" title="Custom art or name">${I.brush}</span>` : ""}
        <img src="${esc(imgOf(k.card))}" ${srcsetAttr(k.card)} alt="${esc(k.card.name)}" loading="lazy" draggable="false" onerror="this.remove()">${qtyHTML(k)}</div>
      <div class="ct-stats"><div class="st-row faint">${esc(String(k.card.pt || k.card.type.replace(/^Token\s*/, "")).slice(0, 40))}</div></div>
      <div class="acts"><button class="del" data-tact="remove" title="Remove token">${I.trash}</button></div></div>`).join("");
  return `<div class="box tokens${folded ? " collapsed" : ""}" data-type="Token" data-zone="${zone}">
    <div class="box-head" data-fold="${fk}" title="${folded ? "Show" : "Hide"} tokens"><span class="box-grip" style="visibility:hidden"></span>
      <i class="ms ms-token"></i><h3>Tokens</h3><span class="box-right"><button class="pill-btn" data-tokfind="${zone}" ${tokLook[zone] ? "disabled" : ""} title="Adds every token the cards on this side make, one of each">${tokFindWord(zone)}</button><span class="box-count">${sumQ(toks)}</span><span class="box-fold" aria-hidden="true">${I.down}</span></span></div>
    <div class="grid">${tiles}<button class="add-tile" data-addtoken="${zone}"><span class="card-plus-ico">+</span>Add tokens</button></div></div>`;
}
/* Adding always makes a new token card, so each can get its own art; use its count for copies. */
function addToken(card, zone, keep){
  const d = cur(); if (!d || guard(d)) return null;
  d.tokens = d.tokens || [];
  const k = {uid: uid(), card: keep ? JSON.parse(JSON.stringify(card)) : withOurArt(card), qty: 1, zone: zone || A.side || "deck"};
  d.tokens.push(k); revealAfterAdd = k.uid;
  touch(d); renderBoard(); renderStats();
  return true;
}
function moveToken(u){
  const d = cur(); if (guard(d)) return;
  const k = (d.tokens || []).find(x => x.uid === u); if (!k) return;
  animateBoard(() => { k.zone = tokZone(k) === "deck" ? "options" : "deck"; touch(d); renderBoard(); renderStats(); }, {moved: "tok:" + u});
  toast(`${k.card.name} moved to the ${k.zone === "deck" ? "deck" : "card pool"}`);
}
function removeToken(u){
  const d = cur(); if (guard(d)) return;
  const k = (d.tokens || []).find(x => x.uid === u); if (!k) return;
  confirmTwice([{title: `Remove ${esc(k.card.name)}?`, text: "The token leaves this deck’s token list.", yes: "Remove token"}], () => {
    d.tokens = d.tokens.filter(x => x !== k); touch(d); renderBoard(); renderStats(); toast(`${k.card.name} removed`);
  });
}
/* Tokens (and emblems) the cards of one side make, from Scryfall's related cards. A card whose own printing says nothing about it, or isn't known there any more, is asked for once more by name.
   A list of {card, pairs: who makes it, arts}; its .missed = cards that say they make a token, but Scryfall doesn't know which. */
const tokenCache = {};
const sfMany = async ids => { const out = []; for (let i = 0; i < ids.length; i += 75){ const j = await sf("/cards/collection", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({identifiers: ids.slice(i, i + 75)})}); if (!j) throw new Error("Scryfall didn’t answer. Try again in a moment."); out.push(...(j.data || [])); } return out; };
const isTokPart = x => x.component === "token" || /\bToken\b|^Emblem\b|^Dungeon\b/.test(x.type_line || "");
const saysToken = c => /\bcreates?\b[^.]*\btokens?\b|\bemblem\b/i.test(c.text || "");
async function deckTokens(d, zone = "deck"){
  const cards = [...new Map([...(zone === "deck" ? cmdrs(d) : []), ...d.cards.filter(c => c.zone === zone).map(c => c.card)].map(c => [c.name, c])).values()], key = cards.map(c => c.id || c.name).sort().join(",");
  if (tokenCache[key]) return tokenCache[key];
  const makers = new Map(), first = c => String(c.name).split(" // ")[0], got = new Set(), take = l => { for (const c of l) for (const x of c.all_parts || []) if (x.id !== c.id && isTokPart(x)){ got.add(first(c)); makers.set(x.id, (makers.get(x.id) || new Set()).add(c.name)); } };
  take(await sfMany(cards.filter(c => c.id).map(c => ({id: c.id}))));
  const again = cards.filter(c => saysToken(c) && !got.has(first(c))); if (again.length) take(await sfMany(again.map(c => ({name: first(c)}))));
  let list = [];
  for (const c of makers.size ? await sfMany([...makers.keys()].map(id => ({id}))) : []){
    const r = {card: toCard(c), pairs: [...(makers.get(c.id) || [])]}, g = list.find(m => sameToken(m.card, r.card));
    if (g){ g.pairs = [...new Set([...g.pairs, ...r.pairs])]; g.arts++; } else list.push({...r, arts: 1});
  }
  // a printed card with two tokens on it, when both are there by themselves already
  list = list.filter(r => { const f = r.card.name.split(" // "); return f.length < 2 || !f.every(n => list.some(m => m.card.name === n)); });
  list.sort((a, b) => a.card.name.localeCompare(b.card.name)); list.missed = again.filter(c => !got.has(first(c))).map(c => c.name);
  return tokenCache[key] = list;
}
/* One press: every token the cards of this side make, one of each, that isn't there yet. */
async function addAllTokens(zone){
  const d = cur(); if (!d || tokLook[zone] || guard(d)) return;
  const wait = on => { tokLook[zone] = on; for (const b of document.querySelectorAll(`[data-tokfind="${zone}"]`)){ b.disabled = on; b.textContent = tokFindWord(zone); } }; wait(true);
  try {
    const list = await deckTokens(d, zone); if (cur() !== d || guard(d)) return;
    const have = (d.tokens || []).filter(k => zone === "options" || tokZone(k) === "deck").map(k => k.card), add = list.filter(r => !have.some(c => sameToken(c, r.card))), miss = list.missed.length ? ` Not found for ${list.missed.slice(0, 2).join(", ")}${list.missed.length > 2 ? ` and ${list.missed.length - 2} more` : ""}: search for it with Add tokens.` : "";
    if (add.length){ d.tokens = d.tokens || []; for (const r of add) d.tokens.push({uid: uid(), card: withOurArt(r.card), qty: 1, zone}); touch(d); renderBoard(); renderStats(); }
    toast((add.length ? `${add.length} token${add.length > 1 ? "s" : ""} added` : list.length ? "All the tokens are here already" : list.missed.length ? "No tokens found." : `The cards in your ${zone === "deck" ? "deck" : "card pool"} don’t make tokens`) + (miss && add.length ? "." : "") + miss);
  } catch (e){ toast(navigator.onLine === false ? "You’re offline. Finding tokens needs an internet connection." : e.message || "Scryfall didn’t answer. Try again in a moment."); }
  finally { wait(false); }
}
