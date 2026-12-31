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
        <div class="fl-over" id="flOver"><canvas id="artCanvas" width="1344" height="1872"></canvas>
          ${V.editable ? `<input class="name-over" id="artName" style="width:${nameFieldWidth(c)}%" maxlength="40" autocomplete="off" spellcheck="false" placeholder="${esc(c.name.split(" // ")[0])}" value="${esc(V.name)}" title="Click to rename this card" aria-label="Name on the card"><button class="name-pen" id="namePen" title="Rename this card">${I.pencil}</button>${c.pt ? ptOverHTML(c) : ""}` : ""}</div>
      </div>
      <div class="flow-foot"><div class="flow-cap" id="flowCap"></div>${c.back ? `<button class="btn sm" id="dFlip">${I.flip}Flip</button>` : ""}<input type="range" class="flow-scrub" id="flowScrub" min="0" max="0" value="0" aria-label="Jump to artwork" hidden></div>
      <div class="dv-box">
        <div class="modal-head"><h2>${esc(c.name)} <span class="mana">${manaHTML(c.mana)}</span></h2>
          <label class="art-find" title="Show only artworks whose set name, set code, artist or year match">${I.search}<span class="af-lbl">Find art</span><input id="artQ" type="search" placeholder="set, artist or year" autocomplete="off" value="${esc(V.artQ || "")}"></label></div>
        <div class="dv-body"><div class="dv-info" id="dvInfo"></div><div class="dv-side" id="dvSide"></div></div>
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
  const ap = printPrice(c);
  chips.push(`<span class="chip-st price${isPricey(c) ? " pricey" : ""}" title="The cheapest printing's price is what counts (expensive marking, totals). This artwork's own price is shown for interest."><b>${pr ? fmtMoney(pr.v, pr.sym) : "–"}</b> cheapest${ap && (!pr || Math.abs(ap.v - pr.v) >= .01) ? ` <span class="sub">· this art ${fmtMoney(ap.v, ap.sym)}</span>` : ""}</span>`);
  if (V.rec && V.rec.pairs && V.rec.pairs.length) chips.push(`<span class="chip-st" title="Also played with ${V.rec.pairs.map(esc).join(", ")}">Combo ×${V.rec.pairs.length}</span>`);
  $("#dvInfo").innerHTML = `<div class="type-line">${esc(c.type)}${centerIsCustom() && V.name.trim() ? ` · printed as “${esc(V.name.trim())}”` : ""}${centerIsCustom() && String(V.pt || "").trim() && c.pt ? ` · printed as ${esc(String(V.pt).trim())}` : ""}</div>
    <div class="oracle">${manaHTML(c.text)}</div>${c.pt ? `<div class="pt">${esc(c.pt)}</div>` : ""}
    <div class="chip-row">${chips.join("")}</div>
    <div class="dv-links"><a href="https://edhrec.com/cards/${slugify(c.name)}" target="_blank" rel="noopener">EDHREC ↗</a><a href="https://scryfall.com/search?q=${encodeURIComponent(`!"${c.name.split(" // ")[0]}"`)}" target="_blank" rel="noopener">Scryfall ↗</a><a href="https://www.cardmarket.com/en/Magic/Products/Search?searchString=${encodeURIComponent(c.name.split(" // ")[0])}" target="_blank" rel="noopener">Cardmarket ↗</a></div>`;
  let acts = "";
  if (roDeck(d) && V.kind !== "add"){
    acts = `<span class="note">${esc(ownerName(d))}’s deck · view only</span>`;
  } else if (V.kind === "commander"){
    acts = `<button class="btn" data-d="changeCmd">Change commander</button>${d.partner ? "" : partnerQuery(d.commander) ? `<button class="btn" data-d="addPartner">+ Partner</button>` : ""}`;
  } else if (V.kind === "token"){
    const k = (d.tokens || []).find(x => x.uid === V.uid);
    acts = k ? `<span class="qty-big" title="How many of this token"><button data-d="dec" title="One fewer">−</button><b>${qOf(k)}</b><button data-d="inc" title="One more">+</button></span>` : "";
  } else if (V.kind === "partner"){
    acts = `<button class="btn" data-d="changePartner">Change partner</button><button class="btn danger" data-d="removePartner">${I.trash}Remove</button>`;
  } else if (item){
    // swiped to another artwork: add it next to the one you have, instead of changing that one
    const many = canMulti(c) || item.bucket === "Land";
    acts = (canMulti(c) ? `<span class="qty-big" title="How many of this artwork"><button data-d="dec" title="One fewer">−</button><b>${qOf(item)}</b><button data-d="inc" title="One more">+</button></span>` : "")
      + (V.rebase || !many ? "" : V.selKey !== V.startKey ? `<button class="btn primary" data-d="addArt" title="Keeps the one you have and adds this artwork as another card">+ Add this one too</button>`
      : `<span class="note add-hint">Swipe to another artwork to add it too</span>`);
  } else if (V.kind === "add"){
    if (A.mode === "token") acts = `<button class="btn primary" data-d="addTok" title="Adds it with the artwork and edits shown above">+ Add to ${A.side === "options" ? "pool" : "deck"}</button>`;
    else if (A.mode === "commander" || A.mode === "partner") acts = `<button class="btn primary" data-d="pick">${A.mode === "partner" ? "Choose as partner" : "Choose as commander"}</button>`;
    else {
      const h = haveOf(c);
      acts = h && h.cmd ? `<span class="note">Your commander</span>` : `<button class="btn ${A.side === "deck" ? "" : "primary"}" data-d="addPool" title="Adds it with the artwork shown above">+ Card pool</button><button class="btn ${A.side === "deck" ? "primary" : ""}" data-d="addDeck" title="Adds it with the artwork shown above">+ Deck</button>${h ? `<span class="note have-note">✓ You have ${h.deck ? `${h.deck} in the deck` : ""}${h.deck && h.pool ? " and " : ""}${h.pool ? `${h.pool} in the card pool` : ""}</span>` : ""}`;
    }
  }
  let edit = "";
  if (V.editable){
    const hint = V.rebase ? "Swipe to pick the card under this version" : V.dirty ? "Unsaved changes" : centerIsCustom() ? `Editing your version${V.custs.length > 1 ? " " + custNumber(V.cid) : ""}` : V.custs.length ? "Swipe to your versions, or edit this one to make a new one" : "Rename, change power/toughness or upload art to make your own version";
    edit = `<div class="dv-edit ${V.dirty ? "dirty" : ""}">
      <div class="ed-head"><span class="ed-title">✦ Customize</span><span class="ed-hint">${hint}</span></div>
      <div class="ed-row"><span class="ed-lbl">${I.pencil}Name</span><span class="ed-field"><input id="artName2" maxlength="40" autocomplete="off" spellcheck="false" placeholder="${esc(c.name.split(" // ")[0])}" value="${esc(V.name)}" aria-label="Name on the card">${V.name ? `<button class="x" id="nameClear" title="Use the real name">×</button>` : ""}</span></div>
      ${c.pt ? `<div class="ed-row"><span class="ed-lbl"><svg class="i" viewBox="0 0 24 24"><path d="M14 3h7v7L10 21l-7-7z"/><path d="M7 17l-4 4"/></svg>P/T</span><span class="ed-field ed-pt"><input id="artPT2" maxlength="7" autocomplete="off" spellcheck="false" placeholder="${esc(c.pt)}" value="${esc(V.pt)}" aria-label="Power/toughness on the card">${V.pt ? `<button class="x" id="ptClear" title="Use the real power/toughness">×</button>` : ""}</span></div>` : ""}
      <div class="ed-row"><span class="ed-lbl">${I.brush}Art</span><div class="ed-btns">
        <button class="btn sm on" id="artAI" title="Make new art with AI: talk about it, change this card's art, use your own photos, and go back and forth between versions">${artBtnHTML()}</button>
        <button class="btn sm" id="artUpload" title="Use any picture: a photo, a drawing, AI-made art. You can also drop a picture file on the card.">${I.upload}Upload</button>
        <button class="btn sm" id="artPaste" title="Use the picture you copied in another app">${I.paste}Paste</button>
        <button class="btn sm" id="artMine" title="Use one of the pictures you made or uploaded before, also from other cards">${I.decks}My pictures</button>
        </div></div>
      ${V.user ? `<div class="ed-row ed-wide"><span class="ed-lbl">Covers</span><div class="ed-btns">
        <div class="seg">${[["frame", "Art window", "Only the picture window; the card's real frame and text stay. Drag the gold corners to fit the window"], ["full", "Full art", "Your picture covers the whole card; the app writes the real name, cost, type and rules text on it"], ["whole", "Finished", "Your picture is a whole card already. A name or power/toughness you type is written over the one in the picture"]].map(([m, l, t]) => `<button data-mode="${m}" class="${V.mode === m ? "on" : ""}" title="${t}">${l}</button>`).join("")}</div>
        <button class="icon-btn" id="artDrop" title="Take your picture off the card" aria-label="Remove picture">${I.trash}</button></div></div>
      <div class="ed-row ed-zoom"><span class="ed-lbl">Zoom</span><div class="ed-btns"><input type="range" id="artZoom" min="1" max="6" step="0.01" value="${V.zoom}" aria-label="Zoom" title="Zoom. On the card: pinch with two fingers, or use the scroll wheel"></div></div>
      ${V.mode === "full" ? `<div class="ed-row"><span class="ed-lbl">See-through</span><div class="ed-btns"><input type="range" id="lookA" min="0" max="100" step="1" value="${Math.round(100 - 100 * (V.look && V.look.a != null ? V.look.a : LOOK_A))}" aria-label="How see-through the text boxes are" title="Left: solid boxes. Right: no boxes, only the text"></div></div>` : ""}
      <p class="ed-tip">Drag the picture on the card to move it, ${HOVER.matches ? "scroll" : "pinch"} to zoom, double-${HOVER.matches ? "click" : "tap"} to reset.</p>` : ""}
      <details class="ed-more"${V.more || V.rebase ? " open" : ""}><summary>More</summary><div class="ed-in">
      ${V.user && V.mode === "full" ? lookHTML() : ""}
      ${V.hasCust ? `<div class="ed-row"><span class="ed-lbl">${I.copy}Base</span><div class="ed-btns">${V.rebase
          ? `<span class="note">Swipe above, then</span><button class="btn sm primary" id="rebaseDone">Done</button>`
          : `<span class="note base-name" title="The official card your version is built on">${esc(V.custBase.set || "This printing")}</span><button class="btn sm" id="rebaseStart" title="Keep your customization and swipe to put it on another printing">Change base card</button>`}</div></div>` : ""}
      <div class="ed-row ed-all"><div class="ed-btns">
        <button class="btn sm" id="custNew" title="${centerIsCustom() ? "Make another version, starting as a copy of this one" : "Start a new customized version of this printing"}">${I.copy}New version</button>
        <button class="btn sm" id="artOrig" title="Download the card's official art">Download original art</button>
        ${V.cid ? `<button class="btn sm danger" id="custRemove" title="Delete this customized version">${I.trash}Remove version</button>` : ""}</div></div>
      </div></details>
      <input type="file" id="artFile" accept="image/*" hidden>
      <div class="ed-foot">
        <span class="ed-save">${V.kind === "add" ? `<span class="note" title="Your edits come along when you add the card">Kept when you add it</span>` : `<button class="btn sm save-btn" id="artSave" ${V.dirty ? "" : "disabled"}>Save changes</button>`}</span></div></div>`;
  }
  $("#dvSide").innerHTML = `<div class="dv-acts">${acts}</div>${edit}`;
}
/* More, for full art: size, color and words of the text the app writes. Everything is automatic until you change it. */
function lookHTML(){
  const k = V.look || {}, c = k.c || "", own = c.startsWith("#"), real = frontOf(V.custBase || V.card).text, size = Math.round((k.s || 1) * 100);
  return `<div class="ed-row"><span class="ed-lbl">Text size</span><div class="ed-btns look-size"><button class="pm" data-look="s-" aria-label="Smaller text"${size <= 60 ? " disabled" : ""}>−</button><output>${size === 100 ? "Automatic" : size + "%"}</output><button class="pm" data-look="s+" aria-label="Bigger text"${size >= 160 ? " disabled" : ""}>+</button></div></div>
      <div class="ed-row ed-wide"><span class="ed-lbl">Boxes</span><div class="ed-btns"><div class="seg">${[["", "Automatic"], ["light", "Light"], ["card", "Card color"]].map(([v, l]) => `<button data-look="c:${v}" class="${c === v ? "on" : ""}">${l}</button>`).join("")}</div><label class="look-own${own ? " on" : ""}" title="Your own color"><input type="color" id="lookC" value="${own ? esc(c) : "#3a2a5c"}" aria-label="Your own color"></label></div></div>
      <div class="ed-row ed-wide"><span class="ed-lbl">Rules text</span><div class="ed-btns"><textarea id="lookT" rows="4" spellcheck="false" aria-label="Rules text on the card">${esc(k.t != null ? k.t : real)}</textarea><span class="note look-tip">{G} makes a symbol, *stars* make italics</span>${k.t != null ? `<button class="btn sm" data-look="t">Real text again</button>` : ""}</div></div>
      ${Object.keys(k).length ? `<div class="ed-row ed-all"><div class="ed-btns"><button class="btn sm" data-look="auto">Everything automatic</button></div></div>` : ""}`;
}
/* One setting; an empty value makes it automatic again. */
function lookSet(what, val){ const k = {...V.look}; if (val == null) delete k[what]; else k[what] = val; V.look = Object.keys(k).length ? k : null; drawArt(); }
