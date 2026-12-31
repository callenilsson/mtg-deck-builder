"use strict";
/* AI: the connection to Google's Gemini, shared by the art studio and the deck chat, and what both windows have in common.
   Everybody uses their own key. It is typed in every time, held in memory only (never stored, never in Drive, never in the code),
   sent to nobody but Google, and gone when the app closes or you sign out. */
const AI = {key: "", image: "", text: "", spent: 0};
const AI_URL = "https://generativelanguage.googleapis.com/v1beta/";
/* The models we'd like, best first. The list Google gives for the key decides which one is used, so a retired model doesn't break anything. */
const AI_IMAGE = ["gemini-nano-banana-3", "gemini-nano-banana-2.1", "gemini-3-pro-image", "gemini-3.1-flash-image"];
const AI_CHAT = ["gemini-4-hydrogen", "gemini-3.8-flash", "gemini-3.7-flash", "gemini-3.6-flash"];
/* Google's prices in dollars per million tokens (December 2026), only for the "about $0.07" in the window; and what one picture comes to. */
const AI_PIC = {"1K": .034, "2K": .05};
const AI_COST = {text: {in: 1.5, kept: .075, out: 7.5}, image: {in: 1.5, kept: .15, out: 7.5, pic: 30}};
const aiErr = (msg, more = {}) => Object.assign(new Error(msg), more);
/* Google's answer when something is wrong, in plain words. */
function aiProblem(status, body, pic){
  const e = (body && (Array.isArray(body) ? body[0] : body).error) || {}, m = String(e.message || ""), all = m + JSON.stringify(e.details || "");
  if (status === 401 || /API_KEY_INVALID|API key not valid|API key expired|invalid authentication/i.test(all)) return aiErr("Google doesn’t know this key. Copy it again from Google AI Studio and paste the whole thing.", {key: true, stop: true});
  if (status === 402 || /prepa|billing|credits? (is|are|has|have)|depleted|spend(ing)? (cap|limit)/i.test(m)) return aiErr("The credit on this key is used up, or it has no billing yet. You can see and fill it up in Google AI Studio.", {stop: true});
  if (status === 429 && pic && /limit: 0|free_tier|free tier/i.test(all)) return aiErr("This key can only chat. To make pictures it needs billing, which you set up in Google AI Studio.", {stop: true});
  if (status === 429 && /PerDay|per day/i.test(all)) return aiErr("Today’s limit for this key is reached. It works again tomorrow.", {stop: true});
  if (status === 429) return aiErr("Google says it’s going a bit too fast. Wait a little and try again.", {slow: Math.min(60, +(all.match(/retryDelay"?:\s*"?(\d+)/) || [])[1] || 0) * 1000 || 8000});
  if (status === 403) return aiErr(`Google doesn’t allow this with your key.${m ? ` It says: “${m.slice(0, 140)}”` : ""}`, {key: true});
  if (status >= 500) return aiErr("Google is very busy right now. Try again in a moment.", {again: true});
  return aiErr(`That didn’t work.${m ? ` Google says: “${m.slice(0, 160)}”` : ""}`, {status});
}
async function aiFetch(path, {key = AI.key, body, signal, pic} = {}){
  for (let n = 0; ; n++){
    let r; try { r = await fetch(AI_URL + path, {method: body ? "POST" : "GET", headers: {"x-goog-api-key": key, ...(body ? {"Content-Type": "application/json"} : {})}, body: body && JSON.stringify(body), signal, referrerPolicy: "strict-origin-when-cross-origin"}); }
    catch (e){ if (e.name === "AbortError") throw e; throw aiErr("The connection to Google was cut. Check your internet and try again."); }
    if (r.ok) return r;
    let j = null; try { j = await r.json(); } catch {}
    const e = aiProblem(r.status, j, pic); if (!e.again || n >= 2) throw e;
    await sleep(1200 * 2 ** n); if (signal && signal.aborted) throw new DOMException("Stopped", "AbortError");
  }
}
/* Asking for the list of models costs nothing: it shows that the key works and which models it may use. */
async function aiConnect(key){
  key = String(key).trim(); if (/[^\x21-\x7e]/.test(key) || key.length < 20) throw aiErr("That doesn’t look like a key. It’s one long code without spaces.", {key: true});
  const j = await (await aiFetch("models?pageSize=1000", {key})).json(), names = (j.models || []).map(m => String(m.name).replace("models/", ""));
  const pick = (list, like) => list.find(n => names.includes(n)) || names.filter(n => like.test(n)).sort().pop() || list[0];
  AI.image = pick(AI_IMAGE, /^gemini.*(image|banana)/); AI.text = pick(AI_CHAT, /^gemini-[\d.]+-flash$/); AI.key = key;
}
function aiSpend(kind, u){
  if (!u) return; const c = AI_COST[kind], kept = u.cachedContentTokenCount || 0, det = u.candidatesTokensDetails || [], pics = det.filter(d => d.modality === "IMAGE").reduce((a, d) => a + (d.tokenCount || 0), 0);
  AI.spent += (Math.max(0, (u.promptTokenCount || 0) - kept) * c.in + kept * c.kept + pics * (c.pic || 0) + (Math.max(0, (u.candidatesTokenCount || 0) - pics) + (u.thoughtsTokenCount || 0)) * c.out) / 1e6;
  document.querySelectorAll(".ai-cost").forEach(e => aiCost(e));
}
const aiCostText = () => AI.spent < .01 ? "Under $0.01" : `About $${AI.spent.toFixed(2)}`;
/* In both windows: what was used, or just "Credit"; a tap shows where to see what is left. */
const aiCost = e => { e.hidden = !AI.key; e.textContent = AI.spent > 0 ? aiCostText() : "Credit"; };
const AI_NO = "Google didn’t want to make that. Say it in another way, or leave out what it could be about (real people, brands, violence).";
const aiParts = j => { const c = (j.candidates || [])[0] || {}; return {parts: (c.content && c.content.parts) || [], finish: c.finishReason || "", block: j.promptFeedback && j.promptFeedback.blockReason}; };
/* One picture. ratio like "4:3", size "1K" or "2K". Gives {src, text}: src is empty when Google answered in words instead. */
async function aiPicture(parts, ratio, size, signal){
  const ask = cfg => aiFetch(`models/${AI.image}:generateContent`, {signal, pic: true, body: {contents: [{role: "user", parts}], generationConfig: {responseModalities: ["TEXT", "IMAGE"], ...cfg}}});
  let r; try { r = await ask({imageConfig: {aspectRatio: ratio, imageSize: size}}); }
  catch (e){ if (e.status !== 400) throw e; r = await ask({}); }          // a model that takes no shape: the card crops the picture anyway
  const j = await r.json(), a = aiParts(j); aiSpend("image", j.usageMetadata);
  const done = a.parts.filter(p => !p.thought), pic = done.map(p => p.inlineData || p.inline_data).filter(Boolean).pop();
  return pic ? {src: `data:${pic.mimeType || pic.mime_type || "image/png"};base64,${pic.data}`} : {src: "", text: done.map(p => p.text || "").join("").trim() || AI_NO};
}
/* One answer in words, as it is being written (onText). Gives the answer's parts exactly as Google sent them: they have to go back unchanged in the next question. */
async function aiWords({system, contents, tools, signal, onText}){
  const r = await aiFetch(`models/${AI.text}:streamGenerateContent?alt=sse`, {signal, body: {systemInstruction: {parts: [{text: system}]}, contents, ...(tools ? {tools: [{functionDeclarations: tools}]} : {})}});
  const rd = r.body.getReader(), dec = new TextDecoder(), parts = []; let buf = "", usage = null, finish = "", block = "", text = "";
  const line = l => {
    if (!l.startsWith("data:")) return; const j = JSON.parse(l.slice(5)); if (j.error) throw aiProblem(j.error.code || 500, j); const a = aiParts(j); usage = j.usageMetadata || usage; finish = a.finish || finish; block = a.block || block;
    for (const p of a.parts){
      const last = parts[parts.length - 1], plain = q => q && typeof q.text === "string" && !q.thoughtSignature && !q.thought;
      if (plain(p) && plain(last)) last.text += p.text; else parts.push({...p});
      if (p.text && !p.thought){ text += p.text; onText && onText(text); }
    }
  };
  try { for (;;){ const {done, value} = await rd.read(); buf += dec.decode(value || new Uint8Array(), {stream: !done}); const ls = buf.split(/\r?\n/); buf = done ? "" : ls.pop(); ls.forEach(l => line(l)); if (done) break; } }
  catch (e){ if (e.name === "AbortError" || e.status || e.again || e.key || e.stop || e.slow) throw e; throw aiErr(e instanceof SyntaxError || e instanceof TypeError ? "The connection to Google was cut. Try again." : e.message); }
  finally { aiSpend("text", usage); }
  if (!parts.length) throw aiErr(block || /SAFETY|PROHIBITED|BLOCK/.test(finish) ? "Google didn’t want to answer that. Try asking in another way." : "Google sent an empty answer. Try again.");
  return {parts, text, calls: parts.filter(p => p.functionCall).map(p => p.functionCall)};
}
/* A picture on its way to Google: at most 1536 px, as JPEG (which also leaves out where a photo was taken). */
async function aiSend(src, max = 1536, q = .92){
  const im = await loadImage(src), s = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.round(im.naturalWidth * s)); cv.height = Math.max(1, Math.round(im.naturalHeight * s)); const x = cv.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, cv.width, cv.height); x.imageSmoothingQuality = "high"; x.drawImage(im, 0, 0, cv.width, cv.height);
  return cv.toDataURL("image/jpeg", q);
}
const aiInline = data => ({inlineData: {mimeType: (data.match(/^data:([^;]+)/) || [])[1] || "image/jpeg", data: data.slice(data.indexOf(",") + 1)}});

/* ---------- Kept on this device, so a phone closing the app doesn't lose a conversation or a picture on its way to Drive ----------
   Two months for conversations and pictures Drive doesn't have yet; a week for pictures it has (only so they show at once).
   Encrypted with a key this browser made and never gives out; all of it goes at sign-out. The Gemini key is never in it. */
const AI_KEEP_MS = 60 * 864e5, AI_NEAR_MS = 7 * 864e5;
const aiKeep = (() => {
  let p, last = Promise.resolve();
  const open = () => p || (p = new Promise((res, rej) => { const q = indexedDB.open("mtg-ai", 1); q.onupgradeneeded = () => q.result.createObjectStore("s"); q.onsuccess = () => res(q.result); q.onerror = () => { p = null; rej(q.error); }; }));
  const run = (mode, fn) => open().then(db => new Promise((res, rej) => { const t = db.transaction("s", mode), q = fn(t.objectStore("s")); t.oncomplete = () => res(q && q.result); t.onerror = t.onabort = () => rej(t.error); }));
  const next = fn => (last = last.then(fn).catch(() => null));
  const secret = async () => { let k = await run("readonly", s => s.get("key")); if (!k){ k = await crypto.subtle.generateKey({name: "AES-GCM", length: 256}, false, ["encrypt", "decrypt"]); await run("readwrite", s => s.put(k, "key")); } return k; };
  return {
    set: (id, data) => next(async () => { const k = await secret(), iv = crypto.getRandomValues(new Uint8Array(12)), box = await crypto.subtle.encrypt({name: "AES-GCM", iv}, k, new TextEncoder().encode(JSON.stringify(data))); await run("readwrite", s => s.put({at: Date.now(), ms: AI_KEEP_MS, iv, box}, "d|" + id)); }),
    fade: id => next(async () => { const b = await run("readonly", s => s.get("d|" + id)); if (b) await run("readwrite", s => s.put({...b, at: Date.now(), ms: AI_NEAR_MS}, "d|" + id)); }),
    get: id => next(async () => { const b = await run("readonly", s => s.get("d|" + id)); if (!b || Date.now() - b.at > (b.ms || AI_NEAR_MS)) return null; return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name: "AES-GCM", iv: b.iv}, await secret(), b.box))); }),
    del: ids => next(() => run("readwrite", s => { for (const i of ids) s.delete("d|" + i); })),
    old: () => next(async () => { const keys = (await run("readonly", s => s.getAllKeys())).filter(k => String(k).startsWith("d|")); for (const k of keys){ const b = await run("readonly", s => s.get(k)); if (b && Date.now() - b.at > (b.ms || AI_NEAR_MS)) await run("readwrite", s => s.delete(k)); } }),
    wipe: () => next(() => run("readwrite", s => s.clear()))
  };
})();
function aiForget(){ AI.key = ""; AI.spent = 0; artForget(); CHATS.clear(); CH = null; ["#artScrim", "#chatScrim", "#picsScrim"].forEach(s => { $(s).hidden = true; }); aiKeep.wipe(); }

/* ---------- Shared pieces of both windows ---------- */
const aiKeyHTML = (lead, after = "") => `<form class="ai-key">
  <h3>${I.key}Connect your Gemini key</h3><p>${lead}</p>
  <input class="ai-user" type="text" name="username" autocomplete="username" value="Gemini key" tabindex="-1" aria-hidden="true" readonly>
  <div class="ai-key-row"><input type="password" name="password" autocomplete="current-password" placeholder="Paste your key here" aria-label="Your Gemini key" autocapitalize="off" spellcheck="false"><button class="btn primary">Connect</button></div>
  <p class="ai-key-err" role="alert" hidden></p>
  <p class="ai-small">Everyone uses their own key and pays for their own use. The app never saves it: it’s forgotten when the app closes, and next time you paste it again (your phone’s password manager can remember it for you).</p>
  <details><summary>How do I get a key?</summary><ol>
    <li>Open <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio ↗</a> and sign in.</li>
    <li>Have Google AI Pro? Press “Claim monthly credits” first, so your use is paid from those.</li>
    <li>Set up billing. Pictures need it; the deck chat also works without it, with a daily limit (Google may then use what you write to improve its products).</li>
    <li>Create a key, copy it and paste it here. Tip: set a monthly limit under Spend.</li></ol></details>
  ${after}</form>`;
/* The form is the same everywhere; `then` runs once the key works. */
async function aiKeySubmit(form, then){
  const inp = form.querySelector("[type=password]"), btn = form.querySelector("button"), err = form.querySelector(".ai-key-err"); if (!inp.value.trim()){ inp.focus(); return; }
  btn.disabled = true; btn.textContent = "Checking…"; err.hidden = true;
  try { await aiConnect(inp.value); inp.value = ""; then(); }
  catch (e){ err.textContent = e.message; err.hidden = false; btn.disabled = false; btn.textContent = "Connect"; }
}
/* The answer's simple formatting (headings, lists, bold, tables), safely: everything is escaped first. [[Card name]] becomes a button that shows the card. */
function aiMD(src){
  const inl = s => manaHTML(s).replace(/\[\[([^\[\]]{1,90})\]\]/g, (_, n) => `<button class="ai-card" data-aicard="${n}">${n}</button>`).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, "$1<i>$2</i>").replace(/`([^`]+)`/g, "$1");
  const out = []; let list = "", tab = null; const shut = () => { if (list){ out.push(`</${list}>`); list = ""; } if (tab){ out.push(`<div class="ai-tab"><table>${tab.map((r, i) => `<tr>${r.map(c => i ? `<td>${inl(c)}</td>` : `<th>${inl(c)}</th>`).join("")}</tr>`).join("")}</table></div>`); tab = null; } };
  for (const raw of String(src).split("\n")){
    const l = raw.trimEnd(); let m;
    if (/^\s*\|.*\|\s*$/.test(l)){ if (list) shut(); const c = l.trim().slice(1, -1).split("|").map(x => x.trim()); if (!c.every(x => /^:?-+:?$/.test(x))) (tab = tab || []).push(c); continue; }
    if (tab) shut();
    if (!l.trim()){ continue; }
    if ((m = l.match(/^\s*#{1,6}\s+(.*)/))){ shut(); out.push(`<h4>${inl(m[1].replace(/\*\*/g, ""))}</h4>`); }
    else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) shut();
    else if ((m = l.match(/^(\s*)(?:[-*•]|(\d+)[.)])\s+(.*)/))){ const t = m[2] ? "ol" : "ul", deep = m[1].length > 1; if (list !== t && !(list && deep)){ shut(); out.push(t === "ol" ? `<ol start="${+m[2]}">` : "<ul>"); list = t; } out.push(`<li${deep ? ` class="deep"` : ""}${m[2] ? ` value="${+m[2]}"` : ""}>${inl(m[3])}</li>`); }
    else { if (list && /^\s{2,}/.test(raw)){ out.push(`<li class="deep plain">${inl(l.trim())}</li>`); continue; } shut(); out.push(`<p>${inl(l)}</p>`); }
  }
  shut(); return out.join("");
}
/* New messages keep the end in view, unless you scrolled up to read. */
function aiFollow(log, fn, always){ const at = always || log.scrollHeight - log.scrollTop - log.clientHeight < 60; fn(); if (at) log.scrollTop = log.scrollHeight; }
const aiGrow = t => { t.style.height = "auto"; t.style.height = Math.min(t.scrollHeight + 2, 150) + "px"; };
/* The keyboard on phones lies over the page: the windows make room for it, so what you write is always in view. */
if (window.visualViewport) ["resize", "scroll"].forEach(ev => visualViewport.addEventListener(ev, () => {
  const v = visualViewport, kb = v.scale > 1.05 ? 0 : Math.max(0, Math.round(innerHeight - v.height - v.offsetTop)), r = document.documentElement;
  r.style.setProperty("--ai-kb", (kb > 80 ? kb : 0) + "px"); r.style.setProperty("--ai-top", (kb > 80 ? Math.round(v.offsetTop) : 0) + "px"); r.classList.toggle("ai-typing", kb > 80);
}));
