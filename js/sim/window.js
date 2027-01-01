"use strict";
/* The Stats window: what the deck is made of and how it plays, in one place. On the left (on phones: first) a tile for every question with its answer, on the right its page.
   It opens at once; the app plays the games meanwhile and the numbers settle while you look. The questions themselves are in pages.js. */
let SM = null, SM_RUN = 0; const ST_N = 5000, ST_MAX = 200000;
const stN0 = () => +UI.simN >= 1 ? Math.min(ST_MAX, Math.round(+UI.simN)) : ST_N, stNum = n => n.toLocaleString("en-US"), stOpen = () => !$("#statsScrim").hidden, stWide = () => $("#statsModal").classList.contains("two");
function openStats(q){
  const d = cur(); if (!d || !d.cards.some(c => c.zone === "deck")){ toast("Add cards to the deck first"); return; }
  if (!SM || SM.id !== d.id) SM = {id: d.id, page: null, turn: {}, open: null, find: null};
  if (!SM.find){ const foc = d.cards.filter(c => c.zone === "deck" && c.focus).slice(0, 5).map(c => c.uid); SM.find = {role: foc.length ? "" : "ramp", cards: foc, any: false}; }
  SM.page = typeof q === "string" ? q : null; showScrim("#statsScrim"); stFresh(); stDraw(true);
}
/* The deck changed (also while the window is open behind a card), or it was never played: count and play again. */
function stFresh(){
  const d = cur(); if (!SM || !d || SM.id !== d.id || !stOpen()) return; if (SM.ver === d.ver && SM.f && (SM.r || SM.busy)) return;
  if (!d.cards.some(c => c.zone === "deck")){ closeStats(); return; }
  SM.ver = d.ver; SM.f = stFacts(d); SM.hand = SM.game = SM.lands = SM.r = null; SM.find.cards = SM.find.cards.filter(u => SM.f.D.cards.some(c => c.uid === u)); stPlay();
}
async function stPlay(){
  const s = SM, run = ++SM_RUN, d = cur(); let last = 0; s.busy = true; s.p = 0; s.lands = null; if (!s.r) s.live = {D: s.f.D, games: 0, zero: true}; stBar();
  await sleep(s.r ? 0 : 260);          // (first let the window come in smoothly)
  if (run !== SM_RUN) return;
  const r = await simRun(d, stN0(), (p, so) => { if (run !== SM_RUN || !stOpen()) return false; s.p = p; s.live = so; const t = performance.now(); if (p < 1 && t - last > 130){ last = t; stBar(); stDraw(); } });
  if (run !== SM_RUN || s !== SM) return; s.busy = false; if (!r) return; s.r = r; s.live = null; stBar(); stDraw(); stLands();
}
/* More and fewer lands, only while that page is open. The curve through the results takes the chance out of them. */
async function stLands(){
  const s = SM, run = SM_RUN; if (!s || !s.r || s.lands || s.page !== "mana" || !stOpen()) return;
  const L = s.f.L, d = cur(), list = [], w = s.lands = {list, sel: L, best: 0};
  for (const n of stLandList(L).sort((a, b) => Math.abs(a - L) - Math.abs(b - L))){
    const x = n === L && s.r.games >= 2000 ? s.r : await simRun(d, 3000, () => run === SM_RUN && stOpen(), n - L); if (!x || run !== SM_RUN){ if (s.lands === w) s.lands = null; return; }
    list.push({L: n, few: x.stuck / x.games, many: x.flood / x.games, ok: 1 - (x.stuck + x.flood) / x.games}); stDraw();
  }
  const fit = stParabola(list.map(x => [x.L, x.ok])), me = list.find(x => x.L === L); if (fit) for (const x of list){ const was = 1 - x.ok || 1, ok = Math.max(0, Math.min(1, x === me ? x.ok : fit(x.L) + me.ok - fit(L))); x.few *= (1 - ok) / was; x.many *= (1 - ok) / was; x.ok = ok; }
  const top = Math.max(...list.map(x => x.ok)); w.best = [...list].sort((a, b) => Math.abs(a.L - L) - Math.abs(b.L - L)).find(x => x.ok >= top - .01).L; stDraw();
}
function stParabola(pts){      // least squares
  const m = pts.reduce((a, p) => a + p[0], 0) / pts.length, S = k => pts.reduce((a, p) => a + (p[0] - m) ** k, 0), Y = k => pts.reduce((a, p) => a + p[1] * (p[0] - m) ** k, 0), A = [[S(4), S(3), S(2), Y(2)], [S(3), S(2), S(1), Y(1)], [S(2), S(1), S(0), Y(0)]]; if (pts.length < 4) return null;
  for (let i = 0; i < 3; i++){ const p = A[i][i]; if (Math.abs(p) < 1e-9) return null; for (let j = i; j < 4; j++) A[i][j] /= p; for (let k = 0; k < 3; k++) if (k !== i){ const q = A[k][i]; for (let j = i; j < 4; j++) A[k][j] -= q * A[i][j]; } }
  const [a, b, c] = A.map(x => x[3]); return a < 0 ? x => a * (x - m) ** 2 + b * (x - m) + c : null;
}
function closeStats(){ SM_RUN++; $("#statsScrim").hidden = true; hideInfo(); if (SM){ SM.busy = false; SM.live = null; } }

/* ---------- drawing ---------- */
/* Changes what is there to what it should be, piece by piece: bars and dots glide to their new size and pictures never blink. */
function stMorph(a, b){
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName){ a.replaceWith(b); return; }
  if (a.nodeType === 3){ if (a.data !== b.data) a.data = b.data; return; }
  if (a.nodeName === "SELECT"){ if (a.innerHTML !== b.innerHTML) a.replaceWith(b); return; }
  for (const x of [...a.attributes]) if (!b.hasAttribute(x.name)) a.removeAttribute(x.name); for (const x of b.attributes) if (a.getAttribute(x.name) !== x.value) a.setAttribute(x.name, x.value);
  const A = [...a.childNodes], B = [...b.childNodes]; B.forEach((n, i) => A[i] ? stMorph(A[i], n) : a.appendChild(n)); A.slice(B.length).forEach(n => n.remove());
}
function stPut(el, html, fresh){ if (fresh || !el.firstChild){ el._html = html; el.innerHTML = html; return; } if (el._html === html) return; el._html = html; const t = document.createElement("div"); t.innerHTML = html; const A = [...el.childNodes], B = [...t.childNodes]; B.forEach((n, i) => A[i] ? stMorph(A[i], n) : el.appendChild(n)); A.slice(B.length).forEach(n => n.remove()); }
const stQs = () => ST_Q.filter(q => !(q.off && q.off(SM.f))), stRes = () => SM.r || (SM.live && SM.live.games ? SM.live : null);
function stTile(q){
  const r = stRes(), on = SM.page === q.k, t = q.sim && !q.quick && !r ? {n: "…", t: "&nbsp;", pic: stMini(Array(8).fill({v: 1}))} : q.tile(SM.f, r);
  return `<button class="st-tile ${on ? "on" : ""}" data-stq="${q.k}" aria-pressed="${on}" aria-label="${esc(q.ask)}"><span class="hd"><span>${q.name}</span>${t.ok === undefined ? "" : `<i class="${t.ok ? "ok" : "no"}" title="${t.ok ? "Good" : "Could be better"}">${t.ok ? "✓" : "!"}</i>`}</span>
    ${t.thumbs ? `<span class="thumbs">${t.thumbs.map(c => `<img src="${esc(imgOf(c))}" alt="">`).join("")}</span>` : `<span class="big">${t.pre ? `<small>${t.pre}</small>` : ""}<b>${t.n}</b>${t.of ? `<small>${t.of}</small>` : ""}</span>`}<span class="t">${t.t}</span>${t.pic || ""}</button>`;
}
function stDraw(fresh){
  if (!SM || !SM.f || !stOpen()) return; stFit(); const m = $("#statsModal"), qs = stQs(); if (!SM.page && stWide()) SM.page = qs[0].k; if (SM.page && !qs.some(q => q.k === SM.page)) SM.page = qs[0].k;
  const q = qs.find(x => x.k === SM.page), r = stRes(), f = SM.f, n = stN0(), had = r ? r.games : 0, off = Math.round(98 / Math.sqrt(Math.max(1, had))), long = SM.busy && n > 20000;
  m.classList.toggle("paged", !!q); $("#stBack").hidden = !q || stWide();
  stPut($("#stList"), `${f.all < 98 ? `<p class="st-early">Your deck has <b>${f.all} of 100</b> cards. This is how it plays right now.</p>` : ""}<h3 class="st-h">Stats<small>counted from your cards</small></h3><div class="st-tiles">${qs.filter(x => !x.sim).map(stTile).join("")}</div>
    <h3 class="st-h">Simulations<small>the app plays your deck</small></h3><form class="st-sim" id="stSim"><span class="in"><input id="stNum" inputmode="numeric" autocomplete="off" maxlength="9" value="${stNum(n)}" aria-label="How many games to simulate"><span>games</span></span><button class="btn on" type="submit">${long ? "Stop" : "Simulate"}</button>
      <p>${SM.busy ? `Playing game <b>${stNum(had)}</b> of ${stNum(n)}` : `<b>${stNum(had)}</b> ${had === 1 ? "game" : "games"} played: ${had < 100 ? "mostly luck" : off > 0 ? `give or take ${off} of 100` : "very exact"}`} ${infoBtn("sim")}</p></form><div class="st-tiles">${qs.filter(x => x.sim).map(stTile).join("")}</div>`, fresh);
  if (q){ const again = fresh || $("#stPage")._q !== q.k; $("#stPage")._q = q.k; stPut($("#stPage"), `<p class="st-kind">${q.sim ? `Simulation<span>${stNum(had)} ${had === 1 ? "game" : "games"}</span>` : "Stats<span>counted from your cards</span>"}</p><h3>${q.ask}</h3>${q.sim && !q.quick && !r ? `<p class="st-say">Playing the first games…</p>${stDots([])}` : q.page(f, r)}${q.not ? stRule(q.not(f)) : ""}`, again); if (again) $("#stRight").scrollTop = 0; }
}
function stBar(){ const b = $("#stBar"); if (b && SM){ b.style.transform = `scaleX(${SM.busy ? Math.max(.02, SM.p) : 1})`; b.classList.toggle("on", !!SM.busy); } }
/* Side by side when there is room for both, at every interface size. */
function stFit(){ const m = $("#statsModal"), w = m.clientWidth, two = w / ((+UI.uiz || 100) / 100) >= 760 && w >= 620; if (!w || two === m.classList.contains("two")) return false; m.classList.toggle("two", two); return true; }
new ResizeObserver(() => { if (stFit()) stDraw(); }).observe($("#statsModal"));
function stGo(k){ const was = SM.page; SM.page = k; if (!k){ stDraw(); return; } SM.open = null; stDraw(); stLands(); if (!was && !stWide() && !REDUCED.matches) $("#stPage").animate([{transform: "translateX(28px)", opacity: 0}, {transform: "none", opacity: 1}], {duration: 190, easing: "cubic-bezier(.2,.8,.2,1)"}); }

/* ---------- buttons ---------- */
$("#statsBtn").onclick = () => openStats();
$("#statsModal").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return; const x = b.dataset;
  if ("close" in x) closeStats(); else if (b.id === "stBack") stGo(null); else if (x.stq) stGo(x.stq);
  else if (x.stturn){ const [k, t] = x.stturn.split(":"); SM.turn[k] = +t; stDraw(); }
  else if (x.stland){ if (SM.lands){ SM.lands.sel = +x.stland; stDraw(); } }
  else if ("strole" in x){ SM.find.role = x.strole; delete SM.turn.find; stDraw(); }
  else if (x.stany){ SM.find.any = x.stany === "1"; stDraw(); }
  else if (x.stun){ SM.find.cards = SM.find.cards.filter(u => u !== x.stun); stDraw(); }
  else if (x.strow){ SM.open = SM.open === x.strow ? null : x.strow; stDraw(); }
  else if (x.stcost){ SM.cost = SM.cost === +x.stcost ? null : +x.stcost; stDraw(); } else if ("stall" in x){ SM.all = !SM.all; stDraw(); } else if ("sthand" in x){ SM.hand = null; stDraw(); } else if ("stgame" in x){ SM.game = null; stDraw(); }
  else if (x.stopen) openDetail(x.stopen === "commander" ? {kind: "commander"} : {kind: "item", uid: x.stopen}, null);
});
/* Simulate: as many games as you typed. A long one can be stopped: what was played so far stays. */
$("#statsModal").addEventListener("submit", e => {
  e.preventDefault(); const inp = $("#stNum"), n = Math.min(ST_MAX, parseInt(inp.value.replace(/\D+/g, ""), 10) || 0); inp.blur();
  if (SM.busy && stN0() > 20000){ SM_RUN++; SM.busy = false; if (SM.live && SM.live.games) SM.r = SM.live; SM.live = null; stBar(); stDraw(); stLands(); return; }
  if (n) UI.simN = n; saveUI(); inp.value = stNum(stN0()); SM.r = null; stPlay(); stDraw();
});
$("#statsModal").addEventListener("focusin", e => { if (e.target.id === "stNum") e.target.select(); });
$("#statsModal").addEventListener("change", e => { if (e.target.id === "stAdd" && e.target.value){ if (!SM.find.cards.includes(e.target.value)) SM.find.cards.push(e.target.value); stDraw(); } });
