"use strict";
/* What the art studio and the deck chat have in common. The AI itself is reached through OpenRouter (openrouter.js).
   Everybody connects their own account. The key is held in memory only (never stored, never in Drive, never in the code),
   sent to nobody but OpenRouter, and gone when the app closes or you sign out.
   {image, text: the models used, spent: dollars since the app opened, left: what the account has left, null when it isn't known} */
const AI = {key: "", image: "", text: "", spent: 0, left: null};
const aiErr = (msg, more = {}) => Object.assign(new Error(msg), more);
const aiCostText = () => AI.spent < .01 ? "Under $0.01" : `About $${AI.spent.toFixed(2)}`;
/* What is left, always beside the buttons that spend it (class big: with how many pictures that is); what was used when it isn't known. A tap opens your credit. */
const aiCost = e => {
  e.hidden = !AI.key; const big = e.classList.contains("big"), n = big && AI.left != null && AS && aiPrice(AS.kind) ? Math.floor(AI.left / aiPrice(AS.kind, asGiven(AS))) : -1; e.classList.toggle("low", AI.left != null && (AI.left < .5 || !!(V && AS && e.closest("#dvAI")) && AI.left < aiPrice(V.mode, asGiven(AS))));          // (on the card also: not enough for what Draw would cost now)
  const h = AI.left != null ? `<b>$${AI.left.toFixed(2)} left</b>${n >= 0 && !e.closest("#chatModal") ? ` · about ${n} picture${n === 1 ? "" : "s"}` : ""}` : AI.spent > 0 ? big ? `<b>${aiCostText()} used</b> · see what’s left` : aiCostText() : big ? "See what’s left" : "Credit"; if (e._h !== h){ e._h = h; e.innerHTML = h; }
};
const aiShort = t => t.length > 60 ? t.slice(0, 58).trimEnd() + "…" : t;
const AI_NO = "The AI didn’t want to make that. Say it in another way, or leave out what it could be about (real people, brands, violence).";
/* A picture on its way to the AI: at most 1536 px, as JPEG (which also leaves out where a photo was taken). */
async function aiSend(src, max = 1536, q = .92){
  const im = await loadImage(src), s = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.round(im.naturalWidth * s)); cv.height = Math.max(1, Math.round(im.naturalHeight * s)); const x = cv.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, cv.width, cv.height); x.imageSmoothingQuality = "high"; x.drawImage(im, 0, 0, cv.width, cv.height);
  return cv.toDataURL("image/jpeg", q);
}
/* An example for the AI: the picture itself, or only its link when the browser may not read it. */
const aiGive = async p => /^https:/.test(p) ? {link: p} : aiInline(await aiSend(p));
const aiInline = data => ({inlineData: {mimeType: (data.match(/^data:([^;]+)/) || [])[1] || "image/jpeg", data: data.slice(data.indexOf(",") + 1)}});

function aiForget(){ AI.key = ""; AI.spent = 0; AI.left = null; artForget(); CHATS.clear(); CH = null; ["#chatScrim", "#picsScrim"].forEach(s => { $(s).hidden = true; }); aiKeep.wipe(); }

/* ---------- Shared pieces of both windows ---------- */
const aiKeyHTML = (lead, after = "", title = "Connect to start") => { orReady(); return `<form class="ai-key">
  <h3>${I.sparkle}${title}</h3><p>${lead}</p>
  <button type="button" class="btn primary ai-or" data-orgo>${orWait ? "Open the login again" : "Connect with OpenRouter"}</button>
  ${orWait ? `<p class="ai-small">The login is open in its own window; this page goes on by itself once you’re done. Nothing there? <button type="button" class="ai-here" data-orgo="here">Log in on this page instead</button></p>` : ""}
  <p class="ai-key-err" role="alert" hidden></p>
  ${orFailed ? `<div class="ai-back"><p class="ai-small">If the login doesn’t work: make a key on <a href="https://openrouter.ai/settings/keys" target="_blank" rel="noopener">OpenRouter’s own page ↗</a> and paste it here.</p>
    <input class="ai-user" type="text" name="username" autocomplete="username" value="OpenRouter key" tabindex="-1" aria-hidden="true" readonly>
    <div class="ai-key-row"><input type="password" name="password" autocomplete="current-password" placeholder="Paste your key" aria-label="Your OpenRouter key" autocapitalize="off" spellcheck="false"><button class="btn">Connect</button></div></div>` : ""}
  <p class="ai-small">One account for many AIs. You log in on its page and pay only for what you use. The app forgets the login when it closes.</p>
  ${after}</form>`; };
/* The form is the same everywhere; `then` runs once the key works. */
async function aiKeySubmit(form, then){
  if (!form.querySelector("[type=password]")) return;
  const inp = form.querySelector("[type=password]"), btn = form.querySelector(".ai-key-row button"), err = form.querySelector(".ai-key-err"); if (!inp.value.trim()){ inp.focus(); return; }
  btn.disabled = true; btn.textContent = "Checking…"; err.hidden = true;
  try { await orConnect(inp.value); inp.value = ""; then(); }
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
