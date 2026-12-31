"use strict";
/* The simulation: plays the deck by itself many times (no drawing to the screen). Simple rules, the same for every game: a land each turn, mana makers first,
   the commander as soon as it can be paid (with the right colors), then the most expensive spell that still fits. Nobody disturbs it. */
const SIM_T = 10, SIM_BIT = {W: 1, U: 2, B: 4, R: 8, G: 16}, SIM_NUM = {a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7};
const simBits = m => { let n = 0; for (; m; m &= m - 1) n++; return n; };
const simFront = c => String(c.type).split("//")[0];
/* What the simulation needs to know about a card. */
function simCard(card, ci, extra){
  const type = simFront(card), text = String(card.text || "").split(" // ")[0], low = text.toLowerCase(), land = /\bLand\b/.test(type), creature = /\bCreature\b/.test(type), perm = !/\b(Instant|Sorcery)\b/.test(type);
  const pips = []; for (const [, s] of String(card.mana || "").split(" // ")[0].matchAll(/\{([^}]+)\}/g)) if (!/P/.test(s)){ const m = s.split("/").reduce((a, x) => a | (SIM_BIT[x] || 0), 0); if (m && !/\d/.test(s)) pips.push(m); }
  const mask = sourceColors(card, ci).reduce((a, x) => a | (SIM_BIT[x] || 0), 0), adds = [...low.matchAll(/add ((?:\{[wubrgc]\})+|one|two|three)/g)].map(x => x[1][0] === "{" ? x[1].length / 3 : SIM_NUM[x[1]]);
  const taps = /\{t\}[^.\n]*:\s*add/.test(low), makes = land || (perm && (taps || mask > 0)), out = makes ? Math.max(1, ...adds.filter(n => land ? n <= 2 : true)) : 0;
  const search = /search your library for [^.]*(land|forest|plains|island|swamp|mountain)[^.]*/.exec(low), toBf = search && /onto the battlefield/.test(low.slice(search.index, search.index + 260));
  const dr = /draw (a|an|one|two|three|four|five|six|seven) cards?/.exec(low), draws = dr && (!perm || /when [^.]* enters[^.]*draw/.test(low)) ? SIM_NUM[dr[1]] : 0;
  return {card, land, creature, perm, cmc: Math.round(card.cmc || 0), pips: pips.sort((a, b) => simBits(a) - simBits(b)), mask, out, makes: makes && !land, tapped: /enters (the battlefield )?tapped(?! unless| if)/.test(low),
    fetch: !land && search ? toBf ? (/up to two|two (basic )?land/.test(search[0]) ? 2 : 1) : -1 : 0, draws, power: creature ? Math.max(0, parseInt(card.pt, 10) || 0) : 0, haste: /\bhaste\b/.test(low), roles: land ? [] : rolesOf(card), ...extra};
}
function simDeck(d){
  const ci = deckCI(d), cards = [], lib = [];
  for (const k of d.cards) if (k.zone === "deck"){ const i = cards.length; cards.push(simCard(k.card, ci, {i, uid: k.uid})); for (let n = 0; n < qOf(k); n++) lib.push(cards[i]); }
  return {cards, lib, cmd: cmdrs(d).map(c => simCard(c, ci, {i: -1, cmd: true})), lands: lib.filter(c => c.land), spells: lib.filter(c => !c.land)};
}
/* Can these mana (one color mask each) pay for it? Gives what is left, or null. The pickiest mana goes first. */
function simPay(units, c){
  if (units.length < c.cmc) return null; const left = units.slice();
  for (const p of c.pips){ let best = -1; for (let i = 0; i < left.length; i++) if (left[i] & p && (best < 0 || simBits(left[i]) < simBits(left[best]))) best = i; if (best < 0) return null; left.splice(best, 1); }
  for (let n = c.cmc - c.pips.length; n > 0; n--){ let best = 0; for (let i = 1; i < left.length; i++) if (simBits(left[i]) < simBits(left[best])) best = i; left.splice(best, 1); }
  return left;
}
const simShuffle = a => { for (let i = a.length - 1; i > 0; i--){ const j = Math.random() * (i + 1) | 0, x = a[i]; a[i] = a[j]; a[j] = x; } return a; };
/* One game. dl: this many more (or fewer) lands than the deck has. log: also write down what was played. */
function simGame(D, dl = 0, log){
  let deck = D.lib; if (dl){ deck = simShuffle(deck.slice()); const from = dl > 0, pool = from ? D.lands : D.spells; let n = Math.abs(dl); if (pool.length) for (let i = 0; i < deck.length && n; i++) if (deck[i].land !== from){ deck[i] = pool[Math.random() * pool.length | 0]; n--; } }
  let lib, hand, mull = 0; const ok = h => { const n = h.filter(c => c.land).length; return n >= 2 && n <= 4; };
  for (;;){ lib = simShuffle(deck.slice()); hand = lib.splice(0, 7); if (ok(hand) || mull >= 3) break; mull++; }
  // the first mulligan is free, every further one puts a card on the bottom: the most expensive, or a land too many
  for (let n = Math.max(0, mull - 1); n > 0 && hand.length; n--){ const lands = hand.filter(c => c.land).length, x = lands > 4 ? hand.findIndex(c => c.land) : hand.reduce((b, c, i) => c.land ? b : b < 0 || c.cmc > hand[b].cmc ? i : b, -1); lib.push(...hand.splice(Math.max(0, x), 1)); }
  const g = {mull, first: hand.slice(), seen: new Map(), lands: [], mana: [], spent: [], hand: [], power: [], cmd: 0, cast: new Map(), ready: {}, wrong: 0, wrongBy: 0, hit40: 0, landsSeen: 0, log: log ? [] : null};
  const src = [], late = [], men = [], cmd = D.cmd.slice(); let dmg = 0, landN = 0; for (const c of hand) if (!g.seen.has(c.i)) g.seen.set(c.i, 0);
  const take = t => { const c = lib.shift(); if (!c) return; hand.push(c); if (!g.seen.has(c.i)) g.seen.set(c.i, t); };
  for (let t = 1; t <= SIM_T; t++){
    take(t); src.push(...late.splice(0)); let units = src.flatMap(s => Array(s.out).fill(s.mask)); const row = log ? {t, land: null, cast: [], mana: 0, spent: 0} : null, drawn = hand[hand.length - 1];
    // the land: one that comes in untapped when that helps now, otherwise the one with colors still missing
    let pick = -1, best = -1e9; const have = src.reduce((a, s) => a | s.mask, 0), need = hand.concat(cmd).reduce((a, c) => a | c.pips.reduce((x, p) => x | p, 0), 0);
    hand.forEach((c, i) => { if (!c.land) return; const v = simBits(c.mask & need & ~have) * 3 + simBits(c.mask) * .5 + (c.tapped ? hand.some(x => !x.land && x.cmc === units.length + 1) ? -4 : .5 : 0); if (v > best){ best = v; pick = i; } });
    if (pick >= 0){ const c = hand.splice(pick, 1)[0]; landN++; if (c.tapped) late.push(c); else { src.push(c); for (let n = 0; n < c.out; n++) units.push(c.mask); } if (row) row.land = c.card; }
    let mana = units.length, spent = 0;
    if (t <= 5){ for (const c of hand) if (!c.land && c.cmc <= units.length && !simPay(units, c)){ for (const b of [1, 2, 4, 8, 16]){ const w = c.pips.filter(p => p === b).length; if (w > units.filter(u => u & b).length) g.wrong |= b; } g.wrongBy = 1; } }
    for (const c of hand) for (const r of c.roles) if (!g.ready[r] && simPay(units, c)) g.ready[r] = t;
    const cast = (c, left) => {
      spent += c.cmc; units = left; if (row) row.cast.push(c.card); if (c.cmd){ cmd.splice(cmd.indexOf(c), 1); if (!g.cmd) g.cmd = t; } else { hand.splice(hand.indexOf(c), 1); if (!g.cast.has(c.i)) g.cast.set(c.i, t); }
      if (c.makes){ if (c.creature || c.tapped) late.push(c); else { src.push(c); mana += c.out; for (let n = 0; n < c.out; n++) units.push(c.mask); } }
      if (c.creature) men.push({p: c.power, t: c.haste ? t : t + 1});
      if (c.fetch) for (let n = Math.abs(c.fetch), i; n > 0 && (i = lib.findIndex(x => x.land)) >= 0; n--){ const l = lib.splice(i, 1)[0]; if (c.fetch > 0){ late.push(l); landN++; } else hand.push(l); simShuffle(lib); }
      for (let n = 0; n < c.draws; n++) take(t);
    };
    for (let guard = 0; guard < 25; guard++){
      let c = null, left = null; const tr = x => { const l = simPay(units, x); if (l){ c = x; left = l; } return !!l; };
      if (!cmd.some(tr)){ const by = hand.filter(x => !x.land && x.cmc <= units.length); if (!by.filter(x => x.makes || x.fetch).sort((a, b) => a.cmc - b.cmc).some(tr)) by.sort((a, b) => b.cmc - a.cmc).some(tr); }
      if (!c) break; cast(c, left);
    }
    for (const m of men) if (m.t <= t) dmg += m.p; if (!g.hit40 && dmg >= 40) g.hit40 = t;
    g.lands.push(landN); g.mana.push(mana); g.spent.push(spent); g.hand.push(hand.length); g.power.push(men.reduce((a, m) => a + m.p, 0)); if (row){ row.mana = mana; row.spent = spent; row.drew = drawn && drawn.card; row.power = g.power[t - 1]; row.hand = hand.length; g.log.push(row); }
    if (t === 7) g.landsSeen = landN + hand.filter(c => c.land).length;
  }
  return g;
}
/* Many games, in small bites so the screen never freezes. tell(0–1) after each; false from it stops everything. */
async function simRun(d, games, tell, dl = 0){
  const D = simDeck(d), U = D.cards.length, r = {D, games: 0, seen: new Uint8Array(games * U).fill(99), keep: 0, mull: 0, lands: Array(SIM_T).fill(0), mana: Array(SIM_T).fill(0), spent: Array(SIM_T).fill(0), hand: Array(SIM_T).fill(0), power: Array(SIM_T).fill(0), drop: Array(SIM_T).fill(0),
    cmd: Array(SIM_T + 1).fill(0), ready: Object.fromEntries(ROLES.map(x => [x.k, Array(SIM_T + 1).fill(0)])), wrong: 0, wrongBy: {1: 0, 2: 0, 4: 0, 8: 0, 16: 0}, stuck: 0, flood: 0, hit: Array(SIM_T + 1).fill(0), got: new Uint32Array(U), cast: new Uint32Array(U), wait: new Float64Array(U)};
  let next = performance.now() + 14;
  for (let n = 0; n < games; n++){
    const g = simGame(D, dl); r.games++; if (!g.mull) r.keep++; r.mull += g.mull;
    for (let t = 0; t < SIM_T; t++){ r.lands[t] += g.lands[t]; r.mana[t] += g.mana[t]; r.spent[t] += g.spent[t]; r.hand[t] += g.hand[t]; r.power[t] += g.power[t]; if (g.lands[t] >= t + 1) r.drop[t]++; }
    r.cmd[g.cmd]++; r.hit[g.hit40]++; for (const k in g.ready) r.ready[k][g.ready[k]]++; if (g.wrongBy) r.wrong++; for (const b in r.wrongBy) if (g.wrong & b) r.wrongBy[b]++; if (g.lands[4] < 4) r.stuck++; if (g.landsSeen >= 9) r.flood++;
    for (const [i, t] of g.seen) if (i >= 0){ r.seen[n * U + i] = t; if (t <= 6){ const c = g.cast.get(i); r.got[i]++; if (c) r.cast[i]++; r.wait[i] += (c || SIM_T) - Math.max(1, t); } }
    if (performance.now() > next){ if (tell && tell((n + 1) / games) === false) return null; await new Promise(res => setTimeout(res, 0)); next = performance.now() + 14; }
  }
  if (tell && tell(1) === false) return null; return r;
}
/* Chance to have seen all of these cards by each turn. */
function simSeen(r, idx){ const U = r.D.cards.length, by = Array(SIM_T + 1).fill(0); for (let n = 0; n < r.games; n++){ let t = 0; for (const i of idx) t = Math.max(t, r.seen[n * U + i]); if (t <= SIM_T) by[t]++; } for (let t = 1; t <= SIM_T; t++) by[t] += by[t - 1]; return by.map(x => x / r.games); }
