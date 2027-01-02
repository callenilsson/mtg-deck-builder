"use strict";
/* AI in the card view (one view, no window of its own: the owner's wish). One artwork = one card in the row = one conversation (the owner's wish): what the AI draws lands on the card you are working on, never as another card;
   all pictures drawn for it stand in the chat, a tap puts one on the card. Such a card ("draft": slot.draft = its picture) belongs to the card's art (ART, pictures.js) and is only stored with the card in the deck once you use or change it.
   It looks and works like any AI chat (the owner's wish): one field with the pictures the AI gets on top, then the text, then what it does (asMode), which AI, and send.
   "draw" makes pictures, in the background (pictures.js), so you can go on right away; "talk" only talks (a cent at most), and "Draw this" under its answer paints what was agreed on. */
let AS = null, asTalking = null, asGoing = false, asMode = "draw";
/* ---------- the drafts in the row ---------- */
const draftOf = slot => slot && slot.draft && AS ? verOf(AS, slot.draft) || null : null, draftNow = () => V && V.cid ? draftOf(slotOf(V.cid)) : null;
const draftWaits = () => { const v = draftNow(); return !!v && v.state !== "ok"; };
function draftSlot(v, card){
  const base = plainPrint(v.base || card), t = v.txt || {};
  return {cid: "d" + v.id, draft: v.id, name: t.name || "", pt: String(t.pt || ""), userKey: null, user: null, mode: v.kind, zoom: 1, pan: {x: 0, y: 0}, box: [...frameOf(base).box], custBase: base, legacy: false, legacyKey: null, custKey: null, snap: "",
    baked: v.kind === "whole" && !v.mine ? [v.nm || "", v.pt || ""] : null, look: v.kind === "full" ? v.look !== undefined ? v.look : lookStart() : null, changed: false};
}
/* Puts a picture on a card of the row; its name, stats and the original card under it stay. */
function draftPut(k, v){
  const mid = V.cid === k.cid; if (mid) stashCust(); const n = draftSlot(v, k.custBase), own = k.custKey;
  Object.assign(k, n, {cid: k.cid, custBase: k.custBase, box: [...frameOf(k.custBase).box], name: k.name || n.name, pt: k.pt || n.pt, look: v.kind === "full" ? k.look || n.look : null, custKey: own, changed: !!own, like: null, ownArt: false, modeOnly: null, noFace: false, st: v.state});
  if (k.chat) (AS.shown = AS.shown || {})[k.chat] = v.id; if (mid){ V.custChanged = false; V.cid = null; V.hasCust = false; }          // (loaded again from here)
}
/* After the row changed. */
function draftsShown(mid){ renderFlow(); V.dirty = isDirty(); if (mid || centerIsCustom()){ renderDetailParts(); if (centerIsCustom()){ loadBase(); loadUserArt(); updateOverlay(); } } draftFaces(); }
/* One of the pictures in the chat: on the card in the middle. */
function draftShow(v){ const k = slotOf(V.cid); if (!k || !v || v.state !== "ok") return; k.wait = null; if (k.draft !== v.id) draftPut(k, v); draftsShown(true); artSave(AS); if (AS) asUpdate(); }
/* Every conversation of this card stands in the row as one card; what is on the card already is there as its own version. What was asked for lands on its card as soon as the first is ready. */
function draftsSync(){
  const s = AS; if (!s || !V || !V.editable || V.pick) return; let ch = false, mid = false; const drop = V.drop || [];
  for (const k of V.custs.filter(k => k.draft && !verOf(s, k.draft))){          // its picture was thrown away: another one of the same conversation, else the card goes
    const on = V.selKey === "c:" + k.cid, next = k.chat && s.vers.filter(v => v.chat === k.chat && v.state === "ok").pop(); ch = true; if (on) mid = true; if (next){ draftPut(k, next); continue; }
    const at = V.custs.indexOf(k); if (on) unloadCust(); V.custs = V.custs.filter(x => x !== k); if (on){ const n = V.custs[at] || V.custs[at - 1]; V.selKey = n ? "c:" + n.cid : k.custBase.id; }
  }
  for (const k of V.custs) if (k.wait){
    const l = k.wait.map(id => verOf(s, id)).filter(Boolean), v = l.find(v => v.state === "ok"); if (v){ k.wait = null; draftPut(k, v); ch = true; if (V.selKey === "c:" + k.cid) mid = true; } else if (!l.some(v => v.state !== "err")){ k.wait = null; ch = true; }
  }
  const mine = V.custs.filter(k => !k.lent), there = new Set(mine.map(k => k.draft || "c" + k.cid)), chats = new Set(mine.map(k => asChatOf(s, k)));
  for (const v of s.vers){
    if (there.has(v.id) || (v.cid && there.has("c" + v.cid)) || drop.includes(v.id) || (v.chat && chats.has(v.chat))) continue;
    const all = v.chat ? s.vers.filter(x => x.chat === v.chat && !drop.includes(x.id)) : [v], show = all.find(x => x.id === (s.shown || {})[v.chat] && x.state === "ok") || all.filter(x => x.state === "ok").pop() || all.find(x => x.state !== "err") || all[all.length - 1];
    if (v.chat) chats.add(v.chat); const k = {...draftSlot(show, V.card0 || viewTarget(V) || V.card), chat: v.chat || null}; if (!V.prints.some(p => p.id === k.custBase.id)) k.near = true; V.custs.push(k); ch = true;
  }
  for (const k of V.custs){ const v = draftOf(k); if (!v) continue; const st = v.state + (v.err || ""); if (k.st === st) continue; k.st = st; ch = true; if (V.cid === k.cid) mid = true; }
  if (ch) draftsShown(mid);
}
/* The finished cards of the ones beside the middle, drawn one after another. */
let draftBusy = false;
async function draftFaces(){
  if (draftBusy) return; draftBusy = true;
  try {
    for (;;){
      const v0 = V, at = k => Math.abs(entries().findIndex(e => e.cid === k.cid) - V.fi), k = v0 && V.custs.filter(k => k.draft && !k.snap && !k.noFace && k.cid !== V.cid && (draftOf(k) || {}).state === "ok").sort((a, b) => at(a) - at(b))[0]; if (!k) break;
      try {
        const [user, base] = await Promise.all([picGet(k.draft).then(loadImage), corsImage(k.custBase.large || k.custBase.img), manaReady()]); if (V !== v0) break;
        const cv = document.createElement("canvas"), keep = V; cv.width = 488; cv.height = 680; V = {...V, ...k, user, base, drawCard: k.custBase}; try { compose(cv.getContext("2d"), false); } finally { V = keep; }
        k.snap = cv.toDataURL("image/jpeg", .86); if (V.cid === k.cid) V.snap = k.snap; setFlImg($(`#flowStage .custom-entry[data-cid="${k.cid}"]`), k.snap);
      } catch { k.noFace = true; }
      await sleep(30);
    }
  } finally { draftBusy = false; }
}
function goTo(cid){ const i = entries().findIndex(e => e.cid === cid); if (i >= 0) setFlow(i); return i >= 0; }
/* The card with this picture in the middle, showing it, and ready. */
const draftFind = v => V.custs.find(k => k.draft === v.id || (v.cid && k.cid === v.cid)) || (v.chat && V.custs.find(k => !k.lent && asChatOf(AS, k) === v.chat));
async function draftPick(v){
  pickClose(false); draftsSync(); const k = draftFind(v); if (!k) return false; if (V.cid !== k.cid) goTo(k.cid); if (k.draft !== v.id && k.cid !== v.cid) draftShow(v); const w = V;
  if (k.draft){ await loadUserArt(); await loadBase(); } return V === w && V.cid === k.cid && (!!V.user || !k.draft);
}
/* What was made is on the card now: the picture knows which version it is. */
function draftSaved(slot, cust, chosen){ const s = ART.get(artKey(cur().id, slot.custBase.name)), a = s && (slot.draft ? verOf(s, slot.draft) : s.vers.find(k => k.cid === cust.cid)); if (!a) return; if (slot.draft){ s.vers.forEach(x => { if (x.cid === cust.cid) x.cid = null; }); a.cid = cust.cid; slot.draft = null; } if (slot.chat) a.chat = slot.chat; if (chosen) artUsed(s, a); else artSave(s); }
/* The card view opened (or the art was looked for): this card's pictures join the row. */
function artJoinView(){ AS = V && V.editable ? artOf(cur().id, V.kind === "add" ? V.card0 : viewTarget(V)) : null; if (!AS) return; const s = AS; AS.refs = AS.refs || []; asMode = "draw"; draftsSync(); artLoad().then(() => { if (AS === s && V){ asTidy(s); asUpdate(); if (s.vers.length) picsSync(); } }); }
/* From elsewhere to this card's art: v = the picture to show, else ready to describe a new one. */
function openArt(v){ if (!V || !V.editable) return; pickClose(false); if (!AS) artJoinView(); V.tab = "pic"; draftsSync(); const k = v && draftFind(v); if (k){ if (V.cid !== k.cid) goTo(k.cid); if (k.draft !== v.id && k.cid !== v.cid) draftShow(v); } else if (!mineNow()) makeNew(); renderDetailParts(); }
/* "Make new artwork": a new card in the row that starts as the one in the middle, which stays as it is (like = whose picture it shows, so that needn't be kept twice). */
function makeNew(){
  if (!V || !V.editable || partP) return; pickClose(false); if (draftWaits() || (mineNow() && blankNow())) return; const box = $(SIDE_Q.matches ? "#detailModal .dv-box" : "#detailModal .dv-scroll"), w = V;
  // the slider in sight first: there you see it happen
  if (!SIDE_Q.matches && box.scrollTop > 4) box.scrollTop = 0;
  if (centerIsCustom()){ stashCust(); const k = slotOf(V.cid), v = AS && (draftOf(k) || AS.vers.find(x => x.cid === k.cid)); newCustFrom(null, k, "part").like = v ? v.id : k.like || null; } else ensureCust("part"); V.tab = "pic"; renderDetailParts();
  let held = false; const hold = () => { held = true; }; addEventListener("pointerdown", hold, {once: true, capture: true});          // (you are doing something else already: then the view stays where it is)
  Promise.resolve(partP).then(() => sleep(REDUCED.matches ? 0 : 160)).then(() => { removeEventListener("pointerdown", hold, true); if (V !== w || held) return; if (!SIDE_Q.matches && $("#dvSide")) $("#dvSide").scrollIntoView({block: "start", behavior: REDUCED.matches ? "auto" : "smooth"}); else if (HOVER.matches && $("#asText")) $("#asText").focus({preventScroll: true}); });
}

/* ---------- one conversation per artwork ----------
   Make new artwork always starts a new one (the owner's wish). What the AI drew knows which it came from (v.chat), so swiping back to it brings that one back.
   s.msgs, s.refs, s.scratch and s.typed are the one you see (s.chat); the others wait in s.chats. */
const asKept = s => ({msgs: s.msgs || [], refs: s.refs || [], scratch: !!s.scratch, typed: s.typed || ""});
function asChatOf(s, slot){
  if (slot.chat) return slot.chat; const v = draftOf(slot) || s.vers.find(k => k.cid === slot.cid); if (v && v.chat) return slot.chat = v.chat;
  const has = c => (c.msgs || []).some(m => (m.v || []).includes(v.id)), old = v && (has(s) ? s.chat : Object.keys(s.chats || {}).find(k => has(s.chats[k]))); if (old) return slot.chat = old;          // (from before every picture knew)
  slot.chat = uid(); if (v) v.chat = slot.chat; return slot.chat;
}
/* A picture from before belongs to a conversation shared by several: the moment you draw from it, it gets its own copy. */
function asOwnChat(s, slot, v){ if (v.chat) return; if ((s.msgs || []).some(m => (m.v || []).includes(v.id))){ (s.chats = s.chats || {})[s.chat] = asKept(s); s.msgs = [...s.msgs]; s.refs = [...s.refs]; s.chat = slot.chat = uid(); } v.chat = s.chat; }
function asChat(s){
  const slot = V.cid && mineNow() ? slotOf(V.cid) : null; if (!slot) return; s.chat = s.chat || "old"; const id = asChatOf(s, slot); if (id === s.chat) return;
  const all = s.chats = s.chats || {}, was = asKept(s), now = all[id] || {}; if (was.msgs.length || was.refs.length || was.typed) all[s.chat] = was; else delete all[s.chat]; delete all[id];
  s.chat = id; s.msgs = now.msgs || []; s.refs = now.refs || []; s.scratch = !!now.scratch; s.typed = now.typed || ""; asMode = "draw"; asMenu(); const t = $("#asText"); if (t) t.value = s.typed; const f = $("#asLinkF"); if (f) f.hidden = true;
}
/* Conversations without any picture left to go back to are forgotten the next time the card is opened. */
function asTidy(s){ for (const [id, c] of Object.entries(s.chats || {})) if (!s.vers.some(v => v.chat === id) && !(c.msgs || []).some(m => (m.v || []).some(x => verOf(s, x))) && !V.custs.some(k => k.chat === id)) delete s.chats[id]; }

/* ---------- the box where you ask for it ---------- */
const asPut = (el, html, sig = html) => { if (!el || el._sig === sig) return false; el._sig = sig; el.innerHTML = html; return true; };
function asBox(){
  const e = $("#dvAI"); if (!e || !V) return; const on = V.editable && mineNow() && V.tab !== "text"; e.hidden = !on; if (!on) return;
  const txt = $("#asText") ? $("#asText").value : AS && AS.typed || "";
  if (asPut(e, AI.key ? `<h3>${I.sparkle}<span>Paint with AI</span><button class="as-new" data-as="forget" title="Forget this chat and start on a new idea" hidden>New chat</button></h3>
      <div class="ai-log" id="asLog" aria-live="polite"></div>
      <form class="as-link" id="asLinkF" hidden><input id="asLink" type="url" inputmode="url" autocomplete="off" placeholder="Paste a link to a picture" aria-label="Link to a picture"><button class="btn sm">Add</button></form>
      <div class="as-comp"><div class="ai-refs as-refs" id="asRefs"></div><textarea id="asText" rows="2" aria-label="Your message"></textarea>
        <div class="as-row"><button class="as-opt md" data-as="mode" id="asMd" aria-haspopup="true" aria-expanded="false" title="Draw a picture, or only talk about it"></button><button class="as-opt" data-as="opt" id="asOpt" aria-haspopup="true" aria-expanded="false" title="Which AI paints"></button><button class="btn primary ch-send" id="asSend"></button></div>
        <div class="as-pop list" id="asMdPop" hidden>${[["draw", I.brush, "Draw", "Paints new artwork for this card"], ["talk", AS_SAY, "Chat", "Ideas and advice, nothing is painted"]].map(([m, i, t, x]) => `<button data-md="${m}">${i}<span><b>${t}</b><small>${x}</small></span></button>`).join("")}</div>
        <div class="as-pop list ai" id="asPop" hidden></div>
        <div class="as-pop list up" id="asUses" hidden><p>Show the AI a picture to go by</p><button data-as="add">${I.decks}<span>Artworks<small>From any Magic card, or what you all made</small></span></button><button data-as="up">${I.upload}<span>Upload<small>From this device, several at once</small></span></button><button data-as="link">${AS_LINK}<span>Link<small>A picture somewhere on the internet</small></span></button></div></div>
      <div class="as-foot"><span class="as-hint"></span><span class="as-price" id="asPrice"></span><button class="ai-cost" title="Your credit at OpenRouter" hidden></button></div>
      <input type="file" id="asFile" accept="image/*" multiple hidden>`
    : aiKeyHTML("Say what you want to see and it appears on this card, also from your own photos.", "", "Paint with AI"), AI.key ? "key" : "no" + orFailed + !!orWait)){
    if ($("#asText")){ $("#asText").value = txt; aiGrow($("#asText")); } }
}
const AS_LINK = `<svg class="i" viewBox="0 0 24 24"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3A4.5 4.5 0 0 0 13 4.600l-1 1M14 10a4.500 4.500 0 0 0-6.400 0l-3 3A4.500 4.500 0 0 0 11 19.400l1-1"/></svg>`, AS_SAY = `<svg class="i" viewBox="0 0 24 24"><path d="M4 5h16v11H11l-5 4v-4H4z"/></svg>`;
/* Which AI paints: its name, and a tap opens the list. */
function asModels(){ const b = $("#asOpt"); if (!b) return; asPut(b, `<span>${esc(orName(AI.image))}</span>${I.down}`); asPut($("#asPop"), orOptions(V.mode, AS ? asGiven(AS) : 1)); }
/* One small menu open at a time: what it does, which AI, or what to show it. */
const AS_POPS = {asMdPop: "#asMd", asPop: "#asOpt", asUses: "#asPlus"};
function asMenu(id){ for (const [k, b] of Object.entries(AS_POPS)){ const p = $("#" + k); if (!p) continue; p.hidden = k !== id || !p.hidden; $(b)?.setAttribute("aria-expanded", !p.hidden); } if (id === "asPop"){ asModels(); const on = $("#asPop .on"); if (on) $("#asPop").scrollTop = on.offsetTop - 60; } const p = id && $("#" + id); if (p && !p.hidden) p.scrollIntoView({block: "nearest", behavior: REDUCED.matches ? "auto" : "smooth"}); }
/* The pictures of this conversation that are ready, in the order they came, by the name they have everywhere (also in Drive). */
function asNums(s){ const n = new Map(); for (const m of s.msgs || []) for (const id of m.v || []){ const v = verOf(s, id); if (v && v.state === "ok" && !n.has(id)) n.set(id, {at: n.size, nm: v.mine ? "Uploaded" : `Version ${v.n}`, in: v.mine ? "your uploaded picture" : `version ${v.n}`}); } return n; }
/* A wish that went on from an older picture than the latest says so. */
function asBranch(s, m, nums){ const v = verOf(s, (m.v || [])[0]), from = v && nums.get(v.from), own = v && nums.get(v.id); return from && (own ? own.at : nums.size) - from.at > 1 ? `<small class="as-from">from ${from.in}</small>` : ""; }
/* Redraws only what changed (each part remembers what it shows). */
function asUpdate(){
  if (!AS || !V) return; draftsSync(); asChat(AS); asBox(); const s = AS, log = $("#asLog"), talk = asMode === "talk", cost = aiPrice(V.mode) ? "~$" + aiPrice(V.mode, asGiven(s)).toFixed(2) : ""; if (!log || $("#dvAI").hidden) return;
  const last = s.msgs[s.msgs.length - 1], here = slotOf(V.cid) || {}, on = here.draft || (s.vers.find(v => v.cid === here.cid) || {}).id;
  const nums = asNums(s), many = nums.size > 1, tagOf = v => !many || v.state !== "ok" ? "" : `<span class="as-go${v.id === on ? " on" : ""}"><b>${nums.get(v.id).nm}</b><span>${v.id === on ? "✓ Continuing from this" : "Continue from this"}</span></span>`;
  const pics = l => l.length ? `<div class="msg pics${l.length > 1 ? "" : " one"}${many ? " many" : ""}">${l.map(v => `<button class="as-t${v.kind === "frame" ? "" : " tall"}${v.id === on ? " on" : ""}" data-sel="${v.id}" title="${v.state === "ok" ? "Put this one on the card and go on from it" : ""}"${many && v.state === "ok" ? ` aria-pressed="${v.id === on}"` : ""}><span class="as-th">${v.state === "ok" ? `<img data-pic="${v.id}" alt="">` : v.state === "err" ? "<b>!</b>" : `<i class="ai-spin"></i>`}${tagOf(v)}</span></button>`).join("")}</div>${l.filter((v, i) => v.state === "err" && l.findIndex(x => x.err === v.err) === i).map(v => `<div class="msg err"><span>${esc(v.err)}</span><button class="btn sm" data-again="${v.id}">Try again</button></div>`).join("")}` : "", vers = m => (m.v || []).map(id => verOf(s, id)).filter(Boolean);
  const bub = m => m.r === "pic" ? pics(vers(m)) : m.r === "me" ? `<div class="msg me">${(m.refs || []).length ? `<span class="ai-refs">${m.refs.map(r => refImg(s, r)).join("")}</span>` : ""}${esc(m.t)}${asBranch(s, m, nums)}</div>${pics(vers(m))}`
    : m.r === "err" ? `<div class="msg err">${esc(m.t)}</div>` : `<div class="msg ai">${m.t ? aiMD(m.t) : `<span class="ai-dots"><i></i><i></i><i></i></span>`}</div>${m === last && m.t && !(asTalking && asTalking.chat === s.chat) ? `<button class="btn sm as-do" data-as="draw">${I.brush}Draw this${cost ? `<small>${cost}</small>` : ""}</button>` : ""}`;
  const hi = `<div class="msg ai">Tell me what you want to see and I’ll paint it on ${isBack(s.card) ? "the back of your cards" : "this card"}. Not sure yet? <button data-md="talk">Chat with me</button> about ideas first.</div>`;
  aiFollow(log, () => { if (asPut(log, s.msgs.length ? (artTalk(s).cut ? `<p class="ai-small">This chat is long: the AI only gets the latest part.</p>` : "") + s.msgs.map(bub).join("") : hi)) picFill(log); }); asGets(s); $("#dvAI .as-new").hidden = !s.msgs.some(m => m.t);
  const t = $("#asText"), blank = !V.user && !V.userKey; t.placeholder = talk ? "Ask for ideas, or talk about the picture" : s.refs.length > 1 ? "Say what to take from each, like “the pose of 1, the colors of 2”" : s.refs.length ? "Say what to take from picture 1, like its pose or colors" : s.scratch || blank ? "Describe the picture, like “a squirrel queen on a velvet throne”" : many && nums.has(on) ? `What should change in ${nums.get(on).in}?` : "What should change in this picture?"; aiGrow(t);
  const b = $("#asSend"), stop = talk && asTalking && asTalking.chat === s.chat; b.dataset.as = talk ? "talk" : "draw"; b.title = stop ? "Stop" : talk ? "Send" : "Draw"; b.setAttribute("aria-label", b.title); asPut(b, stop ? `<i class="ai-stop"></i>` : I.send);
  asPut($("#asMd"), `${talk ? AS_SAY : I.brush}<span>${talk ? "Chat" : "Draw"}</span>${I.down}`); document.querySelectorAll("#asMdPop button").forEach(x => x.classList.toggle("on", x.dataset.md === asMode)); $("#asOpt").hidden = talk;
  document.querySelectorAll("#dvAI .ai-cost").forEach(aiCost); asModels(); asPut($("#asPrice"), talk ? "" : cost); const busy = s.vers.filter(v => v.chat === s.chat && (v.state === "wait" || v.state === "draw")).length; asPut($("#dvAI .as-hint"), busy ? `<b>Drawing${busy > 1 ? ` ${busy}` : ""}…</b> <button data-as="stop">Stop</button>` : HOVER.matches ? `Enter to ${talk ? "send" : "draw"}` : "");
}
/* Everything the AI gets besides the chat, seen as pictures: the card it starts from (× = from scratch), your examples with their numbers, and + for more. */
function asGets(s){
  const cap = t => `<small>${esc(t)}</small>`, pic = V.snap || (V.custBase || V.card).img;
  const nums = asNums(s), here = slotOf(V.cid) || {}, n0 = nums.size > 1 && nums.get(here.draft || (s.vers.find(v => v.cid === here.cid) || {}).id);          // (the same number as in the chat)
  const first = s.scratch ? `<span class="ai-ref"><button class="ph" data-as="scratch" title="Start from the card in the middle again" aria-label="Start from the card in the middle">${I.brush}</button>${cap("From scratch")}</span>` : `<span class="ai-ref st"><img src="${esc(pic)}" alt="">${cap(n0 ? n0.nm : "This card")}<button data-as="scratch" title="Start from scratch instead" aria-label="Start from scratch">×</button></span>`;
  const more = s.refs.map((r, i) => `<span class="ai-ref">${refImg(s, r)}<i>${i + 1}</i>${cap(refName(s, r))}<button data-unref="${esc(r)}" title="Don’t use this picture" aria-label="Remove picture ${i + 1}">×</button></span>`).join("");
  const plus = s.refs.length < AS_PHOTOS ? `<span class="ai-ref"><button class="ph add" id="asPlus" data-as="plus" aria-haspopup="true" aria-expanded="false" title="Show the AI a picture to go by" aria-label="Show the AI a picture">+</button>${cap("Add")}</span>` : "";
  const box = $("#asRefs"), n = s.refs.length, grew = n > (box._n || 0); box._n = n; if (asPut(box, first + more + plus)){ picFill(box); if (grew) box.scrollTo({left: box.scrollWidth, behavior: REDUCED.matches ? "auto" : "smooth"}); }
}
/* What it starts from, as the picture line knows it: the version in the middle, the printing under a new one that has no picture yet, or nothing. */
async function asFrom(s){
  if (s.scratch) return "none"; const v = draftNow(); if (v) return artBase(s, v.id);
  if (V.cid && (V.user || V.userKey)){ const like = slotOf(V.cid).like; if (like && verOf(s, like)) return artBase(s, like); let k = s.vers.find(k => k.cid === V.cid && k.state === "ok"); if (k) return k.id; if (!V.user) await loadUserArt(); if (!V || !V.user) return "card"; const cid = V.cid; k = await ownPicAdd(s.deck, V.card, cid, V.mode, V.user.src, false); if (V && V.own) delete V.own[cid]; k = k || s.vers.find(k => k.cid === cid); if (k && !k.chat) k.chat = s.chat; return k ? k.id : "card"; }
  const p = V.custBase || V.card; if (p.id === s.card.id) return "card"; (s.pr = s.pr || {})[p.id] = plainPrint(p); return "p:" + p.id;
}
const asGiven = s => s.refs.length + (s.scratch ? 0 : 1), AS_PHOTOS = 10;
async function asDraw(){
  const s = AS, t = $("#asText"), w = V; if (!s || asGoing || !mineNow()) return; const need = asGiven(s), max = orMax(AI.image); if (need > max){ toast(`${orName(AI.image)} takes at most ${max} picture${max === 1 ? "" : "s"}, and this is ${need} with the one you start from. Take away a picture or pick another AI.`); return; }
  asGoing = true; let from; try { from = await asFrom(s); } finally { asGoing = false; } if (AS !== s || V !== w) return;
  const said = t.value.trim(), kind = V.mode, base = plainPrint(V.custBase || V.card), {ratio, size} = artShape(kind, s.card, V.box), talked = s.msgs.length && s.msgs[s.msgs.length - 1].r === "ai", ask = said || (talked ? "Draw what we just agreed on." : artAsk(s, from, s.refs));
  const slot = slotOf(V.cid), v0 = draftOf(slot) || s.vers.find(k => k.cid === slot.cid && k.state === "ok"); if (v0){ asOwnChat(s, slot, v0); if (!s.msgs.some(m => (m.v || []).includes(v0.id))) s.msgs.push({r: "pic", v: [v0.id]}); }          // (the one you started from stands in the chat too, to go back to)
  const made = artDraw(s, ask, {from, kind, ratio, size, refs: s.refs, n: 1, talk: artTalk(s).text, nm: V.name.trim(), pt: String(V.pt || "").trim()}); made.forEach(v => { if (V.name || V.pt) v.txt = {name: V.name, pt: String(V.pt || "")}; if (kind === "full") v.look = V.look; if (base.id !== s.card.id) v.base = base; });
  s.msgs.push({r: "me", t: said || (talked ? "Draw that" : ask), refs: [...s.refs], v: made.map(v => v.id)}); t.value = s.typed = ""; asMode = "draw"; slot.wait = made.map(v => v.id);
  renderFlow(); V.dirty = isDirty(); renderDetailParts(); artSave(s); const log = $("#asLog"); if (log) log.scrollTop = log.scrollHeight;
}
async function asTalk(){
  const s = AS, t = $("#asText"), said = t.value.trim(); if (asTalking && asTalking.chat === s.chat){ asTalking.abort(); return; } if (!said){ t.focus(); return; }
  const m = {r: "ai", t: ""}, ctl = asTalking = new AbortController(), turns = [], msgs = s.msgs, refs = [...s.refs]; ctl.chat = s.chat; const from = await asFrom(s); msgs.push({r: "me", t: said, refs: s.refs.length ? [...s.refs] : undefined}, m); t.value = s.typed = ""; asUpdate(); const log = $("#asLog"); if (log) log.scrollTop = log.scrollHeight;
  try {
    for (const k of msgs.slice(0, -1).filter(k => k.t && k.r !== "err").slice(-200)){ const role = k.r === "me" ? "user" : "model", text = k.t + (k.v ? ` (${k.v.length} picture${k.v.length > 1 ? "s were" : " was"} drawn)` : ""), last = turns[turns.length - 1]; if (last && last.role === role) last.parts.push({text}); else turns.push({role, parts: [{text}]}); }
    if (turns[0] && turns[0].role === "model") turns.shift(); const now = turns[turns.length - 1].parts, base = await artSrc(s, from, "frame"), c = frontOf(s.card);
    if (base) now.push({text: "(The picture on the card now:)"}, aiInline(await aiSend(base))); let k = 0; for (const r of refs){ const p = await refSrc(s, r), f = refInfo(s, r); k++; if (p) now.push({text: `(Picture ${k}, ${f.t === "photo" ? "my photo" : f.nm}:)`}, await aiGive(p)); }
    const r = await aiWords({signal: ctl.signal, contents: turns, onText: x => { m.t = x; if (AS === s) asUpdate(); }, system: `You help someone think up art for a home-made proxy of a Magic: The Gathering card, before it is painted. Card: ${c.name} · ${c.type}${c.pt ? ` · ${c.pt}` : ""}${c.text ? `. Text: ${c.text.replace(/\s+/g, " ").slice(0, 600)}` : ""}.\nBe a warm, imaginative art director. Answer in the user's language, short: two to five sentences or a few bullet points. Give concrete visual ideas (subject, pose, setting, light, colors). Ask at most one question. When an idea is clear, end with one or two sentences saying exactly what would be painted. You can't paint yourself: the user presses "Draw this", and your conversation is used for it.`});
    m.t = r.text;
  } catch (e){ if (e.name === "AbortError") m.t = m.t || "Stopped."; else { if (!m.t) msgs.splice(msgs.indexOf(m), 1); msgs.push({r: "err", t: e.message}); } }
  if (asTalking === ctl) asTalking = null; artSave(s); if (AS === s) asUpdate();
}
/* ---------- examples ---------- */
async function asPhotos(files){
  const s = AS, l = [...files].filter(f => f.type.startsWith("image/")), room = AS_PHOTOS - s.refs.length; if (l.length > room) toast(`At most ${AS_PHOTOS} pictures at once${room > 0 ? `, so the first ${room} are used` : ". Press × on one to make room"}`);
  for (const f of l.slice(0, Math.max(0, room))){
    try { const id = uid(); picKeep(id, await aiSend(await fileUrl(f)), AI_KEEP_MS); s.refs.push(id); } catch { toast("That file isn’t a picture this browser can open."); }
  }
  if (AS === s){ asUpdate(); artSave(s); $("#asText")?.focus({preventScroll: true}); }
}
/* A link: read like an upload when that site allows it. Otherwise it is only shown here, and the AI fetches it itself. */
async function asLinkAdd(url){
  const s = AS; let u; try { u = new URL(url.trim()); } catch {} if (!u || !/^https?:$/.test(u.protocol)){ toast("That isn’t a link"); return false; } if (s.refs.length >= AS_PHOTOS){ toast(`At most ${AS_PHOTOS} pictures at once`); return false; } u.protocol = "https:"; url = u.href;
  let id = ""; try { const r = await fetch(url, {credentials: "omit", referrerPolicy: "no-referrer"}), b = r.ok ? await r.blob() : null; if (b && b.type.startsWith("image/")){ id = uid(); picKeep(id, await aiSend(await fileUrl(b)), AI_KEEP_MS); } } catch { id = ""; }
  if (!id) id = await new Promise(res => { const im = new Image(), t = setTimeout(() => res(""), 9000); im.referrerPolicy = "no-referrer"; im.onload = () => { clearTimeout(t); res("u:" + url); }; im.onerror = () => { clearTimeout(t); res(""); }; im.src = url; });
  if (!id){ toast(`There is no picture at that link. ${HOVER.matches ? "Right-click" : "Hold"} the picture itself, copy its address and paste that.`); return false; }
  if (!s.refs.includes(id)) s.refs.push(id); artSave(s); if (AS === s) asUpdate(); return true;
}

/* ---------- buttons ---------- */
$("#detailModal").addEventListener("click", async e => {
  const b = e.target.closest("#dvAI button"), s = AS; if (!b || !s || !V) return; const a = b.dataset.as;
  if (b.dataset.model){ orPick(UI.aiPic = b.dataset.model); saveUI(); asMenu(); asUpdate(); return; }
  if (b.dataset.md){ asMode = b.dataset.md; asMenu(); asUpdate(); if (HOVER.matches || !b.closest(".as-pop")) $("#asText").focus({preventScroll: true}); return; }
  if (b.dataset.sel){ const k = slotOf(V.cid), was = k && k.draft; draftShow(verOf(s, b.dataset.sel)); if (slotOf(V.cid).draft !== was && !REDUCED.matches) $("#asRefs .st img")?.animate([{transform: "scale(1)"}, {transform: "scale(1.18)", offset: .4}, {transform: "scale(1)"}], {duration: 380, easing: "ease-out"}); return; }
  if (b.dataset.again){ const v = verOf(s, b.dataset.again), same = s.vers.filter(x => x.chat === v.chat && x.state === "err" && x.err === v.err); same.forEach(x => artAgain(s, x)); slotOf(V.cid).wait = same.map(x => x.id); renderFlow(); return; }
  if (a === "stop"){ s.vers.filter(v => v.chat === s.chat && (v.state === "wait" || v.state === "draw")).forEach(v => artDrop(s, v)); return; }
  if (b.dataset.unref){ s.refs = s.refs.filter(r => r !== b.dataset.unref); asUpdate(); artSave(s); return; }
  if (a === "forget"){ if (asTalking && asTalking.chat === s.chat) asTalking.abort(); confirmTwice([{title: "Start on a new idea?", text: "The AI remembers everything you’ve written here. If you talked about a dragon and now want a cat, the dragon can sneak into the picture. Forget the chat to start fresh. Your pictures stay.", yes: "Forget chat"}], () => { const all = [...new Set(s.msgs.flatMap(m => m.v || []))].filter(id => verOf(s, id)); s.msgs = all.length ? [{r: "pic", v: all}] : []; artSave(s); if (AS === s) asUpdate(); }); return; }
  if (a === "draw") asDraw(); else if (a === "talk") asTalk(); else if (a === "add"){ asMenu(); openPics({s, add: []}); } else if (a === "up"){ asMenu(); $("#asFile").click(); } else if (a === "opt") asMenu("asPop"); else if (a === "mode") asMenu("asMdPop"); else if (a === "plus") asMenu("asUses");
  else if (a === "link"){ asMenu(); const f = $("#asLinkF"); f.hidden = !f.hidden; if (!f.hidden) $("#asLink").focus(); } else if (a === "scratch"){ s.scratch = !s.scratch; artSave(s); asUpdate(); }
});
$("#detailModal").addEventListener("submit", async e => {
  e.preventDefault(); if (e.target.id === "asLinkF"){ const i = $("#asLink"), b = e.target.querySelector("button"); b.disabled = true; const ok = await asLinkAdd(i.value); b.disabled = false; if (ok){ i.value = ""; e.target.hidden = true; } return; }
  if (e.target.closest("#dvAI")) aiKeySubmit(e.target, () => { asBox(); asUpdate(); if (HOVER.matches && $("#asText")) $("#asText").focus(); });
});
$("#detailModal").addEventListener("change", e => { if (e.target.id === "asFile"){ asPhotos(e.target.files); e.target.value = ""; } });
$("#detailModal").addEventListener("input", e => { if (e.target.id === "asText"){ aiGrow(e.target); if (AS) AS.typed = e.target.value; } });
$("#detailModal").addEventListener("keydown", e => { if (e.target.id === "asText" && e.key === "Enter" && !e.shiftKey && !e.isComposing && (HOVER.matches || e.ctrlKey || e.metaKey)){ e.preventDefault(); if (e.target.value.trim() && !(asTalking && asTalking.chat === AS.chat)) asMode === "talk" ? asTalk() : asDraw(); } });          // (like the deck chat; Shift + Enter = a new line)
/* The small menus close with a tap anywhere else. */
$("#detailModal").addEventListener("pointerdown", e => { if (!e.target.closest(".as-pop,#asMd,#asOpt,#asPlus") && Object.keys(AS_POPS).some(k => $("#" + k) && !$("#" + k).hidden)) asMenu(); });
