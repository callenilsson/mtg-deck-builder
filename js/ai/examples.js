"use strict";
/* Choosing examples for the AI ("+", Artworks): any card in Magic, as the full cards you know, with all its artworks in the same slider as the card view; or the art you all made, AI and uploads apart.
   Opened by openPics({s, add: []}) in the Pictures window; picsFor.add = what you chose, in order ("p:" + a printing, a version's id, "c:" + a version on a card of a deck). */
const EX = {tab: "magic", q: "", cards: null, card: null, prints: null, find: "", pos: 0, seen: new Map(), loading: false};
let exT = 0, exGlide = 0, exDrag = null, exFm = null; const exEls = new Map();
const EX_ROW = 9;          // so many cards to each side exist at all, also when there are hundreds of artworks
const prKeep = (s, key) => { const p = [...(V ? V.prints : []), ...(EX.prints || []), ...[...EX.seen.values()].flat()].find(p => "p:" + p.id === key); if (p) (s.pr = s.pr || {})[p.id] = plainPrint(p); };
function exReset(){ clearTimeout(exT); exStop(); Object.assign(EX, {tab: "magic", q: "", cards: null, card: null, prints: null, find: "", pos: 0}); $("#picsModal").classList.remove("ex", "row"); }
const exNum = key => { const i = picsFor.add.indexOf(key); return i < 0 ? 0 : picsFor.s.refs.length + i + 1; };

/* ---------- the window ---------- */
function exDraw(fresh){
  const m = $("#picsModal"); if (fresh || !$("#exBody")){
    m.classList.add("ex"); m.dataset.sig = ""; exEls.clear();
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
  if (EX.card) exPlace(); else exGrid(); exFoot(); const box = $("#exFoot .ai-refs"); if (i < 0) box.scrollLeft = box.scrollWidth;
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
  EX.pos = Math.max(0, EX.prints.findIndex(p => p.id === c.id)); EX.loading = !ready; exStop(); $("#exBody")._sig = null; exDraw(); if (ready) return; const l = [];
  try {
    for (let page = 1; page < 9; page++){
      const j = await sf(`/cards/search?q=${encodeURIComponent(`!"${key}"`)}&unique=art&order=released&dir=desc&include_extras=true${page > 1 ? `&page=${page}` : ""}`); l.push(...((j && j.data) || []).map(toCard).filter(p => p.img && !/^Card\b/.test(p.type)).map(plainPrint)); savePrices(); const more = !!(j && j.has_more);
      const here = l.some(p => p.id === c.id || (c.ill && p.ill === c.ill)) ? l.map(p => p.id !== c.id && c.ill && p.ill === c.ill && !l.some(x => x.id === c.id) ? plainPrint(c) : p) : [plainPrint(c), ...l]; if (!more) EX.seen.set(key, here);
      if (EX.card !== c) { if (more) return; break; } const mid = (exList()[Math.round(EX.pos)] || {}).id; EX.prints = here; EX.loading = more; if (!exDrag && !exGlide) EX.pos = Math.max(0, exList().findIndex(p => p.id === mid)); exPlace(); if (!more) break;
    }
  } catch { if (EX.card === c){ EX.loading = false; toast("Its other artworks couldn’t be loaded. Check your connection and try again."); exPlace(); } }
}

/* ---------- the slider (the card view's look and places: flowFm, flowPose) ---------- */
const exList = () => { const ws = EX.find.toLowerCase().split(/\s+/).filter(Boolean); return ws.length ? EX.prints.filter(p => ws.every(w => `${p.set} ${p.setCode || ""} ${p.artist} ${p.year || ""}`.toLowerCase().includes(w))) : EX.prints; };
function exRow(){
  if (asPut($("#exBody"), `<div class="flow" id="exFlow" tabindex="0" aria-label="Artworks: swipe or use the arrow keys"><div class="flow-stage" id="exStage"></div></div><div class="flow-foot"><div class="flow-cap" id="exCap"></div><input type="range" class="flow-scrub" id="exScrub" min="0" max="0" value="0" aria-label="Jump to artwork"></div><div class="ex-act"><button class="btn" id="exPick"></button></div>`, "row")){ exEls.clear(); exFm = null; }
  exSize();
}
function exSize(){
  const f = $("#exFlow"); if (!f || !f.clientHeight) return; const H = f.clientHeight, W = f.clientWidth, cw = Math.round(Math.max(80, Math.min((H - 44) / 1.397 / 1.1, W * (W > 640 ? .42 : .62), 420)));
  f.style.setProperty("--flw", cw + "px"); f.style.setProperty("--flt", Math.round(Math.max(18, (H - cw * 1.397 * 1.1) / 2)) + "px"); exFm = flowFm(W, cw); exPlace();
}
function exPlace(){
  const st = $("#exStage"); if (!st || !exFm) return; const l = exList(), pos = Math.max(0, Math.min(l.length - 1, EX.pos)), at = Math.round(pos), want = new Set(); EX.pos = pos;
  for (let i = Math.max(0, at - EX_ROW); i <= Math.min(l.length - 1, at + EX_ROW); i++){
    const p = l[i]; want.add(p.id); let el = exEls.get(p.id), fresh = !el;
    if (!el){ el = document.createElement("button"); el.className = "fl"; el.tabIndex = -1; el.setAttribute("aria-label", p.set || "Artwork"); el.innerHTML = `<img class="face ld" src="${esc(p.img)}" alt="" decoding="async" draggable="false"><img class="refl ld" src="${esc(p.img)}" alt="" decoding="async" draggable="false"><i class="ap-n" hidden></i>`; el.style.transition = "none"; exEls.set(p.id, el); st.append(el); }
    const t = flowPose(i - pos, exFm); el.dataset.exat = i; el.style.transform = `translate3d(${t.X.toFixed(2)}px,0,${t.Z.toFixed(1)}px) rotateY(${t.R.toFixed(2)}deg)`; el.style.zIndex = 1000 - Math.abs(i - at); el.classList.toggle("center", i === at);
    const key = "p:" + p.id, had = picsFor.s.refs.includes(key), n = exNum(key), b = el.lastChild; b.hidden = !(n || had); b.textContent = had ? "✓" : n; el.classList.toggle("on", !!n || had); if (fresh) requestAnimationFrame(() => { el.style.transition = ""; });
  }
  for (const [id, el] of exEls) if (!want.has(id)){ el.remove(); exEls.delete(id); }
  const p = l[at], sc = $("#exScrub"); sc.hidden = l.length < 2; if (+sc.max !== l.length - 1) sc.max = Math.max(0, l.length - 1); if (+sc.value !== at) sc.value = at;
  asPut($("#exCap"), p ? `<b>${esc(p.set || "Artwork")}</b>${p.artist ? ` · art by ${esc(p.artist)}` : ""}${p.year ? ` (${p.year})` : ""} · ${at + 1} of ${l.length}${EX.loading ? " (loading more…)" : ""}` : `No artworks match “${esc(EX.find)}”`);
  const b = $("#exPick"), had = p && picsFor.s.refs.includes("p:" + p.id), n = p && exNum("p:" + p.id); b.disabled = !p || had; b.classList.toggle("on", !!n); asPut(b, had ? "✓ Already added" : n ? `✓ Chosen as ${n}` : "Choose this artwork");
}
function exStop(){ if (exGlide){ cancelAnimationFrame(exGlide); exGlide = 0; } $("#exFlow")?.classList.remove("live"); }
function exTo(i, quick){
  exStop(); const l = exList(), to = Math.max(0, Math.min(l.length - 1, Math.round(i))), from = EX.pos, d = to - from; if (quick || REDUCED.matches || Math.abs(d) < .002){ EX.pos = to; exPlace(); return; }
  const ms = Math.min(650, 260 + Math.abs(d) * 70), t0 = performance.now(); $("#exFlow").classList.add("live"); const step = now => { if (!picsFor || !EX.card) return exStop(); const u = Math.min(1, (now - t0) / ms); EX.pos = from + d * (1 - Math.pow(1 - u, 3)); exPlace(); if (u < 1) exGlide = requestAnimationFrame(step); else { EX.pos = to; exStop(); exPlace(); } }; exGlide = requestAnimationFrame(step);
}
$("#picsModal").addEventListener("pointerdown", e => { const f = e.target.closest("#exFlow"); if (!f || e.button) return; exStop(); exDrag = {id: e.pointerId, x: e.clientX, y: e.clientY, pos: EX.pos, t: e.timeStamp, px: e.clientX, v: 0, el: e.target.closest(".fl"), moved: false, step: Math.max(60, Math.min(120, exFm.cw * .45))}; });
addEventListener("pointermove", e => {
  const g = exDrag; if (!g || e.pointerId !== g.id) return; const dx = e.clientX - g.x; if (!g.moved){ if (Math.abs(dx) < 6) return; g.moved = true; const f = $("#exFlow"); f.classList.add("live"); try { f.setPointerCapture(g.id); } catch {} }
  const dt = Math.max(1, e.timeStamp - g.t); g.v = g.v * .6 + (e.clientX - g.px) / dt * .4; g.px = e.clientX; g.t = e.timeStamp; EX.pos = g.pos - dx / g.step; exPlace();
});
const exUp = e => { const g = exDrag; if (!g || e.pointerId !== g.id) return; exDrag = null; if (!EX.card) return; if (g.moved){ const v = e.timeStamp - g.t > 90 ? 0 : g.v; exTo(EX.pos - v * 170 / g.step); return; } if (e.type === "pointercancel" || !g.el) return; const i = +g.el.dataset.exat; if (i === Math.round(EX.pos)) $("#exPick").click(); else exTo(i); };
addEventListener("pointerup", exUp); addEventListener("pointercancel", exUp);
let exWheel = 0; $("#picsModal").addEventListener("wheel", e => { if (!e.target.closest("#exFlow") || e.ctrlKey) return; e.preventDefault(); exWheel += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (Math.abs(exWheel) > 40){ exTo(Math.round(EX.pos) + Math.sign(exWheel), !!exGlide); exWheel = 0; } }, {passive: false});
$("#picsModal").addEventListener("keydown", e => { if (!EX.card || e.target.id === "exQ" || e.target.id === "exScrub") return; if (e.key === "ArrowLeft" || e.key === "ArrowRight"){ e.preventDefault(); exTo(Math.round(EX.pos) + (e.key === "ArrowLeft" ? -1 : 1)); } });
new ResizeObserver(() => requestAnimationFrame(() => { if (EX.card) exSize(); })).observe($("#picsModal"));

/* ---------- buttons ---------- */
$("#picsModal").addEventListener("input", e => {
  if (e.target.id === "exScrub"){ exTo(+e.target.value, true); return; } if (e.target.id !== "exQ") return;
  if (EX.card){ EX.find = e.target.value; EX.pos = 0; exPlace(); } else { EX.q = e.target.value; EX.tab === "magic" ? exFind() : exGrid(); }
});
$("#picsModal").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b || !picsFor || !picsFor.add) return; const d = b.dataset;
  if (d.extab){ if (EX.tab !== d.extab){ EX.tab = d.extab; EX.q = ""; EX.cards = null; exDraw(); } return; }
  if (d.excard){ EX.top = $("#exBody").scrollTop; exOpen(d.excard); return; }
  if (b.id === "exBack"){ exStop(); EX.card = null; EX.prints = null; $("#exBody")._sig = null; exDraw(); $("#exBody").scrollTop = EX.top || 0; return; }
  if (d.extake || d.exun){ exTake(d.extake || d.exun); return; }
  if (b.id === "exPick"){ const p = exList()[Math.round(EX.pos)]; if (p) exTake("p:" + p.id); return; }
  if (b.id === "exAdd"){ const {s, add} = picsFor; s.refs.push(...add); artSave(s); closePics(); }
});
