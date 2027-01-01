"use strict";
/* Pictures: what was made or uploaded for each card (its versions and conversation), the line of pictures being drawn in the background,
   the small button on the deck, and the page with all of them. The art studio (studio.js) is the window for one card. */
/* A card's art: {id, deck, name, card, msgs, vers, refs, sel, kind}. vers: {id, n, from, ask, kind, ratio, size, state: "wait" | "draw" | "ok" | "err", err, isNew, used}.
   from: "card" (the card's own art), "none" (from scratch) or another version. The pictures themselves are in PICS by id. */
const ART = new Map(), PICS = new Map();
const artKey = (deck, name) => `art|${deck}|${name.split(" // ")[0]}`;
const verOf = (s, id) => s.vers.find(v => v.id === id);
/* Another printing's artwork of the same card: "p:" + its id, kept in s.pr (among s.refs also of any other card in Magic): extra pictures for the AI. Never stored as a picture: Scryfall has it. */
const prOf = (s, id) => typeof id === "string" && id.startsWith("p:") ? (s.pr || {})[id.slice(2)] || null : null;
const prWhole = p => !p.art || !!(p.fullArt && (p.large || p.img)), prThumb = p => sfPic(prWhole(p) ? p.img : p.art) || p.img;
const printSrc = async p => { try { return await fileUrl(await picJpeg(prWhole(p) ? p.large || p.img : p.art)); } catch { throw aiErr("That artwork couldn’t be loaded. Check your connection and try again."); } };
/* An extra picture for the AI: its data, and what it is: {t: "photo" | "art", whole, nm}. */
const refSrc = (s, id) => String(id).startsWith("u:") ? id.slice(2) : prOf(s, id) ? printSrc(prOf(s, id)) : String(id).startsWith("c:") ? custArt(id) : picGet(id);
const refInfo = (s, id) => { const p = prOf(s, id); if (p) return {t: "art", whole: prWhole(p), nm: aiFront(p.name) === aiFront(s.name) ? `the artwork of this card from ${p.set || "another set"}` : `the artwork of the card ${aiFront(p.name)}${p.artist ? `, by ${p.artist}` : ""}`}; const x = custOf(id); if (x) return {t: "art", whole: x.k.mode === "whole", nm: `a picture made for ${x.name}`}; for (const k of ART.values()){ const v = verOf(k, id); if (v) return {t: "art", whole: v.kind === "whole", nm: `a picture made for ${k.name.split(" // ")[0]}`}; } return {t: "photo", whole: false, nm: ""}; };
const refImg = (s, id) => { const p = prOf(s, id); if (String(id).startsWith("u:")) return `<img src="${esc(id.slice(2))}" referrerpolicy="no-referrer" alt="A picture from a link">`; return String(id).startsWith("c:") ? `<img data-cust="${esc(id)}" alt="A picture from another deck">` : p ? `<img src="${esc(prThumb(p))}" alt="Artwork from ${esc(p.set || "another set")}">` : `<img data-pic="${id}" alt="Your picture">`; };
/* What stands under an added picture. */
const refName = (s, id) => { const p = prOf(s, id), x = custOf(id); if (String(id).startsWith("u:")) return new URL(id.slice(2)).hostname.replace(/^www\./, ""); if (p) return aiFront(p.name) !== aiFront(s.name) ? aiFront(p.name) : p.set || "Artwork"; if (x) return x.name === aiFront(s.name) ? displayName(x.d) : x.name; for (const k of ART.values()){ const v = verOf(k, id); if (v) return k !== s ? aiFront(k.name) === aiFront(s.name) && S.decks[k.deck] ? displayName(S.decks[k.deck]) : aiFront(k.name) : v.mine ? "Uploaded" : `Version ${v.n}`; } return "Photo"; };
const artBusy = s => s.vers.filter(v => v.state === "wait" || v.state === "draw").length;
function artOf(deck, card){
  const id = artKey(deck, card.name); let s = ART.get(id);
  if (!s){ s = {id, deck, name: card.name, msgs: [], vers: [], refs: [], sel: "card", kind: card.fullArt ? "full" : "frame"}; ART.set(id, s); }
  s.card = plainPrint(card); return s;
}
/* Which card in which deck this art belongs to, as the card view wants it; null when it's gone. */
function artSpot(s){
  const d = S.decks[s.deck]; if (!d || d.deleted) return null; const same = c => c && sameName(c.name, s.name);
  if (same(d.commander)) return {kind: "commander"}; if (same(d.partner)) return {kind: "partner"};
  const c = d.cards.find(k => same(k.card) && k.zone === "deck") || d.cards.find(k => same(k.card)); if (c) return {kind: "item", uid: c.uid};
  const t = (d.tokens || []).find(k => same(k.card)); return t ? {kind: "token", uid: t.uid} : null;
}
/* ---------- kept on this device ---------- */
let artLoadP = null; const artLater = new Map();
function artSave(s){ clearTimeout(artLater.get(s.id)); artLater.set(s.id, setTimeout(() => artSaveNow(s), 400)); }
function artSaveNow(s){ clearTimeout(artLater.get(s.id)); artLater.delete(s.id); if (ART.get(s.id) !== s) return; aiKeep.set(s.id, s, s.vers.some(v => v.state === "ok" && !v.gid) ? AI_EVER : undefined); }
/* Leaving the app: the phone may close it any moment. */
const artLeave = () => { for (const id of [...artLater.keys()]){ const s = ART.get(id); if (s) artSaveNow(s); } };
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") artLeave(); }); addEventListener("pagehide", artLeave);
const picKeep = (id, src, ms = AI_EVER) => { PICS.set(id, src); aiKeep.set("pic|" + id, src, ms); };          // until Drive has it, then only for a week (fade); examples for the AI never go to Drive and stay as long as the conversation (AI_KEEP_MS)
async function picGet(id){
  if (!PICS.has(id)){ let p = await aiKeep.get("pic|" + id); if (!p && (p = await picFetchDrive(id))) aiKeep.set("pic|" + id, p).then(() => aiKeep.fade("pic|" + id)); if (p) PICS.set(id, p); }
  if (PICS.size > 60) for (const k of PICS.keys()){ if (PICS.size <= 40) break; if (k !== id && PDRV.files.has(k)) PICS.delete(k); }          // only so many in memory; Drive has them
  return PICS.get(id) || "";
}
/* Once, when it's first needed (or a moment after the start): what this device kept. The rest comes from Drive (drive-pics.js). */
function artLoad(){
  return artLoadP || (artLoadP = (async () => {
    aiKeep.old(); for (const id of (await aiKeep.list("art|")) || []){
      const s = await aiKeep.get(id), now = ART.get(id); if (!s || !Array.isArray(s.vers) || !(s.vers.length || s.msgs.length || s.typed)) continue; s.vers.forEach(v => { if (v.gid) PDRV.files.set(v.id, v.gid); });
      for (const v of s.vers) if (v.state === "wait" || v.state === "draw"){ v.state = "err"; v.err = "The app was closed before this one was ready."; }
      if (now){ now.vers.unshift(...s.vers.filter(v => !verOf(now, v.id))); now.chats = {...s.chats, [s.chat || "old"]: asKept(s), ...now.chats}; if (now.sel === "card") now.sel = s.sel; } else ART.set(id, s);
    }
    artNews();
  })());
}
function artForget(){ AIQ.list = []; AIQ.jobs.forEach(j => j.ctl.abort()); artLater.forEach(clearTimeout); artLater.clear(); ART.clear(); PICS.clear(); picsDriveForget(); AS = null; artLoadP = Promise.resolve(); artNews(); }

/* ---------- drawing in the background ----------
   Ask for as many as you like: up to 20 are drawn at the same time, the rest wait in line. When OpenRouter says "slow down" fewer go at once
   and the picture goes back in line by itself. */
const AIQ = {list: [], jobs: new Set(), max: 20, until: 0, t: 0};
let aiAwake = null;
function artDraw(s, ask, {from, kind, ratio, size, refs = [], n = 1, talk = "", nm = "", pt = "", chat = s.chat}){
  const made = []; for (let i = 0; i < n; i++){ const v = {id: uid(), n: Math.max(0, ...s.vers.filter(v => !v.mine).map(v => v.n || 0)) + 1, from, ask, kind, ratio, size, refs: [...refs], talk, nm, pt, model: AI.image, chat, state: "wait"}; s.vers.push(v); made.push(v); AIQ.list.push({s, v, tries: 0}); }
  artSave(s); artPump(); return made;
}
function artAgain(s, v){ if (v.state !== "err") return; v.state = "wait"; v.model = AI.image; v.err = ""; AIQ.list.push({s, v, tries: 0}); artSave(s); artPump(); }
function artPump(){
  clearTimeout(AIQ.t); const wait = AIQ.until - Date.now(); if (wait > 0 && AIQ.list.length) AIQ.t = setTimeout(artPump, wait + 50);
  else while (AIQ.list.length && AIQ.jobs.size < AIQ.max) artJob(AIQ.list.shift());
  if (AIQ.jobs.size && !aiAwake && navigator.wakeLock && document.visibilityState === "visible") aiAwake = navigator.wakeLock.request("screen").catch(() => null);
  if (!AIQ.jobs.size && aiAwake){ aiAwake.then(l => l && l.release()).catch(() => {}); aiAwake = null; }
  artNews();
}
async function artJob(j){
  const {s, v} = j; j.ctl = new AbortController(); AIQ.jobs.add(j); v.state = "draw";
  try {
    const r = await aiPicture(await artParts(s, v), v.ratio, v.size, j.ctl.signal, v.model); if (r.by) v.by = r.by; if (j.ctl.signal.aborted) return;
    if (r.src){ picKeep(v.id, r.src); v.state = "ok"; v.at = Date.now(); v.isNew = true; AIQ.max = Math.min(20, AIQ.max + 1); artReady(s, v); picsSync(); } else { v.state = "err"; v.err = r.text.slice(0, 400); }
  } catch (e){
    if (e.name === "AbortError") return;
    if (e.slow && ++j.tries <= 8){ v.state = "wait"; AIQ.list.unshift(j); AIQ.max = Math.max(2, Math.min(AIQ.max, AIQ.jobs.size) >> 1); AIQ.until = Math.max(AIQ.until, Date.now() + e.slow); }
    else { v.state = "err"; v.err = e.message; if (e.stop) for (const k of AIQ.list.splice(0)){ k.v.state = "err"; k.v.err = e.message; artSave(k.s); } }
  } finally { AIQ.jobs.delete(j); if (ART.get(s.id) === s){ artSave(s); artPump(); } }
}
function artDrop(s, v){
  AIQ.list = AIQ.list.filter(j => j.v !== v); AIQ.jobs.forEach(j => { if (j.v === v) j.ctl.abort(); });
  s.vers = s.vers.filter(k => k !== v); s.vers.forEach(k => { if (k.from === v.id) k.from = v.from; }); ART.forEach(k => { for (const c of [k, ...Object.values(k.chats || {})]) if ((c.refs || []).includes(v.id)){ c.refs = c.refs.filter(r => r !== v.id); artSave(k); } }); if (s.sel === v.id) s.sel = verOf(s, v.from) || prOf(s, v.from) ? v.from : "card"; PICS.delete(v.id); aiKeep.del(["pic|" + v.id]); picGone(v); artSave(s); artPump();
}
/* Does the picture to start from show a whole card, with frame and text? For a card whose art fills it (borderless and such) the whole card is sent when the new one fills the card too: the cut-out would only be its middle. */
const artIsWhole = (s, id, kind) => id === "none" ? false : prOf(s, id) ? kind === "whole" || prWhole(prOf(s, id)) : id === "card" ? kind === "whole" || !s.card.art || (kind === "full" && !!s.card.fullArt && !!(s.card.large || s.card.img)) : (verOf(s, id) || {}).kind === "whole";
/* The picture a version starts from. One that isn't ready (or didn't work) hands on what it started from itself. */
function artBase(s, id){ for (let v; (v = verOf(s, id)) && v.state !== "ok";) id = v.from; return verOf(s, id) || prOf(s, id) || id === "none" ? id : "card"; }
async function artSrc(s, id, kind){
  if (id === "none") return ""; if (prOf(s, id)) return printSrc(prOf(s, id)); if (id !== "card"){ const p = await picGet(id); if (!p) throw aiErr("The picture this one starts from is no longer on this device."); return p; }
  const c = s.card, whole = artIsWhole(s, "card", kind) || kind === "whole"; try { return await fileUrl(await picJpeg(whole ? c.large || c.img : c.art || c.large || c.img)); } catch { throw aiErr("The card’s own art couldn’t be loaded. Check your connection and try again."); }
}
/* Everything the AI gets for one picture: what to make, the picture to start from, your photos, what you talked about, and the request itself. */
async function artParts(s, v){
  const f = frontOf(s.card), c = {...f, name: v.nm || f.name, pt: v.pt || f.pt}, from = artBase(s, v.from), base = await artSrc(s, from, v.kind), was = artIsWhole(s, from, v.kind) ? "whole" : "frame", parts = [], say = t => parts.push({text: t});
  say(`You are painting art for a home-made Magic: The Gathering proxy card.\nCARD: ${c.name}${c.mana ? ` · ${c.mana}` : ""} · ${c.type}${c.pt ? ` · ${c.pt}` : ""}${c.text ? `\nWhat it does: ${c.text.replace(/\s+/g, " ").slice(0, 500)}` : ""}`);
  if (v.kind === "whole") say(`MAKE: the complete, finished card as one picture, seen straight on, filling the image edge to edge, with frame, art and all text, and a plain, even border all around it (its outermost millimeters may be cut off, so nothing important there). The text must be exactly this, letter by letter, sharp and easy to read:\nName: ${c.name}\nMana cost (as round mana symbols, top right): ${c.mana || "none"}\nType line: ${c.type}\n${c.text ? `Rules text:\n${c.text}\n` : ""}${c.pt ? `Bottom right: ${c.pt}\n` : ""}Write no other text.`);
  else say(`MAKE: only the illustration. No text, letters, numbers, symbols, signature, card frame or border anywhere. Painted all the way to the edges. Style, unless something else is asked for: detailed painterly fantasy art with rich color and dramatic light.${v.kind === "full" ? ` It is a tall picture that covers a whole card: keep the main subject and faces in the upper ${String(c.text || "").length > 200 ? "55%, and let the lower 40%" : "65%, and let the lower third"} be a calmer continuation of the scene, because text will be printed over it, and over a thin strip at the very top.` : ""}`);
  if (base){
    say(`START FROM THIS PICTURE. Change only what the request asks for. Keep everything else as close to it as you can: composition, poses, characters, colors, light and painting style.${was === "whole" && v.kind !== "whole" ? " It shows a whole card with frame and text. Use only its illustration: leave out the frame, text boxes, letters, numbers and symbols, and paint what is hidden behind them, so the scene runs on to every edge." : was !== "whole" && v.kind === "whole" ? " It is the card's illustration: build the card around it." : was === "whole" ? " Keep its frame, layout and lettering style too." : " If the shape is different, extend the scene to fill it."}`);
    parts.push({...aiInline(await aiSend(base)), tag: "the START PICTURE"});
  }
  let k = 0; if ((v.refs || []).length) say(`EXTRA PICTURES follow. "Picture 1", "picture 2" and so on in the request mean exactly these${base ? ", never the start picture" : ""}. Take from them what the request asks for; the result is one new picture, not a collage.`);
  for (const id of v.refs || []){
    const p = await refSrc(s, id), f = refInfo(s, id); k++; if (!p) continue;
    say(f.t === "photo" ? `PICTURE ${k}: a photo from the user. What it shows should be recognizable in the new picture, painted in its style (unless the request says to use it differently):` : `PICTURE ${k}: ${f.nm}, an existing artwork. Use its subject, pose, background, colors, light or painting style as the request says; when it doesn't say, blend its look into the new picture.${f.whole ? " It shows a whole card: ignore its frame, text boxes, letters and symbols, only the illustration counts." : ""}`);
    parts.push({...await aiGive(p), tag: `PICTURE ${k}`});
  }
  if (v.talk) say(`WHAT WE TALKED ABOUT (oldest first; the request below counts most):\n${v.talk}`);
  say(`REQUEST: ${v.ask}`); return parts;
}
const artAsk = (s, from, refs) => refs.some(r => refInfo(s, r).t === "art") ? from === "none" ? "Paint new art for this card, inspired by these pictures." : "Combine the start picture with the look of the extra pictures." : refs.length ? "Paint what the photo shows as fantasy art for this card." : from === "card" ? "Paint a fresh version of this art: same subject and mood, new details." : from === "none" ? "Paint art that fits this card." : "Make another take on this picture.";
/* All that was said so far, for the next picture. Pictures are only mentioned. Only an endless talk loses its oldest part: the AIs take no more (the line above the text box says so). */
const TALK_MAX = 24000;
function artTalk(s){
  const l = s.msgs.filter(m => m.t && m.r !== "err").map(m => `${m.r === "me" ? "User" : "You"}: ${m.t.replace(/\s+/g, " ")}`); let n = 0, from = l.length; while (from > 0 && n + l[from - 1].length < TALK_MAX) n += l[--from].length + 1;
  return {text: l.slice(from).join("\n"), cut: from > 0};
}
/* The shape to ask for: the closest one the AIs know to the art window (or the whole card). Bigger when it fills the card. */
function artShape(kind, card, box){
  const [x1, y1, x2, y2] = box || frameOf(card).box, r = kind === "frame" ? (x2 - x1) / (y2 - y1) : 672 / 936, all = ["1:1", "5:4", "4:3", "3:2", "16:9", "4:5", "3:4", "2:3", "9:16"], val = t => { const [a, b] = t.split(":"); return a / b; };
  return {ratio: all.reduce((a, b) => Math.abs(Math.log(val(b) / r)) < Math.abs(Math.log(val(a) / r)) ? b : a), size: kind === "frame" ? "1K" : "2K"};
}
function artReady(s, v){
  if (AS === s && V){ v.isNew = false; return; }
  if (!$("#picsScrim").hidden || (CH && !$("#chatScrim").hidden)) return; if (!AIQ.list.length && AIQ.jobs.size <= 1) toast(`${artNewCount() > 1 ? `${artNewCount()} new pictures are` : `New picture for ${s.name.split(" // ")[0]} is`} ready`);
}
const artAll = () => [...ART.values()].flatMap(s => s.vers.map(v => ({s, v}))), artNewCount = () => artAll().filter(x => x.v.isNew).length;

/* ---------- the button on the deck, and AI art in the card view ---------- */
function artNews(){
  const n = AIQ.jobs.size + AIQ.list.length, k = artNewCount(), p = $("#aiPill");
  p.hidden = !(n || k); p.classList.toggle("busy", n > 0); p.innerHTML = `${I.sparkle}<span>${n ? `Drawing ${n}` : ""}${n && k ? " · " : ""}${k ? `${k} new` : ""}</span>`;
  if (AS && V) asUpdate(); if (!$("#picsScrim").hidden) picsDraw(); if (!$("#chatScrim").hidden) chPics();
}
$("#aiPill").onclick = () => openPics();

/* ---------- the page with all pictures ----------
   Opened from a card ("My pictures") it is for choosing one for that card: picsFor = {s: the card's art}; from the AI art window for several extra pictures: {s, add: [their keys]}. */
let picsFor = null;
function openPics(to){ picsFor = to || null; picsQ = ""; clearTimeout(anyT); artLoad(); picsSync(); showScrim("#picsScrim"); picsDraw(true); }
/* Any picture for any card: one from elsewhere joins this card's pictures as a copy (from the same card with its name, stats and look), then it goes right on the card. */
async function artCopy(s, s0, v0){
  if (s === s0) return v0; const had = s.vers.find(k => k.copy === v0.id); if (had) return had; const src = await picGet(v0.id); if (!src){ toast("That picture can’t be loaded right now"); return null; }
  const d = S.decks[s0.deck], same = aiFront(s.name) === aiFront(s0.name); return artJoin(s, {copy: v0.id, ask: `From ${same && d ? displayName(d) : aiFront(s0.name)}`, kind: v0.kind, ratio: v0.ratio, size: v0.size, nm: v0.nm, pt: v0.pt, by: v0.by, ...(same && v0.txt ? {txt: {...v0.txt}} : {}), ...(same && v0.look ? {look: {...v0.look}} : {})}, src);
}
function artJoin(s, more, src){ const v = {id: uid(), n: Math.max(0, ...s.vers.filter(k => !k.mine).map(k => k.n || 0)) + 1, from: "none", state: "ok", at: Date.now(), ...more}; s.vers.push(v); picKeep(v.id, src); artSave(s); picsSync(); return v; }
/* The art of another deck that is on the card now: the AI goes on from it. */
async function artLent(s, x, cid, src){ s.vers.forEach(k => { if (k.cid === cid) k.cid = null; }); const had = s.vers.find(k => k.copy === x.key); if (had){ had.cid = cid; return had; } return artJoin(s, {copy: x.key, ask: `From ${custFrom(x.d)}`, kind: V.mode, cid, txt: {name: x.k.name || "", pt: String(x.k.pt || "")}, ...(x.k.look ? {look: {...x.k.look}} : {})}, src); }
async function picTake(key){
  const {s} = picsFor, x = custOf(key), s0 = !x && [...ART.values()].find(k => verOf(k, key)), v = s0 && await artCopy(s, s0, verOf(s0, key)); if (!picsFor || !(x || v)) return;
  picsFor = null; closePics(); if (x) await custPut(x); else await artOnOpen(s, v);
}
/* The search field: leaves only the pictures whose card, deck or person fits, without drawing the page again. */
let picsQ = "";
const picsFind = (n, any) => any || n > 6 ? `<label class="pics-q">${I.search}<input type="search" id="picsQ" value="${esc(picsQ)}" placeholder="${any ? "Search any Magic card" : "Search a card, deck or person"}" autocomplete="off" spellcheck="false" aria-label="Search the pictures"></label>` : "";
function picsFilter(){
  const m = $("#picsModal"), ws = picsQ.toLowerCase().split(/\s+/).filter(Boolean); let n = 0; if (!$("#picsQ")) ws.length = 0; m.querySelectorAll(".ap[data-q]").forEach(t => { const hit = ws.every(w => t.dataset.q.includes(w)); t.hidden = !hit; n += hit; });
  m.querySelectorAll(".pics").forEach(g => { const any = !!g.querySelector(".ap:not([hidden])"); g.hidden = !any; const h = g.previousElementSibling; if (h && h.classList.contains("pics-h")) h.hidden = !any; }); const none = m.querySelector(".pics-none"); if (none) none.hidden = n > 0 || !ws.length || !!(picsFor && picsFor.add); if (picsFor && picsFor.add) anyDraw();
}
$("#picsModal").addEventListener("input", e => { if (e.target.id === "picsQ"){ picsQ = e.target.value; picsFilter(); if (picsFor && picsFor.add) anyFind(); } });
/* ---------- examples from any card in Magic ----------
   Words find cards (ANY.cards); a tap on one shows all its artworks (ANY.card, ANY.prints), and those are what you choose. Cards of this deck stand there from the start. */
const ANY = {q: "", cards: null, card: null, prints: null, seen: new Map()}; let anyT = 0;
const anyTile = (c, words = "") => `<button class="any-c" data-pc="card" data-any="${esc(c.name)}" title="${esc(aiFront(c.name))}: choose one of its artworks"><img src="${esc(sfPic(c.art) || c.img)}" alt="" loading="lazy" decoding="async"><b>${esc(aiFront(c.name))}</b></button>`;
function anyFind(){
  clearTimeout(anyT); const q = picsQ.trim(); if (q.length < 2){ ANY.q = ""; ANY.cards = null; anyDraw(); return; } if (q === ANY.q) return; ANY.q = q; ANY.cards = null; anyDraw();
  anyT = setTimeout(async () => {
    const ask = async w => { const j = await sf(`/cards/search?q=${encodeURIComponent(w)}&order=edhrec&unique=cards`); return ((j && j.data) || []).map(toCard).filter(c => c.img && !/^Card\b/.test(c.type)).slice(0, 30); };
    let l = []; try { l = await ask(q.toLowerCase().replace(/["():<>=]/g, " ").split(/\s+/).filter(Boolean).join(" ")); } catch { l = null; } if (ANY.q !== q) return; ANY.cards = l || "off"; anyDraw();
  }, 280);
}
/* What was found, in its own place: the field above it keeps its words and your finger. */
function anyDraw(){
  const e = $("#anyBox"); if (!e) return; const q = ANY.q; e.hidden = !q; if (!q) return;
  asPut(e, `<h3 class="pics-h">All of Magic</h3>${ANY.cards === "off" ? `<p class="ai-none">Scryfall can’t be reached right now.</p>` : !ANY.cards ? `<div class="any">${"<span class=\"any-c\"><i></i><b>…</b></span>".repeat(6)}</div>` : ANY.cards.length ? `<div class="any">${ANY.cards.map(c => anyTile(c)).join("")}</div>` : `<p class="ai-none">No card is called that.</p>`}`);
}
async function anyOpen(name){
  ANY.card = name; ANY.prints = ANY.seen.get(name) || null; picsDraw(true); if (ANY.prints) return; let l = [];
  try { for (let page = 1; page < 4; page++){ const j = await sf(`/cards/search?q=${encodeURIComponent(`!"${aiFront(name)}"`)}&unique=art&order=released&dir=desc&include_extras=true${page > 1 ? `&page=${page}` : ""}`); l.push(...((j && j.data) || []).map(toCard).filter(p => p.img && !/^Card\b/.test(p.type)).map(plainPrint)); if (ANY.card === name){ ANY.prints = [...l]; picsDraw(); } if (!j || !j.has_more) break; } ANY.seen.set(name, l); }
  catch { if (ANY.card === name && !l.length){ ANY.card = null; picsDraw(true); toast("Its artworks couldn’t be loaded. Check your connection and try again."); } }
}
const picsWords = (...w) => esc(w.join(" ").toLowerCase());
function picsDraw(fresh){
  const all = [...ART.values()].filter(s => s.vers.length).sort((a, b) => (b.vers.slice(-1)[0].at || 0) - (a.vers.slice(-1)[0].at || 0)), xs = all.flatMap(s => s.vers), busy = AIQ.jobs.size + AIQ.list.length, bad = xs.filter(v => v.state === "err").length;
  const head = `<div class="modal-head"><h2>Pictures</h2><button class="ai-cost" title="Your credit" hidden></button><button class="icon-btn" data-close title="Close" aria-label="Close">${I.close}</button></div>`;
  const tile = (s, v) => `<div class="ap ${v.state}${v.isNew ? " new" : ""}${v.kind === "frame" ? "" : " tall"}" data-q="${picsWords(s.name, S.decks[s.deck] ? displayName(S.decks[s.deck]) : "", v.mine ? "uploaded" : "", v.ask || "")}" data-s="${esc(s.id)}" data-v="${v.id}"><button class="ap-pic" data-pc="open" title="${esc(v.ask)}">${v.state === "ok" ? `<img alt="" data-pic="${v.id}">` : v.state === "err" ? `<span class="ap-err">${esc(v.err)}</span>` : `<span class="ai-draw">${v.state === "draw" ? "Drawing…" : "In line…"}</span>`}</button>
    <b class="ap-nm"><span>${esc(s.name.split(" // ")[0])}</span>${v.mine ? "<small>uploaded</small>" : ""}${s.deck !== (cur() || {}).id && S.decks[s.deck] ? `<small>${esc(displayName(S.decks[s.deck]))}</small>` : ""}</b><div class="ap-row">${v.state === "ok" ? `<button class="btn sm" data-pc="use">${v.used ? "✓ On the card" : "Use on card"}</button>` : v.state === "err" ? `<button class="btn sm" data-pc="again">Try again</button>` : ""}<button class="icon-btn" data-pc="drop" title="Throw away" aria-label="Throw away">${I.trash}</button></div></div>`;
  const body = !xs.length ? `<p class="ai-none">No pictures yet. Open a card and press <b>AI art</b> or <b>Upload</b>, or ask the deck chat for art on many cards at once.</p>`
    : `<div class="pics-bar"><span>${[busy && `${busy} being drawn`, xs.filter(v => v.state === "ok").length + " ready", bad && `${bad} didn’t work`].filter(Boolean).join(" · ")}</span>${bad > 1 ? `<button class="btn sm" data-pc="allagain">Try those ${bad} again</button>` : ""}</div>`
    + `${picsFind(xs.length)}<div class="pics">${all.map(s => s.vers.map(v => tile(s, v)).join("")).join("")}</div><p class="ai-none pics-none" hidden>Nothing found.</p>${picsWhere(xs)}`;
  if (picsFor){ picsPick(all.filter(s => s.vers.some(v => v.state === "ok")), fresh); return; }
  const m = $("#picsModal"), top = fresh ? 0 : m.querySelector(".modal-body")?.scrollTop || 0, sig = JSON.stringify(all.map(s => [s.id, s.vers.map(v => [v.id, v.state, v.used, !!v.gid])])) + busy + PDRV.err + picsDriveOn() + Math.round((DS.size || 0) / 1e5); if (!fresh && m.dataset.sig === sig) return; m.dataset.sig = sig;
  m.innerHTML = `${head}<div class="modal-body">${body}</div>`; picsFilter(); m.querySelector(".modal-body").scrollTop = top; m.querySelectorAll(".ai-cost").forEach(aiCost); picFill(m);
}
/* Choosing for a card. One: right on the card. Several (picsFor.add): extra pictures for the AI, each with its number.
   First everything of this very card, from all decks and everyone; then this deck, then the rest. For the AI the card's printings stand there too. */
function picsPick(all, fresh){
  const {s: to, add} = picsFor, m = $("#picsModal"), me = aiFront(to.name), prints = add && V ? V.prints.filter(p => p.img).slice(0, 240) : [], wait = add && V && !V.printsDone, made = custsAll("", to.deck).filter(x => !add || x.k.artKey), cids = new Set(made.map(x => x.k.cid));
  const top = fresh ? 0 : m.querySelector(".modal-body")?.scrollTop || 0, sig = "pick" + to.id + (add ? ANY.card + (ANY.prints || []).length : "") + add + wait + prints.length + JSON.stringify([add, made.map(x => x.key), all.map(s => [s.id, s.vers.map(v => [v.id, v.state])])]); if (!fresh && m.dataset.sig === sig) return; m.dataset.sig = sig;
  const say = add ? "Add this picture" : "Use this picture", box = (key, tall, img, name, small, words = "") => { const n = add ? add.indexOf(key) + 1 : 0, had = add && to.refs.includes(key); return `<div class="ap ok${tall ? " tall" : ""}${n ? " on" : ""}${had ? " had" : ""}" data-key="${esc(key)}" data-q="${picsWords(name, small, words)}"><button class="ap-pic" data-pc="take" title="${had ? "Already added" : say}"${had ? " disabled" : ""}${add ? ` aria-pressed="${!!n}"` : ""}>${img}${had ? `<i class="ap-n">✓</i>` : add ? `<i class="ap-n"${n ? "" : " hidden"}>${to.refs.length + n}</i>` : ""}</button><b class="ap-nm"><span>${esc(name)}</span>${small ? `<small>${esc(small)}</small>` : ""}</b></div>`; };
  // under a picture of this very card its deck says more than its name; elsewhere the card's name comes first
  const deckOf = s => S.decks[s.deck] ? displayName(S.decks[s.deck]) : "Another deck", what = v => v.mine ? "uploaded" : v.copy ? "" : `version ${v.n}`;
  const tile = (s, v, own) => box(v.id, v.kind !== "frame", `<img alt="" data-pic="${v.id}">`, own ? s === to ? v.mine ? "Uploaded" : v.copy ? v.ask : `Version ${v.n}` : deckOf(s) : aiFront(s.name), own ? s === to ? "" : what(v) : s.deck === to.deck ? what(v) : deckOf(s), `${s.name} ${deckOf(s)} ${v.ask || ""}`);
  const done = (x, own) => box(x.key, true, `<img alt="" data-cust="${esc(x.key)}">`, own ? displayName(x.d) : x.name, own ? isMine(x.d) ? "" : ownerName(x.d).split(" ")[0] : custFrom(x.d), `${x.name} ${displayName(x.d)} ${ownerName(x.d)} ${x.k.name || ""}`);
  const free = (s, v) => v.state === "ok" && (s === to || (!v.copy && !(v.cid && cids.has(v.cid)))), vers = (f, own) => all.filter(f).flatMap(s => s.vers.filter(v => free(s, v)).map(v => tile(s, v, own)));
  const sect = (t, h) => h.length ? `<h3 class="pics-h">${t}</h3><div class="pics">${h.join("")}</div>` : "", mine = s => aiFront(s.name) === me;
  const parts = [[esc(me), [...vers(s => s === to, true), ...made.filter(x => x.name === me).map(x => done(x, true)), ...vers(s => s !== to && mine(s), true)]], ["Printed artworks", prints.map(p => box("p:" + p.id, prWhole(p), `<img alt="" loading="lazy" src="${esc(prThumb(p))}">`, p.set || "Artwork", p.artist || ""))], ["Other cards in this deck", vers(s => !mine(s) && s.deck === to.deck)], ["Other cards in all decks", [...made.filter(x => x.name !== me).map(x => done(x)), ...vers(s => !mine(s) && s.deck !== to.deck)]]];
  const foot = add ? `<div class="ap-foot"><span></span><button class="btn primary" data-pc="add"></button></div>` : "";
  if (add && ANY.card){          // one card: all its artworks
    m.innerHTML = `<div class="modal-head"><button class="icon-btn" data-pc="anyback" title="Back" aria-label="Back">${I.back || "‹"}</button><h2>${esc(aiFront(ANY.card))}<small>${ANY.prints ? `${ANY.prints.length} artwork${ANY.prints.length === 1 ? "" : "s"}` : ""}</small></h2><button class="icon-btn" data-close title="Close" aria-label="Close">${I.close}</button></div><div class="modal-body">${ANY.prints ? `<div class="pics">${ANY.prints.map(p => box("p:" + p.id, prWhole(p), `<img alt="" loading="lazy" src="${esc(prThumb(p))}">`, p.set || "Artwork", p.artist || "")).join("")}</div>` : `<p class="ai-none">Loading…</p>`}</div>${foot}`;
    m.querySelector(".modal-body").scrollTop = top; picsCount(); return;
  }
  const d0 = add && cur(), mineToo = add ? [...new Map([...cmdrs(d0), ...d0.cards.filter(k => k.zone === "deck").map(k => k.card)].filter(c => c.art && c.name !== to.name && !/^Basic/.test(c.type)).map(c => [c.name, c])).values()] : [];
  const count = parts.reduce((a, p) => a + p[1].length, 0), body = parts.map(([t, h], i) => i === 1 && wait && !prints.length ? `<h3 class="pics-h">${t}</h3><p class="ai-none">Loading…</p>` : sect(t, h)).join("");
  m.innerHTML = `<div class="modal-head"><h2>${add ? "Add artworks" : "My pictures"}<small>${add ? "for the AI" : `for ${esc(me)}`}</small></h2><button class="icon-btn" data-close title="Close" aria-label="Close">${I.close}</button></div><div class="modal-body">${picsFind(count, !!add)}${add ? `<div id="anyBox" hidden></div>` : ""}${body}${mineToo.length ? `<h3 class="pics-h">Cards in this deck</h3><div class="pics any">${mineToo.map(c => `<div class="ap any-w" data-q="${picsWords(c.name)}">${anyTile(c)}</div>`).join("")}</div>` : ""}${body || add ? "" : `<p class="ai-none">No pictures yet. The ones you make with AI or upload are kept here, and you can use them on any card.</p>`}<p class="ai-none pics-none" hidden>Nothing found.</p>${all.length && !add ? `<p class="pics-more"><button class="btn sm" data-pc="all">Tidy up my pictures</button></p>` : ""}</div>${foot}`; const box1 = $("#anyBox"); if (box1) box1._sig = null;
  picsFilter(); m.querySelector(".modal-body").scrollTop = top; picFill(m); if (add) picsCount();
}
function picsCount(){ const {add} = picsFor, b = $("#picsModal [data-pc=add]"); b.disabled = !add.length; b.textContent = add.length ? `Add ${add.length}` : "Add"; $("#picsModal .ap-foot span").textContent = add.length ? "" : "Tap the ones you want, several at once"; }
/* A tap while choosing several: on or off, the numbers follow without drawing the page again. */
function picsTap(key){
  const {s, add} = picsFor, i = add.indexOf(key); if (i >= 0) add.splice(i, 1); else if (s.refs.length + add.length >= AS_PHOTOS){ toast(`At most ${AS_PHOTOS} pictures at once`); return; } else add.push(key);
  $("#picsModal").querySelectorAll(".ap[data-key]").forEach(t => { if (t.classList.contains("had")) return; const n = add.indexOf(t.dataset.key) + 1, b = t.querySelector(".ap-n"); t.classList.toggle("on", n > 0); t.querySelector(".ap-pic").setAttribute("aria-pressed", n > 0); b.hidden = !n; b.textContent = s.refs.length + n; }); picsCount();
}
const prKeep = (s, key) => { const p = [...(V ? V.prints : []), ...[...ANY.seen.values()].flat(), ...(ANY.prints || [])].find(p => "p:" + p.id === key); if (p) (s.pr = s.pr || {})[p.id] = plainPrint(p); };
/* Where they are, how much room they take, and how to get rid of what you don't need. */
function picsWhere(xs){
  const up = xs.filter(v => v.gid), wait = xs.filter(v => v.state === "ok" && !v.gid).length, spare = xs.filter(v => v.state === "ok" && !v.used && !v.mine).length, lib = libBytes(), on = driveUsable(), own = on && ownLibrary();
  if (own && picsDriveOn()) ownPicsDir().then(id => { const l = $("#picsModal [data-picdir]"); if (l) l.href = `https://drive.google.com/drive/folders/${id}`; }).catch(() => {});
  return `<div class="pics-where${lib > LIB_BIG ? " big" : ""}"><div><span>${!on ? "On this device" : own ? `In your <a data-picdir href="https://drive.google.com/drive/search?q=${encodeURIComponent("Pictures")}" target="_blank" rel="noopener">Google Drive ↗</a>: ${mb(up.reduce((a, v) => a + (v.bytes || 0), 0))}${wait ? ` · ${wait} ${picsDriveOn() ? "on the way" : "waiting until you sign in"}` : ""}` : `Saved in the shared Google Drive${wait ? ` · ${wait} ${picsDriveOn() ? "on the way" : "waiting until you sign in"}` : ""}`}</span>${spare ? `<button class="btn sm" data-pc="clear">Throw away ${spare} unused</button>` : ""}</div>
    <div><span>${lib > LIB_BIG ? `<b>The deck file is getting big (${mb(lib)}).</b> It is sent with every save.` : `The deck file with everyone’s decks: ${mb(lib)}`}</span><button class="btn sm" data-openroom>Make room</button></div>${PDRV.err ? `<div><span>${esc(PDRV.err)}</span></div>` : ""}</div>`;
}
/* Shows the pictures that are kept on this device; those already in memory at once, without a blink. */
const picEye = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting){ picEye.unobserve(e.target); picLoad(e.target); } }), {rootMargin: "300px"});          // only what you scroll to is fetched
function picFill(root){ root.querySelectorAll("img[data-cust]:not([src])").forEach(im => picEye.observe(im)); root.querySelectorAll("img[data-pic]:not([src])").forEach(im => { const p = PICS.get(im.dataset.pic); if (p) im.src = p; else picEye.observe(im); }); }
function picLoad(im){ if (im.dataset.cust){ const x = custOf(im.dataset.cust); if (x) im.src = custShow(x); return; } picGet(im.dataset.pic).then(q => { if (q) im.src = q; else im.replaceWith(Object.assign(document.createElement("span"), {className: "ap-err", textContent: picsDriveOn() || !driveUsable() ? "Can’t be loaded" : "Sign in to see it"})); }); }
$("#picsModal").addEventListener("click", async e => {
  if (e.target.closest("[data-close]")){ closePics(); return; } const b = e.target.closest("[data-pc]"); if (!b) return; const a = b.dataset.pc;
  if (a === "all"){ picsFor = null; picsDraw(true); return; }
  if (a === "card"){ anyOpen(b.dataset.any); return; } if (a === "anyback"){ ANY.card = null; picsDraw(true); return; }
  if (picsFor){
    const {s, add} = picsFor, key = b.closest(".ap")?.dataset.key;
    if (a === "add"){ add.forEach(k => prKeep(s, k)); s.refs.push(...add); artSave(s); closePics(); return; }
    if (a !== "take" || !key) return; if (add){ picsTap(key); return; }
    b.disabled = true; await picTake(key); b.disabled = false; return;
  }
  if (a === "clear"){ const l = artAll().filter(x => x.v.state === "ok" && !x.v.used && !x.v.mine); confirmTwice([{title: `Throw away ${l.length} pictures?`, text: `Every picture that isn’t on a card.${ownLibrary() ? " They stay in the trash of your Google Drive for 30 days." : ""}`, yes: "Throw away"}], () => l.forEach(x => artDrop(x.s, x.v))); return; }
  if (a === "allagain"){ if (!AI.key){ toast("Open a card’s AI art or the deck chat and connect your key first."); return; } artAll().forEach(({s, v}) => artAgain(s, v)); return; }
  const t = b.closest(".ap"), s = ART.get(t.dataset.s), v = s && verOf(s, t.dataset.v); if (!v) return;
  if (a === "drop"){ artDrop(s, v); picsDraw(); return; }
  if (a === "open"){ artGo(s, v); return; }
  if (a === "again"){ if (AI.key) artAgain(s, v); else artGo(s, v); return; }
  if (a === "use" && !v.used){ b.disabled = true; b.textContent = "Saving…"; await artPutOn(s, v); picsDraw(true); }
});
/* Closed without choosing: back to where you came from. */
function closePics(){ ANY.card = null; ANY.q = ""; ANY.cards = null; const back = picsFor && picsFor.add; picsFor = null; ART.forEach(s => s.vers.forEach(v => { if (v.isNew){ v.isNew = false; artSave(s); } })); $("#picsScrim").hidden = true; artNews(); if (back && V) asUpdate(); }
/* From a picture to its card, with the studio open on it. */
function artGo(s, v){
  const o = artSpot(s); if (!o){ toast(`${s.name} is no longer in that deck`); return; }
  closePics(); if (S.active !== s.deck){ S.active = s.deck; save(false); render(); } if (roDeck(cur())){ guard(); return; }
  if (V && V.card.name === s.name){ openArt(v); return; }
  const go = () => { openDetail(o, null); openArt(v); }; if (V) requestClose(go, {anim: false}); else go();
}
/* Puts a picture on its card without opening it: as a new version of the card, next to the ones it has, and saves it in the deck. */
let artPutP = Promise.resolve();
const artPutOn = (s, v) => artPutP = artPutP.then(async () => {
  if (V && V.editable && V.card.name === s.name && s.deck === cur().id){ await artOnOpen(s, v); return; }          // its card is open under this page: there, so nothing you were doing gets lost
  const o = artSpot(s), src = await picGet(v.id); if (!o || !src){ toast(o ? "That picture is no longer on this device" : `${s.name} is no longer in that deck`); return; }
  if (S.active !== s.deck){ S.active = s.deck; save(false); render(); } if (guard()) return;
  const user = await loadImage(src), keep = V, w = initView(o), base = w.card, cid = uid(), now = w.custs.find(k => "c:" + k.cid === w.selKey) || {};          // your own name and power/toughness stay
  V = w; w.custs.push({cid, name: v.txt ? v.txt.name : now.name || "", pt: v.txt ? v.txt.pt : now.pt || "", userKey: null, user, baked: v.kind === "whole" && !v.mine ? [v.nm || "", v.pt || ""] : null, mode: v.kind, look: v.kind === "full" ? v.look !== undefined ? v.look : lookStart() : null, zoom: 1, pan: {x: 0, y: 0}, box: [...frameOf(base).box], custBase: base, legacy: false, legacyKey: null, custKey: null, snap: "", changed: true}); w.selKey = "c:" + cid; w.fi = entries().findIndex(e => entryKey(e) === w.selKey); V = keep;
  const before = viewTarget(w); await commitView(w); if (viewTarget(w) !== before){ v.cid = cid; artUsed(s, v); }
}).catch(() => toast("Couldn’t put that picture on the card. Try again."));
/* On the card that is open in the card view, and saved. */
async function artOnOpen(s, v){
  if (!V) return; if (!$("#picsScrim").hidden) closePics(); if (AS !== s) artJoinView(); if (!AS || !await draftPick(v)){ toast("That picture can’t be loaded right now"); return; }
  if (V.kind === "add"){ toast("On the card. It’s kept when you add the card"); return; } V.dirty = true; await saveInPlace(); toast("On the card and saved");
}
function artUsed(s, v){ s.vers.forEach(k => { if (!!k.used !== (k === v)) picMark(k, k === v); k.used = k === v; }); v.isNew = false; artSave(s); }
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible"){ aiAwake = null; artPump(); } });
