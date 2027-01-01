"use strict";
/* Stats: the questions. Each has a tile (its answer, a tiny picture) and a page (one sentence, one picture, what helps). Nothing is measured here:
   the numbers come from the games the app played (engine.js) or are simply counted. Always said as "in so many of 100 games": easier to picture than percent. */
const stN = p => Math.round(p * 100), stOf = (p, w = "games") => `<b>${stN(p)} of 100</b> ${w}`, stShort = c => c.name.split(" // ")[0], stFirst = c => stShort(c).split(",")[0], stThe = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const stCard = (c, uid, sub = "") => `<div class="st-c"><button data-stopen="${uid || ""}" title="${esc(c.name)}"><img src="${esc(imgOf(c))}" alt="${esc(c.name)}" loading="lazy"></button>${sub ? `<small>${sub}</small>` : ""}</div>`;
/* Bars. list: {v: height, in: [second part from the foot], n: number on top, l: name below, c: class, d: data attribute} */
function stBars(list, cls = "", top = 0){
  const max = top || Math.max(.0001, ...list.map(x => x.v)), h = v => (v / max * 100).toFixed(1);
  return `<div class="st-bars ${cls}">${list.map(x => { const t = x.d ? "button" : "div"; return `<${t} class="st-b ${x.c || ""}" ${x.d || ""}><span class="n">${x.n ?? ""}</span><i style="height:${h(x.v)}%">${(x.in || []).map(p => `<b class="${p[1]}" style="height:${(p[0] / Math.max(.0001, x.v) * 100).toFixed(1)}%"></b>`).join("")}</i><span class="l">${x.l ?? ""}</span></${t}>`; }).join("")}</div>`;
}
/* A hundred games as a hundred dots, and what the colors mean. parts: [class, share, words] */
function stCounts(parts){ const n = parts.map(p => Math.floor(p[1] * 100 + 1e-9)); [...parts.keys()].sort((a, b) => (parts[b][1] * 100 - n[b]) - (parts[a][1] * 100 - n[a])).slice(0, Math.max(0, 100 - n.reduce((a, x) => a + x, 0))).forEach(i => n[i]++); return n; }
function stDots(parts){
  const n = stCounts(parts), all = parts.flatMap((p, i) => Array(n[i]).fill(p[0]));
  return `<div class="st-dots" role="img" aria-label="${parts.map((p, i) => `${n[i]} ${p[2]}`).join(", ")}">${Array.from({length: 100}, (_, i) => `<i class="${all[i] || ""}"></i>`).join("")}</div>${stKey(parts.map((p, i) => [p[0], `<b>${n[i]}</b> ${p[2]}`]))}`;
}
const stKey = l => `<div class="st-key">${l.map(([c, t]) => `<span><i class="${c}"></i>${t}</span>`).join("")}</div>`;
const stSeg = parts => { const n = stCounts(parts); return `<span class="st-seg">${parts.map((p, i) => `<i class="${p[0]}" style="flex-grow:${n[i]}"></i>`).join("")}</span>`; };
const stMini = l => stBars(l.map(x => ({...x, n: undefined, l: undefined})), "tiny");
const stRule = t => `<p class="st-rule"><b>Only a rule of thumb.</b> ${t}</p>`;
const stHelp = (ok, t) => `<div class="st-do ${ok ? "ok" : ""}"><i>${ok ? "✓" : "!"}</i><p>${t}</p></div>`, stSub = (t, s = "") => `<h4>${t}${s ? ` <small>${s}</small>` : ""}</h4>`;

/* ---------- what is known about the deck without playing ---------- */
function stFacts(d){
  const D = simDeck(d), ci = deckCI(d), N = D.lib.length, L = D.lands.length, q = c => D.lib.filter(x => x === c).length, qty = new Map(D.cards.map(c => [c, q(c)]));
  const src = {}, pip = {}; ci.forEach(c => { src[c] = pip[c] = 0; }); const pips = c => { const o = {}; for (const m of String(c.card.mana || "").split(" // ")[0].matchAll(/\{([WUBRG])\}/g)) o[m[1]] = (o[m[1]] || 0) + 1; return o; };
  for (const c of D.cards){ for (const x of sourceColors(c.card, ci)) src[x] += qty.get(c); if (!c.land) for (const [x, k] of Object.entries(pips(c))) if (x in pip) pip[x] += k * qty.get(c); }
  for (const c of D.cmd) for (const [x, k] of Object.entries(pips(c))) if (x in pip) pip[x] += k;
  // every card on its own turn: the same odds as "on time" in the card view, and what is missing most (a color, or just mana)
  const ctx = castCtx(d), each = D.cards.filter(c => !c.land).map(c => { const o = castOnTime(d, c.card, ctx), seen = 7 + o.turn, cols = Object.entries(pips(c)).map(([x, k]) => [x, atLeast(ctx.N, ctx.src[x] || 0, seen, k)]).sort((a, b) => a[1] - b[1]); return {c, p: o.p, turn: o.turn, col: cols.length && cols[0][1] < atLeast(ctx.N, ctx.makers, seen, o.turn) ? cols[0][0] : ""}; }).sort((a, b) => a.p - b.p || b.turn - a.turn || a.c.card.name.localeCompare(b.c.card.name));
  const curve = Array(8).fill(0); for (const c of D.spells) curve[Math.min(7, c.cmc)]++;
  const roles = ROLES.map(x => ({...x, cards: D.cards.filter(c => c.roles.includes(x.k)), n: D.spells.filter(c => c.roles.includes(x.k)).length}));
  const cnt = new Map(); let ch = []; for (const c of D.cards) if (c.creature){ if (/\bchangeling\b/i.test(c.card.text || "")) ch.push(c); else for (const s of subtypes(c.card)) cnt.set(s, [...(cnt.get(s) || []), c]); }
  const num = l => l.reduce((a, c) => a + qty.get(c), 0), tribes = [...cnt].map(([s, l]) => ({s, cards: l.concat(ch), n: num(l) + num(ch)})).sort((a, b) => b.n - a.n).filter((x, i, a) => a[0].n >= 8 && i < 4);
  // mana that grows with what else you have (for each Elf, doubled, …): the simple games can't know how much
  const more = D.cards.filter(c => /\badd [^.]*\bfor each\b|add an amount of|add x mana|add that much|twice that much|produces? (twice|three times)|tap a[^.]* for mana, (add|that)/i.test(c.card.text || ""));
  const hand = Array.from({length: 8}, (_, k) => N >= 7 ? exactly(N, L, 7, k) : 0);
  return {D, ci, N, L, qty, src, pip, each, more, early: !ctx.ready, curve, avg: D.spells.length ? D.spells.reduce((a, c) => a + c.cmc, 0) / D.spells.length : 0, roles, tribes, hand, keep: hand[2] + hand[3] + hand[4], all: N + D.cmd.length};
}
/* The turn by which something has happened in at least half of the games. */
const stHalf = by => { const t = by.findIndex((v, i) => i && v >= .5); return t < 0 ? 0 : t; };
const stCmd = r => { const by = r.cmd.slice(); by[0] = 0; for (let t = 1; t <= SIM_T; t++) by[t] += by[t - 1]; return by.map(x => x / Math.max(1, r.games)); };
const stLandParts = (r, k = x => x / Math.max(1, r.games)) => [["good", 1 - k(r.stuck) - k(r.flood), "enough mana"], ["warn", k(r.stuck), "too little mana"], ["many", k(r.flood), "too many lands"]];
const stRamp = (r, t) => (r.mana[t - 1] - r.base[t - 1]) / Math.max(1, r.games);
/* What you look for: one of the four roles, or cards you picked. */
function stFind(f, r){
  const q = SM.find, cards = f.D.cards, role = q.role && f.roles.find(x => x.k === q.role), idx = role ? role.cards.map(c => c.i) : q.cards.map(u => cards.findIndex(c => c.uid === u)).filter(i => i >= 0), any = !!role || q.any;
  const name = role ? {ramp: "ramp", draw: "card draw", removal: "removal", wipe: "a board wipe"}[role.k] : idx.length === 1 ? stShort(cards[idx[0]].card) : idx.length ? any ? `one of your ${idx.length} cards` : idx.length === 2 ? "both cards" : `all ${idx.length} cards` : "";
  return {role, idx, any, name, can: r && r.games ? simBy(r, r.can, idx, any) : Array(SIM_T + 1).fill(0), seen: r && r.games ? simBy(r, r.seen, idx, any) : Array(SIM_T + 1).fill(0)};
}
const stTurn = (k, def) => Math.max(1, Math.min(SIM_T, SM.turn[k] || def));
const stByTurn = (k, sel, by, seen) => stBars(Array.from({length: SIM_T}, (_, i) => ({v: seen ? Math.max(seen[i + 1], by[i + 1]) : by[i + 1], in: [[by[i + 1], "good"]], n: stN(by[i + 1]), l: i + 1, c: i + 1 === sel ? "on" : "", d: `data-stturn="${k}:${i + 1}" aria-label="Turn ${i + 1}"`})), "turns", 1);

/* ---------- the questions ----------
   sim: a simulation, from the played games (the others are stats: counted or exact odds, always the same); quick: shows something before they are done. not: what it leaves out, always said at the foot of the page. tile(f, r, d) → {n: number, of: small words beside it, t: what it means, ok: true / false / undefined, pic}. page(f, r, d) → HTML. */
const ST_Q = [
  {k: "hand", name: "First hand", ask: "Is my first hand good?",
    not: () => "Cheap ramp or card draw can save a hand with one land, and that isn’t counted here.",
    tile: f => ({n: stN(f.keep), of: "of 100", t: "first hands are good", ok: f.keep >= .7, pic: stMini(f.hand.map((v, k) => ({v, in: k > 1 && k < 5 ? [[v, "good"]] : []})))}),
    page: f => { const h = SM.hand || (SM.hand = simShuffle(f.D.lib.slice()).slice(0, 7).sort((a, b) => b.land - a.land || a.cmc - b.cmc)), n = h.filter(c => c.land).length;
      return `<p class="st-say">In ${stOf(f.keep)} your first 7 cards are good to start with: <b>2, 3 or 4 lands</b>.</p>
      ${stBars(f.hand.map((v, k) => ({v, in: k > 1 && k < 5 ? [[v, "good"]] : [], n: v >= .005 ? stN(v) : "", l: k})))}<p class="st-ax">lands in your first 7 cards</p>
      ${stHelp(f.keep >= .7, f.keep >= .7 ? "Most hands work. And with a bad one, your first new hand is free." : f.hand[0] + f.hand[1] > f.hand[5] + f.hand[6] + f.hand[7] ? `You have <b>${stThe(f.L, "land", "lands")}</b> in ${f.N} cards. Most decks have 35 to 38 of 99, so a few more would help.` : `You have <b>${f.L} lands</b> in ${f.N} cards. That’s a lot: a few fewer would help.`)}
      ${stSub("Try one")}<div class="st-hand">${h.map(c => stCard(c.card, c.uid)).join("")}</div><div class="st-line"><span class="st-v ${n > 1 && n < 5 ? "ok" : "no"}">${n > 1 && n < 5 ? `✓ ${stThe(n, "land", "lands")}: keep it` : `${n ? stThe(n, "land", "lands") : "No lands"}: take a new one`}</span><button class="pill-btn" data-sthand>New hand</button></div>`; }},
  {k: "cost", name: "Cost", ask: "What do my cards cost?", off: f => !f.D.spells.length,
    not: () => "Extra costs, discounts and X in a cost aren’t counted.",
    tile: f => ({n: f.avg.toFixed(1), of: "mana", t: "is what a card costs on average", ok: f.avg <= 3.5, pic: stMini(f.curve.map(v => ({v, in: [[v, "land"]]})))}),
    page: f => { const at = c => Math.min(7, c.cmc), sel = SM.cost ?? -1, cards = f.D.cards.filter(c => !c.land && at(c) === sel), top = f.curve.indexOf(Math.max(...f.curve));
      return `<p class="st-say">Your cards cost <b>${f.avg.toFixed(1)} mana</b> on average. The most common cost is <b>${top === 7 ? "7 or more" : top}</b>.</p>
      ${stBars(f.curve.map((v, i) => ({v, in: [[v, "land"]], n: v || "", l: i === 7 ? "7+" : i, c: i === sel ? "on" : "", d: `data-stcost="${i}" aria-label="Cost ${i}"`})))}<p class="st-ax">mana: tap one to see the cards</p>${cards.length ? `<div class="st-cards more">${cards.map(c => stCard(c.card, c.uid)).join("")}</div>` : ""}
      ${stHelp(f.avg <= 3.5, f.avg <= 3.5 ? "Most Commander decks are around 3. Lower means a faster deck." : "That’s a slow deck: most are around 3. More ramp, or a few cheaper cards, would help.")}`; }},
  {k: "each", name: "Each card", ask: "Can I play my cards on time?",
    not: () => "Discounts, other ways to play a card and mana from combos aren’t counted.", off: f => !f.each.length,
    tile: f => { const n = f.each.length, late = f.each.filter(x => x.p < .5).length, good = f.each.filter(x => x.p >= .8).length; return {n: late, of: `of ${n}`, t: late === 1 ? "card is often too late" : "cards are often too late", ok: late / n <= .1, pic: stSeg([["good", good / n], ["many", (n - good - late) / n], ["warn", late / n]])}; },
    page: f => { const n = f.each.length, late = f.each.filter(x => x.p < .5), cols = f.ci.map(c => [c, late.filter(x => x.col === c).length]).sort((a, b) => b[1] - a[1]), top = cols[0], list = SM.all || n <= 10 ? f.each : f.each.slice(0, 8);
      return `<p class="st-say">${late.length ? `<b>${late.length} of your ${n} cards</b> ${late.length === 1 ? "is" : "are"} often too late: when ${late.length === 1 ? "its" : "their"} turn comes, you can’t pay yet.` : `You can usually play <b>all your cards</b> on time.`}</p>
      ${stHelp(!late.length || late.length / n <= .1, f.early ? "You haven’t added all your lands yet. These numbers go up when you do." : !late.length ? "Nothing to fix here." : top && top[1] > late.length / 2 ? `Most of them miss <b>${COLOR_NAME[top[0]].toLowerCase()}</b>. More lands of that color would help.` : late.length / n <= .1 ? "A few expensive ones are fine in every deck." : "More ramp would help, or cheaper cards in place of some of these.")}
      ${stSub("Hardest first", "played on its own turn, of 100 games")}<div class="st-list">${list.map(x => `<button class="st-each" data-stopen="${x.c.uid}"><img src="${esc(imgOf(x.c.card))}" alt="" loading="lazy"><span class="nm"><b>${esc(stShort(x.c.card))}</b><small>turn ${x.turn}${x.p >= .8 ? "" : ` · needs ${x.col ? COLOR_NAME[x.col].toLowerCase() : "mana"}`}</small></span><span class="bar"><i class="${x.p >= .8 ? "good" : x.p < .5 ? "warn" : "many"}" style="width:${stN(x.p)}%"></i></span><b class="v">${stN(x.p)}</b></button>`).join("")}</div>
      ${n > 10 ? `<button class="st-all" data-stall>${SM.all ? "Show fewer" : `Show all ${n} cards`}</button>` : ""}`; }},
  {k: "roles", name: "What cards do", ask: "What do my cards do?",
    not: () => "This is read from the card texts, so a clever card can be missed, and a combo can do the same job. The goals are only a common guide for Commander.",
    tile: f => { const ok = f.roles.filter(x => x.n >= x.goal).length; return {n: ok, of: "of 4", t: "goals reached", ok: ok === 4, pic: stMini(f.roles.map(x => ({v: 1, in: [[Math.min(1, x.n / x.goal), x.n >= x.goal ? "good" : "warn"]]})))}; },
    page: f => { const less = f.roles.filter(x => x.n < x.goal), row = (k, l, n, goal, cards, max) => { const on = SM.open === k; return `<button class="st-role ${on ? "on" : ""}" data-strow="${esc(k)}" aria-expanded="${on}"><span>${esc(l)}</span><span class="bar"><i class="${goal ? n >= goal ? "good" : "warn" : "land"}" style="width:${Math.min(100, n / (goal || max) * 100).toFixed(1)}%"></i></span><b>${n}${goal ? `<small> of ${goal}</small>` : ""}</b></button>${on ? `<div class="st-cards more">${cards.length ? cards.map(c => stCard(c.card, c.uid)).join("") : "<p class='st-note'>None yet.</p>"}</div>` : ""}`; };
      return `<p class="st-say">${less.length ? `You could use ${less.map(x => `<b>${x.goal - x.n} more ${{ramp: "ramp card", draw: "draw card", removal: "removal card", wipe: "board wipe"}[x.k]}${x.goal - x.n > 1 ? "s" : ""}</b>`).join(less.length > 2 ? ", " : " and ")}.` : "You have enough of <b>everything</b>."}</p><div class="st-roles">${f.roles.map(x => row(x.k, x.label, x.n, x.goal, x.cards)).join("")}</div>
      <p class="st-note">Tap a line to see the cards.</p>
      ${f.tribes.length ? `${stSub("Creature types")}<div class="st-roles">${f.tribes.map(x => row("t:" + x.s, x.s, x.n, 0, x.cards, f.tribes[0].n)).join("")}</div>` : ""}`; }},
  {k: "mana", name: "Mana", ask: "Do I get enough mana?",
    not: f => `Mana from combos, or that grows with your creatures, isn’t counted${f.more.length ? `. You have such cards, like <b>${esc(stShort(f.more[0].card))}</b>, so you probably do better than this` : ""}.`, sim: true,
    tile: (f, r) => { const p = stLandParts(r); return {n: stCounts(p)[0], of: "of 100", t: "games with enough mana", ok: p[0][1] >= .75, pic: stSeg(p)}; },
    page: (f, r) => { const p = stLandParts(r), w = SM.lands;
      return `<p class="st-say">In <b>${stCounts(p)[0]} of 100</b> games you have enough: <b>4 mana or more on turn 4</b>, and not too many lands. Your ramp counts too.</p>${stDots(p)}
      ${stSub("What if you had more or fewer lands?", "tap a number")}${stLandsHTML(f, r, w)}`; }},
  {k: "colors", name: "Colors", ask: "Do I get the right colors?",
    not: () => "Cards that change the color of mana, or let you play something another way, aren’t counted.", sim: true,
    tile: (f, r) => { const p = 1 - r.wrong / Math.max(1, r.games); return f.ci.length < 2 ? {n: "✓", t: f.ci.length ? "only one color, so always right" : "no colors needed", ok: true, pic: stSeg([["good", 1]])} : {n: stN(p), of: "of 100", t: "games with the right colors", ok: p >= .75, pic: stSeg([["good", p], ["warn", 1 - p]])}; },
    page: (f, r) => { if (f.ci.length < 2) return `<p class="st-say">${f.ci.length ? `Your deck is only <b>${COLOR_NAME[f.ci[0]].toLowerCase()}</b>, so your mana always has the right color.` : "Your deck needs no colored mana."}</p>${stDots([["good", 1, "games with the right colors"]])}`;
      const p = 1 - r.wrong / Math.max(1, r.games), P = f.ci.reduce((a, c) => a + f.pip[c], 0) || 1, S = f.ci.reduce((a, c) => a + f.src[c], 0) || 1, gap = [...f.ci].map(c => ({c, g: f.pip[c] / P - f.src[c] / S})).sort((a, b) => b.g - a.g)[0], top = Object.entries(r.wrongBy).sort((a, b) => b[1] - a[1])[0], col = Object.keys(SIM_BIT).find(k => SIM_BIT[k] === +top[0]), mx = Math.max(...f.ci.flatMap(c => [f.pip[c] / P, f.src[c] / S]));
      return `<p class="st-say">In ${stOf(p)} no card has to wait for its color in the first 5 turns.</p>${stDots([["good", p, "right colors"], ["warn", 1 - p, "a card waits for its color"]])}
      ${stHelp(p >= .75, p >= .75 ? "Your colors work well." : `<b>${COLOR_NAME[col][0].toUpperCase() + COLOR_NAME[col].slice(1).toLowerCase()}</b> is missing most often. ${gap.c === col && gap.g > .05 ? "Your cards ask for more of it than your lands give: swap a few lands." : "Lands that make two or more colors help the most."}`)}
      ${stSub("What your cards need, and what your mana gives")}<div class="st-cols">${f.ci.map(c => `<div class="st-color"><i class="ms ms-${c.toLowerCase()} ms-cost"></i><div><span class="need" style="width:${(f.pip[c] / P / mx * 100).toFixed(1)}%"></span><span class="give" style="width:${(f.src[c] / S / mx * 100).toFixed(1)}%"></span></div><small>${stThe(f.src[c], "card makes it", "cards make it")}</small></div>`).join("")}</div>${stKey([["need", "your cards need"], ["good", "your mana gives"]])}`; }},
  {k: "ramp", name: "Ramp", ask: "How much does my ramp help?",
    not: () => "Mana you get only once, combos and mana that grows with your creatures aren’t counted.", sim: true,
    tile: (f, r) => ({n: "+" + stRamp(r, 4).toFixed(1), of: "mana", t: "from ramp on turn 4", pic: stMini(Array.from({length: 7}, (_, t) => ({v: r.mana[t], in: [[r.base[t], "land"], [r.mana[t] - r.base[t], "good"]]})))}),
    page: (f, r) => { const n = Math.max(1, r.games), ramp = f.roles[0].n;
      return `<p class="st-say">On turn 4 you have about <b>${(r.mana[3] / n).toFixed(1)} mana</b>. Your ramp gives <b>${stRamp(r, 4).toFixed(1)}</b> of it.</p>
      ${stBars(Array.from({length: 8}, (_, t) => ({v: r.mana[t] / n, in: [[r.base[t] / n, "land"], [(r.mana[t] - r.base[t]) / n, "good"]], n: (r.mana[t] / n).toFixed(1), l: t + 1})))}<p class="st-ax">turn</p>${stKey([["land", "from a land each turn"], ["good", "extra from ramp"]])}
      ${stHelp(ramp >= 8, ramp >= 8 ? `You have <b>${ramp} ramp cards</b>. That’s a good number.` : `You have <b>${stThe(ramp, "ramp card", "ramp cards")}</b>. About 10 is usual, and the cheap ones (1 or 2 mana) help the most.`)}`; }},
  {k: "cmd", name: "Commander", ask: "When can I play my commander?",
    not: () => "Cards that make it cheaper or put it into play for free aren’t counted. Nor is anybody removing it.", sim: true, off: f => !f.D.cmd.length,
    tile: (f, r) => { const by = stCmd(r), t = stHalf(by), c = Math.max(1, f.D.cmd[0].cmc); return {n: t || "10+", pre: "turn", t: "is when it usually arrives", ok: !!t && t <= c + 1, pic: stMini(by.slice(1, 9).map(v => ({v: 1, in: [[v, "good"]]})))}; },
    page: (f, r) => { const by = stCmd(r), c = f.D.cmd[0], cost = Math.max(1, c.cmc), t = stTurn("cmd", Math.min(SIM_T, cost)), h = stHalf(by), ok = !!h && h <= cost + 1, ramp = f.roles[0].cards.filter(x => x.cmc < cost).length;
      return `<div class="st-who">${stCard(c.card, "commander")}<p class="st-say">By turn ${t}, <b>${esc(stFirst(c.card))}</b>${f.D.cmd.length > 1 ? " or your other commander" : ""} is on the table in ${stOf(by[t])}.</p></div>
      ${stByTurn("cmd", t, by)}<p class="st-ax">turn: tap one</p>
      ${stHelp(ok, ok ? `It costs ${cost}, and ${h < cost ? "your ramp often gets it out early" : h === cost ? "usually arrives right on time" : "usually arrives a turn later"}.` : `It costs ${cost}, but usually takes ${h ? `until turn ${h}` : "more than 10 turns"}. ${ramp < 8 ? `You have ${stThe(ramp, "ramp card", "ramp cards")} that can speed it up; a few more would help.` : "More lands in the right colors would help."}`)}`; }},
  {k: "find", name: "Find a card", ask: "When do I get the cards I want?",
    not: () => "Cards that search your library for it aren’t counted. With a few of those you find it more often.", sim: true,
    tile: (f, r) => { const q = stFind(f, r), t = stTurn("find", q.role ? {ramp: 3, draw: 4, removal: 5, wipe: 7}[q.role.k] : 7); return q.idx.length ? {n: stN(q.can[t]), of: "of 100", t: `have ${esc(q.name)} by turn ${t}`, pic: stMini(q.can.slice(1, 9).map(v => ({v: 1, in: [[v, "good"]]})))} : {n: "?", t: q.role ? `no ${q.role.label.toLowerCase()} in your deck` : "pick any card", pic: stMini(Array(8).fill({v: 1}))}; },
    page: (f, r) => { const q = stFind(f, r), s = SM.find, t = stTurn("find", q.role ? {ramp: 3, draw: 4, removal: 5, wipe: 7}[q.role.k] : 7), cards = f.D.cards, opts = [...cards].sort((a, b) => a.card.name.localeCompare(b.card.name)).filter(c => !s.cards.includes(c.uid) || s.role);
      return `<div class="st-pick">${f.roles.map(x => `<button class="st-chip ${s.role === x.k ? "on" : ""}" data-strole="${x.k}" title="${esc(x.tip)}">${x.label}</button>`).join("")}<button class="st-chip ${s.role ? "" : "on"}" data-strole="">My pick</button></div>
      ${s.role ? "" : `<div class="st-cards mine">${q.idx.map(i => `<div class="st-c"><button data-stopen="${cards[i].uid}" title="${esc(cards[i].card.name)}"><img src="${esc(imgOf(cards[i].card))}" alt="${esc(cards[i].card.name)}"></button><button class="x" data-stun="${cards[i].uid}" title="Take away" aria-label="Take ${esc(cards[i].card.name)} away">×</button></div>`).join("")}${q.idx.length < 5 ? `<label class="st-c st-add"><span>+</span><select id="stAdd" aria-label="Pick a card"><option value="">Pick a card</option>${opts.map(c => `<option value="${c.uid}">${esc(stShort(c.card))}</option>`).join("")}</select></label>` : ""}</div>
        ${q.idx.length > 1 ? `<div class="st-pick two"><button class="st-chip ${q.any ? "" : "on"}" data-stany="0">All of them</button><button class="st-chip ${q.any ? "on" : ""}" data-stany="1">Any of them</button></div>` : ""}`}
      ${q.idx.length ? `<p class="st-say">By turn ${t} you can play <b>${esc(q.name)}</b> in ${stOf(q.can[t])}.</p>${stByTurn("find", t, q.can, q.seen)}<p class="st-ax">turn: tap one</p>${stKey([["good", "you can play it"], ["rest", "drawn, but you can’t pay for it yet"]])}
        <p class="st-note">${q.role ? `You have <b>${stThe(q.role.n, "card", "cards")}</b> for this.` : q.idx.length > 1 && !q.any ? "All of them together, so this is always rarer than one card." : "Every card you see counts, also those your other cards draw."}</p>`
        : q.role ? `<p class="st-say">There is no ${q.role.label.toLowerCase()} in your deck yet.</p>` : `<p class="st-say">Pick one card, or several that work together, and see how often you get them.</p>`}`; }},
  {k: "game", name: "Watch a game", ask: "What does a game look like?", sim: true, quick: true,
    tile: f => { const g = SM.game || (SM.game = simGame(f.D, 0, true)), l = g.log.flatMap(x => x.cast).slice(0, 4); return {n: "", t: "see how the app plays your deck", thumbs: l}; },
    page: f => { const g = SM.game || (SM.game = simGame(f.D, 0, true)), th = c => stCard(c, f.D.cmd.some(x => x.card === c) ? "commander" : (f.D.cards.find(x => x.card === c) || {}).uid);
      return `<p class="st-say">This is one of the ${stNum(stN0())} games. Every turn the app plays a land, then ramp, your commander, and the most expensive card it can pay for.</p>
      <div class="st-line"><span class="st-v">${g.mull ? `Took ${stThe(g.mull, "new hand", "new hands")} first` : "Kept its first hand"}</span><button class="pill-btn" data-stgame>Another game</button></div>
      <div class="st-turns">${g.log.slice(0, 8).map(x => `<div class="st-t"><span>${x.t}</span><div>${x.land ? th(x.land) : `<small class="no">no land</small>`}${x.cast.map(th).join("")}</div><small>${x.spent} of ${x.mana}<br>mana</small></div>`).join("")}</div>
      <div class="st-do info"><i>i</i><p><b>What this can tell you:</b> lands, colors, ramp and when you get your cards. Those don’t depend on the others.<br><b>What it can’t:</b> who wins. Nobody attacks or removes anything here, and most card texts are skipped. For that, use <b>Play</b>.</p></div>`; }}
];
/* More or fewer lands: three parts for each number, yours is marked. Fills in by itself (window.js stLands). */
function stLandsHTML(f, r, w){
  const Ls = stLandList(f.L); if (!w || !w.list.length) return `<div class="st-bars full lands wait">${Ls.map(n => `<div class="st-b ${n === f.L ? "mine" : ""}"><span class="n"></span><i style="height:100%"></i><span class="l">${n}</span></div>`).join("")}</div><p class="st-note">&nbsp;<br>&nbsp;</p>`;
  const sel = w.sel || f.L, at = n => w.list.find(x => x.L === n), x = at(sel) || at(f.L), best = w.best, mine = at(f.L), [nOk, nFew, nMany] = stCounts([["", x.ok], ["", x.few], ["", x.many]]), gain = best && at(best) && mine ? at(best).ok - mine.ok : 0;
  return `${stBars(Ls.map(n => { const y = at(n); return {v: 1, in: y ? [[y.ok, "good"], [y.few, "warn"], [y.many, "many"]] : [], n: y ? stCounts([["", y.ok], ["", y.few], ["", y.many]])[0] : "", l: n, c: `${n === sel ? "on" : ""} ${n === f.L ? "mine" : ""}`, d: `data-stland="${n}" aria-label="${n} lands"`}; }), "full lands")}
    <p class="st-note"><b>${sel} lands${sel === f.L ? " (yours)" : ""}:</b> ${nOk} enough mana, ${nFew} too little, ${nMany} too many lands.<br>${!best ? "…" : gain < .03 ? `<span class="ok">✓ Your number of lands is right for this deck.</span>` : `About <b>${best} lands</b> would work better: ${stN(gain)} more good games of 100.`}</p>`;
}
const stLandList = L => L >= 30 && L <= 44 ? [-6, -4, -2, 0, 2, 4, 6].map(x => L + x) : [...new Set([L, 32, 34, 36, 38, 40, 42])].sort((a, b) => a - b);
