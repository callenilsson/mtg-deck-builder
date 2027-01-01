"use strict";
/* Add cards window: opening it (cards, commander, partner, tokens) and drawing the results. */
const A = {mode: "cards", bucket: "Any", side: "options", q: "", colors: true, results: [], loading: false, error: "", page: 1, more: false, token: 0, isNew: false, addedNow: new Set()};
/* The phone may close the app any moment (or Google's sign-in covers it): then Add cards is there again, with the same search. Only for this tab, ten minutes at most. */
function addKeep(){ try { if (!$("#addScrim").hidden && A.mode === "cards" && cur()) sessionStorage.setItem("mtg-add", JSON.stringify({at: Date.now(), deck: S.active, bucket: A.bucket, side: A.side, q: A.q, hl: A.hl || null})); else sessionStorage.removeItem("mtg-add"); } catch {} }
let addCameBack = false;
function addComeBack(){
  if (addCameBack) return; addCameBack = true; let k = null; try { k = JSON.parse(sessionStorage.getItem("mtg-add") || "null"); sessionStorage.removeItem("mtg-add"); } catch {}
  const d = k && S.decks[k.deck]; if (!d || d.deleted || !d.commander || roDeck(d) || PL || Date.now() - k.at > 6e5) return;
  if (S.active !== d.id){ S.active = d.id; save(false); render(); } openAdd(k.bucket, k.side); A.hl = k.hl; if (k.q){ A.q = k.q; $("#addQ").value = k.q; $("#clearQ").hidden = false; loadAdd(); }
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") addKeep(); }); addEventListener("pagehide", addKeep);
function openAdd(bucket, side){
  const d = cur(); if (!d || guard(d)) return;
  if (!d.commander){ openCommanderPicker(); return; }
  Object.assign(A, {mode: "cards", bucket: bucket || "Any", side: side || "options", q: "", results: [], error: "", addedNow: new Set()});
  showScrim("#addScrim"); renderAddShell(); loadAdd();
}
function openCommanderPicker(isNew){
  Object.assign(A, {mode: "commander", q: "", results: [], error: "", isNew: !!isNew});
  showScrim("#addScrim"); renderAddShell(); loadAdd();
}
function openAddTokens(side){
  const d = cur(); if (!d || guard(d)) return;
  Object.assign(A, {mode: "token", side: side === "options" ? "options" : "deck", bucket: "Any", q: "", results: [], error: "", isNew: false, addedNow: new Set()});
  showScrim("#addScrim"); renderAddShell(); loadAdd();
}
function openPartnerPicker(){
  const d = cur(); if (!d || !d.commander) return;
  Object.assign(A, {mode: "partner", q: "", results: [], error: "", isNew: false});
  showScrim("#addScrim"); renderAddShell(); loadAdd();
}
function renderAddShell(){
  const d = cur(), isCmd = A.mode !== "cards";
  let top = "";
  if (A.mode === "token"){
    top = `<div class="searchrow"><div class="search">${I.search}<input id="addQ" type="search" placeholder="Search tokens: Squirrel, Food, Treasure, Rat…" autocomplete="off"><button class="clear" id="clearQ" title="Clear search" hidden>${I.close}</button></div></div>
      <div class="basis" id="basis"></div>`;
  } else if (isCmd){
    top = `${A.isNew ? `<div class="namefield"><input id="newName" placeholder="Deck name (optional, defaults to your commander)" value="${esc(d.name || "")}" autocomplete="off"></div>` : ""}
      <div class="searchrow"><div class="search">${I.search}<input id="addQ" type="search" placeholder="${A.mode === "partner" ? "Search partners…" : "Search legends: Atraxa, Edgar Markov, elves…"}" autocomplete="off"><button class="clear" id="clearQ" title="Clear search" hidden>${I.close}</button></div></div>
      <div class="basis" id="basis">${A.mode === "partner" ? `Commanders that can pair with <b>${esc(d.commander.name)}</b>.` : "Legal commanders, most played on EDHREC first."}</div>`;
  } else {
    const chips = ["Any", ...d.typeOrder].map(t => `<button class="chip ${A.bucket === t && !A.hl ? "on" : ""}" data-bucket="${t}"><i class="ms ${MS[t]}"></i>${PLURAL[t]}</button>`).join("")
      + `<span class="chip-break" aria-hidden="true"></span><span class="chip-lbl">EDHREC lists</span>` + HIGHLIGHTS.map(h => `<button class="chip hl-chip hl-${h.k} ${A.hl === h.k ? "on" : ""}" data-hl="${h.k}" title="${esc(h.tip)}">${h.icon} ${h.chip}</button>`).join("");
    loadGameChangers();
    top = `<div class="searchrow"><div class="search">${I.search}<input id="addQ" type="search" placeholder="Search name or rules text. Creature types: t:squirrel" autocomplete="off"><button class="clear" id="clearQ" title="Clear search, back to EDHREC picks" hidden>${I.close}</button></div>
      <label class="toggle" title="Only show cards your commander allows when searching"><input type="checkbox" id="onlyColors" ${A.colors ? "checked" : ""}>Only ${pipsHTML(deckCI(d))}</label>
      <label class="toggle" title="Leave out the cards that are already in your deck or pool"><input type="checkbox" id="hideMine" ${UI.hideMine ? "checked" : ""}>Hide cards I have</label></div>
      <div class="chips" id="chips">${chips}</div>
      <div class="basis" id="basis"></div>`;
  }
  const title = A.mode === "commander" ? "Choose your commander" : A.mode === "partner" ? "Choose a partner" : A.mode === "token" ? "Add tokens" : "Add cards";
  $("#addModal").innerHTML = `<div class="modal-head"><h2>${title}</h2><button class="icon-btn" data-close title="Close">${I.close}</button></div>
    <div class="modal-top">${top}</div><div class="modal-body" id="addBody"></div>`;
  if (HOVER.matches || isCmd) setTimeout(() => (A.isNew ? $("#newName") : $("#addQ"))?.focus(), 50);
}
function sortedResults(){
  if (A.mode !== "cards" || A.q.trim() || UI.addSort === "best") return A.results;
  const v = r => UI.addSort === "incl" ? -(r.incl ?? -1) : UI.addSort === "syn" ? -(r.syn ?? -9) : UI.addSort === "price" ? -((priceOf(r.card) || {v: -1}).v) : ((priceOf(r.card) || {v: 1e9}).v);
  return [...A.results].sort((a, b) => v(a) - v(b));
}
function renderAddBody(){
  const d = cur();
  if (A.mode === "token") $("#basis").innerHTML = A.q.trim() ? `Tokens matching <b>“${esc(A.q.trim())}”</b>. Clear the search to see the ones your cards make.` : `Tokens made by the cards in your <b>${A.side === "deck" ? "deck" : "pool"}</b>.`;
  if (A.mode === "cards"){
    const foc = d.cards.filter(c => c.focus).map(c => esc(c.card.name));
    $("#basis").innerHTML = A.q.trim()
      ? `Search results for <b>“${esc(A.q.trim())}”</b>${A.bucket !== "Any" ? ` among ${PLURAL[A.bucket].toLowerCase()}` : ""}. Clear the search to see EDHREC picks again.`
      : `EDHREC picks for <b>${esc(cmdKey(d))}</b>${foc.length ? `, built around ${d.cards.filter(c => c.focus).map(c => `<span class="ba-chip"><b>${esc(c.card.name)}</b><button data-unfocus="${c.uid}" title="Stop building around ${esc(c.card.name)}">×</button></span>`).join(" ")}` : ""}.
        <select id="addSort" aria-label="Sort picks"><option value="best">Best match first</option><option value="incl">% of decks</option><option value="syn">Highest synergy</option><option value="cheap">Cheapest</option><option value="price">Most expensive</option></select>`;
    if ($("#addSort")) $("#addSort").value = UI.addSort;
    document.querySelectorAll("#chips .chip").forEach(ch => ch.classList.toggle("on", ch.dataset.hl ? ch.dataset.hl === A.hl : !A.hl && ch.dataset.bucket === A.bucket));
  }
  $("#clearQ").hidden = !A.q;
  const hl = A.mode === "cards" && !A.q.trim() && A.hl ? HIGHLIGHTS.find(h => h.k === A.hl) : null;
  // cards you have stay in the list, darkened (or left out when you ask for that; one you just added stays until the list changes)
  const have = r => A.mode === "cards" && !!haveOf(r.card);
  let visible = sortedResults().filter(r => !UI.hideMine || canMulti(r.card) || A.addedNow.has(r.card.name) || !have(r)).filter(r => !hl || hl.test(r));
  if (A.mode === "cards" && !A.q.trim()){ let fresh = 0; visible = visible.filter(r => have(r) || fresh++ < 60); }      // 60 new ones, plus yours among them
  let body;
  if (A.error) body = `<div class="notice">${esc(A.error)}</div>`;
  else if (A.loading && !A.results.length) body = `<div class="results">${'<div class="skel"></div>'.repeat(12)}</div>`;
  else if (!visible.length && hl){
    const all = A.results.filter(hl.test).length;
    body = `<div class="notice">${all ? `You already have all ${all} of EDHREC’s ${hl.chip.toLowerCase()} for this deck in your deck or pool.` : hl.k === "gc" ? "None of the EDHREC picks for this deck are Game Changers. Nice for a casual table." : `EDHREC has no ${hl.chip.toLowerCase()} for this deck right now.`}</div>`;
  }
  else if (!visible.length) body = `<div class="notice">${A.mode === "token" && !A.q.trim() ? `The cards in your ${A.side === "deck" ? "deck" : "pool"} don’t make tokens. You can search for any token above.` : A.q.trim() || A.mode !== "cards" ? "No cards match that search." : `EDHREC has no more ${PLURAL[A.bucket].toLowerCase()} to suggest for this deck. Try searching above.`}</div>`;
  else if (A.q.trim() && A.mode !== "token" && (A.near || visible.some(r => r.out))){
    // what your colors or the chosen type leave out, in its own part: first when only there the name fits
    const q = A.q.trim(), inn = visible.filter(r => !r.out), out = visible.filter(r => r.out), best = l => Math.min(9, ...l.map(r => nameRank(r.card, q))), part = l => l.length ? `<div class="results">${l.map(r => resultHTML(r)).join("")}</div>` : "";
    const outs = out.length ? `<h3 class="res-h">${inn.length ? "Also found, but outside your filter" : "Found, but outside your filter"}</h3>${part(out)}` : "", more = A.more ? `<div class="more"><button class="btn" id="moreBtn">${A.loading ? "Loading…" : "Show more"}</button></div>` : "";
    body = (A.near ? `<div class="res-h">No card is called exactly that. Did you mean one of these?</div>` : "") + (out.length && best(out) < best(inn) ? outs + (inn.length ? `<h3 class="res-h">Other cards that match</h3>` : "") + part(inn) + more : part(inn) + more + outs);
  }
  else body = `<div class="results">${visible.map(r => resultHTML(r)).join("")}</div>` + (A.more ? `<div class="more"><button class="btn" id="moreBtn">${A.loading ? "Loading…" : "Show more"}</button></div>` : "");
  $("#addBody").innerHTML = body;
}
/* How many of a card you have: {deck, pool, cmd}, or null. */
function haveOf(c){
  const d = cur(), n = z => sumQ(d.cards.filter(k => k.zone === z && k.card.name === c.name));
  const h = {deck: n("deck"), pool: n("options"), cmd: cmdrs(d).some(k => k.name === c.name)};
  return h.deck || h.pool || h.cmd ? h : null;
}
function haveHTML(h){
  if (!h) return "";
  const parts = h.cmd ? ["Commander"] : [h.deck && `${h.deck > 1 || h.pool ? h.deck + " in" : "In"} deck`, h.pool && `${h.pool > 1 || h.deck ? h.pool + " in" : "In"} pool`].filter(Boolean);
  return `<span class="rt-have"><b>✓</b>${parts.map(p => `<span>${p}</span>`).join("")}</span>`;
}
/* The words on the two buttons: + Deck, or ✓ Deck (× 2) where you already have it. You can always add another. */
const addWord = (c, h, z) => { const n = h ? h[z] : 0, multi = canMulti(c); return `${n && !multi ? "<b>✓</b>" : "+"} ${z === "deck" ? "Deck" : "Pool"}${n > 1 || (n && multi) ? ` <small>× ${n}</small>` : ""}`; };
/* After adding a card: only the tiles that changed are redrawn, everything else stays exactly where it is. */
function refreshResults(){
  if ($("#addScrim").hidden || A.mode !== "cards") return;
  document.querySelectorAll("#addBody .rt[data-r]").forEach(el => {
    const r = A.results[+el.dataset.r]; if (!r) return;
    const now = JSON.stringify(haveOf(r.card)); if (el.dataset.have === now) return;
    const t = document.createElement("template"); t.innerHTML = resultHTML(r).trim(); const n = t.content.firstChild; n.classList.add("now"); el.replaceWith(n);
  });
}
/* EDHREC's special lists (and the official Game Changers list) shown as labels on the picks, with filter chips.
   They are not card types, so they don't become sections in the pool or deck. */
const HIGHLIGHTS = [
  {k: "top", label: "Top card", chip: "Top cards", icon: "★", tip: "One of the most played cards with this commander on EDHREC", test: r => r.lists && r.lists.includes("topcards")},
  {k: "lift", label: "High synergy", chip: "High synergy", icon: "⚡", tip: "EDHREC's High Lift list: played far more with this commander than elsewhere", test: r => r.lists && r.lists.includes("highliftcards")},
  {k: "new", label: "New", chip: "New cards", icon: "✦", tip: "A recently released card that's catching on with this commander", test: r => r.lists && r.lists.includes("newcards")},
  {k: "ramp", label: "Mana rock", chip: "Mana rocks", icon: "⬢", tip: "EDHREC's Mana Artifacts list: artifacts that make mana", test: r => r.lists && r.lists.includes("manaartifacts")},
  {k: "uland", label: "Utility land", chip: "Utility lands", icon: "⛰", tip: "EDHREC's Utility Lands list: lands that do more than make mana", test: r => r.lists && r.lists.includes("utilitylands")},
  {k: "gc", label: "Game Changer", chip: "Game Changers", icon: "◆", tip: "On the official Game Changers list: one of the strongest Commander cards. Even one moves a deck up a power bracket.", test: r => isGC(r.card)}
];
function hlBadges(r){
  if (A.mode !== "cards") return "";
  const hs = HIGHLIGHTS.filter(h => h.test(r));
  return hs.length ? `<span class="hl-tags">${hs.map(h => `<span class="hl hl-${h.k}" title="${esc(h.tip)}">${h.icon} ${h.label}</span>`).join("")}</span>` : "";
}
function resultHTML(r){
  const d = cur(), c = r.card, i = A.results.indexOf(r), have = A.mode === "cards" ? haveOf(c) : null;
  let meta = "", tag = "";
  if (r.incl != null){
    const pct = Math.round(r.incl * 100), syn = r.syn != null ? Math.round(r.syn * 100) : null;
    meta = `<div class="bar"><i style="width:${pct}%"></i></div>In ${pct}% of decks${syn != null ? ` · ${syn >= 0 ? "+" : ""}${syn}% synergy` : ""}`;
  }
  if (A.mode === "token" && r.pairs && r.pairs.length) meta = `${esc(c.pt || "")} · made by ${r.pairs.slice(0, 3).map(esc).join(", ")}${r.pairs.length > 3 ? "…" : ""}`;
  else if (r.pairs && r.pairs.length){ meta += `${meta ? "<br>" : ""}Pairs with ${r.pairs.map(esc).join(", ")}`; tag = `<span class="tag">Combo ×${r.pairs.length + (r.incl != null ? 1 : 0)}</span>`; }
  if (r.out) meta = `<span class="rt-out">${esc(r.out)}</span>`;
  if (!meta) meta = esc(c.type);
  let acts;
  if (A.mode === "token"){
    const got = (d.tokens || []).filter(k => k.card.name === c.name).reduce((a, k) => a + qOf(k), 0);
    acts = `<button class="btn ${got ? "" : "primary"}" style="grid-column:1/-1;justify-content:center" data-addtok="${i}" title="Adds it as its own card, so it can got its own art">${got ? `+ Add another (${got} in deck)` : `+ Add to ${A.side === "options" ? "pool" : "deck"}`}</button>`;
  } else if (A.mode !== "cards") acts = `<button class="btn primary" style="grid-column:1/-1;justify-content:center" data-pick="${i}">${A.mode === "partner" ? "Choose as partner" : "Choose"}</button>`;
  else {
    // a card you have: the gold button steps back, you can still add another
    const main = z => (A.side === "deck") === (z === "deck") && (!have || canMulti(c)) ? "primary" : "", got = z => have && have[z] ? " has" : "", tip = z => have && have[z] ? `${have[z]} in your ${z}. Press to add another` : `Add to the ${z}`;
    acts = have && have.cmd ? `<button class="btn done" disabled>Your commander</button>`
      : `<button class="btn ${main("options")}${got("pool")}" data-addto="options" data-i="${i}" title="${tip("pool")}">${addWord(c, have, "pool")}</button><button class="btn ${main("deck")}${got("deck")}" data-addto="deck" data-i="${i}" title="${tip("deck")}">${addWord(c, have, "deck")}</button>`;
    if (canMulti(c)) meta = "Tap the picture for other artworks";
  }
  const ours = canMulti(c) ? null : artFor(c)[0];          // the art it will have when you add it
  return `<div class="rt${have ? " have" : ""}" data-r="${i}" data-have="${esc(JSON.stringify(have))}"><button class="rt-img" data-zoom="${i}" data-img="${esc(ours ? custShow(ours) : sfPic(c.large))}" title="${HOVER.matches ? "" : "Open " + esc(c.name)}"><img src="${esc(ours ? custShow(ours) : c.img)}"${ours || !c.large || c.large === c.img ? "" : ` srcset="${esc(c.img)} 488w, ${esc(sfPic(c.large))} 672w" sizes="${addPx()}px"`} alt="${esc(c.name)}" loading="lazy">${hlBadges(r)}${tag}${haveHTML(have)}</button>
    <div class="rt-meta"><b>${esc(c.name)}</b><span class="price${isPricey(c) ? " pricey" : ""}">${priceText(c)}</span>${meta}</div><div class="rt-acts">${acts}</div></div>`;
}
