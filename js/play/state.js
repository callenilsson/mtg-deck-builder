"use strict";
/* Play: the game itself, in memory only (never saved, never touches the deck): cards, zones, undo, and everything you can do. No rules anywhere. */
let PL = null;            // the game on the table: {d: the deck it came from, cards: id -> card, z: zone -> ids, turn, life, pc, mull, kept, undo}
let PL_LAST = null;       // the game you left, so the same deck can go on where it was
const PLZ_NAME = {lib: "Library", hand: "Hand", bf: "Table", gy: "Graveyard", ex: "Exile", cz: "Command zone"};
const PLZ_SHORT = {lib: "Library", gy: "Graveyard", ex: "Exile", cz: "Command"};
const plC = id => PL.cards.get(id);
const plZoneOf = id => Object.keys(PL.z).find(z => PL.z[z].includes(id)) || null;
const plLand = k => /\bLand\b/.test(String(k.card.type || "").split("//")[0]);
/* One card on the table. x, y: its middle on the battlefield, 0–1 across and down, so it keeps its place when the screen turns.
   Library: first = top. Graveyard, exile: last = on top. Battlefield: last = in front. */
function plMake(card, o){ const k = {id: ++PL.seq, uid: null, card, tok: false, cmd: false, x: .5, y: .5, tap: false, down: false, alt: false, cnt: [], ...o}; PL.cards.set(k.id, k); return k; }
function plMix(a){ for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function plNewGame(d){
  PL = {deck: d.id, d, seq: 0, cards: new Map(), z: {lib: [], hand: [], bf: [], gy: [], ex: [], cz: []}, turn: 1, life: 40, pc: [], mull: 0, kept: false, undo: []};
  for (const c of cmdrs(d)) PL.z.cz.push(plMake(c, {cmd: true, uid: c === d.partner ? "partner" : "commander"}).id);
  for (const c of d.cards) if (c.zone === "deck") for (let i = 0; i < qOf(c); i++) PL.z.lib.push(plMake(c.card, {uid: c.uid}).id);
  plMix(PL.z.lib);
  PL.z.hand = PL.z.lib.splice(0, 7);
}
/* ---------------- Undo: a picture of the whole table before each change ---------------- */
const plCopyCards = m => new Map([...m].map(([id, k]) => [id, {...k, cnt: k.cnt.map(c => ({...c}))}]));
const PL_SNAP = ["turn", "life", "mull", "kept"];
function plSnap(){
  const s = {cards: plCopyCards(PL.cards), z: {}, pc: PL.pc.map(c => ({...c}))};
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
  PL.cards = s.cards; PL.z = s.z; PL.pc = s.pc; for (const f of PL_SNAP) PL[f] = s[f];
  PL.key = null; plHideSnack(); plDraw();
}
/* ---------------- Moving cards ---------------- */
function plTake(id){ for (const z in PL.z){ const i = PL.z[z].indexOf(id); if (i >= 0){ PL.z[z].splice(i, 1); return z; } } return null; }
/* at: "top" / "bottom" (library), an index (hand), {x, y} (battlefield). Cards leaving the battlefield straighten up;
   back in the hand, library or graveyard they also lose their counters, like picking up a real card. */
function plMoveTo(ids, zone, at){
  const list = PL.z[zone]; let from = null;
  ids.forEach((id, i) => {
    const k = plC(id); from = plTake(id);
    if (from === "hand" && zone !== "lib") PL.kept = true;           // started playing: the Keep / Mulligan choice goes away
    if (zone !== "bf"){ k.tap = false; if (zone !== "ex") k.down = false; if (zone === "lib" || zone === "hand" || zone === "gy"){ k.cnt = []; k.alt = false; } }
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
function plUntapAll(){ if (!PL.z.bf.some(id => plC(id).tap)){ toast("Nothing is tapped"); return; } plAct(() => PL.z.bf.forEach(id => { plC(id).tap = false; })); }
function plNextTurn(){
  plAct(() => { PL.kept = true; PL.turn++; PL.z.bf.forEach(id => { plC(id).tap = false; }); if (PL.z.lib.length) plMoveTo([PL.z.lib[0]], "hand"); }, null, {deal: 1});
}
const plTap = id => plAct(() => { const k = plC(id); k.tap = !k.tap; });
const plTurnDown = id => plAct(() => { const k = plC(id); k.down = !k.down; });
const plOther = id => plAct(() => { const k = plC(id); k.alt = !k.alt; k.down = false; });       // double-faced cards: the other side
/* In front of / behind the cards it overlaps. Not a step to undo: it happens on every tap. */
function plFront(id){ const a = PL.z.bf, i = a.indexOf(id); if (i < 0 || i === a.length - 1) return false; a.push(a.splice(i, 1)[0]); return true; }
const plBack = id => plAct(() => { const a = PL.z.bf; a.unshift(a.splice(a.indexOf(id), 1)[0]); });
function plDuplicate(id){
  plAct(() => { const k = plC(id), on = plZoneOf(id) === "bf";
    const c = plMake(k.card, {tok: true, alt: k.alt, cnt: k.cnt.map(x => ({...x}))});
    Object.assign(c, on ? {x: Math.min(1, k.x + .35 * PG.bw / PG.bf.w), y: Math.min(1, k.y + .16 * PG.bh / PG.bf.h)} : plFreeSpot(c)); PL.z.bf.push(c.id); });
  toast(`Copy of ${plName(plC(id))} on the table`);
}
function plAddToken(card){ let k; plAct(() => { k = plMake(card, {tok: true}); Object.assign(k, plFreeSpot(k)); PL.z.bf.push(k.id); }); toast(`${plName(k)} on the table`); }
function plRemove(id){ plAct(() => { plTake(id); PL.cards.delete(id); }); }        // tokens and copies only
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
      Object.assign(k, {tap: false, down: false, alt: false, cnt: []}); (k.cmd ? cz : lib).push(k.id);
    }
    plMix(lib); PL.z = {hand: lib.splice(0, 7), lib, bf: [], gy: [], ex: [], cz};
    Object.assign(PL, {turn: 1, life: 40, pc: [], mull: 0, kept: false});
  });
}
/* ---------------- Counters, on a card or on you (k = null) ---------------- */
const plList = k => k ? k.cnt : PL.pc;
const plHas = (k, n) => (plList(k).find(c => c.n === n) || {}).v || 0;
function plCount(id, n, delta, kw){
  plAct(() => {
    const list = plList(id ? plC(id) : null), c = list.find(x => x.n === n);
    if (!c){ if (delta > 0 || !kw) list.push({n, v: delta, kw: !!kw}); }
    else { c.v += delta; }
    for (let i = list.length - 1; i >= 0; i--) if (list[i].v <= 0) list.splice(i, 1);
  }, `cnt:${id}:${n}`);
}
const plLife = n => plAct(() => { PL.life += n; }, "life");
function plName(k){ const c = k.card, n = (c.custom && c.custom.name) || c.name, parts = String(n).split(" // "); return k.alt && parts[1] ? parts[1] : parts[0]; }
const plImg = k => k.alt && k.card.back ? k.card.back.img : imgOf(k.card);
const plLarge = k => k.alt && k.card.back ? k.card.back.large : largeOf(k.card);
/* Where a card goes when it's played without dragging: the first free place, lands from the bottom row, the rest from the middle. */
function plFreeSpot(k){
  const g = PG, cols = Math.max(1, Math.floor((g.bf.w - 8) / (g.bw * 1.1))), rows = Math.max(1, Math.floor((g.bf.h - 8) / (g.bh * 1.06)));
  const sx = g.bf.w / cols, sy = g.bf.h / rows, order = [...Array(rows).keys()], home = plLand(k) ? rows - 1 : Math.max(0, Math.ceil(rows / 2) - 1);
  order.sort((a, b) => Math.abs(a - home) - Math.abs(b - home) || a - b);
  const mids = [...Array(cols).keys()].sort((a, b) => Math.abs(a - (cols - 1) / 2) - Math.abs(b - (cols - 1) / 2) || a - b);
  const taken = PL.z.bf.filter(id => id !== k.id).map(id => plC(id));
  for (const r of order) for (const c of plLand(k) ? [...Array(cols).keys()] : mids){
    const x = (c + .5) * sx, y = (r + .5) * sy;
    if (!taken.some(t => Math.abs(t.x * g.bf.w - x) < g.bw * .8 && Math.abs(t.y * g.bf.h - y) < g.bh * .8)) return {x: x / g.bf.w, y: y / g.bf.h};
  }
  const n = PL.z.bf.length; return {x: .3 + (n * .07) % .4, y: .3 + (n * .05) % .4};
}
