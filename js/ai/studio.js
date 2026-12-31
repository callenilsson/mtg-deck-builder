"use strict";
/* The art studio (AI art in the card view): the pictures of one card with everything you can start from, and the conversation about them.
   Talk only talks (a cent at most); Draw makes pictures, in the background (pictures.js), so you can go on right away. */
let AS = null, asCount = 1, asOnCard = null, asTalking = null;
const AS_KINDS = [["frame", "Art window", "Only the picture window is new; the card's real frame and text stay"], ["full", "Full art", "The art covers the whole card and the app writes the real text on it"], ["whole", "All by AI", "The AI makes everything: art, frame and text"]];
const asName = (s, id) => { const v = verOf(s, id), p = prOf(s, id); return p ? `the ${p.set || "other"} artwork` : id === "card" ? "the card’s art" : id === "none" ? "scratch" : v ? v.mine ? "your picture" : v.copy ? `the picture ${v.ask.replace(/^From/, "from")}` : `version ${v.n}` : "the card’s art"; };
/* It opens on what is on the card now, whole, just as the card view shows it; when that is still the same as last time, on what you had selected. */
function openArt(keep){
  if (!V || !V.editable) return; picsSync(); const s = artOf(cur().id, V.card); AS = s; asOnCard = null;
  // a picture of your own that is on the card now is one of the things to start from
  const im = V.user, cid = V.cid; const lent = cid && custOf((slotOf(cid) || {}).of); if (im && im.src && !s.vers.some(v => v.cid && v.cid === cid)) (lent && lent.k.artKey === V.userKey ? artLent(s, lent, cid, im.src) : ownPicAdd(s.deck, V.card, cid, V.mode, im.src, true)).then(v => { if (!v) return; asStart(s, v); if (AS === s) asUpdate(); picsSync(); }).catch(() => {});
  const on = V.hasCust && cid ? s.vers.find(v => v.cid === cid) : null, now = on ? cid : V.hasCust && im ? "" : "card"; if (on && on.mine) on.kind = V.mode;
  if (keep) s.shown = now || s.shown; else if (now && s.shown !== now) asStart(s, on);
  showScrim("#artScrim"); asRender(); artLoad().then(() => { if (AS === s && !$("#artScrim").hidden) asUpdate(); });
}
/* Starting from a picture that is a whole card: Full art is the best first choice, then the app writes the text and it is always right. */
function asStart(s, v){ s.sel = v ? v.id : "card"; s.shown = v ? v.cid : "card"; if (v) s.kind = v.mine && v.kind === "whole" ? "full" : v.kind; asOnCard = null; artSave(s); }
function closeArt(){ asEditClose(); $("#artScrim").hidden = true; const s = AS; AS = null; if (s) artSave(s); artNews(); if (V) renderDetailParts(); }
function asRender(){
  const s = AS, txt = $("#asText")?.value || ""; if (!verOf(s, s.sel) && !prOf(s, s.sel) && s.sel !== "none") s.sel = "card";
  $("#artModal").innerHTML = `<div class="modal-head"><h2>AI art<small>${esc(s.name.split(" // ")[0])}</small></h2><button class="icon-btn" data-close title="Close" aria-label="Close">${I.close}</button></div>
    <div class="as-main"><div class="as-left"><div class="as-stage" id="asStage"></div><div class="as-strip" id="asStrip" role="listbox" aria-label="What to start from"></div></div>
    <div class="ai-talk">${AI.key ? `<div class="ai-log" id="asLog" aria-live="polite"></div>
      <div class="ai-bar"><div class="as-kinds seg" role="group" aria-label="What to make">${AS_KINDS.map(([k, l, t]) => `<button data-kind="${k}" title="${t}"><i class="kd kd-${k}"></i>${l}</button>`).join("")}</div><div class="as-row"><p class="as-how" id="asHow"></p><button class="as-opt" data-as="opt" id="asOpt" aria-expanded="false" title="Which AI paints, and how many pictures at once"></button></div><div class="as-pop" id="asPop" hidden></div>
        <div class="as-uses" id="asUses"><b>The AI uses</b><button class="btn sm" data-as="add" title="Printed artworks and pictures you all made: tap as many as you like">${I.decks}Add artworks</button><button class="btn sm" data-as="up" title="Photos or drawings from this device, several at once">${I.upload}Upload</button></div><div class="ai-refs as-refs" id="asRefs"></div><textarea id="asText" rows="1" aria-label="What should the picture be like?"></textarea>
        <div class="ai-btns"><span class="gap"></span><button class="btn" data-as="talk" title="Only talk about it, nothing is drawn (Enter)"></button><button class="btn primary" data-as="draw" title="Make the picture (Ctrl + Enter)"></button></div><button class="ai-cost big" title="Your credit at OpenRouter" hidden></button></div>`
    : `<div class="ai-log">${aiKeyHTML("Talk about the art you want, change this card’s art or turn your own photos into Magic art. You pay only for what you make.")}</div>`}</div><div class="as-edit" id="asEdit" hidden></div></div><input type="file" id="asFile" accept="image/*" multiple hidden>`;
  if ($("#asText")) $("#asText").value = txt; asModels(); asUpdate(true); asFitRO.disconnect(); $("#artModal").querySelectorAll(".as-main,.ai-bar,.as-foot,.as-strip").forEach(e => asFitRO.observe(e)); asFit(); const log = $("#asLog"); if (log) log.scrollTop = log.scrollHeight;
  document.querySelectorAll("#artModal .ai-cost").forEach(aiCost); const on = $("#asStrip .on"); if (on) on.scrollIntoView({block: "nearest", inline: "center"});
}
/* The small menu: which AI paints, and how many different pictures at once. */
function asModels(){
  const b = $("#asOpt"), p = $("#asPop"); if (!b) return; asPut(b, `<span>${esc(orName(AI.image))} · ${asCount} picture${asCount > 1 ? "s" : ""}</span>${I.down}`);
  asPut(p, `<label>Which AI paints<select id="asModel" class="as-model">${orOptions()}</select></label><div><span>Pictures at once</span><div class="seg">${[1, 2, 4, 8].map(n => `<button data-n="${n}" class="${n === asCount ? "on" : ""}">${n}</button>`).join("")}</div></div>${AS && aiPrice(AS.kind) ? `<p class="ai-small">About $${(asCount * aiPrice(AS.kind, asGiven(AS))).toFixed(2)} for ${asCount === 1 ? "one picture" : `${asCount} pictures`}, going by your last one</p>` : ""}`);
}
const asPop = open => { const p = $("#asPop"); if (!p) return; p.hidden = !open; $("#asOpt").setAttribute("aria-expanded", open); if (open) asModels(); };
/* Phones: the big picture gets the height that is left over, so the buttons under it are always whole. */
function asFit(){
  const m = $("#artModal .as-main"), v = m && m.querySelector(".as-view"), bar = m && m.querySelector(".ai-bar"); if (!v || !m.clientHeight) return; if (getComputedStyle(m).flexDirection !== "column"){ m.style.removeProperty("--asv"); return; }
  // changing the text: the card gets half the window, the controls the rest
  if (asEd){ const typing = document.documentElement.classList.contains("ai-typing"); m.style.setProperty("--asv", Math.round(Math.max(typing ? 90 : 150, m.clientHeight * (typing ? .42 : .5))) + "px"); return; }
  const h = e => e ? e.getBoundingClientRect().height : 0, low = document.documentElement.classList.contains("ai-typing") ? 60 : innerHeight < 720 ? 84 : 96, log = m.querySelector(".ai-log"), free = m.clientHeight - (h(m.querySelector(".as-left")) - h(v)) - (bar ? h(bar) + (log ? parseFloat(getComputedStyle(log).minHeight) * (+getComputedStyle(log).zoom || 1) : 66) + 4 : 260); m.style.setProperty("--asv", Math.round(Math.max(low, Math.min(300, innerHeight * .34, free))) + "px");
}
const asFitRO = new ResizeObserver(() => requestAnimationFrame(asFit));
/* Redraws only what changed (each part remembers what it shows). */
const asPut = (el, html, sig = html) => { if (!el || el._sig === sig) return false; el._sig = sig; el.innerHTML = html; return true; };
function asUpdate(){
  const s = AS; if (!s) return; asStage(); asEditDraw(); const art = sfPic(s.card.art) || s.card.img;
  const tile = (id, inner, label, more = "") => `<button class="as-t${s.sel === id ? " on" : ""}${more}" data-sel="${id}" role="option" aria-selected="${s.sel === id}"><span class="as-th">${inner}</span><small>${label}</small></button>`, strip = $("#asStrip"), n0 = strip._n || 0;
  // the three ways to begin, a line, then what you made: the newest first, so it's always in sight
  const nm = v => v.mine ? v.n > 1 ? `Uploaded ${v.n}` : "Uploaded" : v.copy ? esc(v.ask.replace(/^From /, "")) : `Version ${v.n}`;
  if (asPut(strip, tile("card", `<img src="${esc(art)}" alt="">`, "Card’s art") + (s.starts || []).filter(id => prOf(s, id)).map(id => tile(id, `<img src="${esc(prThumb(prOf(s, id)))}" alt="">`, esc(prOf(s, id).set || "Artwork"))).join("") + `<button class="as-t" data-as="pics" title="Start from another artwork of this card, or from one of your pictures"><span class="as-th dash">${I.decks}</span><small>Other art</small></button>` + tile("none", I.brush, "From scratch") + (s.vers.length ? `<i class="as-line"></i>` : "")
    + [...s.vers].reverse().map(v => tile(v.id, v.state === "ok" ? `<img data-pic="${v.id}" alt="">${v.used ? `<i class="as-used" title="On the card now">✓</i>` : ""}` : v.state === "err" ? "<b>!</b>" : `<i class="ai-spin"></i>`, nm(v), `${v.isNew ? " new" : ""}${v.state === "err" ? " err" : ""}`)).join("") + (asSpare(s).length > 1 ? `<button class="as-t" data-as="tidy" title="Throw away the versions you don’t need"><span class="as-th dash">${I.trash}</span><small>Clean up</small></button>` : ""))){ picFill(strip); if (s.vers.length > n0 && strip._n != null) strip.scrollTo({left: 0, behavior: REDUCED.matches ? "auto" : "smooth"}); strip._n = s.vers.length; }
  const log = $("#asLog"); if (!log) return;
  const bub = m => m.r === "me" ? `<div class="msg me">${(m.refs || []).length ? `<span class="ai-refs">${m.refs.map(r => refImg(s, r)).join("")}</span>` : ""}${esc(m.t)}</div>${(m.v || []).length ? `<div class="msg pics">${m.v.map(id => verOf(s, id)).filter(Boolean).map(v => `<button class="as-t${s.sel === v.id ? " on" : ""}${v.kind === "frame" ? "" : " tall"}" data-sel="${v.id}" title="Version ${v.n}"><span class="as-th">${v.state === "ok" ? `<img data-pic="${v.id}" alt="">` : v.state === "err" ? "<b>!</b>" : `<i class="ai-spin"></i>`}</span></button>`).join("")}</div>` : ""}`
    : m.r === "err" ? `<div class="msg err">${esc(m.t)}</div>` : `<div class="msg ai">${m.t ? aiMD(m.t) : `<span class="ai-dots"><i></i><i></i><i></i></span>`}</div>`;
  const html = s.msgs.length ? s.msgs.map(bub).join("") : `<div class="ai-hello"><p>You start from the picture that’s selected. <b>Add artworks</b> or upload photos, as many as you like, and say what to take from each. <b>Talk</b> to think it through first, <b>Draw</b> when you want to see it.</p></div>`;
  aiFollow(log, () => { if (asPut(log, html)) picFill(log); }); asGets(s);
  document.querySelectorAll("#artModal [data-kind]").forEach(b => b.classList.toggle("on", b.dataset.kind === s.kind));
  const from = artBase(s, s.sel), t = $("#asText"), fw = artIsWhole(s, from, s.kind);
  asPut($("#asHow"), {frame: "Only the picture in the card’s frame is new.", full: "Art over the whole card. The app writes the text, and you can change it after.", whole: "Frame and text too, with the name you’ve set on the card. It can misspell."}[s.kind] + (fw && s.kind !== "whole" ? " The old text is left out." : "")); t.placeholder = s.refs.length > 1 ? "Say what to take from each, like “the pose of 1, the colors of 2”" : s.refs.length ? "Say what to take from picture 1, like its pose or colors" : from === "none" ? "Describe a new picture…" : `What should change in ${asName(s, from)}?`; aiGrow(t);
  document.querySelectorAll("#artModal .ai-cost").forEach(aiCost); asModels(); asPut($('#artModal [data-as="talk"]'), asTalking ? "Stop" : "Talk"); asPut($('#artModal [data-as="draw"]'), `${I.brush}Draw${asCount > 1 ? ` ${asCount}` : ""}${aiPrice(s.kind) ? `<small>~$${(asCount * aiPrice(s.kind, asGiven(s))).toFixed(2)}</small>` : ""}`);
  asFit();
}
/* Everything the AI gets, seen as pictures: the one it starts from, the ones you added with their numbers, and your chat. × takes one away. */
const AS_SAY = `<svg class="i" viewBox="0 0 24 24"><path d="M4 5h16v11H11l-5 4v-4H4z"/></svg>`;
function asGets(s){
  const from = artBase(s, s.sel), v = verOf(s, from), p = prOf(s, from), talk = artTalk(s), cap = t => `<small>${esc(t)}</small>`;
  const first = from === "none" ? `<span class="ai-ref st"><span class="ph">${I.brush}</span>${cap("From scratch")}</span>` : `<span class="ai-ref st">${v ? `<img data-pic="${v.id}" alt="">` : `<img src="${esc(p ? prThumb(p) : sfPic(s.card.art) || s.card.img)}" alt="">`}<i>Start</i>${cap(v ? v.mine ? "Uploaded" : v.copy ? v.ask : `Version ${v.n}` : p ? p.set || "Artwork" : "Card’s art")}</span>`;
  const more = s.refs.map((r, i) => `<span class="ai-ref">${refImg(s, r)}<i>${i + 1}</i>${cap(refName(s, r))}<button data-unref="${esc(r)}" title="Don’t use this picture" aria-label="Remove picture ${i + 1}">×</button></span>`).join("");
  const chat = talk.text ? `<span class="ai-ref"><span class="ph">${AS_SAY}</span>${cap(talk.cut ? "Latest chat" : "Your chat")}<button data-as="forget" title="Forget chat" aria-label="Forget chat">×</button></span>` : "";
  const box = $("#asRefs"), n = s.refs.length, grew = n > (box._n || 0); box._n = n; if (asPut(box, first + more + chat)){ picFill(box); if (grew) box.scrollTo({left: box.scrollWidth, behavior: REDUCED.matches ? "auto" : "smooth"}); }
  document.querySelectorAll("#asUses button").forEach(b => { b.disabled = n >= AS_PHOTOS; });
}
/* Cleaning up keeps the version on the card (else the one selected) and what you uploaded; the rest can go. */
const asKeep = s => s.vers.find(v => v.used) || verOf(s, s.sel) || null;
const asSpare = s => s.vers.length < 3 ? [] : s.vers.filter(v => v !== asKeep(s) && !v.mine && (v.state === "ok" || v.state === "err"));
function asTidy(){
  const s = AS, k = asKeep(s), l = asSpare(s), up = s.vers.some(v => v.mine && v !== k); if (!l.length) return;
  confirmTwice([{title: k ? `Keep only ${esc(asName(s, k.id))}?` : "Throw away all versions?", text: `The ${k ? "other " : ""}${l.length} versions go away, here and in Google Drive.${up ? " Pictures you uploaded yourself stay." : ""}${ownLibrary() ? " They stay in Drive’s trash for 30 days." : ""}`, yes: "Clean up"}], () => { l.forEach(v => artDrop(s, v)); if (AS === s){ s.sel = k ? k.id : "card"; asUpdate(); } });
}
/* The big picture: the one selected below. On the card = how it will look, drawn by the same code as the real thing. */
function asStage(){
  const s = AS, v = verOf(s, s.sel), id = s.sel, box = $("#asStage"); if (v && v.isNew && v.state === "ok"){ v.isNew = false; artSave(s); }
  const ok = !v || v.state === "ok", kind = v ? v.kind : s.kind, base = v && !ok ? artBase(s, v.from) : id, on = base !== "none" && (asOnCard ?? true), sig = [id, v && v.state, v && v.err, on, v && v.used, V && V.card.id, V && V.cid].join("|"); if (box._sig === sig) return; box._sig = sig;
  const pr = prOf(s, base), pic = base === "none" ? "" : pr ? `<img class="as-pic" src="${esc(on ? sfPic(pr.large) || pr.img : prThumb(pr))}" alt="${esc(asName(s, base))}">` : base === "card" ? `<img class="as-pic" src="${esc(on ? sfPic(s.card.large) || s.card.img : sfPic(s.card.art) || s.card.img)}" alt="The card’s art">` : on ? `<canvas class="as-pic" width="1344" height="1872"></canvas>` : `<img class="as-pic" data-pic="${base}" alt="">`;
  const now = v && ok && V && V.hasCust && v.cid && v.cid === V.cid, from = now ? `${v.mine ? "Your picture" : `Version ${v.n}`}, on the card now` : v && !v.mine ? `Version ${v.n}${v.by ? ` · ${v.by}` : ""}` : v ? "Your picture" : prOf(s, id) ? `The artwork from ${prOf(s, id).set || "another set"}` : id === "none" ? "Start from scratch" : "The card’s own art";
  box.innerHTML = `<div class="as-view${ok ? "" : " wait"}" title="${v && ok ? "Tap the text to change it, the art to see it alone" : ""}">${pic || `<span class="as-empty">${I.brush}</span>`}${v && v.state === "err" ? `<div class="as-over"><p>${esc(v.err)}</p><button class="btn sm" data-as="again">Try again</button></div>` : !ok ? `<div class="as-over"><span class="ai-draw">${v.state === "draw" ? "Drawing…" : "In line…"}</span></div>` : ""}</div>
    <div class="as-foot"><span class="as-cap" title="${esc(v ? v.ask : "")}">${esc(from)}${v && !v.mine && !v.copy && v.ask ? `<q>${esc(v.ask.length > 70 ? v.ask.slice(0, 68).trimEnd() + "…" : v.ask)}</q>` : ""}${ok && v && kind === "whole" && !v.mine ? "<em>Read the text: AI can misspell</em>" : ok && id !== "none" && !UI.asEd ? (v && on ? "<em class=\"tip\">Tap the text on the card to change it</em>" : "") : ""}</span>
      ${prOf(s, id) ? `<button class="icon-btn" data-as="unstart" title="Take this artwork out of the row" aria-label="Take away">${I.trash}</button>` : ""}${v ? `${ok ? `<button class="icon-btn" data-as="save" title="Download this picture" aria-label="Download">${I.save}</button>` : ""}<button class="icon-btn" data-as="drop" title="Throw this version away" aria-label="Throw away">${I.trash}</button>` : ""}${ok && v ? `<button class="btn sm as-edbtn${UI.asEd ? "" : " hey"}" data-as="edit" title="Name, stats, text and see-through boxes: change them right here, for free">${I.pencil}Edit text</button>` : ""}${ok && v && !now ? `<button class="btn sm primary" data-as="use">Use on card</button>` : ""}</div>`;
  picFill(box); const cv = box.querySelector("canvas"); if (cv) asPreview(cv, verOf(s, base));
}
/* How the app writes the text on a full art version: on the card already = the card's own setting, else what you chose here, else like the last one. */
const isNow = v => !!(v.cid && V && v.cid === V.cid), lookOf = v => isNow(v) ? V.look : v.look !== undefined ? v.look : lookStart(), lookKind = v => isNow(v) ? V.mode : v.kind;
function asCompose(cv, v){
  const c = V.card, [user, base] = cv._im, keep = V;
  V = {...V, user, base, custBase: c, drawCard: c, ...(isNow(v) ? {} : {mode: v.kind, name: textOf(v).name, pt: textOf(v).pt, look: v.kind === "full" ? lookOf(v) : null, zoom: 1, pan: {x: 0, y: 0}, box: [...frameOf(c).box], baked: v.kind === "whole" && !v.mine ? [v.nm || "", v.pt || ""] : null})}; try { compose(cv.getContext("2d"), false); cv._top = fullTop; } finally { V = keep; } textMark(cv, v);
}
async function asPreview(cv, v){
  const c = V && V.card; if (!c) return;
  try {
    const [user, base] = await Promise.all([picGet(v.id).then(loadImage), corsImage(c.large || c.img), manaReady()]); if (!cv.isConnected || !V) return;
    cv._im = [user, base]; asCompose(cv, v);
  } catch { if (cv.isConnected) toast("Couldn’t show it on the card. Check your connection."); }
}
function asSelect(id){ textSave(); const s = AS, v = verOf(s, id); s.sel = id; if (v && !v.mine) s.kind = v.kind; asOnCard = null; asUpdate(); artSave(s); const t = $(`#asStrip [data-sel="${id}"]`); if (t) t.scrollIntoView({block: "nearest", inline: "nearest", behavior: REDUCED.matches ? "auto" : "smooth"}); if (!asOnCard) artNews(); }
function asDraw(){
  const need = asGiven(AS), max = orMax(AI.image); if (need > max){ toast(`${orName(AI.image)} takes at most ${max} picture${max === 1 ? "" : "s"}, and this is ${need} with the one you start from. Take away a picture or pick another AI.`); return; }
  const s = AS, t = $("#asText"), said = t.value.trim(), from = artBase(s, s.sel), {ratio, size} = artShape(s.kind, s.card, V && V.box);
  const talked = s.msgs.length && s.msgs[s.msgs.length - 1].r === "ai", ask = said || (talked ? "Draw what we just agreed on." : artAsk(s, from, s.refs)), talk = artTalk(s).text;
  const src = verOf(s, from), tx = canText(src) && V ? textOf(src) : {name: V ? V.name : "", pt: String(V && V.pt || "")};
  const made = artDraw(s, ask, {from, kind: s.kind, ratio, size, refs: s.refs, n: asCount, talk, nm: tx.name.trim(), pt: tx.pt.trim()}); textFrom(src, made); s.msgs.push({r: "me", t: said || (talked ? "Draw that" : ask), refs: [...s.refs], v: made.map(v => v.id)});
  s.sel = made[0].id; asOnCard = null; t.value = ""; asUpdate(); const log = $("#asLog"); log.scrollTop = log.scrollHeight; artSave(s);
}
async function asTalk(){
  const s = AS, t = $("#asText"), said = t.value.trim(); if (asTalking){ asTalking.abort(); return; } if (!said){ t.focus(); return; }
  const m = {r: "ai", t: ""}, ctl = asTalking = new AbortController(), turns = []; s.msgs.push({r: "me", t: said, refs: s.refs.length ? [...s.refs] : undefined}, m); t.value = ""; asUpdate(); const log = $("#asLog"); log.scrollTop = log.scrollHeight;
  try {
    for (const k of s.msgs.slice(0, -1).filter(k => k.t && k.r !== "err").slice(-200)){ const role = k.r === "me" ? "user" : "model", text = k.t + (k.v ? ` (${k.v.length} picture${k.v.length > 1 ? "s were" : " was"} drawn)` : ""), last = turns[turns.length - 1]; if (last && last.role === role) last.parts.push({text}); else turns.push({role, parts: [{text}]}); }
    if (turns[0] && turns[0].role === "model") turns.shift(); const now = turns[turns.length - 1].parts, from = artBase(s, s.sel), base = await artSrc(s, from, "frame"), c = frontOf(s.card);
    if (base) now.push({text: `(The picture selected now, ${asName(s, from)}:)`}, aiInline(await aiSend(base))); let k = 0; for (const r of s.refs){ const p = await refSrc(s, r), f = refInfo(s, r); k++; if (p) now.push({text: `(Picture ${k}, ${f.t === "photo" ? "my photo" : f.nm}:)`}, aiInline(await aiSend(p))); }
    const r = await aiWords({signal: ctl.signal, contents: turns, onText: x => { m.t = x; if (AS === s) asUpdate(); }, system: `You help someone think up art for a home-made proxy of a Magic: The Gathering card, before it is painted. Card: ${c.name} · ${c.type}${c.pt ? ` · ${c.pt}` : ""}${c.text ? `. Text: ${c.text.replace(/\s+/g, " ").slice(0, 600)}` : ""}.\nBe a warm, imaginative art director. Answer in the user's language, short: two to five sentences or a few bullet points. Give concrete visual ideas (subject, pose, setting, light, colors). Ask at most one question. When an idea is clear, end with one or two sentences saying exactly what would be painted. You can't paint yourself: the user presses Draw, and your conversation is used for it.`});
    m.t = r.text;
  } catch (e){ if (e.name === "AbortError") m.t = m.t || "Stopped."; else { if (!m.t) s.msgs.splice(s.msgs.indexOf(m), 1); s.msgs.push({r: "err", t: e.message}); } }
  if (asTalking === ctl) asTalking = null; artSave(s); if (AS === s) asUpdate();
}
const AS_PHOTOS = 10;
/* How many pictures the AI is given: the one it starts from and the extra ones. */
const asGiven = s => s.refs.length + (artBase(s, s.sel) === "none" ? 0 : 1);
async function asPhotos(files){
  const s = AS, l = [...files].filter(f => f.type.startsWith("image/")), room = AS_PHOTOS - s.refs.length; if (l.length > room) toast(`At most ${AS_PHOTOS} pictures at once${room > 0 ? `, so the first ${room} are used` : ". Press × on one to make room"}`);
  for (const f of l.slice(0, Math.max(0, room))){
    try { const id = uid(); picKeep(id, await aiSend(await fileUrl(f))); s.refs.push(id); } catch { toast("That file isn’t a picture this browser can open."); }
  }
  // a photo with nothing made yet: most likely the photo is the subject, not the card's own art
  if (s.refs.length && !s.vers.length && s.sel === "card" && s.refs.every(r => refInfo(s, r).t === "photo")) s.sel = "none"; if (AS === s){ asUpdate(); artSave(s); $("#asText")?.focus({preventScroll: true}); }
}
$("#artModal").addEventListener("click", async e => {
  if (e.target.closest("[data-close]")){ closeArt(); return; } const b = e.target.closest("button"), s = AS; if (!b || !s) return; const a = b.dataset.as, v = verOf(s, s.sel);
  if (b.dataset.n){ asCount = +b.dataset.n; asUpdate(); return; }
  if (b.dataset.sel){ asSelect(b.dataset.sel); return; }
  if (b.dataset.kind){ s.kind = b.dataset.kind; asOnCard = null; asUpdate(); artSave(s); return; }
  if (b.dataset.unref){ s.refs = s.refs.filter(r => r !== b.dataset.unref); asUpdate(); artSave(s); return; }
  if (a === "tidy"){ asTidy(); return; }
  if (a === "unstart"){ s.starts = s.starts.filter(k => k !== s.sel); s.sel = "card"; asUpdate(); artSave(s); return; }
  if (a === "forget"){ if (asTalking) asTalking.abort(); confirmTwice([{title: "Start on a new idea?", text: "The AI remembers everything you’ve written here. If you talked about a dragon and now want a cat, the dragon can sneak into the picture. Forget the chat to start fresh. Your pictures stay.", yes: "Forget chat"}], () => { s.msgs = []; artSave(s); if (AS === s) asUpdate(); }); return; }
  if (a === "edit"){ asEditOpen(); return; } if (a === "edone"){ asEditClose(); return; }
  if (a === "draw") asDraw(); else if (a === "talk") asTalk(); else if (a === "add"){ closeArt(); openPics({s, studio: true, add: []}); } else if (a === "pics"){ closeArt(); openPics({s, studio: true}); } else if (a === "up") $("#asFile").click();
  else if (a === "opt") asPop($("#asPop").hidden);
  else if (a === "again") artAgain(s, v); else if (a === "drop"){ if (v.state !== "ok" || v.mine) artDrop(s, v); else confirmTwice([{title: `Throw away version ${v.n}?`, text: "The picture is gone for good. Versions made from it stay.", yes: "Throw away"}], () => artDrop(s, v)); }
  else if (a === "save"){ const l = document.createElement("a"); l.href = await picGet(v.id); l.download = `${slugify(s.name)}-${v.n || "art"}.${l.href.startsWith("data:image/png") ? "png" : "jpg"}`; document.body.appendChild(l); l.click(); l.remove(); }
  else if (a === "use"){ closeArt(); artOnOpen(s, v); }
});
$("#artModal").addEventListener("submit", e => { e.preventDefault(); aiKeySubmit(e.target, () => { asRender(); if (HOVER.matches) $("#asText").focus(); }); });
$("#artModal").addEventListener("change", e => { if (e.target.id === "asFile"){ asPhotos(e.target.files); e.target.value = ""; } else if (e.target.id === "asModel"){ orPick(UI.aiPic = e.target.value); saveUI(); asUpdate(); asPop(false); } });
$("#artModal").addEventListener("input", e => { if (e.target.id === "asText") aiGrow(e.target); });
$("#artModal").addEventListener("keydown", e => {
  if (e.target.id === "asText" && e.key === "Enter" && !e.isComposing && (e.ctrlKey || e.metaKey || (HOVER.matches && !e.shiftKey))){ e.preventDefault(); if (e.ctrlKey || e.metaKey) asDraw(); else if (!asTalking) asTalk(); }
  else if (!/INPUT|TEXTAREA/.test(e.target.tagName) && /^Arrow(Left|Right)$/.test(e.key)) asStep(e.key === "ArrowRight" ? 1 : -1);
});
/* The next or previous picture: arrow keys, or a sideways swipe over the big one. */
function asStep(by){ const ids = ["card", ...(AS.starts || []), "none", ...AS.vers.map(v => v.id).reverse()], i = ids.indexOf(AS.sel) + by; if (ids[i]) asSelect(ids[i]); }
let asSwipe = null;
$("#artModal").addEventListener("pointerdown", e => { asSwipe = e.target.closest(".as-view") && !e.target.closest("button") ? {x: e.clientX, y: e.clientY} : null; });
$("#artModal").addEventListener("pointerup", e => { const p = asSwipe; asSwipe = null; if (p && AS && Math.abs(e.clientX - p.x) > 40 && Math.abs(e.clientX - p.x) > Math.abs(e.clientY - p.y) * 1.5) asStep(e.clientX < p.x ? 1 : -1); else if (p && AS && AS.sel !== "none" && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 10){ const v = verOf(AS, AS.sel); if (v && v.state !== "ok") return; const k = textAt(e); if (k){ asEditOpen(k); return; } if (asEd) return; asOnCard = asOnCard === false; asUpdate(); } });
/* The small menu closes with a tap anywhere else. */
$("#artModal").addEventListener("pointerdown", e => { if ($("#asPop") && !$("#asPop").hidden && !e.target.closest("#asPop,#asOpt")) asPop(false); });
document.addEventListener("paste", e => { if (!AS || !AI.key || $("#artScrim").hidden) return; const f = [...(e.clipboardData?.files || [])].filter(f => f.type.startsWith("image/")); if (f.length){ e.preventDefault(); asPhotos(f); } });
$("#artModal").addEventListener("dragover", e => { if (AI.key) e.preventDefault(); });
$("#artModal").addEventListener("drop", e => { if (!AS || !AI.key || !e.dataTransfer.files.length) return; e.preventDefault(); e.stopPropagation(); asPhotos(e.dataTransfer.files); });
