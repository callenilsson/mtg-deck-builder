"use strict";
/* AI in the card view (one view, no window of its own: the owner's wish). What the AI draws stands in the row of artworks as new cards ("drafts"), beside the one it was made from.
   The card in the middle is what it starts from. A draft belongs to the card's art (ART, pictures.js) and is only stored with the card in the deck once you use or change it.
   Talk only talks (a cent at most); Draw makes pictures, in the background (pictures.js), so you can go on right away. */
let AS = null, asCount = 1, asTalking = null, asGoing = false;
/* ---------- the drafts in the row ---------- */
const draftOf = slot => slot && slot.draft && AS ? verOf(AS, slot.draft) || null : null, draftNow = () => V && V.cid ? draftOf(slotOf(V.cid)) : null;
const draftWaits = () => { const v = draftNow(); return !!v && v.state !== "ok"; };
function draftSlot(v, card){
  const base = plainPrint(v.base || card), t = v.txt || {};
  return {cid: "d" + v.id, draft: v.id, name: t.name || "", pt: String(t.pt || ""), userKey: null, user: null, mode: v.kind, zoom: 1, pan: {x: 0, y: 0}, box: [...frameOf(base).box], custBase: base, legacy: false, legacyKey: null, custKey: null, snap: "",
    baked: v.kind === "whole" && !v.mine ? [v.nm || "", v.pt || ""] : null, look: v.kind === "full" ? v.look !== undefined ? v.look : lookStart() : null, changed: false};
}
/* Everything drawn or uploaded for this card stands in the row; what is on the card already is there as its own version. */
function draftsSync(){
  const s = AS; if (!s || !V || !V.editable || V.rebase) return; let ch = false, mid = false;
  for (const k of V.custs.filter(k => k.draft && !verOf(s, k.draft))){ const at = V.custs.indexOf(k), on = V.selKey === "c:" + k.cid; if (on) unloadCust(); V.custs = V.custs.filter(x => x !== k); if (on){ const n = V.custs[at] || V.custs[at - 1]; V.selKey = n ? "c:" + n.cid : k.custBase.id; mid = true; } ch = true; }
  const there = new Set(V.custs.map(k => k.draft || "c" + k.cid));
  for (const v of s.vers){ if (there.has(v.id) || (v.cid && there.has("c" + v.cid)) || (V.drop || []).includes(v.id)) continue; const k = draftSlot(v, V.card0 || viewTarget(V) || V.card); if (!V.prints.some(p => p.id === k.custBase.id)) k.near = true; V.custs.push(k); ch = true; }
  for (const k of V.custs){ const v = draftOf(k); if (!v) continue; const st = v.state + (v.err || ""); if (k.st === st) continue; k.st = st; ch = true; if (V.cid === k.cid) mid = true; }
  if (!ch) return; renderFlow(); V.dirty = isDirty(); if (mid || centerIsCustom()){ renderDetailParts(); if (centerIsCustom()){ loadBase(); loadUserArt(); updateOverlay(); } } draftFaces();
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
/* The version with this picture, in the middle and ready. */
async function draftPick(v){
  draftsSync(); const k = V.custs.find(k => k.draft === v.id || (v.cid && k.cid === v.cid)); if (!k) return false; if (V.cid !== k.cid) goTo(k.cid); const w = V;
  if (k.draft){ await loadUserArt(); await loadBase(); } return V === w && V.cid === k.cid && (!!V.user || !k.draft);
}
/* What was made is on the card now: the picture knows which version it is. */
function draftSaved(slot, cust, chosen){ const s = ART.get(artKey(cur().id, slot.custBase.name)), a = s && (slot.draft ? verOf(s, slot.draft) : s.vers.find(k => k.cid === cust.cid)); if (!a) return; if (slot.draft){ a.cid = cust.cid; slot.draft = null; } if (chosen) artUsed(s, a); else artSave(s); }
/* The card view opened (or the art was looked for): this card's pictures join the row. */
function artJoinView(){ AS = V && V.editable ? artOf(cur().id, V.kind === "add" ? V.card0 : viewTarget(V)) : null; if (!AS) return; const s = AS; AS.refs = AS.refs || []; draftsSync(); artLoad().then(() => { if (AS === s && V){ asUpdate(); if (s.vers.length) picsSync(); } }); }
/* From elsewhere to this card's art: v = the picture to show, else ready to describe a new one. */
function openArt(v){ if (!V || !V.editable) return; if (!AS) artJoinView(); V.tab = "pic"; V.aiOpen = true; draftsSync(); const k = v && V.custs.find(k => k.draft === v.id || (v.cid && k.cid === v.cid)); if (k) goTo(k.cid); else if (!mineNow()) makeNew(); renderDetailParts(); }
/* "Make new artwork": a new card in the row that starts as the one in the middle, which stays as it is. */
function makeNew(){
  if (!V || !V.editable || V.rebase) return; if (centerIsCustom()){ if (draftWaits()) return; stashCust(); newCustFrom(null, slotOf(V.cid)); } else ensureCust(); V.tab = "pic"; renderDetailParts();
  const b = $("#detailModal .dv-box"); if (!SIDE_Q.matches && $("#dvSide")) $("#dvSide").scrollIntoView({block: "start", behavior: REDUCED.matches ? "auto" : "smooth"}); else if (b) b.scrollTop = 0; if (HOVER.matches && $("#asText")) $("#asText").focus({preventScroll: true});
}

/* ---------- the box where you ask for it ---------- */
const asPut = (el, html, sig = html) => { if (!el || el._sig === sig) return false; el._sig = sig; el.innerHTML = html; return true; };
function asBox(){
  const e = $("#dvAI"); if (!e || !V) return; const on = V.editable && !V.rebase && mineNow() && V.tab !== "text"; e.hidden = !on; if (!on) return;
  const txt = $("#asText") ? $("#asText").value : AS && AS.typed || "";
  if (asPut(e, AI.key ? `<h3>${I.sparkle}<span>Let AI paint it</span></h3>
      <div class="ai-log" id="asLog" aria-live="polite" hidden></div><textarea id="asText" rows="2" aria-label="What should the picture be like?"></textarea>
      <div class="ai-refs as-refs" id="asRefs"></div>
      <div class="as-ex" id="asUses"><span>Show it examples</span><div><button class="btn sm" data-as="add" title="Printed artworks and pictures you all made: tap as many as you like">${I.decks}Artworks</button><button class="btn sm" data-as="up" title="Photos or drawings from this device, several at once">${I.upload}Upload</button><button class="btn sm" data-as="link" title="A picture somewhere on the internet">${AS_LINK}Link</button></div></div>
      <form class="as-link" id="asLinkF" hidden><input id="asLink" type="url" inputmode="url" autocomplete="off" placeholder="Paste a link to a picture" aria-label="Link to a picture"><button class="btn sm">Add</button></form>
      <div class="ai-btns"><div class="as-row"><button class="as-opt" data-as="opt" id="asOpt" aria-expanded="false" title="Which AI paints, and how many pictures at once"></button><button class="ai-cost" title="Your credit at OpenRouter" hidden></button></div><button class="btn" data-as="talk" title="Only talk about it, nothing is drawn"></button><button class="btn primary" data-as="draw" title="Make the picture (Ctrl + Enter)"></button></div><div class="as-pop" id="asPop" hidden></div>
      <input type="file" id="asFile" accept="image/*" multiple hidden>`
    : `<h3>${I.sparkle}<span>Let AI paint it</span></h3>${V.aiOpen ? aiKeyHTML("Say what you want to see and it appears on this card, also from your own photos. You pay only for what you make.") : `<p>Say what you want to see and it appears on this card.</p><button class="btn" data-as="connect">Connect an AI</button>`}`, AI.key ? "key" : "no" + !!V.aiOpen)){
    if ($("#asText")){ $("#asText").value = txt; aiGrow($("#asText")); } }
}
const AS_LINK = `<svg class="i" viewBox="0 0 24 24"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3A4.5 4.5 0 0 0 13 4.600l-1 1M14 10a4.500 4.500 0 0 0-6.400 0l-3 3A4.500 4.500 0 0 0 11 19.400l1-1"/></svg>`, AS_SAY = `<svg class="i" viewBox="0 0 24 24"><path d="M4 5h16v11H11l-5 4v-4H4z"/></svg>`;
/* The small menu: which AI paints, and how many different pictures at once. */
function asModels(){
  const b = $("#asOpt"), p = $("#asPop"); if (!b) return; asPut(b, `<span>${esc(orName(AI.image))} · ${asCount} picture${asCount > 1 ? "s" : ""}</span>${I.down}`);
  asPut(p, `<label>Which AI paints<select id="asModel" class="as-model">${orOptions()}</select></label><div><span>Pictures at once</span><div class="seg">${[1, 2, 4, 8].map(n => `<button data-n="${n}" class="${n === asCount ? "on" : ""}">${n}</button>`).join("")}</div></div>${AS && aiPrice(V.mode) ? `<p class="ai-small">About $${(asCount * aiPrice(V.mode, asGiven(AS))).toFixed(2)} for ${asCount === 1 ? "one picture" : `${asCount} pictures`}, going by your last one</p>` : ""}`);
}
const asPop = open => { const p = $("#asPop"); if (!p) return; p.hidden = !open; $("#asOpt").setAttribute("aria-expanded", open); if (open) asModels(); };
/* Redraws only what changed (each part remembers what it shows). */
function asUpdate(){
  if (!AS || !V) return; draftsSync(); asBox(); const s = AS, log = $("#asLog"); if (!log || $("#dvAI").hidden) return;
  const bub = m => m.r === "me" ? `<div class="msg me">${(m.refs || []).length ? `<span class="ai-refs">${m.refs.map(r => refImg(s, r)).join("")}</span>` : ""}${esc(m.t)}</div>${(m.v || []).length ? `<div class="msg pics">${m.v.map(id => verOf(s, id)).filter(Boolean).map(v => `<button class="as-t${v.kind === "frame" ? "" : " tall"}" data-sel="${v.id}" title="Show this one"><span class="as-th">${v.state === "ok" ? `<img data-pic="${v.id}" alt="">` : v.state === "err" ? "<b>!</b>" : `<i class="ai-spin"></i>`}</span></button>`).join("")}</div>` : ""}`
    : m.r === "err" ? `<div class="msg err">${esc(m.t)}</div>` : `<div class="msg ai">${m.t ? aiMD(m.t) : `<span class="ai-dots"><i></i><i></i><i></i></span>`}</div>`;
  log.hidden = !s.msgs.length; aiFollow(log, () => { if (asPut(log, s.msgs.map(bub).join(""))) picFill(log); }); asGets(s);
  const t = $("#asText"), blank = !V.user && !V.userKey; t.placeholder = s.refs.length > 1 ? "Say what to take from each, like “the pose of 1, the colors of 2”" : s.refs.length ? "Say what to take from picture 1, like its pose or colors" : s.scratch || blank ? "Describe the picture, like “a squirrel queen on a velvet throne”" : "What should change in this picture?"; aiGrow(t);
  document.querySelectorAll("#dvAI .ai-cost").forEach(aiCost); asModels(); asPut($('#dvAI [data-as="talk"]'), asTalking ? "Stop" : "Talk"); asPut($('#dvAI [data-as="draw"]'), `${I.brush}Draw${asCount > 1 ? ` ${asCount}` : ""}${aiPrice(V.mode) ? `<small>~$${(asCount * aiPrice(V.mode, asGiven(s))).toFixed(2)}</small>` : ""}`);
}
/* Everything the AI gets, seen as pictures: the card it starts from (× = from scratch), your examples with their numbers, and your chat. */
function asGets(s){
  const talk = artTalk(s), cap = t => `<small>${esc(t)}</small>`, pic = V.snap || (V.custBase || V.card).img;
  const first = s.scratch ? `<span class="ai-ref"><button class="ph" data-as="scratch" title="Start from the card in the middle again" aria-label="Start from the card in the middle">${I.brush}</button>${cap("From scratch")}</span>` : `<span class="ai-ref st"><img src="${esc(pic)}" alt="">${cap("This card")}<button data-as="scratch" title="Start from scratch instead" aria-label="Start from scratch">×</button></span>`;
  const more = s.refs.map((r, i) => `<span class="ai-ref">${refImg(s, r)}<i>${i + 1}</i>${cap(refName(s, r))}<button data-unref="${esc(r)}" title="Don’t use this picture" aria-label="Remove picture ${i + 1}">×</button></span>`).join("");
  const chat = talk.text ? `<span class="ai-ref"><span class="ph">${AS_SAY}</span>${cap(talk.cut ? "Latest chat" : "Your chat")}<button data-as="forget" title="Forget chat" aria-label="Forget chat">×</button></span>` : "";
  const box = $("#asRefs"), n = s.refs.length, grew = n > (box._n || 0); box._n = n; if (asPut(box, first + more + chat)){ picFill(box); if (grew) box.scrollTo({left: box.scrollWidth, behavior: REDUCED.matches ? "auto" : "smooth"}); }
  document.querySelectorAll("#asUses button").forEach(b => { b.disabled = n >= AS_PHOTOS; });
}
/* What it starts from, as the picture line knows it: the version in the middle, the printing under a new one that has no picture yet, or nothing. */
async function asFrom(s){
  if (s.scratch) return "none"; const v = draftNow(); if (v) return artBase(s, v.id);
  if (V.cid && (V.user || V.userKey)){ let k = s.vers.find(k => k.cid === V.cid && k.state === "ok"); if (k) return k.id; if (!V.user) await loadUserArt(); if (!V || !V.user) return "card"; const cid = V.cid; k = await ownPicAdd(s.deck, V.card, cid, V.mode, V.user.src, false); if (V && V.own) delete V.own[cid]; k = k || s.vers.find(k => k.cid === cid); return k ? k.id : "card"; }
  const p = V.custBase || V.card; if (p.id === s.card.id) return "card"; (s.pr = s.pr || {})[p.id] = plainPrint(p); return "p:" + p.id;
}
const asGiven = s => s.refs.length + (s.scratch ? 0 : 1), AS_PHOTOS = 10;
async function asDraw(){
  const s = AS, t = $("#asText"), w = V; if (!s || asGoing || !mineNow()) return; const need = asGiven(s), max = orMax(AI.image); if (need > max){ toast(`${orName(AI.image)} takes at most ${max} picture${max === 1 ? "" : "s"}, and this is ${need} with the one you start from. Take away a picture or pick another AI.`); return; }
  asGoing = true; let from; try { from = await asFrom(s); } finally { asGoing = false; } if (AS !== s || V !== w) return;
  const said = t.value.trim(), kind = V.mode, base = plainPrint(V.custBase || V.card), {ratio, size} = artShape(kind, s.card, V.box), talked = s.msgs.length && s.msgs[s.msgs.length - 1].r === "ai", ask = said || (talked ? "Draw what we just agreed on." : artAsk(s, from, s.refs));
  const made = artDraw(s, ask, {from, kind, ratio, size, refs: s.refs, n: asCount, talk: artTalk(s).text, nm: V.name.trim(), pt: String(V.pt || "").trim()}); made.forEach(v => { if (V.name || V.pt) v.txt = {name: V.name, pt: String(V.pt || "")}; if (kind === "full") v.look = V.look; if (base.id !== s.card.id) v.base = base; });
  s.msgs.push({r: "me", t: said || (talked ? "Draw that" : ask), refs: [...s.refs], v: made.map(v => v.id)}); t.value = s.typed = "";
  // the new ones stand right after the one they came from; a new card without a picture yet makes way for them
  const here = slotOf(V.cid), blank = blankNow(); stashCust(); if (here.draft && here.modeOnly){ here.mode = here.modeOnly; here.modeOnly = null; here.changed = false; here.snap = ""; } V.cid = null; unloadCust();
  V.custs = V.custs.filter(k => !made.some(v => v.id === k.draft)); const at = V.custs.indexOf(here), slots = made.map(v => ({...draftSlot(v, V.card), st: v.state + (v.err || "")})); V.custs.splice(blank ? at : at + 1, blank ? 1 : 0, ...slots);
  V.selKey = "c:" + slots[0].cid; renderFlow(true); V.dirty = isDirty(); renderDetailParts(); loadBase(); updateOverlay(); artSave(s); draftFaces(); const log = $("#asLog"); if (log) log.scrollTop = log.scrollHeight;
  if (!SIDE_Q.matches) $("#detailModal .dv-scroll").scrollTo({top: 0, behavior: REDUCED.matches ? "auto" : "smooth"});
}
async function asTalk(){
  const s = AS, t = $("#asText"), said = t.value.trim(); if (asTalking){ asTalking.abort(); return; } if (!said){ t.focus(); return; }
  const m = {r: "ai", t: ""}, ctl = asTalking = new AbortController(), turns = [], from = await asFrom(s); s.msgs.push({r: "me", t: said, refs: s.refs.length ? [...s.refs] : undefined}, m); t.value = s.typed = ""; asUpdate(); const log = $("#asLog"); if (log) log.scrollTop = log.scrollHeight;
  try {
    for (const k of s.msgs.slice(0, -1).filter(k => k.t && k.r !== "err").slice(-200)){ const role = k.r === "me" ? "user" : "model", text = k.t + (k.v ? ` (${k.v.length} picture${k.v.length > 1 ? "s were" : " was"} drawn)` : ""), last = turns[turns.length - 1]; if (last && last.role === role) last.parts.push({text}); else turns.push({role, parts: [{text}]}); }
    if (turns[0] && turns[0].role === "model") turns.shift(); const now = turns[turns.length - 1].parts, base = await artSrc(s, from, "frame"), c = frontOf(s.card);
    if (base) now.push({text: "(The picture on the card now:)"}, aiInline(await aiSend(base))); let k = 0; for (const r of s.refs){ const p = await refSrc(s, r), f = refInfo(s, r); k++; if (p) now.push({text: `(Picture ${k}, ${f.t === "photo" ? "my photo" : f.nm}:)`}, await aiGive(p)); }
    const r = await aiWords({signal: ctl.signal, contents: turns, onText: x => { m.t = x; if (AS === s) asUpdate(); }, system: `You help someone think up art for a home-made proxy of a Magic: The Gathering card, before it is painted. Card: ${c.name} · ${c.type}${c.pt ? ` · ${c.pt}` : ""}${c.text ? `. Text: ${c.text.replace(/\s+/g, " ").slice(0, 600)}` : ""}.\nBe a warm, imaginative art director. Answer in the user's language, short: two to five sentences or a few bullet points. Give concrete visual ideas (subject, pose, setting, light, colors). Ask at most one question. When an idea is clear, end with one or two sentences saying exactly what would be painted. You can't paint yourself: the user presses Draw, and your conversation is used for it.`});
    m.t = r.text;
  } catch (e){ if (e.name === "AbortError") m.t = m.t || "Stopped."; else { if (!m.t) s.msgs.splice(s.msgs.indexOf(m), 1); s.msgs.push({r: "err", t: e.message}); } }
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
  if (b.dataset.n){ asCount = +b.dataset.n; asUpdate(); return; }
  if (b.dataset.sel){ const v = verOf(s, b.dataset.sel), k = V.custs.find(k => k.draft === v.id || (v.cid && k.cid === v.cid)); if (k) goTo(k.cid); return; }
  if (b.dataset.unref){ s.refs = s.refs.filter(r => r !== b.dataset.unref); asUpdate(); artSave(s); return; }
  if (a === "forget"){ if (asTalking) asTalking.abort(); confirmTwice([{title: "Start on a new idea?", text: "The AI remembers everything you’ve written here. If you talked about a dragon and now want a cat, the dragon can sneak into the picture. Forget the chat to start fresh. Your pictures stay.", yes: "Forget chat"}], () => { s.msgs = []; artSave(s); if (AS === s) asUpdate(); }); return; }
  if (a === "draw") asDraw(); else if (a === "talk") asTalk(); else if (a === "add") openPics({s, add: []}); else if (a === "up") $("#asFile").click(); else if (a === "opt") asPop($("#asPop").hidden);
  else if (a === "link"){ const f = $("#asLinkF"); f.hidden = !f.hidden; if (!f.hidden) $("#asLink").focus(); } else if (a === "scratch"){ s.scratch = !s.scratch; artSave(s); asUpdate(); } else if (a === "connect"){ V.aiOpen = true; asBox(); }
});
$("#detailModal").addEventListener("submit", async e => {
  e.preventDefault(); if (e.target.id === "asLinkF"){ const i = $("#asLink"), b = e.target.querySelector("button"); b.disabled = true; const ok = await asLinkAdd(i.value); b.disabled = false; if (ok){ i.value = ""; e.target.hidden = true; } return; }
  if (e.target.closest("#dvAI")) aiKeySubmit(e.target, () => { asBox(); asUpdate(); if (HOVER.matches && $("#asText")) $("#asText").focus(); });
});
$("#detailModal").addEventListener("change", e => { if (e.target.id === "asFile"){ asPhotos(e.target.files); e.target.value = ""; } else if (e.target.id === "asModel"){ orPick(UI.aiPic = e.target.value); saveUI(); asUpdate(); asPop(false); } });
$("#detailModal").addEventListener("input", e => { if (e.target.id === "asText"){ aiGrow(e.target); if (AS) AS.typed = e.target.value; } });
$("#detailModal").addEventListener("keydown", e => { if (e.target.id === "asText" && e.key === "Enter" && !e.isComposing && (e.ctrlKey || e.metaKey)){ e.preventDefault(); asDraw(); } });
/* The small menu closes with a tap anywhere else. */
$("#detailModal").addEventListener("pointerdown", e => { if ($("#asPop") && !$("#asPop").hidden && !e.target.closest("#asPop,#asOpt")) asPop(false); });
