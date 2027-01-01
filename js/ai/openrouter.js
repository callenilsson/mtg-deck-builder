"use strict";
/* OpenRouter: one account for the AIs of OpenAI, Google and many others, the only way the app reaches an AI. You log in on its own page and allow the app;
   the key it hands over is only in memory, sent to nobody but OpenRouter, gone when the app closes or you sign out. */
const OR_URL = "https://openrouter.ai/", OR_API = OR_URL + "api/v1/";
/* The picture makers shown first; one that's gone from OpenRouter's list isn't shown, and new ones stand under "More" by themselves. */
const OR_PICS = [["openai/gpt-image-2.5-sunburst", "GPT Image 2.5"], ["openai/gpt-image-2.6-sunburst", "GPT Image 2.6"], ["google/gemini-nano-banana-3", "Nano Banana 3"], ["bytedance-seed/seedream-5-5", "Seedream 5.5"], ["black-forest-labs/flux-3-1-image", "FLUX 3.1"]];
const OR_CHAT = ["google/gemini-4-hydrogen", "google/gemini-3.8-flash", "google/gemini-3.7-flash"];
/* The models that can start from a picture, as OpenRouter lists them: {id, name, can: {parameter: what it takes}}. */
let orList = [];
const orVals = p => Array.isArray(p) ? p : (p && (p.values || p.enum || p.allowed_values || p.options)) || null;
/* Does this model take this setting? Not known = only what is sure to work. */
function orCan(id, what, val){ const m = orList.find(m => m.id === id); if (!m) return what === "aspect_ratio" || (what === "resolution" && /^google\//.test(id)) || (what === "quality" && /^openai\//.test(id)); const p = m.can && m.can[what]; if (!p) return false; const l = orVals(p); return !l || !val || l.includes(val); }
/* How many pictures it can look at at once. */
const orMax = id => { const p = ((orList.find(m => m.id === id) || {}).can || {}).input_references; return p && +p.max > 0 ? +p.max : 99; };
const orName = id => (OR_PICS.find(m => m[0] === id) || [])[1] || String((orList.find(m => m.id === id) || {}).name || id.split("/").pop()).replace(/^[^:]{2,30}: /, "");
function orProblem(status, body, pic, wait){
  const e = (body && body.error) || {}, m = String(e.message || ""), more = m + JSON.stringify(e.metadata || "");
  if (status === 401) return aiErr("OpenRouter doesn’t know this key (any more). Connect again.", {key: true, stop: true});
  if (status === 402) return aiErr("There’s not enough credit left at OpenRouter. Fill it up there, then try again.", {stop: true});
  if (status === 429) return aiErr("OpenRouter says it’s going a bit too fast. Wait a little and try again.", {slow: Math.min(60, +wait || 0) * 1000 || 8000});
  if (pic && /moderat|safety|policy|flagged|content filter/i.test(more)) return aiErr(AI_NO, {no: true});
  if (status === 403) return aiErr(`OpenRouter doesn’t allow this.${m ? ` It says: “${m.slice(0, 140)}”` : ""}`, {status});
  if (status === 408 || status >= 500) return aiErr(pic ? "The picture didn’t work out this time (a failed one costs nothing). Try again, or pick another AI." : "The AI is very busy right now. Try again in a moment.", {again: true});
  return aiErr(`That didn’t work.${m ? ` OpenRouter says: “${m.slice(0, 160)}”` : ""}`, {status});
}
async function orFetch(path, {key = AI.key, body, signal, pic, tries = 2} = {}){
  for (let n = 0; ; n++){
    let r; try { r = await fetch(OR_API + path, {method: body ? "POST" : "GET", headers: {...(key ? {Authorization: "Bearer " + key} : {}), ...(body ? {"Content-Type": "application/json"} : {})}, body: body && JSON.stringify(body), signal}); }
    catch (e){ if (e.name === "AbortError") throw e; throw aiErr("The connection to OpenRouter was cut. Check your internet and try again."); }
    if (r.ok) return r;
    let j = null; try { j = await r.json(); } catch {}
    const e = orProblem(r.status, j, pic, r.headers.get("retry-after")); if (!e.again || n >= tries) throw e;
    await sleep(1200 * 2 ** n); if (signal && signal.aborted) throw new DOMException("Stopped", "AbortError");
  }
}

/* ---------- logging in ----------
   The app opens OpenRouter's page with a riddle only it can answer; the page comes back with a code that is worth nothing without the answer. */
const OR_GO = "mtg-ai-go", b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
let orLeave = url => location.assign(url);          // (a test puts its own in here)
let orBack = null, orFailed = false;
/* The login opens in a small window of its own (like Google's), so the app stays just as it was behind it; login.html hands the code back. Where that can't be (the window was blocked,
   or you chose it), this page itself goes there and comes back: then `back` says where you were: {kind: "art" | "chat", deck, id, text}, only for this tab and only until you're back. */
let orOpen = url => window.open(url, "mtg-ai-login", `popup,width=520,height=760,left=${Math.max(0, Math.round(screenX + (outerWidth - 520) / 2))},top=${Math.max(0, Math.round(screenY + (outerHeight - 760) / 2))}`);          // (a test puts its own in here)
let orNext = null, orWait = null;          // the next riddle, ready before you press (a window may only open right then); and the one a login is open for
async function orRiddle(){ const v = b64u(crypto.getRandomValues(new Uint8Array(48))), st = b64u(crypto.getRandomValues(new Uint8Array(12))); return {v, st, ch: b64u(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v)))}; }
const orReady = () => { if (!orNext) orRiddle().then(r => { orNext = orNext || r; }).catch(() => {}); };
const orAddress = (r, page) => `${OR_URL}auth?${new URLSearchParams({callback_url: page, code_challenge: r.ch, code_challenge_method: "S256", state: r.st, key_label: "MTG Deck Builder"})}`;
const orKept = (r, back) => { sessionStorage.setItem(OR_GO, JSON.stringify({v: r.v, st: r.st, at: Date.now(), back})); };
/* In its own window. False = it couldn't open. Must run straight from the press. */
function orWindow(back){
  const r = orNext; if (!r) return false; orNext = null; try { sessionStorage.removeItem(OR_GO); } catch {}          // (a new window gets a copy of what is in there)
  let w = null; try { w = orOpen(orAddress(r, new URL("login.html", location.href).href.split("?")[0])); } catch {} if (!w){ orNext = r; return false; }
  orWait = {...r, at: Date.now()}; try { orKept(r, back); } catch {} orForms(); orReady(); return true;          // (kept too: some phones close the app behind it, or open login.html in its place)
}
async function orLogin(back){
  const r = orNext || await orRiddle(); orNext = null; orWait = null;
  try { orKept(r, back); } catch { throw aiErr("This browser doesn’t let the app remember where you were. Paste a key instead."); }
  artLeave(); orLeave(orAddress(r, location.origin + location.pathname));
}
const orKey = async (code, v) => { const j = await (await orFetch("auth/keys", {key: "", body: {code, code_verifier: v, code_challenge_method: "S256"}, tries: 1})).json(); if (!j.key) throw aiErr("OpenRouter gave no key. Try again."); await orConnect(j.key, true); };
const orSorry = e => e.status === 403 || /allow/.test(e.message) ? "The login at OpenRouter took too long. Press Connect again." : e.message;
/* login.html has the code: the app goes on where it is, as if nothing happened. */
const orCh = (() => { try { const c = new BroadcastChannel("mtg-ai-login"); c.onmessage = e => orGot(e.data, m => c.postMessage(m)); return c; } catch { return null; } })();
addEventListener("message", e => { if (e.origin === location.origin && e.source) orGot(e.data, m => e.source.postMessage(m, location.origin)); });
async function orGot(d, answer){
  const g = orWait; if (!d || !d.mtgLogin || !g || (d.state && d.state !== g.st)) return; answer({mtgGot: 1}); orWait = null; try { sessionStorage.removeItem(OR_GO); } catch {} aiKeep.del([VIEW_KEEP]);
  if (d.code) try { await orKey(d.code, g.v); toast("Connected to OpenRouter"); } catch (e){ orFailed = true; toast(orSorry(e)); } orForms();
}
/* Every place that shows the login draws itself again. */
function orForms(){ if (V && AS){ asBox(); asUpdate(); if (AI.key && HOVER.matches && $("#asText")) $("#asText").focus({preventScroll: true}); } if (CH && !$("#chatScrim").hidden) chRender(); }
/* Back from OpenRouter? Runs as the page starts: the code leaves the address at once. */
function orReturn(){
  let go = null; try { go = JSON.parse(sessionStorage.getItem(OR_GO) || "null"); } catch {} if (!go) return;
  const q = new URLSearchParams(location.search), code = q.get("code"), st = q.get("state"); try { sessionStorage.removeItem(OR_GO); } catch {}
  if (code){ q.delete("code"); q.delete("state"); history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q : "") + location.hash); }
  if (Date.now() - go.at > 9e5) return; orBack = go.back || null;
  if (code && (!st || st === go.st)) orBack = {...orBack, key: orKey(code, go.v)};
  if (orBack && orBack.key) orBack.key.catch(() => {});
}
/* Once the decks are there: the same window again. Without a key (you pressed back, or it failed) too, so nothing you wrote is lost. */
async function orComeBack(){
  const b = orBack; if (!b) return; orBack = null; const d = S.decks[b.deck];
  if (b.key){ try { await b.key; } catch (e){ orFailed = true; toast(orSorry(e)); } }
  if (!d || d.deleted || !d.commander){ if (AI.key) toast("Connected to OpenRouter"); return; }
  if (S.active !== d.id){ S.active = d.id; save(false); render(); }
  if (b.kind === "chat"){ openAskAI(); if (b.text && $("#chText")) $("#chText").value = b.text; }
  else { await artLoad(); const s = ART.get(b.id), here = b.spot && (b.spot.kind === "item" ? findCard(b.spot.uid) : b.spot.kind === "token" ? (cur().tokens || []).some(k => k.uid === b.spot.uid) : b.spot.kind !== "partner" || cur().partner), spot = here ? b.spot : s && artSpot(s); if (!spot) return; openDetail(spot, null); await sleep(REDUCED.matches ? 60 : 420); if (!V) return; await viewBack(); if (V) openArt(); }
  if (AI.key) toast("Connected to OpenRouter");
}
/* The list of picture makers costs nothing and needs no key. A pasted key is tried first (that costs nothing either). */
async function orConnect(key, sure){
  key = String(key).trim(); if (!sure && !/^sk-or-[\x21-\x7e]{6,}$/.test(key)) throw aiErr("That doesn’t look like an OpenRouter key. It starts with sk-or-.", {key: true}); if (!sure) await orFetch("key", {key});
  AI.key = key; AI.text = OR_CHAT[0]; AI.left = null; orLeft(); orPick(UI.aiPic);
  orFetch("images/models", {key}).then(r => r.json()).then(j => {
    orList = (j.data || []).map(m => ({id: String(m.id), name: String(m.name || m.id), can: m.supported_parameters || {}})).filter(m => m.can.input_references && !/vector|-styles|remove-background|panorama|-edit$/.test(m.id));
    orPick(UI.aiPic); if (AS && V) asModels();
  }).catch(() => {});
}
function orPick(id){ const ids = orList.map(m => m.id), good = OR_PICS.map(m => m[0]).filter(m => !ids.length || ids.includes(m)); AI.image = id && (ids.length ? ids.includes(id) : /^[\w.-]+\/[\w.:-]+$/.test(id)) ? id : good[0] || ids[0] || OR_PICS[0][0]; }
/* The menu in the studio, all it takes is one tap: the good ones first, all others under them, with what a picture by it costs where that is known. */
function orOptions(kind, n){
  const ids = orList.map(m => m.id), top = OR_PICS.filter(m => !ids.length || ids.includes(m[0])).map(m => m[0]), rest = orList.filter(m => !top.includes(m.id)).sort((a, b) => orName(a.id).localeCompare(orName(b.id))); if (AI.image && !top.includes(AI.image) && !rest.some(m => m.id === AI.image)) top.push(AI.image);
  const o = id => { const c = aiPrice(kind, n, id); return `<button data-model="${esc(id)}" class="${id === AI.image ? "on" : ""}"><b>${esc(orName(id))}</b>${c ? `<small>~$${c.toFixed(2)}</small>` : ""}</button>`; }; return top.map(o).join("") + (rest.length ? `<p>More</p>${rest.map(m => o(m.id)).join("")}` : "");
}
/* What is left, from OpenRouter itself: when you connect, a moment after each cost, and when you ask. Not every key may see it (then AI.left stays null and the window shows what was used). */
let orLeftT = 0;
async function orLeft(){ const key = AI.key; if (!key) return; try { const d = (await (await orFetch("credits", {key, tries: 0})).json()).data || {}; if (AI.key !== key) return; const n = d.total_credits - d.total_usage; AI.left = Number.isFinite(n) ? n : null; } catch (e){ if (e.name !== "AbortError" && AI.key === key && e.status !== undefined) AI.left = null; } document.querySelectorAll(".ai-cost").forEach(e => aiCost(e)); }
const orLeftSoon = () => { clearTimeout(orLeftT); orLeftT = setTimeout(orLeft, 2500); };
const orSpend = c => { if (!(c > 0)) return; AI.spent += c; if (AI.left != null) AI.left = Math.max(0, AI.left - c); orLeftSoon(); document.querySelectorAll(".ai-cost").forEach(e => aiCost(e)); };

/* ---------- pictures ----------
   The pieces from artParts: the words become one text that says which picture is which, the pictures go along in that order. */
async function aiPicture(parts, ratio, size, signal, model){
  const id = model && model.includes("/") ? model : AI.image, pics = [], words = [];
  for (const p of parts) if (p.inlineData || p.link){ pics.push({type: "image_url", image_url: {url: p.link || `data:${p.inlineData.mimeType};base64,${p.inlineData.data}`}}); words.push(`(${p.tag ? p.tag[0].toUpperCase() + p.tag.slice(1) : "That"} is attached image ${pics.length}.)`); } else if (p.text) words.push(p.text);
  const base = {model: id, prompt: words.join("\n\n"), ...(pics.length ? {input_references: pics} : {})}, full = {...base};
  if (orCan(id, "aspect_ratio", ratio)) full.aspect_ratio = ratio; if (orCan(id, "resolution", size)) full.resolution = size; if (orCan(id, "quality", "high")) full.quality = "high";
  let r; try { r = await orFetch("images", {signal, pic: true, body: full}); }
  catch (e){ if (e.no) return {src: "", text: e.message}; if (e.status !== 400) throw e; r = await orFetch("images", {signal, pic: true, body: base}); }          // a setting this one doesn't take: the card crops the picture anyway
  const j = await r.json(), d = (j.data || [])[0] || {}, cost = +((j.usage || {}).cost) || 0; orSpend(cost); if (cost) orLearn(id, size, pics.length, cost);
  if (!d.b64_json) return {src: "", text: AI_NO}; const kind = d.media_type || (d.b64_json.startsWith("/9j/") ? "image/jpeg" : d.b64_json.startsWith("UklG") ? "image/webp" : "image/png");
  return {src: `data:${kind};base64,${d.b64_json}`, by: orName(id)};
}
/* What the next picture comes to, about: OpenRouter only says it afterwards. So the app remembers what the last one by this AI really cost, with how many pictures it was given (n),
   and learns what each extra picture adds (per). No typed-in prices anywhere, on purpose: they'd get old (the owner's wish). 0 = not known yet, then nothing is shown. */
function orLearn(id, size, n, c){
  const all = UI.aiCosts = UI.aiCosts || {}, key = id + "|" + size, was = all[key] && typeof all[key] === "object" ? all[key] : null; let per = was ? was.per : 0;
  if (was && was.n !== n) per = Math.max(0, (c - was.c) / (n - was.n)); all[key] = {n, c: +c.toFixed(5), per: +per.toFixed(5)}; saveUI();
}
function aiPrice(kind, n = 1, id = AI.image){ const k = (UI.aiCosts || {})[id + "|" + (kind === "frame" ? "1K" : "2K")]; return k && typeof k === "object" ? Math.max(k.c / 2, k.c + (n - k.n) * k.per) : 0; }

/* ---------- words ----------
   The conversations are kept as {role: "user" | "model", parts}, with text, inlineData, functionCall and functionResponse; here they are put in OpenRouter's form, and the answer back. */
function orMessages(system, contents){
  const out = [{role: "system", content: system}]; let open = [], n = 0;
  for (const c of contents){
    if (c.role === "model"){
      const text = c.parts.filter(p => p.text && !p.thought).map(p => p.text).join(""), calls = c.parts.filter(p => p.functionCall).map(p => ({id: p.functionCall.id || `call_${++n}`, type: "function", function: {name: p.functionCall.name, arguments: JSON.stringify(p.functionCall.args || {})}})), why = (c.parts.find(p => p.orWhy) || {}).orWhy;
      out.push({role: "assistant", content: text || (calls.length ? null : "…"), ...(calls.length ? {tool_calls: calls} : {}), ...(why ? {reasoning_details: why} : {})}); open = [...calls];
    } else {
      const said = []; for (const p of c.parts){
        if (p.functionResponse){ const f = p.functionResponse, i = open.findIndex(k => f.id ? k.id === f.id : k.function.name === f.name); if (i >= 0) out.push({role: "tool", tool_call_id: open.splice(i, 1)[0].id, content: JSON.stringify(f.response || {})}); }
        else if (p.link) said.push({type: "image_url", image_url: {url: p.link}}); else if (p.inlineData) said.push({type: "image_url", image_url: {url: `data:${p.inlineData.mimeType};base64,${p.inlineData.data}`}}); else if (p.text) said.push({type: "text", text: p.text});
      }
      open.splice(0).forEach(k => out.push({role: "tool", tool_call_id: k.id, content: "{}"})); if (said.length) out.push({role: "user", content: said});
    }
  }
  return out;
}
/* All the ones we know are gone (years from now): the newest Gemini on OpenRouter's list that can use tools, so nobody has to update the app. */
async function orNewest(){
  const l = ((await (await orFetch("models")).json()).data || []).filter(m => /^google\/gemini/.test(m.id) && !/image|banana|lite|audio|live|tts|:/.test(m.id) && (m.supported_parameters || []).includes("tools")).sort((a, b) => (b.created || 0) - (a.created || 0)); return l.length ? l[0].id : "";
}
async function aiWords({system, contents, tools, signal, onText}){
  const ask = model => orFetch("chat/completions", {signal, body: {model, stream: true, usage: {include: true}, messages: orMessages(system, contents), ...(tools ? {tools: tools.map(f => ({type: "function", function: f}))} : {})}});
  let r; for (;;) try { r = await ask(AI.text); break; } catch (e){ const at = OR_CHAT.indexOf(AI.text), next = at < 0 ? "" : OR_CHAT[at + 1] || await orNewest(); if (e.status !== 404 || !next || next === AI.text) throw e; AI.text = next; }
  const rd = r.body.getReader(), dec = new TextDecoder(), calls = [], why = []; let buf = "", text = "", end = "";
  const line = l => {
    if (!l.startsWith("data:")) return; const t = l.slice(5).trim(); if (!t || t === "[DONE]") return; const j = JSON.parse(t); if (j.usage) orSpend(+j.usage.cost); if (j.error) throw orProblem(+j.error.code || 500, j);
    const c = (j.choices || [])[0]; if (!c) return; const d = c.delta || {}; end = c.finish_reason || end;
    if (d.content){ text += d.content; onText && onText(text); } if (d.reasoning_details) why.push(...d.reasoning_details);
    for (const k of d.tool_calls || []){ const at = calls[k.index || 0] = calls[k.index || 0] || {id: "", name: "", args: ""}; if (k.id) at.id = k.id; if (k.function){ if (k.function.name) at.name = k.function.name; at.args += k.function.arguments || ""; } }
  };
  try { for (;;){ const {done, value} = await rd.read(); buf += dec.decode(value || new Uint8Array(), {stream: !done}); const ls = buf.split(/\r?\n/); buf = done ? "" : ls.pop(); ls.forEach(l => line(l)); if (done) break; } }
  catch (e){ if (e.name === "AbortError" || e.status || e.again || e.key || e.stop || e.slow || e.no) throw e; throw aiErr(e instanceof SyntaxError || e instanceof TypeError ? "The connection to OpenRouter was cut. Try again." : e.message); }
  const got = calls.filter(k => k && k.name).map((k, i) => { let args = {}; try { args = JSON.parse(k.args || "{}"); } catch {} return {id: k.id || `call_${uid()}_${i}`, name: k.name, args}; });
  const parts = [...(why.length ? [{orWhy: why}] : []), ...(text ? [{text}] : []), ...got.map(functionCall => ({functionCall}))];
  if (!text && !got.length) throw aiErr(end === "content_filter" ? "The AI didn’t want to answer that. Try asking in another way." : "The AI sent an empty answer. Try again.");
  return {parts, text, calls: got};
}

document.addEventListener("click", async e => {
  const b = e.target.closest("[data-orgo]"); if (!b) return; const form = b.closest("form"), err = form.querySelector(".ai-key-err"), art = b.closest("#dvAI");
  err.hidden = true; const s = AS, c = CH, back = art && s ? {kind: "art", deck: s.deck, id: s.id, spot: viewSpot()} : {kind: "chat", deck: c ? c.deck : (cur() || {}).id};
  if (b.dataset.orgo !== "here" && orWindow(back)){ if (art && V){ artSaveNow(s); viewKeep(); } return; }
  b.disabled = true;
  if (art && V && !await viewKeep() && V && V.dirty){ err.textContent = "This browser can’t set your change aside while you log in. Save it first."; err.hidden = false; b.disabled = false; return; }
  try { if (art && s) artSaveNow(s); await orLogin(back); } catch (x){ err.textContent = x.message; err.hidden = false; } setTimeout(() => { b.disabled = false; }, 3000);
});
