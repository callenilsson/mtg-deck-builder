"use strict";
/* Choosing examples for the AI ("+", Artworks): any card in Magic, as the full cards you know, with all its artworks in the same slider as the card view; or the art you all made, AI and uploads apart.
   Opened by openPics({s, add: []}) in the Pictures window; picsFor.add = what you chose, in order ("p:" + a printing, a version's id, "c:" + a version on a card of a deck). */
const EX = {tab: "magic", q: "", cards: null, card: null, prints: null, find: "", sel: "", seen: new Map(), loading: false};
let exT = 0;
/* Its slider: the same one as in the card view (CARD_ROW in card-view/coverflow.js says what each of these is; swipe.js moves both). */
const EX_ROW = {flow: "#exFlow", stage: "#exStage", fi: 0, pos: null, fm: null, on: () => !!(picsFor && EX.card && $("#exFlow")), count: () => exList().length, token: () => EX.card, flying: () => false, skip: () => false, go: (i, settle) => exGo(i, settle), layout: () => exPlace()};
const prKeep = (s, key) => { const p = [...(V ? V.prints : []), ...(EX.prints || []), ...[...EX.seen.values()].flat()].find(p => "p:" + p.id === key); if (p) (s.pr = s.pr || {})[p.id] = plainPrint(p); };
function exReset(){ clearTimeout(exT); exStop(); Object.assign(EX, {tab: "magic", q: "", cards: null, card: null, prints: null, find: "", sel: ""}); $("#picsModal").classList.remove("ex", "row"); }
const exNum = key => { const i = picsFor.add.indexOf(key); return i < 0 ? 0 : picsFor.s.refs.length + i + 1; };

/* ---------- the window ---------- */
function exDraw(fresh){
  const m = $("#picsModal"); if (fresh || !$("#exBody")){
    m.classList.add("ex"); m.dataset.sig = "";
    m.innerHTML = `<div class="modal-head"><button class="icon-btn" id="exBack" title="Back to the cards" aria-label="Back to the cards" hidden><svg class="i" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><h2 id="exHead"></h2><button class="icon-btn" data-close title="Close" aria-label="Close">${I.close}</button></div>
      <div class="ex-top"><div class="seg" id="exTabs" role="tablist"><button role="tab" data-extab="magic">Magic cards</button><button role="tab" data-extab="ours">Your art</button></div><label class="pics-q">${I.search}<input type="search" id="exQ" autocomplete="off" spellcheck="false"></label></div>
      <div class="modal-body" id="exBody"></div><div class="ap-foot" id="exFoot"></div>`;
  }
  m.classList.toggle("row", !!EX.card); $("#exBack").hidden = !EX.card; asPut($("#exHead"), EX.card ? `${esc(aiFront(EX.card.name))}` : `Choose examples<small>for the AI to go by</small>`);
  m.querySelectorAll("[data-extab]").forEach(b => { const on = b.dataset.extab === EX.tab; b.classList.toggle("on", on); b.setAttribute("aria-selected", on); });
  const q = $("#exQ"); q.placeholder = EX.card ? "Set, artist or year" : EX.tab === "magic" ? "Search any Magic card" : "Search a card, deck or person"; q.setAttribute("aria-label", q.placeholder); const val = EX.card ? EX.find : EX.q; if (q.value !== val) q.value = val;
  if (EX.card) exRow(); else exGrid(); exFoot();
}
/* A real card, whole, as you know it; with how many of its artworks you chose. */
function exCard(c){ const n = picsFor.add.filter(k => aiFront((prOf(picsFor.s, k) || {}).name) === aiFront(c.name)).length; return `<button class="ex-c${n ? " on" : ""}" data-excard="${esc(c.name)}" title="See the artworks of ${esc(aiFront(c.name))}"><span><img src="${esc(plainPrint(c).img)}" alt="" loading="lazy" decoding="async">${n ? `<i class="ap-n">${n}</i>` : ""}</span><b>${esc(aiFront(c.name))}</b></button>`; }
const exKnown = () => { const d = cur(); return [...new Map([picsFor.s.card, ...cmdrs(d), ...d.cards.filter(k => k.zone === "deck").map(k => k.card), ...d.cards.map(k => k.card)].filter(c => c && c.img).map(c => [aiFront(c.name), c])).values()]; };
function exGrid(){
  const b = $("#exBody"), sect = (t, l, small = "") => l.length ? `<h3 class="pics-h">${t}${small ? ` <small>${small}</small>` : ""}</h3><div class="ex-grid">${l.join("")}</div>` : ""; let h = "";
  if (EX.tab === "magic"){
    const s = picsFor.s, q = EX.q.trim();
    if (q.length > 1) h = EX.cards === "off" ? `<p class="ai-none">Scryfall can’t be reached right now.</p>` : !EX.cards ? `<h3 class="pics-h">Searching…</h3><div class="ex-grid">${`<span class="ex-c"><span></span><b>&nbsp;</b></span>`.repeat(8)}</div>` : EX.cards.length ? sect("Found in all of Magic", EX.cards.map(exCard), "tap one to see its artworks") : `<p class="ai-none">No card is called that.</p>`;
    else { const own = aiFront(s.name), l = exKnown(); h = sect("This card", l.filter(c => aiFront(c.name) === own).map(exCard), "tap it to see its artworks") + sect("Cards in this deck", l.filter(c => aiFront(c.name) !== own && !/^Basic/.test(c.type)).map(exCard)); }
  } else h = exOurs(sect);
  const top = b.scrollTop, tab = b.dataset.tab; if (asPut(b, h)){ picFill(b); b.scrollTop = tab === EX.tab + EX.q ? top : 0; } b.dataset.tab = EX.tab + EX.q;
}
/* What you all made: drawn by the AI, uploaded, and what is on cards without the app knowing how it was made. This card's come first. */
function exOurs(sect){
  const {s: to, add} = picsFor, me = aiFront(to.name), all = [...ART.values()].flatMap(s => s.vers.filter(v => v.state === "ok").map(v => ({s, v}))), ids = new Set(all.map(x => x.v.id)), cids = new Set(all.map(x => x.v.cid).filter(Boolean)), ws = EX.q.toLowerCase().split(/\s+/).filter(Boolean);
  const box = (key, tall, img, name, small, words) => { if (!ws.every(w => `${name} ${small} ${words}`.toLowerCase().includes(w))) return ""; const n = exNum(key), had = to.refs.includes(key); return `<div class="ap ok${tall ? " tall" : ""}${n ? " on" : ""}${had ? " had" : ""}"><button class="ap-pic" data-extake="${esc(key)}" title="${had ? "Already added" : n ? "Chosen: tap to leave it out" : "Choose this one"}"${had ? " disabled" : ""} aria-pressed="${!!n}">${img}${had ? `<i class="ap-n">✓</i>` : n ? `<i class="ap-n">${n}</i>` : ""}</button><b class="ap-nm"><span>${esc(name)}</span>${small ? `<small>${esc(small)}</small>` : ""}</b></div>`; };
  const rank = x => x.s === to ? 0 : aiFront(x.s.name) === me ? 1 : x.s.deck === to.deck ? 2 : 3, deck = id => S.decks[id] ? displayName(S.decks[id]) : "";
  const vers = mine => all.filter(x => !!x.v.mine === mine && !(x.v.copy && ids.has(x.v.copy))).sort((a, b) => rank(a) - rank(b) || (b.v.at || 0) - (a.v.at || 0)).map(({s, v}) => box(v.id, v.kind !== "frame", `<img alt="" data-pic="${v.id}">`, aiFront(s.name), s.deck === to.deck ? "" : deck(s.deck), `${v.ask || ""} ${deck(s.deck)}`)).filter(Boolean);
  const made = custsAll("", to.deck).filter(x => x.k.artKey && !cids.has(x.k.cid)).sort((a, b) => (b.name === me) - (a.name === me)).map(x => box(x.key, true, `<img alt="" data-cust="${esc(x.key)}">`, x.name, custFrom(x.d), `${ownerName(x.d)} ${x.k.name || ""}`)).filter(Boolean);
  const pics = (t, l, small) => sect(t, l, small).replace('class="ex-grid"', 'class="pics"');
  return pics("Drawn by AI", vers(false)) + pics("Uploaded", vers(true)) + pics("On cards in your decks", made) || `<p class="ai-none">${ws.length ? "Nothing found." : "No art of your own yet. What the AI draws and what you upload stands here."}</p>`;
}
/* What you chose so far, always in sight, with the numbers you can use in your words. */
function exFoot(){
  const {s, add} = picsFor; asPut($("#exFoot"), `<div class="ai-refs">${add.length ? add.map(k => `<span class="ai-ref">${refImg(s, k)}<i>${exNum(k)}</i><button data-exun="${esc(k)}" title="Leave this one out" aria-label="Leave number ${exNum(k)} out">×</button></span>`).join("") : `<span class="ex-none">Choose one or more</span>`}</div><button class="btn primary" id="exAdd" ${add.length ? "" : "disabled"}>${add.length ? `Add ${add.length}` : "Add"}</button>`) && picFill($("#exFoot"));
}
function exTake(key){
  const {s, add} = picsFor, i = add.indexOf(key); if (i >= 0) add.splice(i, 1); else if (s.refs.includes(key)) return; else if (s.refs.length + add.length >= AS_PHOTOS){ toast(`At most ${AS_PHOTOS} pictures at once`); return; } else { if (key.startsWith("p:")) prKeep(s, key); add.push(key); }
  if (EX.card) exMarks(); else exGrid(); exFoot(); const box = $("#exFoot .ai-refs"); if (i < 0) box.scrollLeft = box.scrollWidth;
}

/* ---------- finding cards ---------- */
function exFind(){
  clearTimeout(exT); const q = EX.q.trim(); EX.cards = null; if (q.length < 2){ exGrid(); return; } exGrid();
  exT = setTimeout(async () => {
    let l = "off"; try { const j = await sf(`/cards/search?q=${encodeURIComponent(q.toLowerCase().replace(/["():<>=]/g, " ").split(/\s+/).filter(Boolean).join(" "))}&order=edhrec&unique=cards`); l = ((j && j.data) || []).map(toCard).filter(c => c.img && !/^Card\b/.test(c.type)).slice(0, 60); } catch {}
    if (EX.q.trim() !== q || !picsFor) return; EX.cards = l; if (!EX.card && EX.tab === "magic") exGrid();
  }, 280);
}
/* One card: what is known of it stands there at once, its other artworks join on both sides. */
async function exOpen(name){
  const key = aiFront(name), c = [...(Array.isArray(EX.cards) ? EX.cards : []), ...exKnown()].find(c => aiFront(c.name) === key); if (!c) return; EX.card = c; EX.find = ""; EX.prints = EX.seen.get(key) || (V && aiFront(V.card.name) === key && V.printsDone ? V.prints.filter(p => p.img) : null); const ready = !!EX.prints; if (!ready) EX.prints = [plainPrint(c)];
  EX.sel = c.id; EX.loading = !ready; exStop(); $("#exBody")._sig = null; exDraw(); if (ready) return; const l = [];
  try {
    for (let page = 1; page < 9; page++){
      const j = await sf(`/cards/search?q=${encodeURIComponent(`!"${key}"`)}&unique=art&order=released&dir=desc&include_extras=true${page > 1 ? `&page=${page}` : ""}`); l.push(...((j && j.data) || []).map(toCard).filter(p => p.img && !/^Card\b/.test(p.type)).map(plainPrint)); savePrices(); const more = !!(j && j.has_more);
      const here = l.some(p => p.id === c.id || (c.ill && p.ill === c.ill)) ? l.map(p => p.id !== c.id && c.ill && p.ill === c.ill && !l.some(x => x.id === c.id) ? plainPrint(c) : p) : [plainPrint(c), ...l]; if (!more) EX.seen.set(key, here);
      if (EX.card !== c) { if (more) return; break; } EX.prints = here; EX.loading = more; exSync(); if (!more) break;
    }
  } catch { if (EX.card === c){ EX.loading = false; toast("Its other artworks couldn’t be loaded. Check your connection and try again."); exSync(); } }
}

/* ---------- the slider ---------- */
const exList = () => { const ws = EX.find.toLowerCase().split(/\s+/).filter(Boolean); return ws.length ? EX.prints.filter(p => ws.every(w => `${p.set} ${p.setCode || ""} ${p.artist} ${p.year || ""}`.toLowerCase().includes(w))) : EX.prints; };
function exRow(){
  asPut($("#exBody"), `<div class="flow" id="exFlow" tabindex="0" aria-label="Artworks: swipe or use the arrow keys"><div class="flow-stage" id="exStage"></div></div><div class="flow-foot"><div class="flow-cap" id="exCap"></div><input type="range" class="flow-scrub" id="exScrub" min="0" max="0" value="0" aria-label="Jump to artwork"></div><div class="ex-act"><button class="btn" id="exPick"></button></div>`, "row");
  exSize(); exSync();
}
function exSize(){ const f = $("#exFlow"); if (!f || !f.clientHeight) return; const w = rowRoom(f) + "px"; if (f.style.getPropertyValue("--flw") !== w) f.style.setProperty("--flw", w); placeRow(EX_ROW, true); }
function exMake(p, src){
  const el = document.createElement("button"), img = c => `<img class="${c} ld" alt="" loading="lazy" draggable="false">`; el.className = "fl"; el.tabIndex = -1; el.setAttribute("aria-label", p.set || "Artwork");
  el.innerHTML = img("face") + img("refl") + `<i class="ap-n" hidden></i>`; el.style.transition = "none"; flSetSrc(el, src); return el;
}
/* The artworks (more came, or you search among them): what stands in the middle stays there. */
function exSync(){
  if (!EX_ROW.on()) return; const l = exList(), was = EX_ROW.fi, first = !$("#exStage").childElementCount; let i = l.findIndex(p => p.id === EX.sel); const same = i >= 0; if (!same){ i = 0; exStop(); EX.sel = (l[0] || {}).id || EX.sel; } EX_ROW.fi = i; if (same && !first) rowShift(EX_ROW, i - was);
  syncRow(EX_ROW, l.map(p => ({key: p.id, src: p.img, make: src => exMake(p, src)})), () => placeRow(EX_ROW, true), first && l[i] ? l[i].id : null); exMarks(); exSharp();
}
let exSharpT = 0; function exSharp(){ clearTimeout(exSharpT); exSharpT = setTimeout(() => { const p = EX_ROW.on() && exList()[EX_ROW.fi]; if (p && p.large) rowSharp(EX_ROW, p); }, 160); }
/* Another one comes to the middle. */
function exGo(i){ const l = exList(); i = Math.max(0, Math.min(l.length - 1, i)); if (i === EX_ROW.fi || !l[i]) return; EX_ROW.fi = i; EX.sel = l[i].id; exPlace(); exSharp(); }
function exPlace(){ placeRow(EX_ROW, false); exCap(); }
/* What you chose, marked on its card. */
function exMarks(){
  for (const el of $("#exStage").children){ const key = "p:" + el.dataset.key, had = picsFor.s.refs.includes(key), n = exNum(key), b = el.querySelector(".ap-n"); b.hidden = !(n || had); b.textContent = had ? "✓" : n || ""; el.classList.toggle("on", !!n || had); } exCap();
}
function exCap(){
  const l = exList(), at = EX_ROW.fi, p = l[at], sc = $("#exScrub"); sc.hidden = l.length < 2; if (+sc.max !== l.length - 1) sc.max = Math.max(0, l.length - 1); if (+sc.value !== at) sc.value = at;
  asPut($("#exCap"), p ? `<b>${esc(p.set || "Artwork")}</b>${p.artist ? ` · art by ${esc(p.artist)}` : ""}${p.year ? ` (${p.year})` : ""} · ${at + 1} of ${l.length}${EX.loading ? " (loading more…)" : ""}` : `No artworks match “${esc(EX.find)}”`);
  const b = $("#exPick"), had = p && picsFor.s.refs.includes("p:" + p.id), n = p && exNum("p:" + p.id); b.disabled = !p || had; b.classList.toggle("on", !!n); asPut(b, had ? "✓ Already added" : n ? `✓ Chosen as ${n}` : "Choose this artwork");
}
function exStop(){ if (flowGo && flowGo.F === EX_ROW) stopGlide(); if (flowDrag && flowDrag.F === EX_ROW) flowDrag = null; EX_ROW.pos = null; $("#exFlow")?.classList.remove("live"); }
swipeRow($("#picsModal"), EX_ROW);
new ResizeObserver(() => requestAnimationFrame(() => { if (EX_ROW.on()) exSize(); })).observe($("#picsModal"));

/* ---------- buttons ---------- */
$("#picsModal").addEventListener("input", e => {
  if (e.target.id === "exScrub"){ exStop(); exGo(+e.target.value); return; } if (e.target.id !== "exQ") return;
  if (EX.card){ EX.find = e.target.value; exSync(); } else { EX.q = e.target.value; EX.tab === "magic" ? exFind() : exGrid(); }
});
$("#picsModal").addEventListener("click", e => {
  if (e.target.closest("#exFlow") && EX_ROW.on()){ if (flowMoved) return; const i = rowAt(EX_ROW, e); if (i === EX_ROW.fi) $("#exPick").click(); else if (i != null) exGo(i); return; }          // (the one in the middle: chosen)
  const b = e.target.closest("button"); if (!b || !picsFor || !picsFor.add) return; const d = b.dataset;
  if (d.extab){ if (EX.tab !== d.extab){ EX.tab = d.extab; EX.q = ""; EX.cards = null; exDraw(); } return; }
  if (d.excard){ EX.top = $("#exBody").scrollTop; exOpen(d.excard); return; }
  if (b.id === "exBack"){ exStop(); EX.card = null; EX.prints = null; $("#exBody")._sig = null; exDraw(); $("#exBody").scrollTop = EX.top || 0; return; }
  if (d.extake || d.exun){ exTake(d.extake || d.exun); return; }
  if (b.id === "exPick"){ const p = exList()[EX_ROW.fi]; if (p) exTake("p:" + p.id); return; }
  if (b.id === "exAdd"){ const {s, add} = picsFor; s.refs.push(...add); artSave(s); closePics(); }
});
