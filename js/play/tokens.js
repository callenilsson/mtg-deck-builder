"use strict";
/* Play: a pile spread out where your hand is (the tokens, the graveyard, the exiled cards, the library), working exactly like the hand (row.js): tap to read, double tap to play, drag anywhere.
   Graveyard and exile: the cards themselves, the newest first; they lie there until you go back to the hand, however many you drag out. While a card is dragged the bar turns into the way to your hand. Tokens: PLT.cards are stand-ins with ids below zero (never part of the game): every play or drag makes a new token from one, so they never run out. */
let PLT = null;           // spread out: {z: "tk" | "gy" | "ex" | "lib", ids, cards: id -> stand-in (tokens), x: how far the row is slid, over: how much doesn't fit}
/* Every kind there is, in an order that stays the same. */
const plTokKinds = () => { const {own, made} = plTokens(); return [...own, ...made]; };
/* A token from outside the deck (searched, or your own) stays with the others for this game. */
function plTokKeep(card){ const l = plTokKinds(), was = l.find(c => plSameTok(c, card)); if (was) return was; PL.xt = [card, ...(PL.xt || [])]; return card; }
const plInFan = id => !!PLT && PLT.ids.includes(id);
const plPileOut = () => !!PLT && PLT.z !== "tk";          // the graveyard or the exiled cards lie spread out
const plFanIds = () => PLT.z === "tk" ? PLT.ids : PLT.ids = PLT.z === "lib" ? plLibIds() : [...PL.z[PLT.z]].reverse();
/* ---------------- The library ----------------
   Scry: PLT.set = the cards you look at, from the top, in the order they lie. Search: PLT.q = what you typed; the whole library by kind and name. */
function plLibIds(){
  if (PLT.set) return PL.z.lib.filter(id => PLT.set.has(id)); const q = PLT.q.trim().toLowerCase();
  return PL.z.lib.map(plC).filter(k => !q || `${k.card.name} ${k.card.type}`.toLowerCase().includes(q)).sort((a, b) => TYPES.indexOf(bucketOf(a.card.type)) - TYPES.indexOf(bucketOf(b.card.type)) || a.card.name.localeCompare(b.card.name)).map(k => k.id);
}
/* n: so many from the top (Scry), else all of them (Search). */
function plLibOpen(n){
  plLibToolsHide(); if (!PL.z.lib.length){ toast("The library is empty"); return; } plRowClear(); plPeekOff(); plHideSnack();
  PLT = {z: "lib", ids: [], x: 0, over: 0, ...(n ? {set: new Set(PL.z.lib.slice(0, n))} : {q: ""})}; plFanLayers(true); plFanBar(); plLayout(); plMarks(); if (n === 1) plScryNext(0, 240);
}
/* The card to decide about next grows by itself, with its buttons. */
function plScryNext(i, ms){ const me = PLT; setTimeout(() => { if (PLT === me && PL && !plSel && !PD && PLT.ids.length) plSelect(PLT.ids[Math.min(i, PLT.ids.length - 1)]); }, REDUCED.matches ? 0 : ms); }
function plScryMore(d){ if (!PLT || !PLT.set) return; const l = PLT.ids, n = l.length + d; if (n < 1 || n > PL.z.lib.length) return; if (d > 0) PLT.set.add(PL.z.lib.find(id => !PLT.set.has(id))); else { if (plSel === l[l.length - 1]) plSelect(0); PLT.set.delete(l[l.length - 1]); } plLayout(); plMarks(); plFanBar(); }
/* After an undo or redo: what lies on top of the ones you look at belongs to them again. */
function plScryAgain(){ if (!PLT || !PLT.set) return; const last = Math.max(...PL.z.lib.map((id, i) => PLT.set.has(id) ? i : -1)); if (last < 0) plTokClose(); else { PLT.set = new Set(PL.z.lib.slice(0, last + 1)); plLayout(); plMarks(); plFanBar(); } }
/* The picked card of the library to where you send it. */
function plLibSend(id, z){
  const i = PLT.ids.indexOf(id), name = plName(plC(id)); plSelect(0);
  if (!PLT.set){ if (z !== "top"){ plSendTo([id], z); return; } plTokClose(); plAct(() => { plMoveTo([id], "lib", "top"); PL.z.lib.splice(0, PL.z.lib.length, id, ...plMix(PL.z.lib.filter(x => x !== id))); }); setTimeout(() => { if (PL && !PL.closing) plRiffleLib(); }, 300); toast(`Shuffled, with ${name} on top`); return; }          // (searched for and put on top: shuffled first, as the cards say)
  if (z !== "top") PLT.set.delete(id); if (z === "bottom" && PLE.get(id)) PLE.get(id)._under = true; plSendTo([id], z, true); if (!PLT) return;
  if (!PLT.set.size || z === "top" && PLT.set.size === 1) plTokClose(); else { plFanBar(); plScryNext(z === "top" ? i + 1 : i, 260); }
}
/* All that are left in the row. */
function plLibRest(z){ const ids = z === "bottom" ? plMix([...PLT.ids]) : [...PLT.ids]; if (z === "bottom") ids.forEach(id => { const el = PLE.get(id); if (el) el._under = true; }); plTokClose(); plSendTo(ids, z); }
/* How much of a place in the row is in view: 0 = nothing (past the edge, or under the corner with life and piles), 1 = a part, 2 = all of it. */
const plFanSeen = t => { const g = PG, end = g.mode === "port" ? g.W + g.hw : g.game.x - 6, w = t.s ? t.s * g.W0 / 2 : g.hw / 2; return t.x - w > (g.mode === "port" ? g.W : end) || t.x + w < 0 ? 0 : t.x + w > end + 1 ? 1 : 2; };
/* What lies over what while a pile opens or closes: settled before the first card moves, so nothing changes places on the way. */
let plFanT = 0;
function plFanLayers(on){
  const c = $("#play").classList; clearTimeout(plFanT); c.toggle("tokens-out", on); if (REDUCED.matches){ c.toggle("fan-on", on); return; }
  c.add("fan-on", "fan-fly"); $('#plStage [data-pz="tk"]').classList.toggle("src", !on || PLT.z === "tk"); plFanT = setTimeout(() => { c.remove("fan-fly"); if (!PLT) c.remove("fan-on"); }, on ? 760 : 340);          // (well after the last card settled, also on a slow device: else they would lie over the buttons for a moment)
}
/* What you can do with all of it, under the cards. */
function plFanBar(){
  const b = $("#plTokBar"), bt = (pa, ico, t, tip = "") => `<button data-pa="${pa}" title="${tip || t}">${ico}${t}</button>`;
  const nm = PLT.z === "ex" ? "all exiled cards" : "the whole graveyard";          // (× only puts the row away; every button with a word really moves the cards)
  if (PLT.z === "lib" && !(PD && PD.moved)){ const inp = b.querySelector("input"); if (PLT.q != null && inp && !b.hidden) return; }          // (never drawn again while you type)
  b.innerHTML = `<button class="x" data-pa="tokclose" title="Close" aria-label="Close: show your hand again">${I.close}</button>` + (PLT.z === "lib" ? PLT.set ? `<span class="tb-n"><button data-pa="scry:-1" aria-label="Look at one less" ${PLT.ids.length < 2 ? "disabled" : ""}>−</button><b>${PLT.set.size}</b><button data-pa="scry:1" aria-label="Look at one more" ${PLT.set.size >= PL.z.lib.length ? "disabled" : ""}>+</button></span>` + (PLT.set.size > 1 ? bt("scryrest:bottom", PL_ICO.bottom, "All to bottom", "Put them on the bottom in a random order") + bt("scryrest:gy", PL_ICO.gy, "All to graveyard") : "")
    : `<label class="tb-q">${I.search}<input type="search" data-rq value="${esc(PLT.q)}" placeholder="Name or type" autocomplete="off" spellcheck="false" aria-label="Search the library"></label>` + bt("shuffleclose", PL_ICO.shuf, "Shuffle & close", "Shuffle the library and go back to your hand") : PLT.z === "tk" ? bt("tokfind", I.search, "Any token", "Any token in Magic, or one of your own") : bt("fanall:hand", PL_ICO.hand, "All to hand", `Take ${nm} to your hand`)) + (PLT.z === "gy" ? bt("fanall:mix", PL_ICO.shuf, "Shuffle all in", "Shuffle the whole graveyard into the library") + bt("fanall:ex", PL_ICO.ex, "Exile all", "Exile the whole graveyard") : "");
  if (plPileOut() && PD && PD.moved) b.innerHTML = `<span class="fan-drop">${PL_ICO.hand}To your hand</span>`;
  b.style.setProperty("--fz", 1); b._bye?.(); const hid = b.hidden; b.hidden = false; const room = PG.hand.w - 12, w = [...b.children].reduce((s, e) => s + e.getBoundingClientRect().width, (b.children.length - 1) * 8); b.hidden = hid; b.style.setProperty("--fz", Math.min(1, room / w).toFixed(3));          // always one row, also on the smallest phone
  if (b.hidden){ plShow(b); if (!REDUCED.matches) b.animate([{opacity: 0, translate: "0 14px"}, {opacity: 1, translate: "0 0"}], {duration: 200, easing: EASE}); }
}
const plRowClear = () => { plTokClose(); plPanelClose(); plPickEnd(); plHideSnack(); plDieSelect(0); plSelect(0); };
function plPileOpen(z){
  if (PLT && PLT.z === z){ plTokClose(); return; } if (!PL.z[z].length) return; plRowClear();
  PLT = {z, ids: [], x: 0, over: 0}; plFanLayers(true); plFanBar(); plLayout(); plMarks();
}
function plTokOpen(card){
  if (PLT && PLT.z !== "tk") plTokClose();
  const l = plTokKinds(); if (!l.length){ plTokFind(); return; }
  plPanelClose(); plPickEnd(); plHideSnack(); plDieSelect(0); if (plSel) plSelect(0);
  const was = PLT, cards = new Map(l.map((c, i) => [-1 - i, {id: -1 - i, card: c, tok: true, x: 0, y: 0, tap: false, down: false, alt: false, on: 0, cast: 0}]));
  if (was) for (const [id, el] of [...PLE]) if (id < 0){ clearTimeout(el._gone); el.remove(); PLE.delete(id); }
  PLT = {z: "tk", ids: [...cards.keys()], cards, x: was ? was.x : 0, over: 0}; for (const id of PLT.ids) PLAT.set(id, "tk");
  if (!was) plFanLayers(true); plFanBar();
  plLayout(was ? {still: true} : {}); plMarks(); if (!PL.made) plTokensFind().catch(() => {});
  const id = card && PLT.ids.find(i => cards.get(i).card === card); if (id) setTimeout(() => { if (PLT && PLT.cards === cards) plSelect(id); }, was || REDUCED.matches ? 0 : 260);
}
function plTokClose(){ if (!PLT) return; stopGlide(); plSkimOff(); if (plSel < 0 || plInFan(plSel)) plSelect(0); if (document.activeElement && document.activeElement.closest("#plTokBar")) document.activeElement.blur(); PLT = null; plFanLayers(false); plHide($("#plTokBar"), "translateY(10px)", 120); plLayout(); plMarks(); }
const plTokToggle = () => PLT && PLT.z === "tk" ? plTokClose() : plTokOpen();
/* The deck's tokens arrived from Scryfall while they lie there. */
function plTokFresh(){ if (PLT && PLT.z === "tk" && plTokKinds().length !== PLT.ids.length && !(PD && PD.moved)){ const s = plSel < 0 && plC(plSel); plTokOpen(s && s.card); } }
function plTokPlay(id){ const c = plC(id).card, t = PLE.get(id) && PLE.get(id)._t; plSelect(0); plAddToken(c, t); }
/* ---------------- Any other token ---------------- */
/* The pile's search: the deck's own tokens, the ones everybody makes, and every other token in Magic while you type (also emblems, dungeons, or a copy of a card). A tap puts it on the table; it stays in the pile for this game, never in the deck. */
function plTokFind(){
  plTokClose(); plPanelOpen({kind: "tokens"}); const mine = PP; plCommonLoad(); if (PL.made) return;
  plTokensFind().catch(() => {}).then(() => { if (PP === mine) plPanelRefresh(); });
}
/* The usual ones: [name, size, color]. They can be used at once, by name; their pictures come with one single request the first time you look. */
const PL_COMMON = [["Treasure"], ["Food"], ["Clue"], ["Blood"], ["Map"], ["Powerstone"], ["Junk"], ["Soldier", "1/1", "W"], ["Spirit", "1/1", "W"], ["Human", "1/1", "W"], ["Goblin", "1/1", "R"], ["Saproling", "1/1", "G"], ["Squirrel", "1/1", "G"], ["Elf Warrior", "1/1", "G"], ["Insect", "1/1", "G"], ["Rat", "1/1", "B"], ["Thopter", "1/1", ""], ["Zombie", "2/2", "B"], ["Cat", "2/2", "W"], ["Wolf", "2/2", "G"], ["Beast", "3/3", "G"], ["Elephant", "3/3", "G"], ["Angel", "4/4", "W"], ["Dragon", "5/5", "R"], ["The Monarch"]]
  .map(([name, pt = "", c]) => ({c, card: {id: "own", name, pt, type: "Token", text: "", img: "", large: ""}}));
let plCommonP = null;
function plCommonLoad(){
  if (plCommonP) return; const by = {}; for (const {card: c} of PL_COMMON) (by[c.pt] = by[c.pt] || []).push(`!"${c.name}"`);
  const q = Object.entries(by).map(([pt, l]) => { const [p, t] = pt.split("/"); return `(${pt ? `pow=${p} tou=${t} ` : ""}(${l.join(" or ")}))`; }).join(" or ");
  plCommonP = plTokAsk(`(t:token or !"The Monarch") game:paper (${q})`).then(l => {
    for (const o of PL_COMMON){          // the plainest one of that name, size and color
      const c = l.filter(c => c.name === o.card.name && (!o.card.pt || c.pt === o.card.pt) && (o.c == null || (c.colors || []).join("") === o.c)).sort((a, b) => String(a.text).length - String(b.text).length)[0]; if (c) Object.assign(o.card, c); }
    if (PL && !PL.closing){ if ([...PL.cards.values()].some(k => PL_COMMON.some(o => o.card === k.card))) plLayout(); plMarks(); plPanelRefresh(); }
  }).catch(() => { plCommonP = null; });
}
const plTokAsk = async (q, cards) => { const j = await sf(`/cards/search?q=${encodeURIComponent(q)}&unique=cards&order=${cards ? "edhrec" : "name&include_extras=true"}`); return ((j && j.data) || []).map(toCard).filter(c => c.img); };
/* What you type, as a question for Scryfall: words in the name, type or text, a size like 2/2, colors. */
function plTokQuery(text){
  const COL = {white: "w", blue: "u", black: "b", red: "r", green: "g", colorless: "c"};
  return text.toLowerCase().replace(/["():]/g, " ").split(/\s+/).map(w => w.replace(/^[-!]+/, "")).filter(Boolean).map(w => { const m = w.match(/^(\d+|\*|x)\/(\d+|\*|x)$/); return m ? `pow=${m[1]} tou=${m[2]}` : COL[w] ? `c:${COL[w]}` : `(name:"${w}" or t:"${w}" or o:"${w}")`; }).join(" ");
}
let plWebT = 0; const plWebHits = new Map();
function plTokenWeb(now){
  clearTimeout(plWebT); const me = PP, text = me.q.trim(), q = plTokQuery(text); me.err = false; me.busy = text.length > 1 && !plWebHits.has(q); if (me.busy || text.length < 2) me.web = null; else me.web = plWebHits.get(q); if (!me.busy) return;
  plWebT = setTimeout(async () => {
    const mine = () => PP === me && plTokQuery(me.q.trim()) === q, low = text.toLowerCase(), first = c => { const n = c.name.toLowerCase(); return n === low ? 0 : n.startsWith(low) ? 1 : n.includes(low) ? 2 : 3; };
    let tok = [], cards = [], err = false;
    try { tok = (await plTokAsk(`game:paper (t:token or t:emblem or t:dungeon or layout:token or layout:emblem or layout:double_faced_token) ${q}`)).sort((a, b) => first(a) - first(b)).slice(0, 60); } catch { err = true; }
    if (!mine()) return; if (tok.length){ me.web = {tok, cards}; plPanelRefresh(); }          // (the tokens at once, the cards after them)
    if (!err && text.length > 2) try { cards = (await plTokAsk(`name:"${text.replace(/["():]/g, " ").trim()}" game:paper`, true)).slice(0, 12); } catch {}
    if (!err) plWebHits.set(q, {tok, cards}); if (mine()){ me.busy = false; me.err = err; me.web = {tok, cards}; plPanelRefresh(); }
  }, now ? 0 : 320);
}
/* The same token in every way but its artwork (a Zombie with decayed is another one than a plain Zombie). Without its data yet: by name and size. */
const plSameKind = (a, b) => a.id === "own" || b.id === "own" ? sameToken(a, b) : tokKey(a) === tokKey(b) && [...(a.colors || [])].sort().join() === [...(b.colors || [])].sort().join();
/* The list: what is there already stays the same element, so no picture blinks while you type. */
function plTokList(){
  const box = $("#plPanel .tk-res"); if (!box) return; const q = PP.q.trim(), {own: o0, made: m0} = plTokens(), hit = c => { const pt = q.match(/(?:\d+|\*)\/(?:\d+|\*)/), w = q.replace(/(?:\d+|\*)\/(?:\d+|\*)/, " ").toLowerCase().split(/\s+/).filter(Boolean), t = `${c.name} ${c.type} ${c.text}`.toLowerCase(); return (!pt || c.pt === pt[0]) && w.every(x => t.includes(x)); };
  const mine = [...o0, ...m0].filter(hit), web = PP.web || {tok: [], cards: []}, usual = PL_COMMON.map(o => o.card).filter(c => hit(c) && !mine.some(o => plSameKind(o, c))), more = web.tok.filter(c => ![...mine, ...usual].some(o => plSameKind(o, c)));
  const seen = new Set(), cards = q ? [...[...PL.cards.values()].filter(k => !k.tok).map(k => k.card).filter(c => `${c.name} ${c.type}`.toLowerCase().includes(q.toLowerCase())).slice(0, 24), ...web.cards].filter(c => !seen.has(c.name) && seen.add(c.name)) : [];
  const list = PP.list = [], tile = c => `<button class="pb" data-tokadd="${list.push(c) - 1}" data-k="${esc([c.id, c.name, c.pt, (c.custom || {}).key || "", c.img ? 1 : 0].join("|"))}" title="${esc(c.name)}"><span class="pb-n">${esc(c.name)}${c.pt ? `<br>${esc(c.pt)}` : ""}</span>${imgOf(c) ? `<img src="${esc(imgOf(c))}" alt="${esc(c.name)}" loading="lazy" draggable="false" onerror="this.remove()">` : ""}</button>`;
  const part = (h, l, wait) => l.length || wait ? `${h ? `<h3>${h}</h3>` : ""}<div class="pb-grid">${l.map(tile).join("")}${wait ? '<span class="pb sk"></span>'.repeat(3) : ""}</div>` : "", wait = PP.busy && !PP.web;
  const html = (q ? part("", [...mine, ...usual, ...more], wait) : part("In your pile", mine) + part("Often used", usual))
    + (PP.err ? `<p class="pp-empty quiet">Scryfall can’t be reached right now. <button class="btn sm" data-pa="tokretry">Try again</button></p>` : q && !wait && !PP.busy && !mine.length && !usual.length && !more.length ? `<p class="pp-empty quiet">No token found for “${esc(q)}”.${q.length <= 30 ? ` <button class="btn sm" data-pa="tokplain">Make it yourself</button>` : ""}</p>` : "")
    + part("Or a copy of a card", cards);
  if (box._h === html) return; box._h = html;
  const t = document.createElement("template"), was = new Map([...box.querySelectorAll(".pb[data-k]")].map(e => [e.dataset.k, e])); t.innerHTML = html;
  t.content.querySelectorAll(".pb[data-k]").forEach(e => { const o = was.get(e.dataset.k); if (o){ was.delete(e.dataset.k); o.dataset.tokadd = e.dataset.tokadd; o.className = "pb"; e.replaceWith(o); } });
  box.replaceChildren(t.content); plScrollWays();
}
const plTokOwn = (name, pt) => ({id: "own", name, pt, type: "Token", text: "", img: "", large: ""});
/* Chosen: onto the table, out of the list. It is in the pile from now on. */
function plTokTake(card, el){
  const r = el && el.getBoundingClientRect(), from = r && r.width ? {x: r.left + r.width / 2 - PG.ox, y: r.top + r.height / 2 - PG.oy, s: r.width / PG.W0} : null, c = plTokKeep(card); plPanelClose(); plAddToken(c, from); toast(`${c.name} is on the table, and in your token pile`);
}
function plTokensFind(){ const g = PL, d = g.d; return deckTokens(d).then(l => { for (const q of [g, g.o]) if (q && q.d === d) q.made = l; if (PL === g && !g.closing){ plMarks(); plTokFresh(); } }); }
