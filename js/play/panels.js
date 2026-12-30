"use strict";
/* Play: the small buttons by a picked card, and the panels: what to do with a card, the library, looking through piles, tokens, life, more. */
let PP = null;            // the open panel: {kind, id, zone, sel: Set, q, n, ids}
const plBtn = (pa, ico, word, tip, cls = "") => `<button data-pa="${pa}" class="${cls}" title="${tip || word}">${ico}<small>${word}</small></button>`;
/* ---------------- Buttons by the picked card ---------------- */
function plToolsShow(){
  const id = plSel, t = $("#plTools"); if (!PL || !id || PP || PD && PD.moved || !PL.cards.has(id)) return;
  const k = plC(id), z = plZoneOf(id);
  const hung = z === "bf" && plHost(k);
  t.innerHTML = (z === "bf" ? plBtn("tap", PL_ICO.tap, k.tap ? "Untap" : "Tap", "Tap or untap (double tap the card)")
      + (hung ? plBtn("unlink", PL_ICO.unlink, "Detach", "Take it off the card it is attached to (or just pull it away)", "gold") + plBtn("link", PL_ICO.link, "Attach to", "Attach it to another card") : plBtn("diceon", PL_ICO.dice, "Die", "Put a die on it, for whatever you want to count") + plBtn("link", PL_ICO.link, "Attach", "Attach it to another card, so they move together (or drag it onto that card and hold still)"))
      + (k.card.back && !k.down ? plBtn("other", I.swap, "Transform", "Turn to its other side") : "")
      : plBtn("play", PL_ICO.play, "Play", "Put it on the table (or double tap, or drag it there)", "gold"))
    + (z === "bf" ? plBtn("pick", PL_ICO.pick, "Select", "Pick more cards, to tap or move them together (or Shift + click)") : "") + plBtn("look", PL_ICO.look, "Look", "Show the card big") + plBtn("menu", PL_ICO.dots, "More", "Everything you can do with it");
  plShow(t); plPlaceTools(true);
}
function plToolsHide(){ clearTimeout(plToolsT); const t = $("#plTools"); if (t) plHide(t, "scale(.95)", 90); }
/* Above the card, or below it when there is no room; never over the card itself. */
function plPlaceTools(anim){
  const t = $("#plTools"), el = PLE.get(plSel); if (t.hidden) return; if (!el || !el._t){ t.hidden = true; return; }
  const c = el._t, R = 88 / 63, w = c.s * PG.W0, side = c.r === 90, hh = (side ? w : w * R) / 2, n = plZoneOf(plSel) === "bf" && plHangs(plSel).length, over = n ? n * Math.min(.2, .9 / n) * PG.bh + (side ? (PG.bh - PG.bw * PL_TAP) / 2 : 0) : 0, r = t.getBoundingClientRect(), x = PG.ox + c.x, y = PG.oy + c.y, up = y - hh - over - r.height - 8, min = PG.oy + PG.bf.y - 2;
  t.style.left = plClamp(PG.ox + 6, x - r.width / 2, PG.ox + PG.W - r.width - 6) + "px"; t.style.top = (up >= min ? up : Math.min(y + hh + 8, PG.oy + PG.H - r.height - 4)) + "px";
  if (anim === true && !REDUCED.matches) t.animate([{opacity: 0, transform: "scale(.94)"}, {opacity: 1, transform: "none"}], {duration: 120, easing: "ease-out"});
}
/* ---------------- Panels ---------------- */
function plPanelOpen(o){
  plPeekOff(); plToolsHide(); plHideSnack(); plDieSelect(0); PP = {sel: new Set(), q: "", n: 1, ...o};
  if (PP.kind === "look") PP.ids = PL.z.lib.slice(0, PP.n);
  const p = $("#plPanel"), was = !p.hidden; plShow(p); { const s = $("#plShade"), new_ = s.hidden; plShow(s); if (new_ && PP.kind === "ask" && !REDUCED.matches) s.animate([{opacity: 0}, {opacity: 1}], {duration: 160}); } $("#plShade").classList.toggle("dim", PP.kind === "ask"); p.classList.remove("away"); plPanelDraw();
  if (!was && !REDUCED.matches) p.animate([{opacity: 0, transform: p.dataset.at === "sheet" ? "translateY(40px)" : p.dataset.at === "side" ? "translateX(40px)" : "translateY(8px) scale(.985)"}, {opacity: 1, transform: "none"}], {duration: 190, easing: EASE});
}
function plPanelClose(){ if (!PP) return; PP = null; { const p = $("#plPanel"); if (p.classList.contains("away")) p.hidden = true; else plHide(p, {sheet: "translateY(48px)", side: "translateX(48px)"}[p.dataset.at] || "translateY(6px) scale(.985)", 140); plHide($("#plShade"), "", 140); } if (document.activeElement) document.activeElement.blur(); }
const plPanelShow = on => { $("#plPanel").classList.toggle("away", !on); $("#plShade").hidden = !on || !PP; };
const plWideKinds = ["browse", "look", "search"];
function plPanelRefresh(){ if (PP && !$("#plPanel").hidden) plPanelDraw(true); }
const plHead = (t, sub = "", extra = "") => `<div class="pp-head"><h2>${t}</h2>${sub ? `<small>${sub}</small>` : ""}<span class="pl-gap"></span>${extra}<button class="icon-btn" data-pa="panelclose" title="Close" aria-label="Close">${I.close}</button></div>`;
const plStep = () => `<span class="pp-step"><button data-pa="n:-1" aria-label="Fewer cards" ${PP.n <= 1 ? "disabled" : ""}>−</button><b>${PP.n}</b><button data-pa="n:1" aria-label="More cards" ${PP.n >= PL.z.lib.length ? "disabled" : ""}>+</button></span>`;
function plPanelDraw(again){
  const p = $("#plPanel"), kind = PP.kind; if (PP.id && !PL.cards.has(PP.id)){ plPanelClose(); return; }
  const sc = p.querySelector(".pp-body"), top = again && sc ? sc.scrollTop : 0, a = again && document.activeElement, typing = a && a.tagName === "INPUT" && p.contains(a);
  const inputs = () => [...p.querySelectorAll("input")], was = typing ? inputs().map(i => i.value) : null, at = typing ? inputs().indexOf(a) : -1, caret = typing && a.type !== "number" ? [a.selectionStart, a.selectionEnd] : null;
  p.className = `pl-panel k-${kind}${plWideKinds.includes(kind) ? " big" : ""}`;
  p.dataset.at = kind === "ask" ? "ask" : PG.mode === "land" ? "side" : PG.mode === "port" ? "sheet" : plWideKinds.includes(kind) ? "mid" : "pop";
  p.innerHTML = PLP[kind](); p.setAttribute("aria-label", p.querySelector("h2")?.textContent || "");
  const b = p.querySelector(".pp-body"); if (b && top) b.scrollTop = top;
  if (typing){ inputs().forEach((i, j) => { if (was[j] != null) i.value = was[j]; }); const q = inputs()[at]; if (q){ q.focus(); if (caret) q.setSelectionRange(...caret); } }      // what you're typing stays
  plPlacePanel(); plScrollWays();
}
/* Lists that all fit don't need to scroll: then a finger can drag a card out in any direction, right away. */
function plScrollWays(){
  const b = $("#plPanel .pp-body"); if (b) b.style.touchAction = b.scrollHeight > b.clientHeight + 1 ? "" : "none";
  document.querySelectorAll("#plPanel .tk-row").forEach(r => { r._x = r.scrollWidth > r.clientWidth + 1; r.style.touchAction = r._x ? "pan-x" : "none"; });
}
/* Computers: menus open next to the card or pile they belong to; big panels in the middle. Phones: from the bottom (sideways: from the right). */
function plPlacePanel(){
  const p = $("#plPanel"); p.style.left = p.style.top = ""; if (!PP || p.dataset.at !== "pop") return;
  const r = p.getBoundingClientRect(), g = PG; let x = g.W / 2, y = g.H / 2, w = 0;
  const t = PP.id && PLE.get(PP.id) && PLE.get(PP.id)._t;
  if (t){ x = t.x; y = t.y; w = (t.r === 90 ? g.H0 : g.W0) * t.s / 2; } else if (PP.kind === "lib" || PP.kind === "tokens"){ const q = g.pile[PP.kind === "lib" ? "lib" : "tk"]; p.style.left = plClamp(8, g.ox + q.x - r.width / 2, innerWidth - r.width - 8) + "px"; p.style.top = Math.max(8, g.oy + (g.game ? g.game.y : q.y - g.pw * 44 / 63) - r.height - 8) + "px"; return; }
  else { const b = $(`#play [data-pa="${PP.kind}"]`), q = b && b.getBoundingClientRect(); if (q && q.width){ p.style.left = plClamp(8, q.left + q.width / 2 - r.width / 2, innerWidth - r.width - 8) + "px"; p.style.top = (q.bottom + 8 + r.height > innerHeight - 8 ? Math.max(8, q.top - 8 - r.height) : q.bottom + 8) + "px"; return; } }
  x += g.ox; y += g.oy; const right = x + w + 12 + r.width < innerWidth - 8;
  p.style.left = (right ? x + w + 12 : Math.max(8, x - w - 12 - r.width)) + "px"; p.style.top = plClamp(8, y - r.height / 2, innerHeight - r.height - 8) + "px";
}
const plTile = (k, extra = "") => `<button class="pb ${PP.sel.has(k.id) ? "on" : ""}" data-n="${PP.kind === "look" ? [...PP.sel].indexOf(k.id) + 1 : "✓"}" data-pick="${k.id}" title="${esc(plName(k))}"><span class="pb-n">${esc(plName(k))}</span>${plImg(k) ? `<img src="${esc(plImg(k))}" alt="${esc(plName(k))}" loading="lazy" draggable="false" onerror="this.remove()">` : ""}${extra}</button>`;
/* Where the picked cards can go (everything except where they are); before you pick: what to do with all of them. */
function plDestHTML(from){
  const n = PP.sel.size, look = PP.kind === "look", bt = (pa, t, tip = "") => `<button class="btn sm" data-pa="${pa}" ${tip ? `title="${tip}"` : ""}>${t}</button>`;
  const all = [["bf", "Table"], ["hand", "Hand"], ["top", "Top"], ["bottom", "Bottom"], ...(from === "lib" ? [] : [["mix", "Shuffle in"]]), ["gy", "Graveyard"], ["ex", "Exile"]].filter(([z]) => z !== from);
  if (n) return `<div class="pp-foot"><span class="pp-n">${n} picked</span>${all.map(([z, l]) => bt("to:" + z, l, z === "top" || z === "bottom" ? `${l} of the library${n > 1 ? ", in the order you picked them" : ""}` : "")).join("")}${n === 1 ? bt("lookpick", "Look") : ""}</div>`;
  const some = look ? PP.ids.length : PP.kind === "browse" && PL.z[from].length;
  return `<div class="pp-foot"><span class="pp-hint">${look ? "The first card is on top. Pick them in the order you want them back. " : "Tap cards to pick them, then choose where they go. "}${HOVER.matches ? "Or drag" : "Or hold and drag"} one onto the table.</span>
    ${!some ? "" : look ? bt("rest:bottom", "Rest to the bottom", "In a random order") + bt("rest:gy", "Rest to the graveyard") : bt("pickall", "Pick all")}${PP.kind === "browse" ? "" : bt("shuffleclose", "Shuffle &amp; close")}</div>`;
}
const plMatch = c => { const q = PP.q.trim().toLowerCase(); return !q || `${c.name} ${c.type}`.toLowerCase().includes(q); };
const plSearchBox = ph => `<label class="pp-search">${I.search}<input type="search" data-pq value="${esc(PP.q)}" placeholder="${ph}" autocomplete="off" spellcheck="false" aria-label="${ph}"></label>`;
const plGrid = (list, empty) => `<div class="pp-body"><div class="pb-grid">${list.map(k => plTile(k)).join("")}</div>${list.length ? "" : `<p class="pp-empty">${empty}</p>`}</div>`;
const PL_LIB = [
  {k: "draw", t: "Draw cards", ico: PL_ICO.hand, go: (n, s) => `Draw ${n} card${s}`}, {k: "look", t: "Look at the top", ico: PL_ICO.look, go: (n, s) => `Look at the top ${n === 1 ? "card" : n + " cards"}`},
  {k: "gy", t: "Top cards to the graveyard", ico: PL_ICO.gy, go: (n, s) => `Put ${n} card${s} in the graveyard`}, {k: "ex", t: "Exile top cards", ico: PL_ICO.ex, go: (n, s) => `Exile ${n} card${s}`}];
const PLP = {
  card(){
    const id = PP.id, k = plC(id), z = plZoneOf(id), on = z === "bf";
    const to = [["bf", "Table"], ["hand", "Hand"], ["top", "Top of library"], ["bottom", "Bottom of library"], ["mix", "Shuffle in"], ["gy", "Graveyard"], ["ex", "Exile"], ...(k.cmd ? [["cz", "Command zone"]] : [])].filter(([q]) => q !== z);
    const acts = [on && plBtn("tap", PL_ICO.tap, k.tap ? "Untap" : "Tap"), plBtn("look", PL_ICO.look, "Look", "Show the card big"), plBtn("copy", I.copy, "Copy", "Put a copy of it on the table"), on && plBtn("diceon", PL_ICO.dice, "Die", "Put a die on it"),
      on && (plHost(k) ? plBtn("unlink", PL_ICO.unlink, "Detach", "Take it off the card it is attached to") : plBtn("link", PL_ICO.link, "Attach", "Attach it to another card, so they move together")), on && plHangs(id).length > 0 && plBtn("unlinkall", PL_ICO.unlink, "Detach all", "Take everything off this card"),
      on && plBtn("back", PL_ICO.behind, "To back"), on && plBtn("down", I.flip, k.down ? "Face up" : "Face down"),
      k.card.back && !k.down && plBtn("other", I.swap, "Transform", "Turn to its other side"), k.tok && plBtn("remove", I.trash, "Remove", "Take this token or copy off the table", "del")].filter(Boolean);
    return plHead(esc(plName(k)), PLZ_NAME[z]) + `<div class="pp-body"><div class="pp-acts" style="--n:${acts.length > 5 ? Math.min(5, Math.ceil(acts.length / 2)) : acts.length}">${acts.join("")}</div>
      <h3>Move to</h3><div class="pp-to">${to.map(([q, l]) => `<button class="btn sm" data-pa="send:${q}">${l}</button>`).join("")}</div></div>`;
  },
  help(){
    const m = HOVER.matches, w = [["Double tap", "a card in your hand plays it. On the table it taps or untaps it."], [m ? "Rest the mouse" : "Hold", "on any card to see it big."], ["Drag", "a card anywhere: the table, your hand, or a pile."],
      ["Hold it still over a card", "and let go to attach it, like an equipment. Pull it off to detach."], ["Select", `on a card lets you pick several, to tap or move together.${m ? " Or Shift + drag a box around them." : ""}`],
      ["Library", "tap it to draw, look at the top, or search. Or drag the top card off."], ["Dice", "count anything: counters, loyalty, life of an opponent. Tap to add one, or drag it onto a card."], [m ? "Mouse wheel" : "Two fingers", "zoom. Drag the empty table to move around. It never ends."]];
    return plHead("How it works") + `<div class="pp-body"><dl class="pp-help">${w.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join("")}</dl></div>`;
  },
  ask(){
    return `<div class="pp-ask"><h2>Restart the game?</h2><p>Every card is shuffled back and you get a new hand.</p><div><button class="btn" data-pa="panelclose">Cancel</button><button class="btn primary" data-pa="restartgo">${PL_ICO.restart}Restart</button></div></div>`;
  },
  player(){
    return plHead("Life") + `<div class="pp-body"><div class="pp-life">${[-10, -5, -1].map(n => `<button data-pa="life:${n}">−${-n}</button>`).join("")}<b>${PL.life}</b>${[1, 5, 10].map(n => `<button data-pa="life:${n}">+${n}</button>`).join("")}</div></div>`;
  },
  /* First what to do, then with how many cards (one, unless you say so). */
  lib(){
    const n = PL.z.lib.length, a = PL_LIB.find(x => x.k === PP.act);
    if (!a) return plHead("Library", `${n} card${n === 1 ? "" : "s"}`) + `<div class="pp-body"><div class="pp-list">${PL_LIB.map(x => `<button data-pa="libact:${x.k}" ${n ? "" : "disabled"}>${x.ico}${x.t}${I.right}</button>`).join("")}</div>
      <div class="pp-list"><button data-pa="search">${I.search}Search the whole library</button><button data-pa="shuffle">${PL_ICO.restart}Shuffle</button></div></div>`;
    const s = PP.n = plClamp(1, PP.n, n || 1), many = s === 1 ? "" : "s";
    return `<div class="pp-head"><button class="icon-btn" data-pa="libact" title="Back" aria-label="Back">${I.left}</button><h2>${a.t}</h2><span class="pl-gap"></span><button class="icon-btn" data-pa="panelclose" title="Close" aria-label="Close">${I.close}</button></div>
      <div class="pp-body pp-many"><div class="pp-row"><span>How many cards?</span>${plStep()}</div><div class="pp-quick">${[1, 2, 3, 4, 5, 7, 10].filter(x => x <= n).map(x => `<button data-pa="n:=${x}" class="${x === s ? "on" : ""}">${x}</button>`).join("")}</div>
      <button class="btn primary pp-go" data-pa="libgo">${a.ico}${a.go(s, many)}</button></div>`;
  },
  browse(){
    const l = [...PL.z[PP.zone]].reverse().map(plC);
    return plHead(PLZ_NAME[PP.zone], `${l.length} card${l.length === 1 ? "" : "s"} · newest first`) + plGrid(l, "Nothing here.") + plDestHTML(PP.zone);
  },
  look(){ PP.ids = PP.ids.filter(id => PL.z.lib.includes(id)); return plHead("Top of the library", "", plStep()) + plGrid(PP.ids.map(plC), "Every card has found its place.") + plDestHTML("lib"); },
  search(){
    const l = PL.z.lib.map(plC).filter(k => plMatch(k.card)).sort((a, b) => TYPES.indexOf(bucketOf(a.card.type)) - TYPES.indexOf(bucketOf(b.card.type)) || a.card.name.localeCompare(b.card.name));
    return plHead("Search the library", `${l.length}`) + plSearchBox("Name or type") + plGrid(l, "No cards match.") + plDestHTML("lib");
  },
  tokens(){
    const {own: o0, made: m0} = plTokens(), own = o0.filter(plMatch), made = m0.filter(plMatch);
    const seen = new Set(), cards = PP.q.trim() ? [...PL.cards.values()].map(k => k.card).filter(c => c.id !== "own" && plMatch(c) && !seen.has(c.name) && seen.add(c.name)).slice(0, 30) : [];
    const web = (PP.q.trim() && PP.web && PP.webQ === PP.q.trim() ? PP.web : []).filter(c => ![...own, ...made].some(o => sameToken(o, c)) && !seen.has(c.name));
    PP.list = [...own, ...made, ...cards, ...web];
    let i = 0; const touch = !HOVER.matches, card = c => `<button class="pb" data-tokadd="${i++}" title="${esc(c.name)}"><span class="pb-n">${esc(c.name)}${c.pt ? `<br>${esc(c.pt)}` : ""}</span>${imgOf(c) ? `<img src="${esc(imgOf(c))}" alt="${esc(c.name)}" loading="lazy" draggable="false" onerror="this.remove()">` : ""}</button>`;
    const box = l => l.length ? `<div class="${touch && PG.mode !== "land" ? "tk-row" : "pb-grid"}">${l.map(card).join("")}</div>` : "";          // on phones one row: slide it sideways, pull a card up out of it
    return plHead("Tokens", "Drag one onto the table") + `<div class="pp-body">${box(PP.list)}
      ${!PP.list.length ? `<p class="pp-empty">${PP.madeT ? "Finding the tokens your cards make…" : PP.q ? (PP.webQ === PP.q.trim() && PP.web ? "Nothing matches." : "Searching…") : "No tokens in this deck yet. Make your own, or search for a card to copy."}</p>` : ""}
      ${plSearchBox("Any token or card: Treasure, Monarch…")}<form class="cn-own" data-owntok><input name="n" maxlength="30" placeholder="Your own token: name" autocomplete="off" aria-label="Name of your own token"><input name="pt" maxlength="7" placeholder="1/1" autocomplete="off" aria-label="Power/toughness"><button class="btn sm">Add</button></form></div>`;
  },
  more(){
    const s = +UI.playSize || 100, last = PL_LAST && PL_LAST !== PL && PL_LAST.deck === PL.deck;
    return plHead("Table") + `<div class="pp-body"><div class="pp-row"><span>Card size (without zooming)</span><span class="pp-step"><button data-pa="size:-10" ${s <= 60 ? "disabled" : ""} aria-label="Smaller cards">−</button><b>${s}%</b><button data-pa="size:10" ${s >= 220 ? "disabled" : ""} aria-label="Bigger cards">+</button></span></div>
      <div class="pp-list"><button data-pa="untap">${PL_ICO.untap}Untap everything</button></div>
      ${PL.z.hand.length ? `<h3>Your hand</h3><div class="pp-to"><button class="btn sm" data-pa="hand:gy">Discard all</button><button class="btn sm" data-pa="hand:mix">Shuffle in</button><button class="btn sm" data-pa="hand:sort">Sort by cost</button></div><h3>Game</h3>` : ""}
      <div class="pp-list">${PL.turn === 1 ? `<button data-pa="mull">${PL_ICO.mull}Mulligan: 7 new cards</button>` : ""}<button data-pa="restart">${PL_ICO.restart}Restart with a new hand</button><button data-pa="help">${PL_ICO.help}How it works</button>${last ? `<button data-pa="lastgame">${I.undo}Continue your last game</button>` : ""}</div></div>`;
  }
};
/* Everything else in Magic, while you type: tokens, emblems and markers first, then cards. */
let plWebT = 0; const plWebHits = new Map();
function plTokenWeb(){
  clearTimeout(plWebT); const me = PP, q = me.q.trim().replace(/["():]/g, " ").trim(); if (q.length < 3) return;
  plWebT = setTimeout(async () => {
    const ask = async (s, x) => { const j = await sf(`/cards/search?q=${encodeURIComponent(s)}&unique=cards&order=${x ? "name&include_extras=true" : "edhrec"}`); return ((j && j.data) || []).slice(0, 12).map(toCard).filter(c => c.img); };
    let l = plWebHits.get(q); if (!l){ l = []; for (const [s, x] of [[`${q} (t:token or t:emblem or t:dungeon or layout:token or layout:emblem or layout:double_faced_token)`, true], [`name:"${q}" game:paper`, false]]) try { l = l.concat(await ask(s, x)); } catch {} if (l.length) plWebHits.set(q, l); }
    if (PP === me && me.q.trim().replace(/["():]/g, " ").trim() === q){ me.web = l; me.webQ = me.q.trim(); plPanelRefresh(); }
  }, 350);
}
/* The tokens your cards make (from Scryfall, once per deck). */
function plTokensFind(){ const g = PL; return deckTokens(g.d).then(l => { g.made = l; if (PL === g && !g.closing) plMarks(); }); }
function plTokensOpen(){
  plPanelOpen({kind: "tokens", madeT: true}); const mine = PP;
  plTokensFind().catch(() => {}).then(() => { mine.madeT = false; if (PP === mine) plPanelRefresh(); });
}
/* The card, big. */
function plCardBig(k){ const src = plLarge(k); return `<div class="lk-card">${src ? `<img src="${esc(src)}" alt="${esc(plName(k))}" draggable="false" onerror="this.remove()">` : ""}<span class="pc-txt"><b>${esc(plName(k))}</b><small>${esc(k.card.type || "")}</small><em>${esc(k.card.text || "")}</em>${k.card.pt ? `<i>${esc(k.card.pt)}</i>` : ""}</span></div>`; }
function plLookAt(k){
  plPeekOff(); const l = $("#plLook");
  l.innerHTML = `${plCardBig(k)}${k.card.back ? `<button class="btn" data-pa="lookflip">${I.flip}Other side</button>` : ""}`;
  l._k = k; const was = !l.hidden; plShow(l);
  if (!was && !REDUCED.matches){ l.animate([{opacity: 0}, {opacity: 1}], {duration: 140}); l.firstChild.animate([{transform: "scale(.9)"}, {transform: "none"}], {duration: 200, easing: EASE}); }
}
/* Dragging a card out of a panel: at once; only along the way a long list slides you hold first. The panel steps aside. */
let plGrab = null;
function plPanelDown(e){
  const b = e.target.closest("[data-pick], [data-tokadd]"); if (!b || PD || !e.isPrimary || (e.pointerType === "mouse" && e.button)) return;
  const row = b.closest(".tk-row"), body = b.closest(".pp-body"), mouse = e.pointerType === "mouse", id = +b.dataset.pick || 0, card = b.dataset.tokadd != null ? PP.list[+b.dataset.tokadd] : null; plGrab = {b, x: e.clientX, y: e.clientY, pid: e.pointerId};
  const start = ev => {
    if (!plGrab) return; const r = b.getBoundingClientRect(); plGrab = null; plPanelShow(false);
    plPeekOff(); PD = {pid: e.pointerId, id, card, zone: card ? "tk" : plZoneOf(id), x0: ev.clientX, y0: ev.clientY, moved: false, slop: 0, panel: true, start: {x: r.left + r.width / 2 - PG.ox, y: r.top + r.height / 2 - PG.oy, s: r.width / PG.W0}};
    plNoClick = performance.now() + 1500; plLift(ev);
  };
  // a finger: pull it out (across the way the list slides), or hold to see it big and then move
  plGrab.start = start; plGrab.way = row ? row._x && "x" : body && body.style.touchAction !== "none" && "y";
  if (mouse) plGrab.go = start; else plGrab.t = setTimeout(() => { if (!plGrab) return; plGrab.held = true; plGrab.go = start; const k = card ? {card} : plC(id); if (k) plBig(k); navigator.vibrate?.(8); }, 280);
}
let plNoClick = 0;
function plPanelMove(e){
  if (!plGrab || e.pointerId !== plGrab.pid) return; const far = Math.hypot(e.clientX - plGrab.x, e.clientY - plGrab.y);
  if (plGrab.go){ if (far > (plGrab.held ? 12 : 5)) plGrab.go(e); } else if (far > 8){ const dx = Math.abs(e.clientX - plGrab.x), dy = Math.abs(e.clientY - plGrab.y); clearTimeout(plGrab.t); if (!plGrab.way || (plGrab.way === "x" ? dy > dx : dx > dy * 1.3)) plGrab.start(e); else plGrab = null; }
}
const plPanelUp = () => { if (plGrab){ clearTimeout(plGrab.t); if (plGrab.held){ plPeekOff(); plNoClick = performance.now() + 400; } plGrab = null; } };
