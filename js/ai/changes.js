"use strict";
/* What the deck chat may ask the app for: looking up cards, and suggesting changes. The AI never touches a deck: it hands over a list, the app
   checks every line and shows it, and only your tap makes the app itself do it (with undo). */
const aiFront = n => String(n || "").split(" // ")[0].trim(), sameName = (a, b) => aiFront(a).toLowerCase() === aiFront(b).toLowerCase();
/* Cards aiSeen in lookups, by front name: {card, legal}. */
const AI_SEEN = new Map();
const aiSeen = sc => { const card = toCard(sc); cardCache.set(card.id, card); AI_SEEN.set(aiFront(card.name).toLowerCase(), {card, legal: !sc.legalities || sc.legalities.commander === "legal", why: sc.legalities && sc.legalities.commander}); return card; };
async function cardsByName(names){
  const need = [...new Set(names.map(aiFront))].filter(n => n && !AI_SEEN.has(n.toLowerCase()));
  for (let i = 0; i < need.length; i += 75){
    const j = await sf("/cards/collection", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({identifiers: need.slice(i, i + 75).map(name => ({name}))})});
    ((j && j.data) || []).forEach(aiSeen);
  }
  savePrices(); return names.map(n => AI_SEEN.get(aiFront(n).toLowerCase()) || null);
}
const inThisDeck = (d, name) => [d.commander, d.partner, ...d.cards.map(k => k.card), ...(d.tokens || []).map(k => k.card)].find(c => c && sameName(c.name, name));

/* ---------- what the AI can call ---------- */
const S_ = (description, more = {}) => ({type: "string", description, ...more}), LIST = (items, description) => ({type: "array", items, description});
const chatTools = ro => [
  {name: "find_cards", description: "Search all Magic cards (Scryfall). Only cards that are legal in Commander and inside this deck's color identity come back, most played first.", parameters: {type: "object", properties: {query: S_("Scryfall search syntax, for example: t:creature o:\"draw a card\" mv<=3 eur<2")}, required: ["query"]}},
  {name: "read_cards", description: "The exact text, cost, type and price of cards by name. Use it before you explain a card that isn't in the deck list.", parameters: {type: "object", properties: {names: LIST(S_("Exact English card name"), "Up to 40 names")}, required: ["names"]}},
  {name: "popular_cards", description: "What other decks with this commander play most (EDHREC), without the cards already in this deck.", parameters: {type: "object", properties: {type: S_("Card type", {enum: ["Any", ...TYPES]})}, required: ["type"]}},
  ...(ro ? [] : [
    {name: "suggest_changes", description: "Show the user a list of changes to approve. Nothing happens until they press the button, and they can leave out lines. Use it when they ask for changes or say yes to your idea. Put everything that belongs together in one call.", parameters: {type: "object", properties: {title: S_("What this does, in a few words, in the user's language"), changes: LIST({type: "object", properties: {card: S_("Exact English card name"), to: S_("Where the card should end up: deck, pool (the card pool, options not in the deck) or out (removed from both)", {enum: ["deck", "pool", "out"]}), copies: {type: "integer", description: "Only for basic lands and other cards you may have many of. Default 1"}, why: S_("A few words on why, in the user's language")}, required: ["card", "to"]}, "The changes")}, required: ["title", "changes"]}},
    {name: "draw_art", description: "Suggest painting new art for one or more cards of this deck at once (each picture costs the user a little money). They approve the list first; the pictures are then made in the background. If the user attached photos, those are used in every picture.", parameters: {type: "object", properties: {style: S_("What all pictures share: theme, style, light, colors. In English"), kind: S_("frame = art in the card's normal frame (default), full = the art fills the card with the real text on top, whole = the AI also makes frame and text", {enum: ["frame", "full", "whole"]}), keep_original: {type: "boolean", description: "true (default): change the card's own art and keep its composition. false: paint from scratch"}, cards: LIST({type: "object", properties: {card: S_("Exact name of a card in the deck, the card pool, the commander or a token"), idea: S_("What to paint for this card, one or two sentences. In English")}, required: ["card", "idea"]}, "The cards")}, required: ["style", "cards"]}}])
];
const cardRow = (d, m, c) => { const p = priceOf(c), s = statFor(m, c.name), h = d.cards.filter(k => sameName(k.card.name, c.name)); return [c.name, c.mana, c.type, c.pt, p && `${p.sym}${p.v.toFixed(2)}`, s && `EDHREC ${Math.round(s.incl * 100)}% of decks`, h.length && `already in the ${[...new Set(h.map(k => k.zone === "deck" ? "deck" : "card pool"))].join(" and ")}`, oneLine(c.text)].filter(Boolean).join(" · "); };
/* Gives the text the AI reads. Throws nothing: a problem is an answer too. */
async function chatLookup(d, call){
  const a = call.args || {}, m = edhStats(d);
  try {
    if (call.name === "find_cards"){
      const ci = deckCI(d).join("").toLowerCase() || "c", j = await sf(`/cards/search?q=${encodeURIComponent(`(${a.query}) legal:commander id<=${ci}`)}&order=edhrec&unique=cards`); const cs = ((j && j.data) || []).slice(0, 25).map(aiSeen); savePrices();
      return cs.length ? {cards: cs.map(c => cardRow(d, m, c)), total: j.total_cards} : {cards: [], note: "Nothing found. Check the search syntax or search wider."};
    }
    if (call.name === "read_cards"){ const ns = (a.names || []).slice(0, 40), got = await cardsByName(ns); return {cards: got.map((g, i) => g ? cardRow(d, m, g.card) + (g.legal ? "" : " · NOT LEGAL in Commander") : `${ns[i]}: no such card`)}; }
    if (call.name === "popular_cards"){ const l = (await recommend(d, TYPES.includes(a.type) ? a.type : "Any")).filter(r => !d.cards.some(k => k.zone === "deck" && sameName(k.card.name, r.card.name))).slice(0, 40); l.forEach(r => AI_SEEN.set(aiFront(r.card.name).toLowerCase(), {card: r.card, legal: true})); return {cards: l.map(r => cardRow(d, m, r.card))}; }
    return {error: "There is no such tool."};
  } catch (e){ return {error: String(e.message || "It didn't work. Try again later.").slice(0, 200)}; }
}

/* ---------- a list of changes ---------- */
/* One line of the list as steps the app can do and take back: zone (move), add, del, qty. {bad} says why it can't be done. */
function changeSteps(d, it){
  const own = d.cards.filter(k => sameName(k.card.name, it.card)), at = z => own.filter(k => k.zone === z), free = l => l.filter(k => !k.locked), n = it.n, many = own[0] ? canMulti(own[0].card) : it.new && canMulti(it.new);
  if (cmdrs(d).some(c => sameName(c.name, it.card))) return {bad: "It’s your commander"};
  const fresh = zone => { if (!it.new) return {bad: it.gone || "No such card"}; const c = it.new, ci = deckCI(d); if (it.legal === false) return {bad: "Not legal in Commander"}; if (!c.ci.every(x => ci.includes(x))) return {bad: "Outside your commander’s colors"};
    const same = many && at(zone).find(k => !k.locked && !hasCustoms(k.card)); if (same) return {how: "add", steps: [{k: "qty", uid: same.uid, by: n}]};
    const like = own.find(k => !hasCustoms(k.card)); return {how: "add", steps: [{k: "add", item: {uid: uid(), card: like ? plainPrint(like.card) : withOurArt(c), bucket: bucketOf(c.type), zone, locked: false, focus: false, ...(many && n > 1 ? {qty: n} : {})}}]}; };
  if (it.to === "deck"){
    if (many) return fresh("deck"); if (at("deck").length) return {bad: "Already in the deck"};
    const p = at("options")[0]; return p ? {how: "move", steps: [{k: "zone", uid: p.uid, zone: "deck"}]} : fresh("deck");
  }
  // out of the deck (or out of both): locked cards never move by themselves
  const src = it.to === "pool" ? at("deck") : [...at("deck"), ...at("options")];
  if (!src.length) return it.to === "out" ? {bad: "Not in the deck or card pool"} : at("options").length && !many ? {bad: "Already in the card pool"} : fresh("options");
  const ok = free(src); if (!ok.length) return {bad: "Locked. Unlock it first"};
  if (!many) return {how: it.to === "pool" ? "move" : "out", steps: [it.to === "pool" ? {k: "zone", uid: ok[0].uid, zone: "options"} : {k: "del", uid: ok[0].uid}]};
  const steps = []; let left = n;
  for (const k of ok){ if (!left) break; const q = Math.min(left, qOf(k)); left -= q; steps.push(q === qOf(k) ? {k: "del", uid: k.uid} : {k: "qty", uid: k.uid, by: -q}); if (it.to === "pool") steps.push({k: "add", item: {uid: uid(), card: JSON.parse(JSON.stringify(k.card)), bucket: k.bucket, zone: "options", locked: false, focus: false, ...(q > 1 ? {qty: q} : {})}}); }
  return {how: it.to === "pool" ? "move" : "out", steps, n: n - left};
}
/* Does the steps in the deck and gives the steps that take them back. */
function runSteps(d, steps){
  const back = [];
  for (const s of steps){
    if (s.k === "add"){ if (d.cards.some(c => c.uid === s.item.uid)) continue; d.cards.splice(s.at ?? d.cards.length, 0, s.item); back.unshift({k: "del", uid: s.item.uid}); continue; }
    const c = d.cards.find(k => k.uid === s.uid); if (!c) continue;
    if (s.k === "del"){ const i = d.cards.indexOf(c); d.cards.splice(i, 1); back.unshift({k: "add", item: c, at: i}); }
    else if (s.k === "zone"){ back.unshift({k: "zone", uid: c.uid, zone: c.zone}); c.zone = s.zone; d.cards.splice(d.cards.indexOf(c), 1); d.cards.push(c); }
    else if (s.k === "qty"){ const q = qOf(c) + s.by; if (q < 1) continue; c.qty = q; back.unshift({k: "qty", uid: c.uid, by: -s.by}); }
  }
  return back;
}
async function planChanges(d, a){
  const items = (a.changes || []).filter(c => c && c.card && ["deck", "pool", "out"].includes(c.to)).slice(0, 120).map(c => ({card: aiFront(c.card), to: c.to, n: Math.max(1, Math.min(99, Math.round(+c.copies) || 1)), why: String(c.why || "").slice(0, 160), on: true}));
  const need = items.filter(it => it.to !== "out" && !d.cards.some(k => sameName(k.card.name, it.card))); let gone = "";
  try { await cardsByName(need.map(it => it.card)); } catch { gone = "Couldn’t look it up right now"; }
  for (const it of items){ const own = d.cards.find(k => sameName(k.card.name, it.card)), s = AI_SEEN.get(it.card.toLowerCase()); it.new = own ? plainPrint(own.card) : s ? s.card : null; if (s && !own) it.legal = s.legal; it.gone = gone; if (it.new) it.card = aiFront(it.new.name); const r = changeSteps(d, it); it.bad = r.bad || ""; it.how = r.how || ""; if (r.n) it.n = r.n; it.many = !!(it.new && canMulti(it.new)); }
  return {kind: "deck", id: uid(), deck: d.id, title: String(a.title || "").slice(0, 120), items, state: "open"};
}
const planOn = p => p.items.filter(it => it.on && !it.bad);
/* How many cards the deck will have after it. */
const planCount = (d, p) => planOn(p).reduce((n, it) => { const r = changeSteps(d, it); return n + (r.steps || []).reduce((a, s) => { const c = s.uid && d.cards.find(k => k.uid === s.uid); return a + (s.k === "add" ? (s.item.zone === "deck" ? qOf(s.item) : 0) : !c ? 0 : s.k === "zone" ? (s.zone === "deck" ? qOf(c) : -qOf(c)) : c.zone !== "deck" ? 0 : s.k === "del" ? -qOf(c) : s.by); }, 0); }, inDeckCount(d));
function planDo(p){
  const d = S.decks[p.deck]; if (!d || d.deleted || p.state !== "open" || guard(d)) return; p.back = []; let n = 0;
  for (const it of planOn(p)){ const r = changeSteps(d, it); if (r.bad){ it.bad = r.bad; continue; } it.done = true; n += it.many ? it.n : 1; p.back.unshift(...runSteps(d, r.steps)); }
  p.state = "done"; p.n = n; if (n){ touch(d); renderAll(); refreshPrices(d); }
}
function planUndo(p){ const d = S.decks[p.deck]; if (!d || p.state !== "done" || guard(d)) return; runSteps(d, p.back || []); p.back = null; p.state = "undone"; touch(d); renderAll(); }
function planArt(d, a, refs){
  const kind = ["frame", "full", "whole"].includes(a.kind) ? a.kind : "frame", items = (a.cards || []).filter(c => c && c.card).slice(0, 120).map(c => { const own = inThisDeck(d, c.card); return {card: own ? aiFront(own.name) : aiFront(c.card), idea: String(c.idea || "").slice(0, 600), on: true, new: own ? plainPrint(own) : null, bad: own ? "" : "Not in this deck"}; });
  return {kind: "art", id: uid(), deck: d.id, art: kind, style: String(a.style || "").slice(0, 600), scratch: a.keep_original === false, refs: [...refs], items: items.filter((it, i) => items.findIndex(k => k.card === it.card) === i), state: "open"};
}
function planDraw(p){
  if (p.state !== "open") return; p.state = "done"; p.n = 0;
  for (const it of planOn(p)){ const s = artOf(p.deck, it.new), {ratio, size} = artShape(p.art, it.new), [v] = artDraw(s, `${it.idea}${p.style ? `\nAll pictures in this series share this: ${p.style}` : ""}`, {from: p.scratch ? "none" : "card", kind: p.art, ratio, size, refs: p.refs, chat: uid()}); (s.chats = s.chats || {})[v.chat] = {msgs: [{r: "me", t: it.idea, v: [v.id]}]}; s.sel = v.id; s.kind = p.art; it.v = v.id; it.done = true; p.n++; }
}
/* What the AI hears about it. */
function planSaid(p){
  const bad = p.items.filter(it => it.bad).map(it => `${it.card}: ${it.bad}`), off = p.items.filter(it => !it.bad && !it.on).map(it => it.card), done = p.items.filter(it => it.done).map(it => it.card);
  return {status: {open: "Shown to the user, who has not decided yet. Nothing was changed.", no: "The user said no. Nothing was changed.", done: p.kind === "art" ? "Approved. The pictures are being made in the background." : "Approved and done by the app.", undone: "It was done, but then the user undid it. The deck is as before."}[p.state], ...(p.state === "done" ? {done, left_out_by_user: off} : {}), ...(bad.length ? {not_possible: bad} : {})};
}
