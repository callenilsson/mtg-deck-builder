"use strict";
/* Play: the game itself, in memory only (never saved, never touches the deck): cards, zones, undo, and everything you can do. No rules anywhere. */
let PL = null;            // the game on the table: {d: the deck it came from, cards: id -> card, z: zone -> ids, dice, turn, life, mull, kept, undo, redo}
let PL_LAST = null;       // the game you left, so the same deck can go on where it was
const PLZ_NAME = {lib: "Library", hand: "Hand", bf: "Table", gy: "Graveyard", ex: "Exile", cz: "Command zone", tk: "Tokens"};
const PLZ_SHORT = {lib: "Library", gy: "Graveyard", ex: "Exile", cz: "Commander", tk: "Tokens"};
const plC = id => id < 0 ? PLT && PLT.cards.get(id) : PL.cards.get(id);          // below zero: a token spread out to choose from (tokens.js)
const plZoneOf = id => id < 0 ? "tk" : Object.keys(PL.z).find(z => PL.z[z].includes(id)) || null;
const plLand = k => /\bLand\b/.test(String(k.card.type || "").split("//")[0]);
/* One card on the table. x, y: its middle on the battlefield, 0–1 across and down, so it keeps its place when the screen turns.
   cast: times the commander was played from the command zone.
   Library: first = top. Graveyard, exile: last = on top. Battlefield: last = in front. on: the card it hangs on (links.js). */
function plMake(card, o){ const k = {id: ++PL.seq, uid: null, card, tok: false, cmd: false, x: .5, y: .5, tap: false, down: false, alt: false, on: 0, cast: 0, p: PL.p || 0, ...o}; PL.cards.set(k.id, k); return k; }
function plMix(a){ for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function plNewGame(d){
  PL = {deck: d.id, d, seq: 0, cards: new Map(), z: {lib: [], hand: [], bf: [], gy: [], ex: [], cz: []}, dice: [], turn: 1, life: 40, mull: 0, kept: false, undo: [], redo: [], o: null, p: 0, who: 0, first: 0, view: "both"};
  plCardsOf(d); plMix(PL.z.lib);
  PL.z.hand = PL.z.lib.splice(0, 7);
}
/* The deck's cards, the commanders in the command zone and the rest in the library. */
function plCardsOf(d, z = PL.z, p = 0){
  for (const c of cmdrs(d)) z.cz.push(plMake(c, {p, cmd: true, uid: c === d.partner ? "partner" : "commander"}).id);
  for (const c of d.cards) if (c.zone === "deck") for (let i = 0; i < qOf(c); i++) z.lib.push(plMake(c.card, {p, uid: c.uid}).id);
}
/* Did the deck change since these cards were taken from it (on another device, while the game was kept)? */
function plDeckMoved(d, cards = [...PL.cards.values()]){
  const now = [...cmdrs(d).map(c => (c === d.partner ? "partner" : "commander") + c.id), ...d.cards.filter(c => c.zone === "deck").flatMap(c => Array(qOf(c)).fill(c.uid + c.card.id))], had = cards.filter(k => !k.tok).map(k => k.uid + k.card.id);
  return now.sort().join() !== had.sort().join();
}
/* ---------------- Undo: a picture of the whole table before each change ---------------- */
const plCopyCards = m => new Map([...m].map(([id, k]) => [id, {...k}]));
const PL_SNAP = ["turn", "life", "mull", "kept", "who", "first"], PL_LIVE = ["d", "made", "xt", "tok"], plLive = q => Object.fromEntries(PL_LIVE.map(f => [f, q[f]]));
function plSnap(){
  const s = {cards: plCopyCards(PL.cards), z: {}, dice: PL.dice.map(d => ({...d}))};
  for (const z in PL.z) s.z[z] = [...PL.z[z]];
  for (const f of PL_SNAP) s[f] = PL[f];
  if (PL.o){ s.p = PL.p; s.mine = plLive(PL); s.o = {...PL.o, z: Object.fromEntries(PL_OWN.map(z => [z, [...PL.o.z[z]]]))}; }
  return s;
}
/* Every change goes through here. key: quick repeats of the same thing (life +1 +1 +1) are undone together. */
function plAct(fn, key, o){
  const now = performance.now();
  if (!key || PL.key !== key || now - PL.keyT > 1200){ PL.undo.push(plSnap()); if (PL.undo.length > 80) PL.undo.shift(); }
  PL.redo = [];
  PL.key = key || null; PL.keyT = now;
  fn(); plLinkFix(); plDraw(o);
}
/* Back and forth: what is on the table now goes to the other pile of pictures. */
function plStepTo(from, to, none){
  const s = from.pop(); if (!s){ toast(none); return; } to.push(plSnap());
  const live = [], p = PL.p; live[p] = plLive(PL); if (PL.o) live[1 - p] = plLive(PL.o);
  PL.cards = s.cards; PL.z = s.z; PL.dice = s.dice; for (const f of PL_SNAP) PL[f] = s[f];
  PL.p = s.p || 0; PL.o = s.o || null; Object.assign(PL, s.mine || live[0]); for (const i of [0, 1]) if ((!i || PL.o) && live[i] && live[i].d === plSide(i).d) Object.assign(plSide(i), live[i]);          // (the tokens found meanwhile stay)
  PL.key = null; plHideSnack(); if (p !== PL.p) plSeatFx = true; if (PL.o && p !== PL.p && PL.view !== "both") PL.view = PL.p ? "op" : "me"; plDraw(); if (PL.o && p !== PL.p) plViewFit();
}
const plUndo = () => plStepTo(PL.undo, PL.redo, "Nothing to undo"), plRedo = () => plStepTo(PL.redo, PL.undo, "Nothing to redo");
/* ---------------- Moving cards ---------------- */
function plTake(id){ for (const z in PL.z){ const i = PL.z[z].indexOf(id); if (i >= 0){ PL.z[z].splice(i, 1); return z; } } return null; }
/* at: "top" / "bottom" (library), an index (hand), {x, y} (battlefield). Cards leaving the battlefield straighten up;
   dice lying on them are put away, like picking up a real card. */
function plMoveTo(ids, zone, at){
  let from = null, away = 0;
  ids.forEach((id, i) => {
    const k = plC(id), list = plHome(k, zone); if (k.on) Object.assign(k, plXY(k), {on: 0}); if (zone !== "bf") plLetGo(id); from = plTake(id); if (from === "cz" && zone === "bf") k.cast++;
    if (k.tok && zone !== "bf"){ PL.cards.delete(id); PL.dice = PL.dice.filter(d => d.on !== id); return; }          // tokens and copies that leave the table are gone
    if (from === "hand" && zone !== "lib") PL.kept = true;           // started playing: the Keep / Mulligan choice goes away
    if (zone !== "bf"){ k.tap = false; if (zone !== "ex") k.down = false; if (zone === "lib" || zone === "hand" || zone === "gy") k.alt = false; }
    if (zone !== "bf") PL.dice = PL.dice.filter(d => d.on !== id);
    if (list !== PL.z[zone]) away++;
    if (zone === "lib") at === "bottom" ? list.push(id) : list.splice(i, 0, id);
    else if (zone === "hand" && typeof at === "number") list.splice(at + i, 0, id);
    else list.push(id);
    if (zone === "bf"){ if (at && at.x != null){ k.x = at.x; k.y = at.y; } else Object.assign(k, plFreeSpot(k)); }
  });
  if (away) toast(`To ${plWhose(1 - PL.p)} ${PLZ_NAME[zone].toLowerCase()}`);          // (every card goes to its owner)
}
function plDrawCards(n){
  n = Math.min(n, PL.z.lib.length); if (!n){ toast("The library is empty"); return; }
  plTokClose(); plAct(() => { PL.kept = true; plMoveTo(PL.z.lib.slice(0, n), "hand"); }, null, {deal: n});
}
function plShuffle(say = true){ plAct(() => plMix(PL.z.lib)); plRiffleLib(); if (say) toast("Library shuffled"); }
/* The top card somewhere else: one card with every press. */
function plLibTop(zone){ const id = PL.z.lib[0]; if (!id){ toast("The library is empty"); return; } plAct(() => plMoveTo([id], zone)); }
/* Against another deck: only the side of the player at the bottom. */
function plUntapAll(){ const l = PL.z.bf.filter(id => plC(id).tap && (!PL.o || plHalf(plC(id)) === PL.p)); if (!l.length){ toast("Nothing is tapped"); return; } plAct(() => l.forEach(id => { plC(id).tap = false; })); }
function plNextTurn(){
  plTokClose(); if (PL.o){ plPassTurn(); return; } plTurnFx(PL.turn + 1); plAct(() => { PL.kept = true; PL.turn++; PL.z.bf.forEach(id => { plC(id).tap = false; }); if (PL.z.lib.length) plMoveTo([PL.z.lib[0]], "hand"); }, null, {deal: 1});
}
const plTap = id => plAct(() => { const k = plC(id); k.tap = !k.tap; });
const plTurnDown = id => plAct(() => { const k = plC(id); k.down = !k.down; });
const plOther = id => plAct(() => { const k = plC(id); k.alt = !k.alt; k.down = false; });       // double-faced cards: the other side
/* In front of / behind the cards it overlaps. Not a step to undo: it happens on every tap. */
function plFront(id){ const a = PL.z.bf; id = plRoot(id); if (!a.includes(id) || a[a.length - 1] === id) return false; const g = [...plHangs(id), id]; PL.z.bf = [...a.filter(x => !g.includes(x)), ...g]; return true; }
const plBack = id => plAct(() => { id = plRoot(id); const g = [...plHangs(id), id]; PL.z.bf = [...g, ...PL.z.bf.filter(x => !g.includes(x))]; });
function plDuplicate(id){
  plAct(() => { const k = plC(id), on = plZoneOf(id) === "bf", p = plXY(k);
    const c = plMake(k.card, {tok: true, alt: k.alt});
    Object.assign(c, on ? {x: p.x + .35 * PG.bw1 / PG.bf.w, y: p.y + .16 * PG.bw1 * 88 / 63 / PG.bf.h} : plFreeSpot(c)); PL.z.bf.push(c.id); });
  toast(`Copy of ${plName(plC(id))} on the table`);
}
/* A token you play goes next to the last one of its kind, or else where any other card would go. from: where it starts on the screen. */
function plAddToken(card, from){
  PL.tok = card; let k; const same = PL.z.bf.map(plC).filter(q => q.tok && sameToken(q.card, card) && (!PL.o || plHalf(q) === PL.p)).pop(), near = same ? plXY(same) : null;
  plAct(() => { k = plMake(card, {tok: true}); Object.assign(k, plFreeSpot(k, near)); PL.z.bf.push(k.id); PLAT.set(k.id, "tk"); if (from) plFrom = {id: k.id, ...from}; }); plShowCard(k.id);
}
/* The same token with the same picture. (sameToken: the same token, whatever the picture.) */
const plSameTok = (a, b) => a === b || (a.id === b.id && a.name === b.name && (a.pt || "") === (b.pt || "") && (a.custom || {}).key === (b.custom || {}).key);
/* The token pile never runs out: every drag takes a new one. On top: the kind you used last. */
const plTokens = () => { const own = [...(PL.xt || []), ...(PL.d.tokens || []).map(t => t.card)].filter((c, i, l) => l.findIndex(o => plSameTok(o, c)) === i), deck = (PL.d.tokens || []).map(t => t.card), made = (PL.made || []).map(m => m.card).filter(c => !deck.some(o => sameToken(o, c)) && !own.some(o => plSameTok(o, c))); return {own, made}; };
function plTokPile(){ const {own, made} = plTokens(), all = [...own, ...made], top = PL.tok || all[0]; return top ? [top, ...all.filter(c => !plSameTok(c, top))] : []; }
function plRemove(id){ plAct(() => { plLetGo(id); plTake(id); PL.cards.delete(id); PL.dice = PL.dice.filter(d => d.on !== id); }); }        // tokens and copies only
function plHandSort(){ plAct(() => PL.z.hand.sort((a, b) => { const x = plC(a).card, y = plC(b).card, l = c => plLand({card: c}) ? 0 : 1; return l(x) - l(y) || (x.cmc || 0) - (y.cmc || 0) || x.name.localeCompare(y.name); })); }
/* ---------------- New hands ---------------- */
function plMulligan(){
  if (!PL.z.hand.length && !PL.z.lib.length) return;
  plStaged("mull", () => { PL.mull++; PL.kept = false; const h = [...PL.z.hand]; plMoveTo(h, "lib"); plMix(PL.z.lib); PL.z.hand = PL.z.lib.splice(0, plHandSize()); });
}
function plRestart(first = 0){
  plStaged("restart", () => {
    if (PL.p) plSwap(); for (const k of [...PL.cards.values()]) if (k.tok) PL.cards.delete(k.id);
    plFresh(PL, 0); if (PL.o) plFresh(PL.o, 1); PL.z.bf = []; PL.dice = []; PL.first = PL.who = PL.o ? first : 0; PL.turn = 1;
    if (PL.o){ if (first) plSwap(); if (PL.view !== "both") PL.view = first ? "op" : "me"; plCamFit(); plCamSet(); }
  });
}
const plLife = n => plAct(() => { PL.life += n; }, "life");
function plName(k){ const c = k.card, n = (c.custom && c.custom.name) || c.name, parts = String(n).split(" // "); return k.alt && parts[1] ? parts[1] : parts[0]; }
const plImg = k => k.alt && k.card.back ? k.card.back.img : imgOf(k.card);
const plLarge = k => k.alt && k.card.back ? sfPic(k.card.back.large) : largeOf(k.card);
/* Where a card goes when it's played without dragging: the first free place. Most cards from the middle, lands along the bottom from the left; near: as close to there as possible. */
function plFreeSpot(k, near){
  const g = PG, W = g.bf.w, H = g.bf.h, bw = g.bw1, bh = bw * 88 / 63, m = (bh - bw) / 2, cols = Math.max(1, Math.floor((W - 2 * m) / (bw * 1.07))), rows = Math.max(1, Math.floor((H - 8) / (bh * 1.06)));
  // against another deck: on the player's own half, counted from the line (theirs is mirrored): creatures and the like right behind it, lands in the row after that
  const vs = PL.o ? plRows() : null, up = vs && (near ? near.y < 0 : PL.p === 1) ? -1 : 1; if (near) near = {x: near.x, y: near.y * up};
  const sx = (W - 2 * m) / cols, sy = vs ? vs.sy : Math.min(H / rows, bh * 1.25), y0 = vs ? vs.y0 : (H - rows * sy) / 2, home = Math.max(0, Math.ceil(rows / 2) - 1), land = plLand(k), all = [], rank = vs && vs.flat ? [0, 1, 2, 3] : land ? [90, 0, 1, 2] : [0, 2, 1, 3];
  for (let r = vs ? 0 : -rows * 2; r < rows * 3; r++) for (let c = 0; c < cols; c++){
    const x = m + (c + .5) * sx, y = y0 + (r + .5) * sy, out = r < 0 || r >= rows ? 1000 : 0;          // the starting part first, then further up and down
    all.push({x, y, v: near ? out + Math.hypot(x - near.x * W, y - near.y * H) : vs ? (rank[r] ?? r) * 50 + (vs.flat && land ? c : Math.abs(c - (cols - 1) / 2)) : land ? (out ? (r < 0 ? 9000 : out + r * 50) : (rows - 1 - r) * 50) + c : out + Math.abs(r - home) * 50 + Math.abs(c - (cols - 1) / 2)});
  }
  const taken = PL.z.bf.filter(id => id !== k.id).map(id => plXY(plC(id))), s = all.sort((a, b) => a.v - b.v).find(s => !taken.some(t => Math.abs(t.x * W - s.x) < bw * .8 && Math.abs(t.y * up * H - s.y) < bh * .8));
  if (s) return {x: s.x / W, y: s.y / H * up}; const n = PL.z.bf.length; return {x: .3 + (n * .07) % .4, y: (.3 + (n * .05) % .4) * up};
}
