"use strict";
/* The Simulate window: what usually happens when this deck is played, from 5,000 games the app plays by itself (engine.js). In plain words first, then the numbers.
   Opening odds are in the stats and playing by hand is on the Play table; this is what neither of them can tell. */
let SM = null, SM_RUN = 0; const SM_N = 5000;
const smPc = v => v > 0 && v < .01 ? "<1%" : Math.round(v * 100) + "%", smCard = (c, cls = "") => `<button class="sm-c ${cls}" data-smopen="${c.uid || ""}" title="${esc(c.card.name)}"><img src="${esc(imgOf(c.card))}" alt="${esc(c.card.name)}" loading="lazy"></button>`;
const smShort = c => c.name.split(" // ")[0];
function openSim(){
  const d = cur(); if (!d || !d.cards.some(c => c.zone === "deck")){ toast("Add cards to the deck first"); return; }
  if (!SM || SM.id !== d.id || SM.ver !== d.ver) SM = {id: d.id, ver: d.ver, r: null, p: 0, find: d.cards.filter(c => c.zone === "deck" && c.focus).slice(0, 4).map(c => c.uid), lands: null, landP: null, game: null};
  showScrim("#simScrim"); simDraw(); if (!SM.r) simStart();
}
async function simStart(){
  const s = SM, run = ++SM_RUN, d = cur(); s.r = null; s.p = 0; simDraw(); await sleep(60);
  const r = await simRun(d, SM_N, p => { if (run !== SM_RUN || $("#simScrim").hidden) return false; s.p = p; const b = $("#smBar"); if (b) b.style.transform = `scaleX(${p})`; });
  if (!r || s !== SM) return; s.r = r; s.game = simGame(r.D, 0, true); simDraw();
}
function closeSim(){ SM_RUN++; $("#simScrim").hidden = true; if (SM && !SM.r) SM = null; else if (SM && SM.landP != null){ SM.landP = null; } }
/* ---------- what stands out, in words ---------- */
function simTips(d, r){
  const n = r.games, L = r.D.lands.length, all = r.D.lib.length + r.D.cmd.length, tips = [], add = (k, t) => tips.push([k, t]), stuck = r.stuck / n, flood = r.flood / n;
  if (all < 98) add("info", `Your deck has <b>${all} of 100</b> cards so far, so this is how it plays <b>as it is now</b>.`);
  if (stuck > .3) add("bad", `In <b>${smPc(stuck)}</b> of games you have fewer than 4 lands on turn 5. ${L < 36 ? `You have ${L} lands; most decks have 35 to 38.` : "More cheap ways to find lands would help."}`);
  else if (flood > .3) add("bad", `In <b>${smPc(flood)}</b> of games you draw too many lands (9 or more by turn 7). You could swap a land or two for spells.`);
  else if (all >= 98) add("good", `Your lands come <b>steadily</b>: too few in ${smPc(stuck)} of games, too many in ${smPc(flood)}.`);
  const top = Object.entries(r.wrongBy).sort((a, b) => b[1] - a[1])[0], col = Object.keys(SIM_BIT).find(k => SIM_BIT[k] === +top[0]);
  if (r.wrong / n > .25 && deckCI(d).length > 1) add("bad", `In <b>${smPc(r.wrong / n)}</b> of games a card waits in the first 5 turns because its <b>color</b> is missing, most often <b>${COLOR_NAME[col].toLowerCase()}</b>.`); else if (deckCI(d).length > 1) add("good", "Your <b>colors</b> work: cards rarely wait for the right mana.");
  const cm = r.D.cmd[0]; if (cm){ const got = n - r.cmd[0], avg = r.cmd.reduce((a, x, t) => a + x * t, 0) / Math.max(1, got), by = r.cmd.slice(1, Math.max(1, cm.cmc) + 1).reduce((a, x) => a + x, 0) / n; add(avg <= cm.cmc + .6 ? "good" : "info", `<b>${esc(smShort(cm.card).split(",")[0])}</b> arrives on turn <b>${avg.toFixed(1)}</b> on average, and on time (turn ${Math.max(1, cm.cmc)}) in ${smPc(by)} of games.`); }
  const waste = 1 - r.spent.slice(2, 7).reduce((a, x) => a + x, 0) / Math.max(1, r.mana.slice(2, 7).reduce((a, x) => a + x, 0)); if (waste > .3) add("info", `About <b>${smPc(waste)}</b> of your mana on turns 3 to 7 isn’t used. More cheap cards, or more card draw, would fill that.`);
  if (r.hand[6] / n < 2) add("info", `Your hand is almost <b>empty</b> by turn 7 (${(r.hand[6] / n).toFixed(1)} cards). More card draw would keep you going.`);
  return tips.slice(0, 5);
}
/* ---------- the parts ---------- */
function simManaHTML(r){
  const n = r.games, T = 8, max = Math.max(1, ...r.mana.slice(0, T).map(x => x / n));
  return `<section class="viz sm-mana"><div class="viz-h"><span class="eyebrow">Mana, turn by turn</span><small>average</small></div><div class="sm-bars">${Array.from({length: T}, (_, t) => { const a = r.mana[t] / n, u = r.spent[t] / n; return `<div class="sm-col" title="Turn ${t + 1}: ${a.toFixed(1)} mana, ${u.toFixed(1)} of it used"><span class="cv-n">${a.toFixed(1)}</span><i style="height:${(a / max * 100).toFixed(1)}%"><b style="height:${(u / Math.max(.01, a) * 100).toFixed(1)}%"></b></i><span class="cv-l">${t + 1}</span></div>`; }).join("")}</div>
    <div class="sm-key"><span><i class="k1"></i>mana you have</span><span><i class="k2"></i>mana you use</span></div></section>`;
}
function simWhenHTML(r){
  const n = r.games, at = (a, t) => a.slice(1, t + 1).reduce((x, y) => x + y, 0) / n, row = (l, a, tip) => `<tr title="${tip}"><td>${l}</td>${[2, 4, 6, 8].map(t => { const v = at(a, t); return `<td><span class="sm-dot" style="--v:${v.toFixed(3)}">${smPc(v)}</span></td>`; }).join("")}</tr>`;
  const roles = ROLES.filter(x => r.D.spells.some(c => c.roles.includes(x.k)));
  return `<section class="viz"><div class="viz-h"><span class="eyebrow">Ready when you need it</span><small>drawn, and you can pay for it</small></div><table class="sm-t"><thead><tr><th></th>${[2, 4, 6, 8].map(t => `<th>Turn ${t}</th>`).join("")}</tr></thead><tbody>${r.D.cmd.length ? row("Commander", r.cmd, "Chance that your commander has been cast by then") : ""}${roles.map(x => row(x.label, r.ready[x.k], esc(x.tip))).join("")}</tbody></table></section>`;
}
function simFindHTML(d, r){
  const cards = r.D.cards, idx = SM.find.map(u => cards.findIndex(c => c.uid === u)).filter(i => i >= 0), p = idx.length ? simSeen(r, idx) : null;
  const opts = [...cards].sort((a, b) => a.card.name.localeCompare(b.card.name)).filter(c => !SM.find.includes(c.uid));
  return `<section class="viz sm-find"><div class="viz-h"><span class="eyebrow">When do I draw…</span><small>${idx.length > 1 ? "all of them together" : "pick any card"}</small></div><div class="sm-picks">${idx.map(i => `<span class="sm-pick">${smCard(cards[i])}<button data-smun="${cards[i].uid}" title="Take away" aria-label="Take ${esc(cards[i].card.name)} away">×</button></span>`).join("")}${idx.length < 4 ? `<label class="sm-addc"><span>+</span><select id="smAdd" aria-label="Pick a card"><option value="">${idx.length ? "and…" : "Pick a card"}</option>${opts.map(c => `<option value="${c.uid}">${esc(smShort(c.card))}</option>`).join("")}</select></label>` : ""}</div>
    ${p ? `<div class="op-drops">${[1, 3, 5, 7, 10].map(t => `<span class="op-d"><small>Turn ${t}</small><b>${smPc(p[t])}</b></span>`).join("")}</div><div class="op-drops-l">chance to have drawn ${idx.length > 1 ? "all of them" : "it"} by then</div>` : `<p class="sm-note">Pick one card, or several that work together, to see how often you have them, and when.</p>`}</section>`;
}
function simCardsHTML(r){
  const ok = r.D.cards.filter(c => !c.land && r.got[c.i] >= 25).map(c => ({c, cast: r.cast[c.i] / r.got[c.i], wait: r.wait[c.i] / r.got[c.i]})); if (ok.length < 6) return "";
  const list = (l, f) => `<div class="sm-cards">${l.map(x => `<div>${smCard(x.c)}<small>${f(x)}</small></div>`).join("")}</div>`, slow = [...ok].sort((a, b) => b.wait - a.wait).slice(0, 5), fast = [...ok].sort((a, b) => a.wait - b.wait).slice(0, 5);
  return `<section class="viz"><div class="viz-h"><span class="eyebrow">Cards that wait in your hand</span><small>turns in hand</small></div>${list(slow, x => `${x.wait.toFixed(1)} turns`)}</section>
    <section class="viz"><div class="viz-h"><span class="eyebrow">Cards you cast right away</span><small>turns in hand</small></div>${list(fast, x => x.wait < .5 ? "at once" : x.wait < 1.05 ? "1 turn" : `${x.wait.toFixed(1)} turns`)}</section>`;
}
/* Other land counts, only when asked: it plays thousands more. The curve through the results takes the chance out of them. */
function simLandsHTML(r){
  const s = SM.lands, L = r.D.lands.length; let body;
  if (s){
    const max = Math.max(...s.list.map(x => x.fit)), min = Math.min(...s.list.map(x => x.fit)), best = s.best;
    body = `<div class="sm-bars lands">${s.list.map(x => `<div class="sm-col${x.L === L ? " now" : ""}${x.L === best ? " best" : ""}" title="${x.L} lands: too few in ${smPc(x.stuck)}, too many in ${smPc(x.flood)} of games"><span class="cv-n">${x.L === best ? "best" : x.L === L ? "now" : ""}</span><i style="height:${(25 + 75 * (x.fit - min) / Math.max(.01, max - min)).toFixed(1)}%"></i><span class="cv-l">${x.L}</span></div>`).join("")}</div>
      <p class="sm-note">${Math.abs(best - L) <= 1 ? `Your <b>${L} lands</b> are right for this deck.` : best > L ? `This deck uses the most mana with about <b>${best} lands</b>: ${best - L} more than now.` : `This deck uses the most mana with about <b>${best} lands</b>: ${L - best} fewer than now.`} With ${L}, you have too few in ${smPc(r.stuck / r.games)} of games and too many in ${smPc(r.flood / r.games)}.</p>`;
  } else body = SM.landP != null ? `<div class="sm-prog"><i id="smLandBar"></i></div><p class="sm-note">Playing with more and fewer lands…</p>` : `<p class="sm-note">Plays the deck again with more and with fewer lands, and shows which number works best.</p><button class="pill-btn" id="smLands">Find the best number of lands</button>`;
  return `<section class="viz sm-lands"><div class="viz-h"><span class="eyebrow">How many lands?</span><small>you have ${L}</small></div>${body}</section>`;
}
async function simLands(){
  const s = SM, run = SM_RUN, d = cur(), L = s.r.D.lands.length, want = [...new Set([L, ...(L >= 30 ? [-6, -4, -2, 2, 4, 6].map(x => L + x) : [30, 32, 34, 36, 38, 40, 42])])].sort((a, b) => a - b); s.landP = 0; simPart(".sm-lands", simLandsHTML(s.r)); const list = [];
  for (const [i, n] of want.entries()){
    const x = await simRun(d, 1500, p => { if (run !== SM_RUN || $("#simScrim").hidden) return false; const b = $("#smLandBar"); if (b) b.style.transform = `scaleX(${(i + p) / want.length})`; }, n - L); if (!x) return;
    list.push({L: n, used: x.spent.slice(0, 8).reduce((a, y) => a + y, 0) / x.games, stuck: x.stuck / x.games, flood: x.flood / x.games});
  }
  // least squares parabola
  const use = list.filter(x => x.L >= 26), m = use.reduce((a, x) => a + x.L, 0) / use.length, S = k => use.reduce((a, x) => a + (x.L - m) ** k, 0), Y = k => use.reduce((a, x) => a + x.used * (x.L - m) ** k, 0), A = [[S(4), S(3), S(2), Y(2)], [S(3), S(2), S(1), Y(1)], [S(2), S(1), S(0), Y(0)]];
  for (let i = 0; i < 3; i++){ const p = A[i][i] || 1e-9; for (let j = i; j < 4; j++) A[i][j] /= p; for (let k = 0; k < 3; k++) if (k !== i){ const q = A[k][i]; for (let j = i; j < 4; j++) A[k][j] -= q * A[i][j]; } }
  const [a, b, c] = A.map(x => x[3]), f = x => a * (x - m) ** 2 + b * (x - m) + c, ls = use.map(x => x.L); list.forEach(x => { x.fit = x.L >= 26 ? f(x.L) : x.used; });
  let best = ls[0]; for (let x = ls[0]; x <= ls[ls.length - 1]; x++) if (f(x) > f(best)) best = x; if (!list.some(x => x.L === best)) list.push({L: best, fit: f(best), stuck: NaN, flood: NaN}), list.sort((x, y) => x.L - y.L);
  list.forEach((x, i) => { if (x.stuck !== x.stuck){ const p = list[i - 1] || list[i + 1], q = list[i + 1] || p; x.stuck = (p.stuck + q.stuck) / 2; x.flood = (p.flood + q.flood) / 2; } });
  s.lands = {list, best}; s.landP = null; if (s === SM) simPart(".sm-lands", simLandsHTML(s.r));
}
function simGameHTML(){
  const g = SM.game, th = c => { const u = cur().cards.find(k => k.card.id === c.id && k.zone === "deck"); return smCard({card: c, uid: u ? u.uid : ""}); };
  return `<section class="viz sm-game"><div class="viz-h"><span class="eyebrow">One game</span><small>${g.mull ? `after ${g.mull} mulligan${g.mull > 1 ? "s" : ""}` : "turn by turn"}</small><button class="pill-btn" id="smAgain">Another game</button></div>
    <div class="sm-turns">${g.log.slice(0, 8).map(x => `<div class="sm-turn"><span class="sm-tn">${x.t}</span><div class="sm-played">${x.land ? th(x.land) : `<span class="sm-miss">no land</span>`}${x.cast.map(th).join("")}</div><small>${x.spent} of ${x.mana} mana<br>${x.power ? `${x.power} power` : ""}</small></div>`).join("")}</div></section>`;
}
function simDraw(){
  const d = cur(), r = SM.r, m = $("#simModal"), y = m.querySelector(".modal-body")?.scrollTop || 0; let body;
  if (!r) body = `<div class="sm-wait"><p>Playing ${SM_N.toLocaleString()} games with ${esc(displayName(d))}…</p><div class="sm-prog"><i id="smBar"></i></div></div>`;
  else {
    const n = r.games, cm = r.D.cmd[0], got = n - r.cmd[0], hit = n - r.hit[0], hitAvg = r.hit.reduce((a, x, t) => a + x * t, 0) / Math.max(1, hit), big = (v, l, cls = "", tip = "") => `<div title="${tip}"><b class="${cls}">${v}</b><span>${l}</span></div>`;
    body = `<ul class="sm-tips">${simTips(d, r).map(([k, t]) => `<li class="${k}"><i>${k === "good" ? "✓" : k === "bad" ? "!" : "i"}</i><span>${t}</span></li>`).join("")}</ul>
      <div class="sm-big">${cm ? big(got > n * .5 ? (r.cmd.reduce((a, x, t) => a + x * t, 0) / got).toFixed(1) : "10+", "turn your commander arrives") : ""}${big(smPc(r.keep / n), "good first hands", r.keep / n >= .75 ? "good" : "bad", "2 to 4 lands in the first 7 cards")}${big((r.mana[4] / n).toFixed(1), "mana on turn 5")}${big(smPc(r.drop[3] / n), "4 lands by turn 4", r.drop[3] / n >= .6 ? "good" : "bad")}${big(hit > n * .5 ? hitAvg.toFixed(1) : "10+", "turn for 40 damage", "", "If nobody blocks or removes anything: your creatures attack every turn, only their printed power counts")}${big((r.hand[6] / n).toFixed(1), "cards in hand on turn 7")}</div>
      <div class="sm-cols">${simManaHTML(r)}${simWhenHTML(r)}${simFindHTML(d, r)}${simLandsHTML(r)}${simCardsHTML(r)}${simGameHTML()}</div>`;
  }
  m.innerHTML = `<div class="modal-head sm-head"><h2>Simulate ${infoBtn("sim")}</h2><small class="sm-sub">${r ? `${r.games.toLocaleString()} games played by the app` : ""}</small>${r ? `<button class="btn sm" id="smRun">Play again</button>` : ""}<button class="icon-btn" data-close title="Close" aria-label="Close">${I.close}</button></div><div class="modal-body">${body}</div>`; m.querySelector(".modal-body").scrollTop = y;
}
function simPart(sel, html){ const e = $(`#simModal ${sel}`); if (e) e.outerHTML = html; }
$("#simModal").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return; if (b.hasAttribute("data-close")){ closeSim(); return; }
  if (b.id === "smRun"){ SM.lands = null; simStart(); } else if (b.id === "smLands") simLands(); else if (b.id === "smAgain"){ SM.game = simGame(SM.r.D, 0, true); simPart(".sm-game", simGameHTML()); }
  else if (b.dataset.smun){ SM.find = SM.find.filter(u => u !== b.dataset.smun); simPart(".sm-find", simFindHTML(cur(), SM.r)); }
  else if (b.dataset.smopen){ closeSim(); openDetail({kind: "item", uid: b.dataset.smopen}, null); }
});
$("#simModal").addEventListener("change", e => { if (e.target.id === "smAdd" && e.target.value){ SM.find.push(e.target.value); simPart(".sm-find", simFindHTML(cur(), SM.r)); } });
document.addEventListener("click", e => { if (e.target.closest("[data-sim]")) openSim(); });
