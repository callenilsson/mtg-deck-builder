"use strict";
/* Cover flow: the artwork cards, placing them in 3D, dealing new ones in as they load.
   One slider, used by two windows (the owner's wish: it must feel the same everywhere): the card view (CARD_ROW) and choosing examples for the AI (EX_ROW, ai/examples.js).
   Each is a small description of itself ("F" below): where it is, how many cards, which is in the middle (fi), where it is while it moves (pos), and what to do when another one comes to the middle (go).
   What is shared: syncRow, placeRow, the dealing, rowAt here, and everything a finger, a mouse or a key does in swipe.js. */
const CARD_ROW = {
  flow: "#flow", stage: "#flowStage", on: () => !!V, count: () => entries().length, token: () => V && V.token, flying: () => V.flying, go: (i, settle) => setFlow(i, settle), layout: () => layoutFlow(),
  skip: e => !!e.target.closest(".name-over,.name-pen") || onArt(e), get fi(){ return V.fi; }, get pos(){ return V.pos != null ? V.pos : null; }, set pos(p){ V.pos = p; }, get fm(){ return V.fm; }, set fm(m){ V.fm = m; }
};
const rowPos = F => F.pos != null ? F.pos : F.fi;
/* ---------------- Cover flow cards ----------------
   Cards are kept, never rebuilt: when the list changes (artworks arrive, "Find art" narrows it, a version is added),
   existing cards stay where they are and glide to new places. A new card stays hidden until its picture is decoded,
   then slides out from behind the card in the middle into its place ("dealt"), one after another. */
function flSrc(e, i){
  if (e.t === "c"){ const s = slotOf(e.cid), live = V.cid === e.cid; const o = live ? V : s, bk = blankKey(o.snap); if (bk && IMG.has(bk)) o.snap = s.snap = IMG.get(bk); return o.snap || (live ? V.custBase : s.custBase).img; }
  if (V.pick && V.pick.faces.has(e.p.id)) return V.pick.faces.get(e.p.id);
  return V.back && e.p.back && i === V.fi ? sfPic(e.p.back.large) : e.p.img;
}
function flMake(e, i, src){
  const el = document.createElement("button");
  if (e.t === "c"){
    el.className = "fl custom-entry"; el.dataset.cid = e.cid;
    el.innerHTML = `<img class="face ld" alt="" draggable="false"><img class="refl ld" alt="" draggable="false"><span class="yours"></span><span class="fl-wait" hidden></span>`; flTag(el, e.cid);
  } else {
    el.className = "fl"; el.dataset.pid = e.p.id; el.setAttribute("aria-label", e.p.set || "Artwork");
    const lazy = Math.abs(i - V.fi) < 8 ? "eager" : "lazy";
    el.innerHTML = `<img class="face ld" alt="" loading="${lazy}" draggable="false"><img class="refl ld" alt="" loading="${lazy}" draggable="false">`;
  }
  el.style.transition = "none";                            // a new card starts right in its place, without sliding there
  flSetSrc(el, src);
  return el;
}
/* Its mark above it, and over one that isn't ready yet what is going on. */
const flTag = (el, cid) => {
  const t = "✦ " + custTag(cid), sp = el.querySelector(".yours"), v = draftOf(slotOf(cid)), st = v && v.state !== "ok" ? v.state : (slotOf(cid) || {}).wait ? "over" : "", w = el.querySelector(".fl-wait"); if (sp.textContent !== t){ sp.textContent = t; el.setAttribute("aria-label", t.slice(2)); }
  el.classList.toggle("used", V.startKey === "c:" + cid && V.kind !== "add"); el.classList.toggle("lent", !!lentOf(slotOf(cid))); if (el.dataset.st !== st){ el.dataset.st = st; w.hidden = !st; w.classList.toggle("over", st === "over"); w.innerHTML = st === "err" ? "<b>!</b>" : st ? `<i class="ai-spin"></i>` : ""; }
};
function flSetSrc(el, src){ el.dataset.src = src; el.querySelectorAll("img").forEach(im => { if (im.getAttribute("src") !== src) im.src = src; }); }
/* hold a card back until its picture can be shown whole, then deal it */
function flHold(F, el){
  el.classList.add("hold"); el._F = F;
  const im = el.querySelector(".face"), tok = F.token();
  const ready = () => (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => { if (F.on() && F.token() === tok) dealQueue(el); });
  if (im.complete && im.naturalWidth) ready(); else im.addEventListener("load", ready, {once: true});
}
let dealQ = [], dealT = 0, dealLast = 0;
const DEAL_GAP = 55;
function dealQueue(el){ if (!dealQ.includes(el)) dealQ.push(el); dealPump(); }
function dealPump(){
  if (dealT) return;
  dealQ = dealQ.filter(e => e.isConnected && e.classList.contains("hold") && e._F.on());
  if (!dealQ.length) return; const F = dealQ[dealQ.length - 1]._F;
  const wait = dealLast + DEAL_GAP - performance.now();
  if (wait > 0 || F.flying()){ dealT = setTimeout(() => { dealT = 0; dealPump(); }, Math.max(wait, 30)); return; }
  const pos = rowPos(F), d = e => e._F === F ? Math.abs(+e.dataset.fi - pos) : 1e6;
  dealQ.sort((x, y) => d(x) - d(y));                     // of the cards ready, the nearest to the middle goes first
  const el = dealQ.shift();
  dealOne(el); dealLast = performance.now();
  if (dealQ.length) dealPump();
}
function dealOne(el){
  el.classList.remove("hold"); const F = el._F;
  if (REDUCED.matches || el.style.display === "none" || !el._t || !F.on() || !F.fm) return;
  const o = +el.dataset.fi - rowPos(F);
  if (flowDrag || Math.abs(o) > 7 || Math.abs(o) < .5){      // while you swipe (or far away): a quiet fade
    el.animate([{opacity: 0}, {opacity: 1}], {duration: 220, easing: "ease-out"}); return;
  }
  // from tucked behind the middle card, already turned, out to its place. Only the start is given, so the
  // end is wherever the card belongs right now (it keeps up if the cards move meanwhile).
  const {R} = el._t, cw = F.fm.cw;
  el.animate([{transform: `translate3d(${-cw / 2}px,0,-190px) rotateY(${R.toFixed(2)}deg)`, opacity: 0, offset: 0}, {opacity: 1, offset: .18}],
    {duration: 520, easing: "cubic-bezier(.2,.9,.25,1)"});
}
/* Brings the cards in a slider in line with a list: [{key, src, make(src), tag(el)}]. What stays is kept and glides, what left fades away, what is new is dealt in once its picture is there.
   place() puts them where they belong; still = the key of one that stands there at once. */
function syncRow(F, items, place, still){
  const st = $(F.stage), old = new Map([...st.children].filter(el => el.dataset.key).map(el => [el.dataset.key, el])), want = [];
  items.forEach((it, i) => {
    let el = old.get(it.key);
    if (el){ old.delete(it.key); if (el.dataset.src !== it.src) flSetSrc(el, it.src); }
    else { el = it.make(it.src); el.dataset.key = it.key; if (it.key !== still) el._new = true; }
    if (it.tag) it.tag(el); el.dataset.fi = i; want.push(el);
  });
  // cards no longer in the list fade away where they are
  old.forEach(el => { el.dataset.key = ""; el.classList.add("gone"); if (REDUCED.matches) el.remove(); else { const a = el.animate([{opacity: 1}, {opacity: 0}], {duration: 180, easing: "ease-out", fill: "forwards"}); a.onfinish = () => el.remove(); } });
  // put them in list order, moving as few as possible
  want.forEach((el, i) => { const at = st.children[i]; if (at !== el) st.insertBefore(el, at || null); });
  place();
  const fresh = want.filter(el => el.style.transition === "none");
  if (fresh.length){ void st.offsetWidth; fresh.forEach(el => { el.style.transition = ""; }); }
  want.forEach(el => { if (el._new){ el._new = false; flHold(F, el); } });
}
/* The list got longer on the left while it moves: it goes on from where you see it. */
function rowShift(F, d){ if (!d || F.pos == null) return; F.pos += d; if (flowDrag && flowDrag.F === F) flowDrag.start += d; if (flowGo && flowGo.F === F){ flowGo.from += d; flowGo.to += d; } }
function renderFlow(popCustom){
  const st = $("#flowStage"); if (!st || !V) return;
  const was = V.fi, sel = V.selKey; syncSel(); if (V.opened && sel === V.selKey) rowShift(CARD_ROW, V.fi - was);
  const list = entries(), sc = $("#flowScrub");
  if (sc){ sc.hidden = list.length < 2; sc.max = list.length - 1; sc.value = V.fi; }
  const mid = list[V.fi], still = mid && (!V.opened || (popCustom && mid.t === "c" && mid.cid === V.cid)) ? entryKey(mid) : null;
  syncRow(CARD_ROW, list.map((e, i) => ({key: entryKey(e), src: flSrc(e, i), make: src => flMake(e, i, src), tag: e.t === "c" ? el => flTag(el, e.cid) : null})), layoutFlow, still);
  if (V.flying){ const c = st.querySelector(".fl.center"); if (c) c.style.visibility = "hidden"; }
  V.opened = true;
  if (popCustom && !REDUCED.matches){
    const el = st.querySelector(`.custom-entry[data-cid="${V.cid}"]`);
    if (el && popCustom === "flip") flipOut(el, flSrc(list[V.fi], V.fi));
    else if (el) el.animate([{opacity: 0, scale: .6}, {opacity: 1, scale: 1.06, offset: .7}, {opacity: 1, scale: 1}], {duration: 380, easing: "cubic-bezier(.2,.8,.2,1)"});
  }
  upgradeCenter();
}
/* A new artwork comes out of the card it was made from (the owner's wish: you see what happens): it lifts off it, turns over once and lands in the middle, while the old one slides aside.
   The same flying cards as in Play (play/anim.js), over everything; the real card waits unseen until it lands. */
const FLIP_MS = 720; let flipP = null;
function flipOut(el, src){
  const o = $("#flOver"), st = $("#flowStage"), r = o.getBoundingClientRect(), w = r.width, layer = plLayer(), f = plFlier(layer, w, src), x = r.left + w / 2, y = r.top + r.height / 2, N = 24, steps = [];
  for (let i = 0; i <= N; i++){ const u = i / N, k = Math.max(0, Math.min(1, (u - .1) / .78)), e = k < .5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k), h = Math.sin(Math.PI * Math.min(1, u * 1.02)); steps.push([FLIP_MS * u, {x: x + h * w * .1, y: y + h * w * .1, z: i && i < N ? h * Math.min(150, w * .42) : 0, ry: 360 * e, rx: h * 4, rz: h * 2}]); }
  st.classList.add("parting"); [el, o].forEach(q => q.classList.add("hatch")); const a = plRun(f, steps, FLIP_MS);
  return flipP = a.finished.catch(() => {}).then(() => { flipP = null; st.classList.remove("parting"); [el, o].forEach(q => q.classList.remove("hatch")); layer.remove(); const t = o.querySelector(".yours"); if (t && o.isConnected) t.animate([{opacity: 0, transform: "translateX(-50%) scale(.5)"}, {opacity: 1, transform: "translateX(-50%) scale(1.15)", offset: .6}, {opacity: 1, transform: "translateX(-50%)"}], {duration: 260, easing: "ease-out"}); });
}
function upgradeCenter(){
  if (!V || V.flying || V.back) return; if (V.pick){ pickFaces(); return; }
  const e = entries()[V.fi]; if (!e || e.t !== "p" || !e.p.large) return;
  rowSharp(CARD_ROW, e.p);
}
/* The one in the middle gets its large picture as soon as that is there. */
function rowSharp(F, p){
  const tok = F.token(), fi = F.fi, el = $(F.stage) && $(F.stage).children[fi], im = new Image(); if (!el) return;
  im.onload = () => { (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => { if (!F.on() || F.token() !== tok || !el.isConnected || !el.classList.contains("center")) return; setFlImg(el, im.src); }); };
  im.src = sfPic(p.large);
}
/* Not on a phone held upright: the card stands beside its settings (card-view.css) and is as large as the room there allows */
const SIDE_Q = matchMedia("(min-width:821px), (orientation:landscape) and (max-height:500px)");
/* As large as the room in its window allows, with space for the mark above it and a little of its reflection below. */
function rowRoom(f){
  const H = f.clientHeight, low = H < 330, w = Math.round(Math.max(80, Math.min((H - (low ? 30 : 60)) / 1.397 / (low ? 1 : 1.1), f.clientWidth * (f.clientWidth > 640 ? .42 : .62), 520)));          // (the other artworks need room beside it: the owner wants to see them)
  f.style.setProperty("--flt", Math.round(Math.max(24, (H - w * 1.397 * (low ? 1 : 1.1)) / 2)) + "px"); return w;
}
function flowSize(){
  const f = $("#flow"), H = f && SIDE_Q.matches ? f.clientHeight : 0;
  if (H > 60) return rowRoom(f);
  if (f) f.style.removeProperty("--flt");
  // same width as the cards on the board (measured, so it also matches stretched cards on phones)
  const ct = document.querySelector("#board .ct"), w = ct && ct.getBoundingClientRect().width;
  const base = w || parseFloat($("#board").style.getPropertyValue("--tile")) || 180;
  const want = Math.max(base * 1.45, isPhone() ? 230 : 270);
  const maxH = (innerHeight * .66) / 1.397, maxW = Math.min(innerWidth * .8, 600);
  return Math.round(Math.max(90, Math.min(want, maxH, maxW)));
}
/* Where the cards of a slider stand (o = how far from the middle): also used by examples.js. */
function flowFm(w, cw){ const roomy = w > cw * 1.9, first = roomy ? cw * .72 : Math.min(cw * .62, w / 4.6); return {cw, first, gap: roomy ? Math.max(44, Math.min(cw * .3, (w / 2 - first) / 4)) : Math.min(52, w / 14)}; }          // roomy: the next ones stand clear of the middle one, the rest spread out to the edge
function flowPose(o, {cw, gap, first}){ const a = Math.abs(o), sg = Math.sign(o), k = Math.min(1, a), x = a <= 1 ? sg * first * a : sg * (first + (a - 1) * gap); return {X: x - cw / 2, Z: -140 * k, R: -sg * 62 * k}; }          // k: 0 in the middle, 1 from the first side place on
/* Only moves the cards (cheap: each card is its own ready-made layer the graphics chip slides around).
   Sizes are measured once per layout, not on every finger move. */
const placeCards = measure => { if (V) placeRow(CARD_ROW, measure); };
function placeRow(F, measure){
  const st = $(F.stage); if (!st || !F.on()) return;
  if (measure || !F.fm) F.fm = flowFm($(F.flow).clientWidth, parseFloat(getComputedStyle($(F.flow)).getPropertyValue("--flw")) || 236);
  const pos = rowPos(F), fm = F.fm, fi = F.fi, flying = F.flying(), kids = st.children;
  for (let i = 0; i < kids.length; i++){
    const el = kids[i], o = i - pos, a = Math.abs(o);
    if (el.classList.contains("gone")) continue;            // leaving: fades out where it is
    if (a > 9.5 && i !== fi){ if (el.style.display !== "none") el.style.display = "none"; if (el.classList.contains("center")) el.classList.remove("center"); continue; }   // far away: not rendered, images not downloaded
    if (el.style.display) el.style.display = "";
    if (el.style.visibility && !flying) el.style.visibility = "";
    const t = el._t = flowPose(o, fm);
    el.style.transform = `translate3d(${t.X.toFixed(2)}px,0,${t.Z.toFixed(1)}px) rotateY(${t.R.toFixed(2)}deg)`;
    const z = String(1000 - Math.abs(i - fi)); if (el.style.zIndex !== z) el.style.zIndex = z;          // (only changes when another card comes to the middle)
    const c = i === fi; if (el.classList.contains("center") !== c) el.classList.toggle("center", c);
  }
}
/* The card of a slider you tap. 3D-tilted cards don't hit-test reliably, so it is the front-most one under the pointer by its box on the screen; null = beside them. */
function rowAt(F, e){
  let best = null;
  $(F.stage).querySelectorAll(".fl").forEach(el => {
    if (el.style.visibility === "hidden" || el.style.display === "none" || el.classList.contains("hold") || el.classList.contains("gone")) return;
    const r = el.querySelector("img.face").getBoundingClientRect(), i = +el.dataset.fi;
    if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom && (best == null || Math.abs(i - F.fi) < Math.abs(best - F.fi))) best = i;
  });
  return best;
}
function layoutFlow(){
  const fw = $("#flow"), sz = flowSize() + "px";
  if (fw && fw.style.getPropertyValue("--flw") !== sz) fw.style.setProperty("--flw", sz);
  const st = $("#flowStage"); if (!st || !V) return;
  placeCards(true);
  const list = entries(), sc = $("#flowScrub"); if (sc && +sc.value !== V.fi) sc.value = V.fi;
  const e = list[V.fi], cap = $("#flowCap");
  if (cap && !e) cap.innerHTML = `No artworks match “${esc(V.artQ || "")}”`;
  if (e && e.t === "c" && $("#overTag")) { $("#overTag").textContent = "✦ " + custTag(e.cid); }         // the middle card's mark, over the drawn card
  if (cap && e){
    const p = e.t === "c" ? slotOf(e.cid).custBase : e.p, pr = priceOf(p);
    const what = e.t === "c" ? `<b>✦ ${lentOf(slotOf(e.cid)) ? esc(custTag(e.cid)) : "Your artwork"}</b>${(draftOf(slotOf(e.cid)) || {}).ask && !draftOf(slotOf(e.cid)).mine ? ` · “${esc(aiShort(draftOf(slotOf(e.cid)).ask))}”` : ` · based on ${esc(p.set || "this printing")}`}`
      : `${V.pick ? "Original: " : ""}<b>${esc(p.set || "This version")}</b>${p.artist ? ` · art by ${esc(p.artist)}` : ""}`;
    const yr = e.t === "p" && p.year ? ` (${p.year})` : "";
    const ap = e.t === "p" ? printPrice(p) : null;
    cap.title = e.t === "c" && (draftOf(slotOf(e.cid)) || {}).by ? `${draftOf(slotOf(e.cid)).ask} (${draftOf(slotOf(e.cid)).by})` : "";
    cap.innerHTML = `${what}${yr}${ap ? ` · <span class="art-price" title="Price of this exact artwork. The cheapest printing is what counts for the deck.">this art ${fmtMoney(ap.v, ap.sym)}</span>` : ""} · ${V.fi + 1} of ${list.length}${V.artQ && V.artQ.trim() ? ` matching “${esc(V.artQ.trim())}”` : ""}${V.morePrints ? " (loading more artworks…)" : !V.printsDone ? " (loading other artworks…)" : V.printsFailed ? " (couldn’t load other artworks right now)" : ""}`;
    // art made for this card is easy to miss behind the middle one: one tap goes to it
    if (e.t === "p" && V.custs.length && !V.pick) cap.insertAdjacentHTML("beforeend", ` <button class="to-ours" id="toOurs" title="Goes to the art you all made for this card">✦ ${V.custs.length === 1 ? "Your art" : `Your art (${V.custs.length})`}</button>`);
  }
  updateOverlay();
}
function updateOverlay(){
  const o = $("#flOver"); if (!o || !V) return;
  const show = !V.back && centerIsCustom() && !draftWaits();
  o.classList.toggle("stale", !!V.back); o.classList.toggle("wait", draftWaits());
  o.classList.toggle("custom", show && !!V.base && !(V.userKey && !V.user));
  o.classList.toggle("user", show && !!V.user); artHitPlace(); o.classList.toggle("used", show && V.selKey === V.startKey && V.kind !== "add"); o.classList.toggle("lent", show && !!lentOf(slotOf(V.cid)));
}
