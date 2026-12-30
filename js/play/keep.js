"use strict";
/* Play: the game survives the app being closed by the phone (another app, a refresh, an update). It is kept on this device only, never in Drive,
   comes back by itself while it was still on the screen, and is offered as "last game" after you left it. Gone after a day and at sign-out. It holds its own copy of the cards and never writes to the deck. */
const PL_KEEP = "mtg-play-game", PL_KEEP_MS = 24 * 3600e3;
let plKeepT = 0, plCameBack = false;
/* The game as plain data. Every card is written once, however many copies there are. */
function plGameData(g, open){
  const cards = [], ix = new Map(), at = c => { let i = ix.get(c); if (i == null){ i = cards.push(c) - 1; ix.set(c, i); } return i; };
  const k = [...g.cards.values()].map(({card, ...r}) => ({...r, c: at(card)})), me = g.o && g.p ? g.o : g, op = g.o && (g.p ? g : g.o), tk = q => ({tok: q.tok ? at(q.tok) : -1, xt: (q.xt || []).map(at)}), zs = q => Object.fromEntries(PL_OWN.map(z => [z, q.z[z]]));
  const mine = {...tk(me), z: {lib: 0, hand: 0, bf: g.z.bf, ...zs(me)}, life: me.life, mull: me.mull, kept: me.kept}, o = op && {deck: op.d.id, name: displayName(op.d), ...tk(op), z: zs(op), life: op.life, mull: op.mull, kept: op.kept};
  return {v: 1, at: Date.now(), open, deck: g.deck, cards, k, dice: g.dice, seq: g.seq, dieC: g.dieC, turn: g.turn, who: g.who, first: g.first, ...mine, ...(o ? {o, p: g.p, view: g.view} : {}), cam: {...PCAM}};
}
function plGameSave(){
  clearTimeout(plKeepT); plKeepT = 0; const g = PL && !PL.closing ? PL : null; if (!g || plHold) return;
  try { localStorage.setItem(PL_KEEP, JSON.stringify(plGameData(g, true))); } catch {}
}
const plGameLater = () => { if (!plKeepT) plKeepT = setTimeout(plGameSave, 300); };
function plGameLeft(g){ clearTimeout(plKeepT); plKeepT = 0; try { if (g) localStorage.setItem(PL_KEEP, JSON.stringify(plGameData(g, false))); else localStorage.removeItem(PL_KEEP); } catch {} }
const plGameForget = () => { clearTimeout(plKeepT); plKeepT = 0; try { localStorage.removeItem(PL_KEEP); } catch {} PL_LAST = null; };
function plGameKept(){ try { const s = JSON.parse(localStorage.getItem(PL_KEEP) || "null"); if (s && Date.now() - s.at >= PL_KEEP_MS){ localStorage.removeItem(PL_KEEP); return null; } return s && s.v === 1 ? s : null; } catch { return null; } }
/* Back to a game on the table; null when anything in it doesn't add up. */
function plGameFrom(s, d){
  try {
    const cards = new Map(s.k.map(({c, ...r}) => [r.id, {...r, card: s.cards[c]}])), o = s.o, ids = [...Object.values(s.z), ...(o ? PL_OWN.map(z => o.z[z]) : [])].flat(), tk = q => ({tok: s.cards[q.tok] || null, xt: (q.xt || []).map(i => s.cards[i]).filter(Boolean)}), num = q => ({life: q.life, mull: q.mull, kept: q.kept});
    if (ids.length !== cards.size || new Set(ids).size !== ids.length || !ids.every(id => cards.has(id) && cards.get(id).card) || !["lib", "hand", "bf", "gy", "ex", "cz"].every(z => Array.isArray(s.z[z]))) return null;
    const foe = o && (S.decks[o.deck] || {id: o.deck, name: o.name, commander: ([...cards.values()].find(k => k.p && k.cmd) || {}).card, cards: [], tokens: []});          // (also when that deck is gone by now)
    const g = {deck: s.deck, d, seq: s.seq, cards, z: s.z, dice: s.dice || [], dieC: s.dieC, undo: [], redo: [], ...tk(s), ...num(s), turn: s.turn, who: s.who || 0, first: s.first || 0, p: 0, view: s.view || "both", o: o ? {d: foe, made: null, ...tk(o), ...num(o), z: o.z} : null};
    if (o && s.p) plSwap(g); return g;
  } catch { return null; }
}
/* After the app started again: straight back to the table, without any show. */
function plComeBack(){
  if (plCameBack || PL) return; plCameBack = true;
  const s = plGameKept(), d = s && s.open && S.decks[s.deck]; if (!d || d.deleted || !d.commander) return; const g = plGameFrom(s, d); if (!g) return;
  if (S.active !== d.id){ S.active = d.id; save(false); render(); }
  const root = plTableReady(); root.hidden = false; document.body.classList.add("playing", "play-full"); $("#app").inert = true; if (CMP_OPEN && isPhone()) setMini(true);
  PL = g; plHold = false; Object.assign(PCAM, s.cam || {z: 1, u: 0, v: 0}); plMeasure(); plLayout({still: true}); plMarks(); hideSpot(PL_SPOTS);
  toast("Your game is back"); setTimeout(() => { if (PL === g && !g.made) plTokensFind().catch(() => {}); }, 900);
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") plGameSave(); });
addEventListener("pagehide", () => plGameSave());
