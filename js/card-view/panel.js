"use strict";
/* Card view window: layout, details (stats, price, odds) and the action and customize buttons. */
/* Width of the name area on a card (in % of the card): the frame starts at 7.2% and the mana symbols take ~5.5% each from the right. */
function nameFieldWidth(c){
  const n = ((String(c.mana || "").split(" // ")[0]).match(/\{[^}]+\}/g) || []).length;
  return Math.max(40, Math.min(84, 93 - 7.2 - n * 5.5 - (n ? 2 : 0))).toFixed(1);
}
/* the power/toughness field on the card, over the printed one */
function ptOverHTML(c){
  const [x1, y1, x2, y2] = frameOf(c).pt.cover, pc = (v, of) => (v / of * 100).toFixed(2) + "%";
  return `<input class="name-over pt-over" id="artPT" style="left:${pc(x1, 672)};top:${pc(y1, 936)};width:${pc(x2 - x1, 672)};height:${pc(y2 - y1, 936)}" maxlength="7" autocomplete="off" spellcheck="false" inputmode="text" placeholder="${esc(c.pt)}" value="${esc(V.pt)}" title="Click to change power/toughness" aria-label="Power/toughness on the card">`;
}
function renderDetail(){
  const c = V.card;
  $("#detailModal").innerHTML = `<button class="icon-btn dv-close" data-close title="Close">${I.close}</button><div class="dv-scroll">
      <div class="flow" id="flow" tabindex="0" aria-label="Every artwork of this card. Drag, swipe, scroll or use the arrow keys. Click a card to jump to it.">
        <div class="flow-stage" id="flowStage"></div>
        <div class="fl-over" id="flOver"><canvas id="artCanvas" width="1344" height="1872"></canvas><i class="art-hit" id="artHit"></i><span class="yours" id="overTag" aria-hidden="true"></span>
          ${V.editable && V.kind !== "back" ? `<input class="name-over" id="artName" style="width:${nameFieldWidth(c)}%" maxlength="40" autocomplete="off" spellcheck="false" placeholder="${esc(c.name.split(" // ")[0])}" value="${esc(V.name)}" title="Click to rename this card" aria-label="Name on the card"><button class="name-pen" id="namePen" title="Rename this card">${I.pencil}</button>${c.pt ? ptOverHTML(c) : ""}` : ""}</div>
      </div>
      <div class="flow-foot"><div class="flow-cap" id="flowCap"></div>${c.back ? `<button class="btn sm" id="dFlip">${I.flip}Flip</button>` : ""}<input type="range" class="flow-scrub" id="flowScrub" min="0" max="0" value="0" aria-label="Jump to artwork" hidden>${V.editable ? `<div class="flow-tools" id="flowTools"></div>` : ""}</div>
      <div class="dv-box">
        <div class="modal-head"><h2>${esc(c.name)}</h2><div class="dv-info" id="dvInfo"></div>
          <label class="art-find" ${V.kind === "back" ? "hidden" : ""} title="Show only artworks whose set name, set code, artist or year match">${I.search}<span class="af-lbl">Find art</span><input id="artQ" type="search" placeholder="set, artist or year" autocomplete="off" value="${esc(V.artQ || "")}"></label></div>
        <div class="dv-body"><div class="dv-make" id="dvMake"></div><div class="dv-side" id="dvSide"></div><section class="ai-box" id="dvAI" aria-label="Paint with AI" hidden></section><div class="ed-off" id="dvOff" hidden></div></div><div class="dv-bar" id="dvBar"></div>
      </div>
    </div>`;
  renderFlow(); renderDetailParts(); drawArt();
}
function renderDetailParts(){
  if (!V) return;
  const d = cur(), c = V.card, item = V.kind === "item" ? findCard(V.uid) : null;
  const s = V.rec && V.rec.incl != null ? {incl: V.rec.incl, syn: V.rec.syn} : statFor(edhStats(d), c.name);
  const pr = priceOf(c), pa = PRICES[c.id];
  const chips = [];
  if (V.kind !== "commander" && V.kind !== "partner" && V.kind !== "token"){
    if (s){
      const pct = Math.round(s.incl * 100), syn = s.syn != null ? Math.round(s.syn * 100) : null;
      chips.push(`<span class="chip-st" title="Played in ${pct}% of ${esc(cmdKey(d))} decks on EDHREC"><b>${pct}%</b> of decks</span>`);
      if (syn != null) chips.push(`<span class="chip-st" title="Synergy: how much more often it's played with this commander than in other decks that could play it"><b class="${syn > 0 ? "pos" : syn < 0 ? "neg" : ""}">${syn > 0 ? "+" : ""}${syn}%</b> synergy</span>`);
    } else chips.push(`<span class="chip-st" title="Not on ${esc(cmdKey(d))}'s EDHREC page">Not on EDHREC</span>`);
  }
  if (item && item.zone === "deck"){
    const ot = castOnTime(d, item.card);
    if (ot) chips.push(`<span class="chip-st ${ot.p >= .8 ? "ok" : ot.p < .5 ? "bad" : ""}" title="Chance to have enough mana, in its colors, to cast it by turn ${ot.turn} (its mana value). From your deck's lands, mana rocks and mana creatures: opening 7 plus one draw a turn from 99 cards, on the play."><b>${Math.round(ot.p * 100)}%</b> on time (turn ${ot.turn})</span>`);
  }
  chips.push(`<span class="chip-st price${isPricey(c) ? " pricey" : ""}" title="The cheapest printing's price is what counts (expensive marking, totals)."><b>${pr ? fmtMoney(pr.v, pr.sym) : "–"}</b> cheapest</span>`);
  if (V.rec && V.rec.pairs && V.rec.pairs.length) chips.push(`<span class="chip-st" title="Also played with ${V.rec.pairs.map(esc).join(", ")}">Combo ×${V.rec.pairs.length}</span>`);
  // only what the card itself doesn't say: no type, rules text, cost or power/toughness here (the owner's wish)
  $("#dvInfo").innerHTML = V.kind === "back" ? `<p class="ed-say">The back of every card in this deck, when you print it and on the Play table.</p>` : `<div class="chip-row">${chips.join("")}</div>
    <div class="dv-links"><a href="https://edhrec.com/cards/${slugify(c.name)}" target="_blank" rel="noopener">EDHREC ↗</a><a href="https://scryfall.com/search?q=${encodeURIComponent(`!"${c.name.split(" // ")[0]}"`)}" target="_blank" rel="noopener">Scryfall ↗</a><a href="https://www.cardmarket.com/en/Magic/Products/Search?searchString=${encodeURIComponent(c.name.split(" // ")[0])}" target="_blank" rel="noopener">Cardmarket ↗</a></div>`;
  let acts = "";
  if (roDeck(d) && V.kind !== "add"){
    acts = `<span class="note">${esc(ownerName(d))}’s deck · view only</span>`;
  } else if (V.kind === "commander"){
    acts = `<button class="btn" data-d="changeCmd">Change commander</button>${d.partner ? "" : partnerQuery(d.commander) ? `<button class="btn" data-d="addPartner">+ Partner</button>` : ""}<button class="btn" data-d="cardBack" title="The back of every card in this deck, for printing and the Play table">Card back</button>`;
  } else if (V.kind === "token"){
    const k = (d.tokens || []).find(x => x.uid === V.uid);
    acts = k ? `<span class="qty-big" title="How many of this token"><button data-d="dec" title="One fewer">−</button><b>${qOf(k)}</b><button data-d="inc" title="One more">+</button></span>` : "";
  } else if (V.kind === "partner"){
    acts = `<button class="btn" data-d="changePartner">Change partner</button><button class="btn danger" data-d="removePartner">${I.trash}Remove</button>`;
  } else if (item){
    // swiped to another artwork: add it next to the one you have, instead of changing that one
    const many = canMulti(c) || item.bucket === "Land";
    acts = (canMulti(c) ? `<span class="qty-big" title="How many of this artwork"><button data-d="dec" title="One fewer">−</button><b>${qOf(item)}</b><button data-d="inc" title="One more">+</button></span>` : "")
      + (V.pick || !many ? "" : V.selKey !== V.startKey ? `<button class="btn primary" data-d="addArt" title="Keeps the one you have and adds this artwork as another card">+ Add this one too</button>`
      : `<span class="note add-hint">Swipe to another artwork to add it too</span>`);
  } else if (V.kind === "add"){
    if (A.mode === "token") acts = `<button class="btn primary" data-d="addTok" title="Adds it with the artwork and edits shown above">+ Add to ${A.side === "options" ? "pool" : "deck"}</button>`;
    else if (A.mode === "commander" || A.mode === "partner") acts = `<button class="btn primary" data-d="pick">${A.mode === "partner" ? "Choose as partner" : "Choose as commander"}</button>`;
    else {
      const h = haveOf(c), main = z => (A.side === "deck") === (z === "deck") && (!h || canMulti(c)) ? "primary" : "";
      acts = h && h.cmd ? `<span class="note">Your commander</span>` : `<button class="btn ${main("options")}${h && h.pool ? " has" : ""}" data-d="addPool" title="${h && h.pool ? "Add another" : "Adds it"} with the artwork shown above">${addWord(c, h, "pool")}</button><button class="btn ${main("deck")}${h && h.deck ? " has" : ""}" data-d="addDeck" title="${h && h.deck ? "Add another" : "Adds it"} with the artwork shown above">${addWord(c, h, "deck")}</button>`;
    }
  }
  setHTML($("#dvMake"), makeHTML()); $("#dvMake").hidden = !$("#dvMake").childElementCount;
  $("#dvSide").innerHTML = `<div class="dv-acts">${acts}</div>${V.editable ? editHTML() : ""}`; $("#dvBar").innerHTML = V.editable ? barHTML() : ""; $("#dvBar").hidden = !V.editable; $("#detailModal").classList.toggle("mine", V.editable && mineNow()); $("#detailModal").classList.toggle("pick", !!V.pick); drawMini(); asUpdate(); if (!AS) asBox(); drawOff(); if ($("#flowTools")) setHTML($("#flowTools"), toolsHTML());
}
/* What you can change on your own artwork, in two parts: its picture (and the AI under it: studio.js) and the text. A printing or somebody else's stays as it is: only the bar at the bottom then. */
const ED_SWAP = `<svg class="i" viewBox="0 0 24 24"><path d="M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4"/></svg>`;
const BACK_SAY = `<p class="ed-say">The picture covers the whole back. Choose one that looks good on every card: the outermost edge can be cut off a little.</p>`;
const MODES = [["frame", "Art window", "The picture fills the art window. The card’s own frame and text stay."], ["full", "Full art", "The picture covers the whole card, and the app writes the text on it. You can change that under Text."], ["whole", "Whole card", "The picture is a whole card already, with its own frame and text."]];
/* Download and throw away belong to the whole artwork, so they stand right under it, beside the bar you slide with (their place is kept free under a printing: nothing moves when you swipe). */
function toolsHTML(){
  if (!mineNow() || V.pick || ((draftNow() || {}).state || "ok") !== "ok") return "";
  return `${blankNow() ? "" : `<button class="icon-btn" id="artDown" title="Download the card as a picture" aria-label="Download">${I.save}</button>`}<button class="icon-btn" id="custRemove" title="Throw this artwork away" aria-label="Throw away">${I.trash}</button>`;
}
/* Under a printing stands the same as under your own artwork, only grey (the owner's wish: you see at once what you can do, and that Make new artwork comes first).
   It is only a picture of the real thing: nothing in it can be pressed or read out, a tap on it points to the button. */
function drawOff(){
  const e = $("#dvOff"), on = V.editable && !mineNow() && !V.pick; const was = !e.hidden; e.hidden = !on;
  if (!on){ if (was && mineNow()){ const m = $("#detailModal"); m.classList.add("wake"); setTimeout(() => m.classList.remove("wake"), 480); } return; }
  const c = V.card, seg = (cls, l) => `<div class="${cls} seg">${l.map((x, i) => `<button class="${i ? "" : "on"}">${x}</button>`).join("")}</div>`;
  setHTML(e, `<div inert aria-hidden="true"><div class="dv-edit"><div class="ed-head"><img class="ed-mini" src="${esc(c.img)}" alt=""><div class="ed-side">${V.kind === "back" ? BACK_SAY : seg("ed-kinds", MODES.map(([m, l]) => `<i class="kd kd-${m}"></i>${l}`))}${V.kind === "back" ? "" : seg("ed-tabs", ["Picture", "Text"])}</div></div>
      ${V.kind === "back" ? "" : `<p class="ed-say">${MODES[0][2]}</p>`}
      <div class="ed-btns ed-src"><button class="btn sm">${I.upload}Upload a picture</button><button class="btn sm">${I.decks}My pictures</button></div></div>
    <div class="ai-box"><h3>${I.sparkle}<span>Paint with AI</span></h3><div class="as-comp"><p>Describe the picture, like “a squirrel queen on a velvet throne”</p><div class="as-row"><span class="as-opt md">${I.brush}<span>Draw</span></span><span class="btn ch-send">${I.send}</span></div></div></div></div>`);
}
$("#detailModal").addEventListener("click", e => {
  if (!V || !e.target.closest("#dvOff")) return; const b = $("#artNew"); if (!b) return; b.scrollIntoView({block: "nearest", behavior: REDUCED.matches ? "auto" : "smooth"});
  b.animate([{transform: "none", boxShadow: "0 0 0 0 rgba(217,171,79,.9)"}, {transform: "scale(1.03)", offset: .3}, {transform: "none", boxShadow: "0 0 0 12px rgba(217,171,79,0)"}], {duration: 620, easing: "ease-out"});
});
/* The way to your own artwork: at the top beside the card, the same button at the same place on every card of the row (the owner's wish: nobody should overlook it, and nothing jumps when you swipe). */
function makeHTML(){
  if (!V.editable || V.pick) return ""; const off = mineNow() && (blankNow() || draftWaits());
  return `<button class="btn ed-make" id="artNew" ${off ? "disabled" : ""} title="Starts from this card, which stays as it is">${I.sparkle}Make new artwork</button>`;
}
function editHTML(){
  const c = V.card, mine = mineNow(), v = draftNow();
  if (V.pick) return `<p class="ed-say"><b>Choose the original.</b> Swipe through the row or drag the bar under it.${V.user ? " Your picture is already in each of them." : ""} Your artwork then stands right beside it.</p>`;
  if (!mine) return "";
  if (v && v.state !== "ok") return `<div class="dv-edit"><p class="ed-say${v.state === "err" ? " bad" : ""}">${v.state === "err" ? esc(v.err) : `Being painted: “${esc(aiShort(v.ask))}”. You can close this and go on with your deck meanwhile.`}</p><div class="ed-btns">${v.state === "err" ? `<button class="btn sm" id="artAgain">Try again</button>` : ""}<button class="btn sm" id="custRemove">${v.state === "err" ? "Remove" : "Stop"}</button></div></div>`;
  const bk = V.kind === "back", tab = V.tab === "text" && !bk ? "text" : "pic", full = V.mode === "full", pic = V.user || V.userKey || (slotOf(V.cid) || {}).draft;
  return `<div class="dv-edit ${V.dirty ? "dirty" : ""}">
    <div class="ed-head"><canvas id="edMini" class="ed-mini" width="378" height="528" title="To the big card"></canvas><div class="ed-side">${bk ? BACK_SAY : `<div class="ed-kinds seg" role="group" aria-label="What the picture covers">${MODES.map(([m, l, t]) => `<button data-mode="${m}" class="${V.mode === m ? "on" : ""}" title="${t}"><i class="kd kd-${m}"></i>${l}</button>`).join("")}</div><div class="ed-tabs seg" role="tablist">${[["pic", "Picture"], ["text", "Text"]].map(([k, l]) => `<button role="tab" data-tab="${k}" aria-selected="${tab === k}" class="${tab === k ? "on" : ""}">${l}</button>`).join("")}</div>`}</div></div>
    ${tab === "pic" ? `${bk ? "" : `<p class="ed-say">${MODES.find(m => m[0] === V.mode)[2]}${V.mode === "whole" && !pic ? " Upload one, or let the AI make it (it can misspell)." : ""}</p>`}
      <div class="ed-btns ed-src"><button class="btn sm" id="artUpload" title="A photo, a drawing, any picture. You can also drop a file on the card, or paste one with Ctrl + V.">${I.upload}Upload a picture</button><button class="btn sm" id="artMine" title="Pictures you made or uploaded before, also for other cards">${I.decks}My pictures</button></div>
      ${V.user ? `<div class="ed-row ed-zoom"><span class="ed-lbl">Zoom</span><div class="ed-btns"><input type="range" id="artZoom" min="1" max="${Math.max(ZMAX, V.zoom).toFixed(2)}" step="0.01" value="${V.zoom}" aria-label="Zoom"></div></div><p class="ed-tip">Drag the picture on the card to move it, ${HOVER.matches ? "scroll" : "pinch"} to zoom.</p>` : ""}
      ${V.mode === "frame" && V.prints.length > 1 ? `<div class="ed-from"><img src="${esc(V.custBase.img)}" alt=""><div><span>Original card <b>${esc(V.custBase.set || "this printing")}</b></span><button class="btn sm" id="pickOpen" title="Keep your picture and choose another original around it, in the slider">${ED_SWAP}Change original</button></div></div>` : ""}`
    : `<div class="ed-row"><span class="ed-lbl">Name</span><span class="ed-field"><input id="artName2" maxlength="40" autocomplete="off" spellcheck="false" placeholder="${esc(c.name.split(" // ")[0])}" value="${esc(V.name)}" aria-label="Name on the card"><button class="x" id="nameClear" title="Use the real name" aria-label="Use the real name">×</button></span></div>
      ${c.pt ? `<div class="ed-row"><span class="ed-lbl">Stats</span><span class="ed-field ed-pt"><input id="artPT2" maxlength="7" autocomplete="off" spellcheck="false" placeholder="${esc(c.pt)}" value="${esc(V.pt)}" aria-label="Power/toughness on the card"><button class="x" id="ptClear" title="Use the real power/toughness" aria-label="Use the real power/toughness">×</button></span></div>` : ""}
      ${full ? `<div class="ed-row"><span class="ed-lbl">See-through</span><div class="ed-btns"><input type="range" id="lookA" min="0" max="100" step="1" value="${lookPct(V.look)}" aria-label="How see-through the text boxes are" title="Left: solid boxes. Right: no boxes, only the text"></div></div>${lookHTML(V.look, frontOf(V.custBase || V.card).text, "look")}` : `<p class="ed-say">With <b>Full art</b> you can change the boxes and the rules text too.</p>`}`}
    <input type="file" id="artFile" accept="image/*" hidden></div>`;
}
/* The bar at the bottom, always in sight: use what is in the middle. */
function barHTML(){
  if (V.pick) return `<button class="btn" id="pickNo">Cancel</button><button class="btn primary" id="pickYes">Use this original</button>`;
  const other = V.selKey !== V.startKey;
  return `${V.kind === "add" ? "" : `<button class="btn save-btn" id="artSave" ${V.dirty ? "" : "disabled"}>${!other && !V.dirty ? (V.kind === "back" ? "✓ In use" : "✓ On the card") : other ? "Use this artwork" : "Save changes"}</button>`}`;
}
/* For full art, in Customize and in the AI art window (card-text.js; id tells their fields apart): size, color and words of the text the app writes. Everything is automatic until you change it. */
function lookHTML(look, real, id){
  const k = look || {}, c = k.c || "", own = c.startsWith("#"), size = Math.round((k.s || 1) * 100);
  return `<div class="ed-row"><span class="ed-lbl">Text size</span><div class="ed-btns look-size"><button class="pm" data-look="s-" aria-label="Smaller text"${size <= 60 ? " disabled" : ""}>−</button><output>${size === 100 ? "Automatic" : size + "%"}</output><button class="pm" data-look="s+" aria-label="Bigger text"${size >= 160 ? " disabled" : ""}>+</button></div></div>
      <div class="ed-row ed-wide"><span class="ed-lbl">Boxes</span><div class="ed-btns"><div class="seg">${[["", "Automatic"], ["light", "Light"], ["card", "Card color"]].map(([v, l]) => `<button data-look="c:${v}" class="${c === v ? "on" : ""}">${l}</button>`).join("")}</div><label class="look-own${own ? " on" : ""}" title="Your own color"><input type="color" id="${id}C" value="${own ? esc(c) : "#3a2a5c"}" aria-label="Your own color"></label></div></div>
      <div class="ed-row ed-wide"><span class="ed-lbl">Rules text</span><div class="ed-btns"><textarea id="${id}T" rows="4" spellcheck="false" aria-label="Rules text on the card">${esc(k.t != null ? k.t : real)}</textarea><span class="note look-tip">{G} makes a symbol, *stars* make italics</span>${k.t != null ? `<button class="btn sm" data-look="t">Real text again</button>` : ""}</div></div>
      ${Object.keys(k).length ? `<div class="ed-row ed-all"><div class="ed-btns"><button class="btn sm" data-look="auto">Everything automatic</button></div></div>` : ""}`;
}
/* One setting; an empty value makes it automatic again. */
function lookSet(what, val){ const k = {...V.look}; if (val == null) delete k[what]; else k[what] = val; V.look = Object.keys(k).length ? k : null; drawArt(); }
