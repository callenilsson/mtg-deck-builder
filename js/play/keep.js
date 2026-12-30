"use strict";
/* Play: the game survives the app being closed by the phone (another app, a refresh, an update). It is kept on this device only, never in Drive,
   comes back by itself while it was still on the screen, and is offered as "last game" after you left it. Gone after a day and at sign-out. It holds its own copy of the cards and never writes to the deck. */
const PL_KEEP = "mtg-play-game", PL_KEEP_MS = 24 * 3600e3;
let plKeepT = 0, plCameBack = false;
/* The game as plain data. Every card is written once, however many copies there are. */
function plGameData(g, open){
  const cards = [], ix = new Map(), at = c => { let i = ix.get(c); if (i == null){ i = cards.push(c) - 1; ix.set(c, i); } return i; };
  const k = [...g.cards.values()].map(({card, ...r}) => ({...r, c: at(card)})), tok = g.tok ? at(g.tok) : -1, xt = (g.xt || []).map(at);
  return {v: 1, at: Date.now(), open, deck: g.deck, cards, k, tok, xt, z: g.z, dice: g.dice, seq: g.seq, dieC: g.dieC, ...Object.fromEntries(PL_SNAP.map(f => [f, g[f]])), cam: {...PCAM}};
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
    const cards = new Map(s.k.map(({c, ...r}) => [r.id, {...r, card: s.cards[c]}])), ids = Object.values(s.z).flat();
    if (ids.length !== cards.size || new Set(ids).size !== ids.length || !ids.every(id => cards.has(id) && cards.get(id).card) || !["lib", "hand", "bf", "gy", "ex", "cz"].every(z => Array.isArray(s.z[z]))) return null;
    return {deck: s.deck, d, seq: s.seq, cards, z: s.z, dice: s.dice || [], dieC: s.dieC, undo: [], redo: [], tok: s.cards[s.tok] || null, xt: (s.xt || []).map(i => s.cards[i]).filter(Boolean), ...Object.fromEntries(PL_SNAP.map(f => [f, s[f]]))};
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
