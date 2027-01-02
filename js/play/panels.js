"use strict";
/* Play: the small buttons by a picked card, and the panels: what to do with a card, the library, looking through piles, tokens, life, more. */
let PP = null;            // the open panel: {kind, id, zone, sel: Set, q, n, ids}
const plBtn = (pa, ico, word, tip, cls = "") => `<button data-pa="${pa}" class="${cls}" title="${tip || word}">${ico}<small>${word}</small></button>`;
/* ---------------- Buttons by the picked card ---------------- */
/* What the commander costs on top: counted by itself, but yours to correct. */
const plTax = k => `<button class="dt-s" data-pa="tax:-1" title="2 less" aria-label="2 less" ${k.cast ? "" : "disabled"}>−</button><span class="tax-v"><b>+${2 * k.cast}</b><small>Extra cost</small></span><button class="dt-s" data-pa="tax:1" title="2 more" aria-label="2 more">+</button>`;
function plTaxSet(n){ const k = plC(plSel); if (!k || k.cast + n < 0) return; plAct(() => { k.cast += n; }, "tax:" + k.id); plToolsShow(true); }
function plToolsShow(quiet){
  const id = plSel, t = $("#plTools"); if (!PL || !id || PP || PD && PD.moved || !plC(id)) return;
  const k = plC(id), z = plZoneOf(id);
  const other = otherSide(k.card) ? plBtn("other", I.swap, "Transform", "Turn to its other side") : "", to = (w, ico, t) => plBtn("sendsel:" + w, ico, t);
  // only what you can't do by dragging it somewhere or with a double tap: a card in the hand or a token mostly has none (no Play button: the owner's wish)
  t.innerHTML = z === "bf" ? plBtn("tap", PL_ICO.tap, k.tap ? "Untap" : "Tap", "Tap or untap (double tap the card)") + plBtn("diceon", PL_ICO.dice, "Die", "Put a die on it (or drag one there)") + (otherSide(k.card) && !k.down ? other : plBtn("down", I.flip, k.down ? "Face up" : "Face down")) + plBtn("copy", I.copy, "Copy", "Put a copy of it on the table")
    : z === "gy" || z === "ex" ? to("hand", PL_ICO.hand, "Hand") + (z === "gy" ? to("ex", PL_ICO.ex, "Exile") : to("gy", PL_ICO.gy, "Graveyard"))
    : (z === "cz" && k.cmd ? `<span class="tax-row">${plTax(k)}${other ? "<i></i>" : ""}</span>` : "") + other;
  if (!t.innerHTML){ t.hidden = true; return; }
  plShow(t); plPlaceTools(quiet !== true);
}
function plToolsHide(){ clearTimeout(plToolsT); const t = $("#plTools"); if (t) plHide(t, "scale(.95)", 90); }
/* Above the card, or below it when there is no room; never over the card itself. */
function plPlaceTools(anim){
  const t = $("#plTools"), el = PLE.get(plSel); if (t.hidden) return; if (!el || !el._t){ t.hidden = true; return; }
  const c = el._t, R = 88 / 63, w = c.s * PG.W0, side = c.r === 90, hh = (side ? w : w * R) / 2, n = plSel !== plGrown && plZoneOf(plSel) === "bf" && plHangs(plSel).length, over = n ? n * Math.min(.2, .9 / n) * PG.bh + (side ? (PG.bh - PG.bw * PL_TAP) / 2 : 0) : 0, r = t.getBoundingClientRect(), x = PG.ox + c.x, y = PG.oy + c.y, up = y - hh - over - r.height - 8, min = PG.oy + PG.bf.y - 2;
  t.style.left = plClamp(PG.ox + 6, x - r.width / 2, PG.ox + PG.W - r.width - 6) + "px"; t.style.top = (up >= min ? up : Math.min(y + hh + 8, PG.oy + PG.H - r.height - 4)) + "px";
  if (anim === true && !REDUCED.matches) t.animate([{opacity: 0, transform: "scale(.94)"}, {opacity: 1, transform: "none"}], {duration: 120, easing: "ease-out"});
}
/* ---------------- Panels ---------------- */
function plPanelOpen(o){
  plPeekOff(); plToolsHide(); plHideSnack(); plDieSelect(0); PP = {sel: new Set(), q: "", n: 1, ...o};
  if (PP.kind === "look"){ PP.ids = PL.z.lib.slice(0, PP.n); if (PP.n === 1 && PP.ids[0]) PP.sel.add(PP.ids[0]); }          // one card: only say where it goes
  const p = $("#plPanel"), was = !p.hidden; plShow(p); { const s = $("#plShade"), new_ = s.hidden; plShow(s); if (new_ && PP.kind === "ask" && !REDUCED.matches) s.animate([{opacity: 0}, {opacity: 1}], {duration: 160}); } $("#plShade").classList.toggle("dim", PP.kind === "ask"); p.classList.remove("away"); plPanelDraw();
  if (!was && !REDUCED.matches) p.animate([{opacity: 0, transform: p.dataset.at === "sheet" ? "translateY(40px)" : p.dataset.at === "side" ? "translateX(40px)" : "translateY(8px) scale(.985)"}, {opacity: 1, transform: "none"}], {duration: 190, easing: EASE});
}
/* quiet: its cards are on their way already */
function plPanelClose(quiet){ if (!PP) return; const home = quiet !== true && PL && !PL.closing ? plTilesSeen() : new Map(); PLT_IN.forEach(c => c.stop ? c.stop() : c.off = true); PLT_IN = []; PP = null; if (home.size) requestAnimationFrame(() => { if (PL && !PL.closing) plTilesHome(home); }); { const p = $("#plPanel"); if (p.classList.contains("away")) p.hidden = true; else plHide(p, {sheet: "translateY(48px)", side: "translateX(48px)"}[p.dataset.at] || "translateY(6px) scale(.985)", 140); plHide($("#plShade"), "", 140); } if (document.activeElement) document.activeElement.blur(); }
/* ---- The cards in Scry and Search come out of the library one after the other, glide when their row changes, and go back into it (or to where you send them). */
let PLT_IN = [];          // the ones on their way into the window
const plTileBox = b => { const r = b.getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width}; };
/* The cards you see in the window: id -> where (on their way: where they are right now). */
function plTilesSeen(){
  const p = $("#plPanel"), b = p.querySelector(".pp-body"), m = new Map(); if (p.hidden || p.classList.contains("away") || !b || !/k-(look|search)/.test(p.className)) return m; const s = b.getBoundingClientRect();
  for (const t of b.querySelectorAll("[data-pick]")){ const r = t.getBoundingClientRect(); if (r.top > s.bottom - 8) break; if (r.bottom < s.top + 8) continue; const f = PLT_IN.find(c => c.k.id === +t.dataset.pick && !c.done), q = f && f.el && f.el.firstChild.getBoundingClientRect(); m.set(+t.dataset.pick, q ? {x: q.left + q.width / 2, y: q.top + q.height / 2, w: r.width} : f ? {...plLibAt(), new: true} : plTileBox(t)); }
  return m;
}
/* Is the library hidden behind the window? Then what flies there fades out on the way. */
const plLibHid = () => { const p = $("#plPanel"), r = p.getBoundingClientRect(), q = plLibAt(); return !p.hidden && q.x > r.left && q.x < r.right && q.y > r.top && q.y < r.bottom; };
function plTilesIn(was, first){
  PLT_IN.forEach(c => c.stop ? c.stop() : c.off = true); PLT_IN = []; if (REDUCED.matches || (!first && PP.kind !== "look")) return;
  const now = plTilesSeen(), p = $("#plPanel"), fresh = [], low = p.querySelector(".pp-body").getBoundingClientRect().bottom;
  for (const [id, r] of now){ const q = was.get(id), t = p.querySelector(`[data-pick="${id}"]`); if ((!q || q.new) && r.y + r.w * 44 / 63 > low + r.w * .12) t.animate([{opacity: 0}, {opacity: 1}], {duration: 200, delay: 260, fill: "backwards"});          // (a row you only see a part of: a card on its way would lie over the buttons)
    else if (!q || q.new) fresh.push({id, r, t}); else if (Math.abs(q.x - r.x) + Math.abs(q.y - r.y) > 1) t.animate([{transform: `translate(${q.x - r.x}px,${q.y - r.y}px) scale(${q.w / r.w})`, zIndex: 1}, {transform: "none", zIndex: 1}], {duration: 260, easing: EASE}); }
  fresh.forEach(f => { f.t.style.visibility = "hidden"; }); PLT_IN = plFlyCards(fresh.map(({id, r, t}) => ({k: plC(id), from: plLibAt(), to: r, a: false, b: true, fade: -1, land: () => { t.style.visibility = ""; }})), {ms: 330, span: Math.min(260, fresh.length * 24)});
}
/* Back onto the library, the one that must lie on top last. */
function plTilesHome(m, o = {}){ const l = [...m].filter(([id]) => PL.z.lib.includes(id)).map(([id, r]) => ({k: plC(id), from: r, to: plLibAt(), a: true, b: false, fade: o.fade ? 1 : 0})).reverse(); plFlyCards(l, {ms: 280, span: Math.min(130, l.length * 22)}); }
/* Out of the window to where you send them. */
function plTilesTo(m, ids, z){
  const lib = z === "top" || z === "bottom", shut = !PP || PP.kind === "look" && PP.ids.every(id => ids.includes(id)), hid = !shut && plLibHid(), l = [];          // (shut: the window closes now, then nothing is behind it)
   for (const id of ids){
    const r = m.get(id), k = plC(id); if (!r || !k) continue; if (lib){ l.push({k, from: r, to: plLibAt(), a: true, b: false, under: z === "bottom" && !hid, fade: hid ? 1 : 0}); continue; }
    const el = PLE.get(id), t = el && el._t, pile = PG.pile[z], p = t || pile; if (!p) continue; const q = $("#plPanel"), s = q.getBoundingClientRect(), x = PG.ox + p.x, y = PG.oy + p.y, in_ = !shut && !q.hidden && x > s.left && x < s.right && y > s.top && y < s.bottom;
    if (el) el.style.visibility = "hidden"; l.push({k, from: r, to: {x, y, w: t ? t.s * PG.W0 : PG.pw, rz: t ? t.r : 0}, a: true, b: !(t && t.down), fade: in_ ? 1 : 0, land: () => { if (el) el.style.visibility = ""; }});
  }
  plFlyCards(z === "top" ? l.reverse() : l, {span: Math.min(240, l.length * 45)});
}
const plPanelShow = on => { $("#plPanel").classList.toggle("away", !on); $("#plShade").hidden = !on || !PP; };
const plWideKinds = ["look", "search", "foe"];
function plPanelRefresh(){ if (!PP || $("#plPanel").hidden) return; if (PP.kind === "tokens" && $("#plPanel").dataset.at === plPanelAt("tokens")){ plTokList(); plPlacePanel(); } else plPanelDraw(true); }          // (the tokens: only the list, so the search field and the keyboard stay as they are)
const plPanelAt = kind => kind === "ask" ? "ask" : PG.mode === "land" ? "side" : PG.mode === "port" ? "sheet" : plWideKinds.includes(kind) ? "mid" : "pop";
const plHead = (t, sub = "", extra = "") => `<div class="pp-head"><h2>${t}</h2>${sub ? `<small>${sub}</small>` : ""}<span class="pl-gap"></span>${extra}<button class="icon-btn" data-pa="panelclose" title="Close" aria-label="Close">${I.close}</button></div>`;
const plStep = () => `<span class="pp-step"><button data-pa="n:-1" aria-label="Fewer cards" ${PP.n <= 1 ? "disabled" : ""}>−</button><b>${PP.n}</b><button data-pa="n:1" aria-label="More cards" ${PP.n >= PL.z.lib.length ? "disabled" : ""}>+</button></span>`;
function plPanelDraw(again){
  const p = $("#plPanel"), kind = PP.kind; if (PP.id && !PL.cards.has(PP.id)){ plPanelClose(); return; }
  const sc = p.querySelector(".pp-body"), top = again && sc ? sc.scrollTop : 0, a = again && document.activeElement, typing = a && a.tagName === "INPUT" && p.contains(a);
  const seen = again ? plTilesSeen() : new Map(), inputs = () => [...p.querySelectorAll("input")], was = typing ? inputs().map(i => i.value) : null, at = typing ? inputs().indexOf(a) : -1, caret = typing && a.type !== "number" ? [a.selectionStart, a.selectionEnd] : null;
  p.className = `pl-panel k-${kind}${plWideKinds.includes(kind) ? " big" : ""}`;
  p.dataset.at = plPanelAt(kind);
  p.innerHTML = PLP[kind](); if (kind === "tokens") plTokList(); p.setAttribute("aria-label", p.querySelector("h2")?.textContent || "");
  const b = p.querySelector(".pp-body"); if (b && top) b.scrollTop = top;
  if (typing){ inputs().forEach((i, j) => { if (was[j] != null) i.value = was[j]; }); const q = inputs()[at]; if (q){ q.focus(); if (caret) q.setSelectionRange(...caret); } }      // what you're typing stays
  plPlacePanel(); plScrollWays(); if (kind === "look" || kind === "search") plTilesIn(seen, !again);
}
/* Lists that all fit don't need to scroll: then a finger can drag a card out in any direction, right away. */
function plScrollWays(){
  const b = $("#plPanel .pp-body"); if (b) b.style.touchAction = b.scrollHeight > b.clientHeight + 1 ? "" : "none";
}
/* Computers: menus open next to the card or pile they belong to; big panels in the middle. Phones: from the bottom (sideways: from the right). */
function plPlacePanel(){
  const p = $("#plPanel"); p.style.left = p.style.top = ""; if (!PP || p.dataset.at !== "pop") return;
  const r = {width: p.offsetWidth, height: p.offsetHeight}, g = PG; let x = g.W / 2, y = g.H / 2, w = 0;
  const t = PP.id && PLE.get(PP.id) && PLE.get(PP.id)._t;
  if (t){ x = t.x; y = t.y; w = (t.r === 90 ? g.H0 : g.W0) * t.s / 2; } else if (PP.kind === "tokens"){ const q = g.pile.tk; p.style.left = plClamp(8, g.ox + q.x - r.width / 2, innerWidth - r.width - 8) + "px"; p.style.top = Math.max(8, g.oy + (g.game ? g.game.y : q.y - g.pw * 44 / 63) - r.height - 8) + "px"; return; }
  else { const b = $(PP.kind === "player" ? `#plGame [data-pa="vnum:${PP.p || 0}"]` : `#play [data-pa="${PP.kind}"]`), q = b && b.getBoundingClientRect(); if (q && q.width){ p.style.left = plClamp(8, q.left + q.width / 2 - r.width / 2, innerWidth - r.width - 8) + "px"; p.style.top = (q.bottom + 8 + r.height > innerHeight - 8 ? Math.max(8, q.top - 8 - r.height) : q.bottom + 8) + "px"; return; } }
  x += g.ox; y += g.oy; const right = x + w + 12 + r.width < innerWidth - 8;
  p.style.left = (right ? x + w + 12 : Math.max(8, x - w - 12 - r.width)) + "px"; p.style.top = plClamp(8, y - r.height / 2, innerHeight - r.height - 8) + "px";
}
const plTile = (k, extra = "") => `<button class="pb ${PP.sel.has(k.id) ? "on" : ""}" data-n="${PP.kind === "look" && PP.ids.length === 1 ? "" : PP.kind === "look" ? [...PP.sel].indexOf(k.id) + 1 : "✓"}" data-pick="${k.id}" title="${esc(plName(k))}"><span class="pb-n">${esc(plName(k))}</span>${plImg(k) ? `<img src="${esc(plImg(k))}" alt="${esc(plName(k))}" loading="lazy" draggable="false" onerror="this.remove()">` : ""}${extra}</button>`;
/* Where the picked cards can go (everything except where they are); before you pick: what to do with all of them. */
function plDestHTML(from){
  const n = PP.sel.size, look = PP.kind === "look", bt = (pa, t, tip = "") => `<button class="btn sm" data-pa="${pa}" ${tip ? `title="${tip}"` : ""}>${t}</button>`;
  const all = [...(look ? [["top", "On top"], ["bottom", "Bottom"], ["gy", "Graveyard"], ["hand", "Hand"], ["ex", "Exile"], ["bf", "Table"]] : [["bf", "Table"], ["hand", "Hand"], ["top", "On top"], ["bottom", "Bottom"]]), ...(look ? [] : [["gy", "Graveyard"], ["ex", "Exile"]])].filter(([z]) => z !== from);
  const one = look && PP.ids.length === 1; if (n) return `<div class="pp-foot${one ? "" : " four"}">${one ? "" : `<span class="pp-n">${n} picked</span>`}${all.map(([z, l]) => bt("to:" + z, l, z === "top" || z === "bottom" ? `${l} of the library${n > 1 ? ", in the order you picked them" : ""}` : "")).join("")}${n === 1 && !(look && PP.ids.length < 4) ? bt("lookpick", "Look") : ""}</div>`;
  const some = look && PP.ids.length;
  return `<div class="pp-foot"><span class="pp-hint">${look ? "The first card is on top. Pick them in the order you want them back. " : "Tap cards to pick them, then choose where they go. "}${HOVER.matches ? "Or drag" : "Or hold and drag"} one onto the table.</span>
    ${some ? bt("rest:bottom", "Rest to the bottom", "In a random order") + bt("rest:gy", "Rest to the graveyard") : ""}${bt("shuffleclose", "Shuffle &amp; close")}</div>`;
}
const plMatch = c => { const q = PP.q.trim().toLowerCase(); return !q || `${c.name} ${c.type}`.toLowerCase().includes(q); };
const plSearchBox = ph => `<label class="pp-search">${I.search}<input type="search" data-pq value="${esc(PP.q)}" placeholder="${ph}" autocomplete="off" spellcheck="false" aria-label="${ph}"></label>`;
const plGrid = (list, empty) => `<div class="pp-body"><div class="pb-grid${PP.kind === "look" && list.length < 4 ? " few" : ""}" style="--n:${list.length}">${list.map(k => plTile(k)).join("")}</div>${list.length ? "" : `<p class="pp-empty">${empty}</p>`}</div>`;
const PLP = {
  help(){
    const m = HOVER.matches, w = [m ? ["Mouse on a card", "on the table or in your hand, and it grows so you can read it. On the table it gets a few buttons too. Click, and it stays open."] : ["Tap", "any card, on the table or in your hand, and it grows so you can read it. On the table it gets a few buttons too. Tap beside it to make it small again."], ...(m ? [["Along your hand", "move the mouse and every card shows big, one after another, also in tokens, graveyard and exile. When there are more than fit, the row turns along with the mouse, and the wheel goes on one card at a time."]] : [["Slide along your hand", "with one finger and you see every card big, one after another. Go up with it to take that card along. Tokens, graveyard and exile work the same; when there are more than fit, the row turns under your finger and glides on when you let go."]]), ["Double " + (m ? "click" : "tap"), "a card in your hand (or a token) to play it, or just drag it to the table. One on the table is tapped or untapped."], ["Drag", "a card anywhere: the table, your hand, or a pile."],
      ["Hold it still over a card", "and let go to attach it, like an equipment. Pull it off to detach."], ["Several cards", `${m ? "hold the mouse still on the empty table (or press Shift)" : "hold a finger on the empty table"} and draw a box around them. Drag one and all come along.`],
      ["Library", "draws a card with every tap. The three dots on it: scry (look at the top), mill, exile, search, shuffle. The dots on your hand: sort, discard, shuffle in."], ["Commander", "costs 2 more each time you play it. Counted wrong? Tap it in the command zone and change it with − and +."], ["Tokens", "tap the pile and they lie where your hand was. They work just like your hand. Any token finds every other token in Magic, also ones an opponent gives you; it stays in your pile for this game."], ["Graveyard and exile", "open the same way. Double tap a card there to play it, or drag them out one after another: to the table, a pile, or your hand (a place for it shows while you drag)."], ["Dice", "drag one onto the table or a card, to count anything. Or press Die on a card. Double tap a die and it goes one up."],
      ["Versus", "(the crossed swords) lets you play against any deck. You play both sides: Next turn hands over to the other one, and the darker side of the table is waiting. Mine, Both and Theirs choose what you see. Cards always go back to their owner."],
      [m ? "Mouse wheel" : "Two fingers", "zoom, far out or right up to a card, and dragging the empty table moves it: it never ends. Double tap the empty table to see everything again."]];
    return plHead("How it works") + `<div class="pp-body"><dl class="pp-help">${w.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join("")}</dl></div>`;
  },
  ask(){
    if (PL.o) return `<div class="pp-ask"><h2>Restart the game?</h2><p>Both decks are shuffled and dealt again. Who starts?</p><div>${[0, 1].map(p => `<button class="btn who p${p}" data-pa="restartgo:${p}">${esc(plWho(p))}</button>`).join("")}</div><button class="pp-link" data-pa="panelclose">Cancel</button></div>`;
    return `<div class="pp-ask"><h2>Restart the game?</h2><p>Every card is shuffled back and you get a new hand.</p><div><button class="btn" data-pa="panelclose">Cancel</button><button class="btn primary" data-pa="restartgo">${PL_ICO.restart}Restart</button></div>${PL_LAST && PL_LAST !== PL && PL_LAST.deck === PL.deck ? `<button class="pp-link" data-pa="lastgame">Or go on with your last game</button>` : ""}</div>`;
  },
  player(){
    const p = PP.p || 0, b = n => `<button data-pa="vlife:${p}:${n}">${n > 0 ? "+" : "−"}${Math.abs(n)}</button>`;
    return plHead(PL.o ? esc(plWho(p)) : "Life", PL.o ? "Life" : "") + `<div class="pp-body"><div class="pp-life">${[-10, -5, -1].map(b).join("")}<b>${plSide(p).life}</b>${[1, 5, 10].map(b).join("")}</div></div>`;
  },
  foe(){
    return plHead("Play against") + `<div class="pp-top">${plSearchBox("Deck, commander or person")}${PL.o ? `<button class="btn sm" data-pa="foe:">No opponent</button>` : ""}</div><div class="pp-body pp-foes">${plFoeHTML()}</div>`;
  },
  look(){ PP.ids = PP.ids.filter(id => PL.z.lib.includes(id)); return plHead("Scry", "", plStep()) + plGrid(PP.ids.map(plC), "Every card has found its place.") + plDestHTML("lib"); },
  search(){
    const l = PL.z.lib.map(plC).filter(k => plMatch(k.card)).sort((a, b) => TYPES.indexOf(bucketOf(a.card.type)) - TYPES.indexOf(bucketOf(b.card.type)) || a.card.name.localeCompare(b.card.name));
    return plHead("Search the library", `${l.length}`) + plSearchBox("Name or type") + plGrid(l, "No cards match.") + plDestHTML("lib");
  },
  tokens(){
    return plHead("Add a token") + `<div class="pp-top">${plSearchBox("Any token: Treasure, Zombie…")}</div><div class="pp-body"><div class="tk-res"></div></div>
      <form class="pp-foot cn-own" data-owntok><input name="n" maxlength="30" placeholder="Or your own: name" autocomplete="off" aria-label="Name of your own token"><input name="pt" maxlength="7" placeholder="1/1" autocomplete="off" aria-label="Power/toughness"><button class="btn sm">Add</button></form>`;
  },
};
/* The card, big. */
function plCardBig(k){ const src = plLarge(k); return `<div class="lk-card">${src ? `<img src="${esc(src)}" alt="${esc(plName(k))}" draggable="false" onerror="this.remove()">` : ""}<span class="pc-txt"><b>${esc(plName(k))}</b><small>${esc(k.card.type || "")}</small><em>${esc(k.card.text || "")}</em>${k.card.pt ? `<i>${esc(k.card.pt)}</i>` : ""}</span></div>`; }
function plLookAt(k){
  plPeekOff(); const l = $("#plLook");
  l.innerHTML = `${plCardBig(k)}${otherSide(k.card) ? `<button class="btn" data-pa="lookflip">${I.flip}Other side</button>` : ""}`;
  l._k = k; const was = !l.hidden; plShow(l);
  if (!was && !REDUCED.matches){ l.animate([{opacity: 0}, {opacity: 1}], {duration: 140}); l.firstChild.animate([{transform: "scale(.9)"}, {transform: "none"}], {duration: 200, easing: EASE}); }
}
/* Dragging a card out of a panel: at once; only along the way a long list slides you hold first. The panel steps aside. */
let plGrab = null;
function plPanelDown(e){
  const b = e.target.closest("[data-pick], [data-tokadd]"); if (!b || PD || !e.isPrimary || (e.pointerType === "mouse" && e.button)) return;
  const body = b.closest(".pp-body"), mouse = e.pointerType === "mouse", id = +b.dataset.pick || 0, card = b.dataset.tokadd != null ? PP.list[+b.dataset.tokadd] : null; plGrab = {b, x: e.clientX, y: e.clientY, pid: e.pointerId};
  const start = ev => {
    if (!plGrab) return; const r = b.getBoundingClientRect(); plGrab = null; plPanelShow(false);
    plPeekOff(); PD = {pid: e.pointerId, id, card, zone: card ? "tk" : plZoneOf(id), x0: ev.clientX, y0: ev.clientY, moved: false, slop: 0, panel: true, start: {x: r.left + r.width / 2 - PG.ox, y: r.top + r.height / 2 - PG.oy, s: r.width / PG.W0}};
    plNoClick = performance.now() + 1500; plLift(ev);
  };
  // a finger: pull it out (across the way the list slides), or hold it a moment and then move
  plGrab.start = start; plGrab.way = body && body.style.touchAction !== "none" && "y";
  if (mouse) plGrab.go = start; else plGrab.t = setTimeout(() => { if (!plGrab) return; plGrab.held = true; plGrab.go = start; b.classList.add("held"); navigator.vibrate?.(8); }, 280);
}
let plNoClick = 0;
function plPanelMove(e){
  if (!plGrab || e.pointerId !== plGrab.pid) return; const far = Math.hypot(e.clientX - plGrab.x, e.clientY - plGrab.y);
  if (plGrab.go){ if (far > (plGrab.held ? 12 : 5)) plGrab.go(e); } else if (far > 8){ const dx = Math.abs(e.clientX - plGrab.x), dy = Math.abs(e.clientY - plGrab.y); clearTimeout(plGrab.t); if (!plGrab.way || dx > dy * 1.3) plGrab.start(e); else plGrab = null; }
}
const plPanelUp = () => { if (plGrab){ clearTimeout(plGrab.t); plGrab.b.classList.remove("held"); if (plGrab.held){ plNoClick = performance.now() + 400; } plGrab = null; } };
