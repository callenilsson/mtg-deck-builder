"use strict";
/* Play: against another deck, on the same table. You play both sides. Without an opponent (PL.o = null) nothing here does anything.
   One battlefield for both (PL.z.bf): the line between them is y = 0, your half below it, theirs above it (mirrored). Whose side a card is on is simply where it lies (plHalf).
   Everything else is per player: hand, library, graveyard, exile, command zone, life, tokens. PL holds those of the player shown at the bottom (PL.p: 0 = your deck, 1 = the opponent),
   PL.o those of the other one; plSwap trades them. k.p = the owner: a card always goes to its owner's piles. PL.who: whose turn; PL.first: who started; PL.view: "me" | "both" | "op". */
const PL_OWN = ["lib", "hand", "gy", "ex", "cz"], PL_SIDE = ["d", "made", "xt", "tok", "life", "mull", "kept"];
let plSeatFx = false;     // the other player's hand is just coming up: one goes down, the other rises
const plSide = p => PL.o && p !== PL.p ? PL.o : PL;
const plHalf = k => PL.o && plXY(k).y < 0 ? 1 : 0;
const plHome = (k, zone) => zone === "bf" ? PL.z.bf : (PL.o && (k.p || 0) !== PL.p ? PL.o : PL).z[zone];
const plShort = d => d && d.commander ? String(d.commander.name).split(/,| \/\/ /)[0] : displayName(d || {});
/* What a player is called: the commander, or the deck's name when both have the same one. */
function plWho(p){
  const a = plSide(p).d, b = PL.o && plSide(1 - p).d, n = plShort(a); if (!b || n !== plShort(b)) return n;
  const x = displayName(a); return x === displayName(b) ? `${n}${p ? " 2" : ""}` : x;
}
const plWhose = p => `${plWho(p)}${/s$/i.test(plWho(p)) ? "’" : "’s"}`;
function plSwap(g = PL){
  const o = g.o, a = {z: {}}; if (!o) return;
  for (const f of PL_SIDE){ a[f] = g[f]; g[f] = o[f]; } for (const z of PL_OWN){ a.z[z] = g.z[z]; g.z[z] = o.z[z]; } g.o = a; g.p = 1 - g.p; if (g === PL) plSeatFx = true;
}
/* ---------------- Choosing the opponent ---------------- */
const plFoes = () => liveDecks().filter(d => d.commander && d.cards.some(c => c.zone === "deck"));
/* A deck sits down on the other side (or leaves, id = ""). Your own cards stay exactly where they are; one step to undo. */
function plFoe(id){
  const d = id && S.decks[id]; plPanelClose(); if (id ? !d : !PL.o) return; plTokClose(); plSelect(0); plDieSelect(0); plPickEnd(); plHideSnack();
  plAct(() => {
    if (PL.p) plSwap();
    if (PL.o){ for (const k of [...PL.cards.values()].filter(k => k.p)){ if (PL.z.bf.includes(k.id)) plLetGo(k.id); plTake(k.id); PL.cards.delete(k.id); } PL.dice = PL.dice.filter(x => x.on ? PL.cards.has(x.on) : x.y >= 0); PL.o = null; }
    if (d){ PL.o = {d, made: null, xt: null, tok: null, z: {}}; plFresh(PL.o, 1); if (PL.who) PL.who = 0; PL.first = 0; PL.view = "both"; } else { PL.z.bf.forEach(i => { const k = plC(i); if (k.y < 0) Object.assign(k, plFreeSpot(k)); }); PL.who = PL.first = 0; }
  });
  plViewFit(); if (d) plBanner(`${esc(plWho(0))} <em>vs</em> ${esc(plWho(1))}`);
}
/* A player's cards shuffled up again with seven in the hand; from the deck as it is now when it changed. */
function plFresh(q, p){
  const d = S.decks[q.d.id], had = [...PL.cards.values()].filter(k => (k.p || 0) === p && !k.tok), z = {lib: [], hand: [], gy: [], ex: [], cz: []};
  if (d && !d.deleted && d.commander && (!had.length || plDeckMoved(d, had))){ had.forEach(k => PL.cards.delete(k.id)); q.d = d; q.made = null; plCardsOf(d, z, p); }
  else for (const k of had){ Object.assign(k, {tap: false, down: false, alt: false, on: 0, cast: 0}); (k.cmd ? z.cz : z.lib).push(k.id); }
  plMix(z.lib); z.hand = z.lib.splice(0, 7); Object.assign(q.z, z); Object.assign(q, {life: 40, mull: 0, kept: false});
}
/* ---------------- Turns ---------------- */
function plPassTurn(){
  const to = 1 - PL.who, turn = PL.turn + (to === PL.first ? 1 : 0); plSelect(0); plDieSelect(0); plPickEnd(); plHideSnack(); plLibToolsHide(); plPanelClose();
  plAct(() => {
    plSide(PL.who).kept = true; PL.who = to; PL.turn = turn; if (PL.p !== to) plSwap(); if (PL.view !== "both") PL.view = to ? "op" : "me";
    for (const id of PL.z.bf){ const k = plC(id); if (plHalf(k) === to) k.tap = false; }
    const top = PL.z.lib[0]; if (top){ plMoveTo([top], "hand"); PLAT.set(top, "lib"); }
  }, null, {deal: 1});
  plViewFit(); plBanner(`${esc(plWhose(to))} turn`, `Turn ${turn}`); plFoeTokens();
}
/* The second player has already drawn for the turn when the opening hand comes up: a new hand keeps that extra card. */
const plHandSize = () => PL.o && PL.who === PL.p && PL.p !== PL.first && PL.turn === 1 ? 8 : 7;
function plFoeTokens(){ const g = PL; if (!PL.made) setTimeout(() => { if (PL === g && !g.closing && !g.made) plTokensFind().catch(() => {}); }, 900); }
/* ---------------- What you look at ---------------- */
function plSeatClose(){ plTokClose(); plSelect(0); plDieSelect(0); plPickEnd(); plHideSnack(); plLibToolsHide(); plPanelClose(); PL.key = null; }
function plViewFit(){ plCamFit(); plCamDraw(true, true); }
/* Mine, Both or Theirs: the hand and piles belong to that player; with both in view to the one whose turn it is. */
function plViewTo(v){
  if (!PL.o) return; plSeatClose(); PL.view = v; if (PL.p !== (v === "both" ? PL.who : v === "op" ? 1 : 0)) plSwap(); plDraw(); plViewFit(); plFoeTokens();
}
/* A tap on a player: that hand and those piles. */
function plSeatTo(p){ if (!PL.o) return; if (PL.p === p && PL.view === "both") return; if (PL.view !== "both"){ plViewTo(p ? "op" : "me"); return; } plSeatClose(); plSwap(); plDraw(); plFoeTokens(); }
/* The rows cards are put down in: the first one starts a little away from the line, so what is attached to a card fits there too. */
function plRows(){ const H = PG.bf.h, bh = PG.bw1 * 88 / 63, rows = Math.max(1, Math.floor((H - 8) / (bh * 1.06))); return {rows, sy: Math.min(H / rows, bh * 1.12), y0: bh * .2, flat: PG.mode === "land"}; }          // flat: a phone held sideways has room for one row a side, lands at its left
/* The camera for a view: the line in the middle for both, else at the edge of the one you see. Everything on that side fits. */
function plVsCam(v){
  const g = PG, h = g.bw1 * 88 / 63 / g.bf.h / 2, w = g.bw1 / g.bf.w / 2, r = plRows(), far = [0, 0]; let wide = .5;
  const add = (x, y, dx, dy) => { const s = y < 0 ? 1 : 0; if (v !== "both" && s !== (v === "op" ? 1 : 0)) return; far[s] = Math.max(far[s], Math.abs(y) + dy); wide = Math.max(wide, Math.abs(x - .5) + dx + .01); };
  for (const id of PL.z.bf){ const k = plC(id), p = plXY(k); add(p.x, p.y, k.tap ? w * 1.1 : w, k.tap ? h * .56 : h); } for (const d of PL.dice) if (!d.on) add(d.x, d.y, w * .5, h * .4);
  if (v === "both"){ const m = Math.max(far[0], far[1], (r.y0 + (r.flat ? 1 : 2) * r.sy) / g.bf.h) + .02, z = Math.min(1, .5 / m, .5 / Math.min(wide, .5 / PL_ZMIN)); return {z, u: .5 - .5 / z, v: -.5 / z}; }
  const edge = 15 * plUiz() / g.bf.h, m = Math.max(1 - edge, far[v === "op" ? 1 : 0] + .02) + edge, z = Math.min(1, 1 / m, .5 / wide); return {z, u: .5 - .5 / z, v: v === "op" ? edge - 1 / z : -edge};
}
/* ---------------- On screen ---------------- */
/* The line, both halves and the shade over the one whose turn it isn't. */
function plVsLine(still){
  if (!PL.o) return; const f = PG.bf, top = f.y - 3, end = f.y + f.h + 3, y = plClamp(top, PG.vf.y, end), w = f.x + f.w + (PG.mode === "land" ? 2 : f.x), root = $("#plStage"); root.classList.toggle("cam-still", !!still);
  const put = (el, a, b) => Object.assign(el.style, {left: "0px", width: w + "px", top: a + "px", height: Math.max(0, b - a) + "px"}), [op, me] = root.querySelectorAll(".pl-half");
  put(op, top, y); put(me, y, end); const line = $("#play .pl-divide"); line.style.top = y + "px"; line.style.width = w + "px"; line.classList.toggle("off", y <= top || y >= end);
  const dim = $("#play .pl-dim"); PL.who ? put(dim, y, end) : put(dim, top, y);
}
function plVsMarks(){
  const root = $("#play"); if (!PL.o){ delete root.dataset.who; return; } root.dataset.who = PL.who; root.dataset.seat = PL.p;
  const side = p => { const q = plSide(p), c = q.d.commander, art = c && (sfPic(c.art) || imgOf(c)), on = PL.who === p, n = q.z.hand.length;
    return `<div class="sc p${p}${on ? " on" : ""}${PL.p === p ? " seat" : ""}"><button class="sc-name" data-pa="seat:${p}" title="Show ${esc(plWhose(p))} hand and piles">${art ? `<img src="${esc(art)}" alt="" draggable="false" onerror="this.remove()">` : ""}<b>${esc(plWho(p))}</b><small><span class="sc-hand" title="${n} in hand">${PL_ICO.hand}${n}</span>${on ? `<em>Turn ${PL.turn}</em>` : ""}</small></button>
      <span class="sc-life${q.life <= 5 ? " low" : ""}"><button data-pa="vlife:${p}:-1" aria-label="${esc(plWho(p))}: lose 1 life">−</button><button class="sc-n" data-pa="vnum:${p}" title="Bigger steps" aria-label="${esc(plWho(p))}: life">${PL_ICO.heart}<b>${q.life}</b></button><button data-pa="vlife:${p}:1" aria-label="${esc(plWho(p))}: gain 1 life">+</button></span></div>`; };
  const h = side(0) + side(1), s = $("#plScore"); if (s._h !== h){ const up = [...s.querySelectorAll(".pg-delta")].map(e => [e, e.parentNode.classList.contains("p1") ? 1 : 0]); s._h = h; s.innerHTML = h; up.forEach(([e, p]) => s.children[p].appendChild(e)); }
  const tag = $("#play .pl-divide b"), t = `${plWhose(PL.who)} turn`; if (tag.textContent !== t) tag.textContent = t;
  document.querySelectorAll("#play .pg-view button").forEach(b => { const on = b.dataset.pa === "view:" + PL.view; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
}
/* The opponent came or went (also through undo, or a game that comes back): other places on the screen. */
function plVsSync(){ if (!PG || $("#play").classList.contains("vs") === !!PL.o) return; plMeasure(); plCamFit(); plMeasure(); }
const plScoreAt = p => { const r = $(`#plScore .p${p} .sc-name`)?.getBoundingClientRect(); return r ? {x: r.left + r.width / 2 - PG.ox, y: r.top + r.height / 2 - PG.oy} : {x: PG.W / 2, y: 0}; };
function plVsLife(p, n){ plAct(() => { plSide(p).life += n; }, "life" + p); plLifeFx(n, $(`#plScore .p${p}`)); }
/* The decks to play against: yours first, then everyone else's. */
function plFoeHTML(){
  const l = plFoes().filter(plMatchDeck), who = new Map(); for (const d of l){ const o = isMine(d) ? {id: "me", name: "Your decks"} : d.owner || {id: "lib", name: (libOwner() || {}).displayName || "Library owner"}; if (!who.has(o.id)) who.set(o.id, {name: o.name || "Someone", decks: []}); who.get(o.id).decks.push(d); }
  const foe = PL.o && plSide(1).d.id, tile = d => { const c = d.commander, art = sfPic(c.art) || imgOf(c); return `<button class="fo${d.id === foe ? " on" : ""}" data-pa="foe:${d.id}" title="${esc(displayName(d))}"><span class="fo-art">${art ? `<img src="${esc(art)}" alt="" loading="lazy" onerror="this.remove()">` : ""}</span><b>${esc(displayName(d))}</b><small>${esc(plShort(d))}</small></button>`; };
  return [...who].sort((a, b) => (b[0] === "me") - (a[0] === "me") || a[1].name.localeCompare(b[1].name)).map(([, p]) => `<h3>${esc(p.name)}</h3><div class="fo-grid">${p.decks.map(tile).join("")}</div>`).join("") || `<p class="pp-empty">${PP.q ? "No deck matches." : "No other decks yet."}</p>`;
}
const plMatchDeck = d => { const q = PP.q.trim().toLowerCase(); return !q || `${displayName(d)} ${d.commander.name} ${(d.owner || {}).name || ""}`.toLowerCase().includes(q); };
