"use strict";
/* Play: the game itself, in memory only (never saved, never touches the deck): cards, zones, undo, and everything you can do. No rules anywhere. */
let PL = null;            // the game on the table: {d: the deck it came from, cards: id -> card, z: zone -> ids, dice, turn, life, mull, kept, undo}
let PL_LAST = null;       // the game you left, so the same deck can go on where it was
const PLZ_NAME = {lib: "Library", hand: "Hand", bf: "Table", ld: "Lands", gy: "Graveyard", ex: "Exile", cz: "Command zone", tk: "Tokens"};
const PLZ_SHORT = {lib: "Library", gy: "Graveyard", ex: "Exile", cz: "Command", tk: "Tokens"};
const plC = id => PL.cards.get(id);
const plZoneOf = id => Object.keys(PL.z).find(z => PL.z[z].includes(id)) || null;
const plLand = k => /\bLand\b/.test(String(k.card.type || "").split("//")[0]);
/* One card on the table. x, y: its middle on the battlefield, 0–1 across and down, so it keeps its place when the screen turns.
   Library: first = top. Graveyard, exile: last = on top. Battlefield: last = in front. Lands: as they came. */
function plMake(card, o){ const k = {id: ++PL.seq, uid: null, card, tok: false, cmd: false, x: .5, y: .5, tap: false, down: false, alt: false, ...o}; PL.cards.set(k.id, k); return k; }
function plMix(a){ for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function plNewGame(d){
  PL = {deck: d.id, d, seq: 0, cards: new Map(), z: {lib: [], hand: [], bf: [], ld: [], gy: [], ex: [], cz: []}, dice: [], turn: 1, life: 40, mull: 0, kept: false, undo: []};
  for (const c of cmdrs(d)) PL.z.cz.push(plMake(c, {cmd: true, uid: c === d.partner ? "partner" : "commander"}).id);
  for (const c of d.cards) if (c.zone === "deck") for (let i = 0; i < qOf(c); i++) PL.z.lib.push(plMake(c.card, {uid: c.uid}).id);
  plMix(PL.z.lib);
  PL.z.hand = PL.z.lib.splice(0, 7);
}
/* ---------------- Undo: a picture of the whole table before each change ---------------- */
const plCopyCards = m => new Map([...m].map(([id, k]) => [id, {...k}]));
const PL_SNAP = ["turn", "life", "mull", "kept"];
function plSnap(){
  const s = {cards: plCopyCards(PL.cards), z: {}, dice: PL.dice.map(d => ({...d}))};
  for (const z in PL.z) s.z[z] = [...PL.z[z]];
  for (const f of PL_SNAP) s[f] = PL[f];
  return s;
}
/* Every change goes through here. key: quick repeats of the same thing (life +1 +1 +1) are undone together. */
function plAct(fn, key, o){
  const now = performance.now();
  if (!key || PL.key !== key || now - PL.keyT > 1200){ PL.undo.push(plSnap()); if (PL.undo.length > 80) PL.undo.shift(); }
  PL.key = key || null; PL.keyT = now;
  fn(); plDraw(o);
}
function plUndo(){
  const s = PL.undo.pop(); if (!s){ toast("Nothing to undo"); return; }
  PL.cards = s.cards; PL.z = s.z; PL.dice = s.dice; for (const f of PL_SNAP) PL[f] = s[f];
  PL.key = null; plHideSnack(); plDraw();
}
/* ---------------- Moving cards ---------------- */
function plTake(id){ for (const z in PL.z){ const i = PL.z[z].indexOf(id); if (i >= 0){ PL.z[z].splice(i, 1); return z; } } return null; }
/* at: "top" / "bottom" (library), an index (hand), {x, y} (battlefield). Cards leaving the battlefield straighten up;
   dice lying on them are put away, like picking up a real card. */
const plUsed = z => z === "bf" || z === "ld";          // cards in play: they can be tapped
function plMoveTo(ids, zone, at){
  const list = PL.z[zone]; let from = null;
  ids.forEach((id, i) => {
    const k = plC(id); from = plTake(id);
    if (from === "hand" && zone !== "lib") PL.kept = true;           // started playing: the Keep / Mulligan choice goes away
    if (!plUsed(zone)){ k.tap = false; if (zone !== "ex") k.down = false; if (zone === "lib" || zone === "hand" || zone === "gy") k.alt = false; }
    if (zone === "ld") k.down = false;
    if (zone !== "bf") PL.dice = PL.dice.filter(d => d.on !== id);
    if (zone === "lib") at === "bottom" ? list.push(id) : list.splice(i, 0, id);
    else if (zone === "hand" && typeof at === "number") list.splice(at + i, 0, id);
    else list.push(id);
    if (zone === "bf"){ if (at && at.x != null){ k.x = at.x; k.y = at.y; } else Object.assign(k, plFreeSpot(k)); }
  });
}
function plDrawCards(n){
  n = Math.min(n, PL.z.lib.length); if (!n){ toast("The library is empty"); return; }
  plAct(() => { PL.kept = true; plMoveTo(PL.z.lib.slice(0, n), "hand"); }, null, {deal: n});
}
function plShuffle(say = true){ plAct(() => plMix(PL.z.lib)); plRiffleLib(); if (say) toast("Library shuffled"); }
function plMill(n, zone){ const ids = PL.z.lib.slice(0, n); if (!ids.length){ toast("The library is empty"); return; } plAct(() => plMoveTo(ids, zone)); toast(`${ids.length} card${ids.length > 1 ? "s" : ""} ${zone === "ex" ? "exiled" : `to the ${PLZ_NAME[zone].toLowerCase()}`}`); }
function plUntapAll(){ if (!plInPlay().some(id => plC(id).tap)){ toast("Nothing is tapped"); return; } plAct(() => plInPlay().forEach(id => { plC(id).tap = false; })); }
function plNextTurn(){
  plAct(() => { PL.kept = true; PL.turn++; plInPlay().forEach(id => { plC(id).tap = false; }); if (PL.z.lib.length) plMoveTo([PL.z.lib[0]], "hand"); }, null, {deal: 1});
}
const plTap = id => plAct(() => { const k = plC(id); k.tap = !k.tap; }, plZoneOf(id) === "ld" ? "lands" : null);      // (lands tapped quickly after each other are undone together)
const plTurnDown = id => plAct(() => { const k = plC(id); k.down = !k.down; });
const plOther = id => plAct(() => { const k = plC(id); k.alt = !k.alt; k.down = false; });       // double-faced cards: the other side
/* In front of / behind the cards it overlaps. Not a step to undo: it happens on every tap. */
function plFront(id){ const a = PL.z.bf, i = a.indexOf(id); if (i < 0 || i === a.length - 1) return false; a.push(a.splice(i, 1)[0]); return true; }
const plBack = id => plAct(() => { const a = PL.z.bf; a.unshift(a.splice(a.indexOf(id), 1)[0]); });
function plDuplicate(id){
  plAct(() => { const k = plC(id), on = plZoneOf(id) === "bf";
    const c = plMake(k.card, {tok: true, alt: k.alt});
    Object.assign(c, on ? {x: Math.min(1, k.x + .35 * PG.bw / PG.bf.w), y: Math.min(1, k.y + .16 * PG.bh / PG.bf.h)} : plFreeSpot(c)); PL.z.bf.push(c.id); });
  toast(`Copy of ${plName(plC(id))} on the table`);
}
function plAddToken(card){ PL.tok = card; let k; plAct(() => { k = plMake(card, {tok: true}); Object.assign(k, plFreeSpot(k)); PL.z.bf.push(k.id); }); plShowCard(k.id); toast(`${plName(k)} on the table`); }
/* The token pile never runs out: every drag takes a new one. On top: the kind you used last. */
const plTokens = () => { const own = (PL.d.tokens || []).map(t => t.card), made = (PL.made || []).map(m => m.card).filter(c => !own.some(o => sameToken(o, c))); return {own, made}; };
function plTokPile(){ const {own, made} = plTokens(), all = [...own, ...made], top = PL.tok || all[0]; return top ? [top, ...all.filter(c => c !== top && !sameToken(c, top))] : []; }
function plRemove(id){ plAct(() => { plTake(id); PL.cards.delete(id); PL.dice = PL.dice.filter(d => d.on !== id); }); }        // tokens and copies only
/* ---------------- New hands ---------------- */
function plMulligan(){
  if (!PL.z.hand.length && !PL.z.lib.length) return;
  plStaged("mull", () => { PL.mull++; PL.kept = false; const h = [...PL.z.hand]; plMoveTo(h, "lib"); plMix(PL.z.lib); PL.z.hand = PL.z.lib.splice(0, 7); });
}
function plRestart(){
  plStaged("restart", () => {
    const all = [...PL.cards.values()], lib = [], cz = [];
    for (const k of all){
      if (k.tok){ PL.cards.delete(k.id); continue; }
      Object.assign(k, {tap: false, down: false, alt: false}); (k.cmd ? cz : lib).push(k.id);
    }
    plMix(lib); PL.z = {hand: lib.splice(0, 7), lib, bf: [], ld: [], gy: [], ex: [], cz}; PL.dice = [];
    Object.assign(PL, {turn: 1, life: 40, mull: 0, kept: false});
  });
}
const plLife = n => plAct(() => { PL.life += n; }, "life");
function plName(k){ const c = k.card, n = (c.custom && c.custom.name) || c.name, parts = String(n).split(" // "); return k.alt && parts[1] ? parts[1] : parts[0]; }
const plImg = k => k.alt && k.card.back ? k.card.back.img : imgOf(k.card);
const plLarge = k => k.alt && k.card.back ? k.card.back.large : largeOf(k.card);
/* Where a card goes when it's played without dragging: the first free place from the middle, leaving the lands' and the dice's corners alone. */
function plFreeSpot(k){
  const g = PG, m = (g.bh - g.bw) / 2, cols = Math.max(1, Math.floor((g.vf.w - 2 * m) / (g.bw * 1.07))), rows = Math.max(1, Math.floor((g.vf.h - 8) / (g.bh * 1.06)));
  const sx = (g.vf.w - 2 * m) / cols, sy = g.vf.h / rows, order = [...Array(rows * 5).keys()].map(r => r - rows * 2),       // the starting part first, then further up and down
     home = Math.max(0, Math.ceil(rows / 2) - 1), l = plLandBox(), b = {x: g.vf.x + g.vf.w - 58, y: g.vf.y + g.vf.h - 62, w: 58, h: 62};
  order.sort((a, b) => (a < 0 || a >= rows) - (b < 0 || b >= rows) || Math.abs(a - home) - Math.abs(b - home) || a - b);
  const mids = [...Array(cols).keys()].sort((a, b) => Math.abs(a - (cols - 1) / 2) - Math.abs(b - (cols - 1) / 2) || a - b);
  const taken = PL.z.bf.filter(id => id !== k.id).map(id => plC(id)), hits = (q, x, y, in_) => Math.abs(q.x + q.w / 2 - g.vf.x - x) < (q.w + g.bw) / 2 - in_ && Math.abs(q.y + q.h / 2 - g.vf.y - y) < (q.h + g.bh) / 2 - in_;
  for (const r of order) for (const c of mids){
    const x = m + (c + .5) * sx, y = (r + .5) * sy; if (hits(l, x, y, 6) || hits(b, x, y, 14)) continue;
    if (!taken.some(t => Math.abs(t.x * g.vf.w - x) < g.bw * .8 && Math.abs(t.y * g.vf.h - y) < g.bh * .8)) return {x: x / g.vf.w, y: y / g.vf.h};
  }
  const n = PL.z.bf.length; return {x: .3 + (n * .07) % .4, y: .3 + (n * .05) % .4};
}
