"use strict";
/* Play: a pile spread out where your hand is (the tokens, the graveyard, the exiled cards), working exactly like the hand: tap to read, double tap to play, drag anywhere.
   Graveyard and exile: the cards themselves, the newest first; they lie there until you go back to the hand, however many you drag out. While a card is dragged the bar turns into the way to your hand. Tokens: PLT.cards are stand-ins with ids below zero (never part of the game): every play or drag makes a new token from one, so they never run out. */
let PLT = null;           // spread out: {z: "tk" | "gy" | "ex", ids, cards: id -> stand-in (tokens), x: how far the row is slid, over: how much doesn't fit}
/* Every kind there is, in an order that stays the same. */
const plTokKinds = () => { const {own, made} = plTokens(); return [...own, ...made]; };
/* A token from outside the deck (searched, or your own) stays with the others for this game. */
function plTokKeep(card){ const l = plTokKinds(), was = l.find(c => plSameTok(c, card)); if (was) return was; PL.xt = [card, ...(PL.xt || [])]; return card; }
const plInFan = id => !!PLT && PLT.ids.includes(id);
const plPileOut = () => !!PLT && PLT.z !== "tk";          // the graveyard or the exiled cards lie spread out
const plFanIds = () => PLT.z === "tk" ? PLT.ids : PLT.ids = [...PL.z[PLT.z]].reverse();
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
  b.innerHTML = `<button class="x" data-pa="tokclose" title="Close" aria-label="Close: show your hand again">${I.close}</button>` + (PLT.z === "tk" ? bt("tokfind", I.search, "Any token", "Any token in Magic, or one of your own") : bt("fanall:hand", PL_ICO.hand, "All to hand", `Take ${nm} to your hand`)) + (PLT.z === "gy" ? bt("fanall:mix", PL_ICO.shuf, "Shuffle all in", "Shuffle the whole graveyard into the library") + bt("fanall:ex", PL_ICO.ex, "Exile all", "Exile the whole graveyard") : "");
  if (plPileOut() && PD && PD.moved) b.innerHTML = `<span class="fan-drop">${PL_ICO.hand}To your hand</span>`;
  b.style.setProperty("--fz", 1); b._bye?.(); const hid = b.hidden; b.hidden = false; const room = PG.hand.w - 12, w = [...b.children].reduce((s, e) => s + e.getBoundingClientRect().width, (b.children.length - 1) * 8); b.hidden = hid; b.style.setProperty("--fz", Math.min(1, room / w).toFixed(3));          // always one row, also on the smallest phone
  if (b.hidden){ plShow(b); if (!REDUCED.matches) b.animate([{opacity: 0, translate: "0 14px"}, {opacity: 1, translate: "0 0"}], {duration: 200, easing: EASE}); }
}
function plPileOpen(z){
  if (PLT && PLT.z === z){ plTokClose(); return; } if (!PL.z[z].length) return; plTokClose(); plPanelClose(); plPickEnd(); plHideSnack(); plDieSelect(0); plSelect(0);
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
function plTokClose(){ if (!PLT) return; plSkimOff(); if (plSel < 0 || plInFan(plSel)) plSelect(0); PLT = null; plFanLayers(false); plHide($("#plTokBar"), "translateY(10px)", 120); plLayout(); plMarks(); }
const plTokToggle = () => PLT && PLT.z === "tk" ? plTokClose() : plTokOpen();
/* The deck's tokens arrived from Scryfall while they lie there. */
function plTokFresh(){ if (PLT && PLT.z === "tk" && plTokKinds().length !== PLT.ids.length && !(PD && PD.moved)){ const s = plSel < 0 && plC(plSel); plTokOpen(s && s.card); } }
/* The arc the hand lies on, for a place x on the screen: a long row that slides follows the same one. */
function plArcAt(x){ const g = PG, h = g.hand, t = plClamp(-1.3, (x - h.x - h.w / 2) / ((h.w - g.hw) / 2), 1.3); return {x, y: h.y + h.h - g.hw * 44 / 63 - g.hw * .06 - 6 + t * t * g.hw * .05, r: t * 5}; }
/* Just like the hand (the owner's wish: one logic, the same arc on every screen): the more cards, the closer together. Only when less than a fingertip of each would show does the row stay at that distance and slide sideways instead. */
const plFanStep = () => Math.max(24, PG.hw * .28);
function plTokPos(n){
  const g = PG, h = g.hand, step = plFanStep(); if (n < 2 || (h.w - g.hw - 20) / (n - 1) >= step){ PLT.over = 0; return plHandPos(n); }
  PLT.over = g.hw + (n - 1) * step + 24 - h.w; PLT.x = plClamp(0, PLT.x, PLT.over); return Array.from({length: n}, (_, i) => plArcAt(h.x + 12 + g.hw / 2 + i * step - PLT.x));
}
/* A long row with a big card opens up around it (the owner's wish: 80 cards lay too tight to browse): the nearest cards rise out of the row, larger and further apart the closer they are, so you see what comes next on both sides; far away the row stays as tight as it was.
   They lie like the cards in the card view's slider: the nearer to the big one, the further on top (that order stays when it closes, so nothing changes places). d = how many cards from the middle, also in between while it turns. */
const PL_LENS = {size: .62, near: .6};          // (how much of the growth is left with each card; how much more room the nearest get, in card widths)
const plLensGap = a => a * plFanStep() + PG.hw * PL_LENS.near * (1 - Math.pow(.64, a));          // from the big card's edge to the edge of the one a places away
function plLens(d, mid, big){
  const g = PG, a = Math.abs(d), q = Math.pow(PL_LENS.size, a), w = g.hw + (g.up * .94 - g.hw) * q, x = mid + Math.sign(d) * (g.up / 2 + plLensGap(a) - w / 2), t = plArcAt(x);
  return q < .015 ? {...t, s: g.hw / g.W0} : {x, y: t.y + (big.y - t.y) * q, r: t.r * (1 - q), s: w / g.W0, up: .25 * q};
}
/* Where every card of the row is now. Only a row that is too long for the screen opens up (and turns). */
function plFanAt(ids){
  const n = ids.length, at = plTokPos(n), s = PG.hw / PG.W0, gi = ids.indexOf(plGrown); if (!PLT.over) return at.map((p, i) => i === gi ? plFanBig(p.x) : {...p, s, up: 0, z: 690 - Math.min(i, 80)});
  if (gi >= 0) PLT.fi = gi; const fi = plClamp(0, PLT.fi || 0, n - 1), z = i => 690 - Math.min(Math.abs(i - fi), 80); if (gi < 0) return at.map((p, i) => ({...p, s, up: 0, z: z(i)}));
  const pos = PLT.pos != null ? PLT.pos : gi, big = plFanBig(at[0].x + pos * plFanStep()), mid = big.x; return at.map((p, i) => i === gi ? {...big, x: mid + (gi - pos) * PG.hw * .4} : {...plLens(i - pos, mid, big), z: z(i)});
}
/* Turning a long row: only the row itself moves, nothing else is drawn. Smooth with any number of cards: only the place of the cards in sight changes, one time per picture on the screen, and each of them is a finished picture for the graphics chip (will-change in play.css). */
function plFanPlace(){
  const l = PLT.ids, at = plFanAt(l), now = performance.now();
  l.forEach((id, i) => { const el = PLE.get(id); if (!el || !el._t || el._gone) return; const was = el._t, big = id === plGrown, t = {...was, ...at[i], zone: "fan"};
    if (big || el._soft > now){ el.classList.toggle("still", !!el._hard); plWait(el, 0); if (el.style.zIndex !== String(t.z)) el.style.zIndex = t.z; if (Math.abs(t.x - was.x) > .2 || t.s !== was.s) plPut(el, t); return; }          // (growing or shrinking: that is animated)
    if (!el.classList.contains("still")){ el.classList.add("still"); plWait(el, 0); } if (el.style.zIndex !== String(t.z)) el.style.zIndex = t.z;
    if (!plFanSeen(was) && !plFanSeen(t)){ el._t = t; el._off = true; return; } if (el._off){ el._off = false; plPut(el, t); return; }
    el._t = t; el.style.transform = plAtXY(t) + (Math.abs(t.r - el._ir) > .01 ? ` rotate(${(t.r - el._ir).toFixed(2)}deg)` : "") + (Math.abs(t.s - el._is) > .0005 ? ` scale(${(t.s / el._is).toFixed(4)})` : ""); });          // (one change per card: it leans and grows as a whole until the row stands still)
}
/* Turning a row that is too long, like the slider in the card view and with its code (swipe.js: setPos, glideTo, throwRow; the owner's idea): the card you are at is always the big one. At the start of the row that is the first card, at its end the last one,
   so every card can be reached. PLT.pos = where it is while it moves (in cards), PLT.fi = the big one. */
const PL_ROW = {flow: "#plStage", far: 24, on: () => !!(PL && !PL.closing && PLT && PLT.over > 0), count: () => PLT.ids.length, go(i){ PLT.fi = i; this.place(); }, place: () => plTurnPlace(), layout: () => plTurnEnd(true), get fi(){ return PLT.fi || 0; }, get pos(){ return PLT.pos != null ? PLT.pos : null; }, set pos(p){ PLT.pos = p; }};
const plFanBig = x => { const g = PG, h = g.hand; return {x: plClamp(h.x + g.up / 2 + 4, x, h.x + h.w - g.up / 2 - 4), y: h.y + h.h * .42 - g.up * 44 / 63, r: 0, s: g.up / g.W0, up: .55, z: 712}; };
/* How far the row has slid with card `pos` in the middle of it: with the mouse it lies under the mouse, else in the middle of the screen (at both ends of the row at its edge). PLT.slip = where it really was when it began to turn (a card you tapped grows where it lies); gone after a few cards. */
function plRowX(pos){ const n = PLT.ids.length - 1, h = PG.hand; return PLT.mx != null ? plClamp(0, pos / n, 1) * PLT.over : plClamp(0, pos * plFanStep() - (h.w / 2 - 12 - PG.hw / 2), PLT.over); }
function plTurnFrom(pos){ PLT.from = pos; PLT.slip = PLT.x - plRowX(pos); }
const plTurnAt = () => PLT.pos != null ? PLT.pos : plInFan(plGrown) ? PLT.ids.indexOf(plGrown) : plClamp(0, PLT.fi || 0, PLT.ids.length - 1);
function plTurnStart(e){ const at = plTurnAt(); PLT.fi = Math.round(at); plTurnFrom(at); return {turn: true, pos: at, x: e.clientX, step: plLensGap(1), pts: [[performance.now(), e.clientX]]}; }
function plTurnPlace(){
  const fi = PLT.fi = PL_ROW.fi, pos = PLT.pos != null ? PLT.pos : fi, id = PLT.ids[fi]; PLT.x = plClamp(0, plRowX(pos) + (PLT.slip || 0) * Math.exp(-Math.abs(pos - (PLT.from || 0)) / 3), PLT.over);
  if (id !== plGrown){
    const old = PLE.get(plGrown), el = PLE.get(id), now = performance.now(), hard = now - (PLT.t || 0) < 150; PLT.t = now; clearTimeout(plGrowT);          // (hard: one after the other so fast that none could grow: then it is there at full size at once, and the size never flickers)
    clearTimeout(plToolsT); plToolsHide(); if (plSel && PLE.get(plSel)) PLE.get(plSel).classList.remove("sel");
    if (old){ old.classList.remove("grown"); old.classList.add("quick"); old._soft = now + 190; old._hard = hard; } if (el){ el.classList.add("grown", "quick", "sel"); el._soft = now + 190; el._hard = hard; }
    plGrownWas = plGrown; plGrown = plSel = id; $("#play").classList.add("reading");
  }
  plFanPlace();
}
/* It stands still: a card like any other that you tapped. */
function plTurnEnd(tools){ if (!PLT) return; PLT.pos = null; plFanRest(); plLayout(); if (plGrown) plSharp(plGrown); if (tools){ clearTimeout(plToolsT); plToolsT = setTimeout(plToolsShow, 150); } }
/* A finger on it while it turns holds it right there. */
function plTurnCatch(hit){ if (!(flowGo && flowGo.F === PL_ROW)) return false; stopGlide(); return !!hit; }
const plFanRest = () => { if (!PLT) return; let put = false; const l = PLT.ids.map(id => PLE.get(id)).filter(Boolean); for (const el of l) if (el._t && (el._t.r !== el._ir || el._t.s !== el._is) && el.classList.contains("still")){ plPut(el, el._t); put = true; } if (put) $("#plStage").offsetWidth; for (const el of l) el.classList.remove("still"); };
/* The mouse turns it without a click (the owner's wish): the row goes along with it, so that the card under the mouse is the big one, from the first at the left end to the last at the right end. The wheel goes on by one card; what it moved stays added (PLT.off) until the mouse leaves. */
const plSkimOn = p => !!PLT && PLT.over > 0 && p.y > PG.hand.y + 4 && p.x < PG.hand.x + PG.hand.w;
const plSkimAt = x => { const g = PG, h = g.hand; return (x - h.x - 12 - g.hw / 2) / (h.w - 24 - g.hw) * (PLT.ids.length - 1); };
let plSkimRaf = 0;
function plSkim(x, step){
  const n = PLT.ids.length - 1, at = plGrown || PLT.pos != null ? plTurnAt() : PLT.x / PLT.over * n; if (x == null){ PLT.want = plClamp(0, Math.round(PLT.want != null ? PLT.want : plGrown ? PLT.fi : at) + step, n); if (PLT.mx != null) PLT.off = PLT.want - plSkimAt(PLT.mx); } else { PLT.mx = x; PLT.want = plClamp(0, plSkimAt(x) + (PLT.off || 0), n); }
  if (plSkimRaf || (PLT.pos == null && plGrown === PLT.ids[Math.round(PLT.want)] && Math.abs(PLT.want - at) < .01)) return; let was = performance.now(); if (PLT.pos == null){ PLT.pos = at; plTurnFrom(at); }
  const go = now => { plSkimRaf = 0; if (!PL_ROW.on() || PLT.pos == null || PLT.want == null) return; const d = PLT.want - PLT.pos, k = REDUCED.matches ? 1 : 1 - Math.exp(-plClamp(0, now - was, 50) / 55); was = now; const end = Math.abs(d) < .03; setPos(PL_ROW, end ? PLT.want : PLT.pos + d * k); plHov = plGrown; if (end) plTurnEnd(true); else plSkimRaf = requestAnimationFrame(go); };
  plSkimRaf = requestAnimationFrame(go);
}
/* The mouse left it, or takes a card: the row stays as it is. */
function plSkimOff(){ if (plSkimRaf){ cancelAnimationFrame(plSkimRaf); plSkimRaf = 0; if (PLT && PLT.pos != null) plTurnEnd(); } if (PLT) PLT.want = PLT.mx = PLT.off = null; }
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
