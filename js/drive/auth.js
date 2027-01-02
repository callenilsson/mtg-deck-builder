"use strict";
/* Google Drive: configuration, sign-in token, file picker, authorized requests. */
/* ---------------- Google Drive: one shared library file ----------------
   The library is a single JSON file ("MTG Deck Builder.json") in the owner's Drive holding every deck and custom image.
   Access is managed only with Drive's Share button, by its owner: whoever is Editor of the file (or of the folder it's in) gets in, nobody else, and nobody
   can use the app with a library of their own.
   Scope drive.file: the app can only touch files it created or that the person picked in the Google file chooser. */
// Public identifiers of the "MTG Deck Builder" Google Cloud project. Safe to publish: the key only works from this site and only for the file chooser.
const GDRIVE = {clientId: "855504134871-ig774jo5lhcedqt2ng4dfqjobmekagcu.apps.googleusercontent.com", apiKey: "AIzaSyBWAuF1yXIKPSONF6YZKedZU3qhNp7Esks", appId: "855504134871"};
/* The one library this app works with: the id of the owner's file in Google Drive (not a secret: without being shared the file, it opens nothing).
   Empty = any library someone shared, as before it was set. */
const LIBRARY = {id: "1VUWWY_9cyWOqKl1sf9dq1sImcVVNad89"};
const DKEY = "command-zone-drive";
const DS = {me: null, members: {}, perms: null, remote: null, token: null, exp: 0, user: null, file: null, canEdit: false, rev: null, status: "off", msg: "", last: 0, busy: false, again: false, pushT: 0, warnedView: false, link: ""};
try { DS.file = JSON.parse(localStorage.getItem(DKEY) || "null"); } catch {}
if (LIBRARY.id && (!DS.file || DS.file.id !== LIBRARY.id)) DS.file = {id: LIBRARY.id, name: "MTG Deck Builder.json"};
if (DS.file && /^command zone/i.test(DS.file.name || "")) DS.file.name = "MTG Deck Builder.json";
const driveConfigured = () => !!(GDRIVE.clientId && GDRIVE.apiKey && GDRIVE.appId);
function driveUsable(){ return driveConfigured() && location.protocol === "https:"; }
function saveDriveFile(){ try { DS.file ? localStorage.setItem(DKEY, JSON.stringify(DS.file)) : localStorage.removeItem(DKEY); } catch {} }
/* Staying signed in when the phone closes the app: Google's sign-in (good for one hour at most, and only for this app's own library file)
   is kept on this device, encrypted with a key this browser made and never gives out. Removed when it runs out, when Google refuses it, and at
   sign-out. After that only who you are stays (so signing in again is one tap), until you sign out. */
const SIGN_UNTIL = "mtg-signed-in-until";
const keptSign = (() => {
  let p; const open = () => p || (p = new Promise((res, rej) => { const q = indexedDB.open("mtg-signin", 1); q.onupgradeneeded = () => q.result.createObjectStore("s"); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }));
  const run = (mode, fn) => open().then(db => new Promise((res, rej) => { const t = db.transaction("s", mode), q = fn(t.objectStore("s")); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }));
  const until = t => { try { t ? localStorage.setItem(SIGN_UNTIL, String(t)) : localStorage.removeItem(SIGN_UNTIL); } catch {} };
  let last = Promise.resolve(); const next = fn => (last = last.then(fn).catch(() => {}));        // one after the other
  return {
    save(){ const u = DS.user, data = {token: DS.token || "", exp: DS.token ? DS.exp : 0, user: u && {displayName: u.displayName, emailAddress: u.emailAddress, permissionId: u.permissionId, photoLink: u.photoLink}};
      if (!driveUsable() || !u) return last; until(data.token ? data.exp : 0);
      return next(async () => {
        let key = await run("readonly", s => s.get("key")); if (!key){ key = await crypto.subtle.generateKey({name: "AES-GCM", length: 256}, false, ["encrypt", "decrypt"]); await run("readwrite", s => s.put(key, "key")); }
        const iv = crypto.getRandomValues(new Uint8Array(12)), box = await crypto.subtle.encrypt({name: "AES-GCM", iv}, key, new TextEncoder().encode(JSON.stringify(data))); await run("readwrite", s => s.put({iv, box}, "box"));
      }); },
    async load(){ try { const key = await run("readonly", s => s.get("key")), b = await run("readonly", s => s.get("box")); return key && b ? JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name: "AES-GCM", iv: b.iv}, key, b.box))) : null; } catch { return null; } },
    drop(){ until(0); return next(() => run("readwrite", s => s.clear())); }
  };
})();
/* ---------- staying signed in without doing anything (the owner's wish) ----------
   Google's sign-in lasts one hour, and without a server of its own an app can't get a longer one. So the app asks Google for a new one by itself, 12 minutes before it runs out, when you come back, and at the start:
   1. silently, in a hidden frame (prompt=none: Google answers at once, you see nothing). It needs google.html as an "Authorized redirect URI" of the client in Google Cloud, and a browser that lets Google recognize you in a frame (Chrome does);
   2. at the start, where that isn't allowed (Safari): this page goes to Google and straight back. Only after the frame has shown that Google knows the address, or you would end on an error page;
   3. else with your next tap anywhere (renewSoon: a small window that closes by itself). Never after signing out yourself. */
const SIGN_SCOPE = "https://www.googleapis.com/auth/drive.file", SILENT_NO = "mtg-silent-no", SIGN_TRIP = "mtg-sign-trip", RENEW_AT = 720e3;
const signMail = () => (DS.user || DS.hint || {}).emailAddress || "";
function signAddress(state){ return "https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({client_id: GDRIVE.clientId, redirect_uri: new URL("google.html", location.origin + location.pathname).href, response_type: "token", scope: SIGN_SCOPE, prompt: "none", login_hint: signMail(), state}); }
let silentP = null, silentNo = 0, silentWhy = "";
try { silentNo = +localStorage.getItem(SILENT_NO) || 0; } catch {}
const canSilent = () => driveUsable() && !!signMail() && navigator.onLine && Date.now() > silentNo;
/* → {token, secs} or null. Not possible here: not asked again for three hours (Google doesn't know the address yet) or half an hour (it wants to see you). */
function silentSign(){
  return silentP || (silentP = new Promise(res => {
    const f = document.createElement("iframe"), state = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, "0")).join(""); let t = setTimeout(() => end(null, "nothing"), 7000);
    const end = (r, why) => { clearTimeout(t); removeEventListener("message", heard); f.remove(); silentP = null; silentWhy = why || ""; if (!r){ silentNo = Date.now() + (why === "nothing" ? 180 : 30) * 60e3; try { localStorage.setItem(SILENT_NO, String(silentNo)); } catch {} } res(r); };
    const heard = e => { const m = e.data; if (e.origin !== location.origin || e.source !== f.contentWindow || !m || !m.mtgGoogle || m.state !== state) return; m.token ? end({token: m.token, secs: +m.secs || 3600}) : end(null, m.error || "no"); };
    addEventListener("message", heard); f.onload = () => { clearTimeout(t); t = setTimeout(() => end(null, "nothing"), 1500); };          // (an error page of Google's: loaded, but nobody answers)
    f.hidden = true; f.title = "Google sign-in"; f.setAttribute("aria-hidden", "true"); f.src = signAddress(state); document.body.appendChild(f);
  }));
}
/* A new sign-in is here: only good when it is the same person. Then everything that waited goes up. */
async function signOn(token, secs){
  const was = {token: DS.token, exp: DS.exp}, who = DS.user || DS.hint; DS.token = token; DS.exp = Date.now() + secs * 1000;
  if (!was.token || !DS.user){
    let u = null; try { u = (await driveJson("/drive/v3/about?fields=user(displayName,emailAddress,permissionId,photoLink)")).user; } catch {}
    if (!u || (who && who.permissionId && u.permissionId !== who.permissionId)){ if (DS.token === token) Object.assign(DS, was); return false; }
    const fresh = !DS.user; if (fresh) signedInAs(u); else DS.user = u; keptSign.save(); DS.resuming = false; setDrive("ok"); if (DS.file){ if (fresh) DS.rev = null; await driveSync(pendingChanges()); } return true;
  }
  keptSign.save(); renderDrive(); if (pendingChanges()) driveSync(true); return true;
}
async function signAgain(){ if (!canSilent() || tokWait) return false; const r = await silentSign(); return !!r && !!signMail() && signOn(r.token, r.secs); }
/* To Google and back with the whole page, at most once in ten minutes. An app on an iPhone's Home Screen would open another window for it. */
function signTrip(){
  let last = 0; try { last = +(sessionStorage.getItem(SIGN_TRIP) || "").split("|")[1] || 0; } catch { return false; }
  if (!driveUsable() || !signMail() || silentWhy === "nothing" || !silentWhy || Date.now() - last < 600e3 || navigator.standalone) return false;
  const state = crypto.randomUUID(); sessionStorage.setItem(SIGN_TRIP, state + "|" + Date.now()); location.replace(signAddress(state)); return true;
}
/* Back from there: what Google said stands in the address for a moment; it is taken out first of all. */
const signBack = (() => { const h = location.hash; if (!h.startsWith("#mtg-sign&")) return null; history.replaceState(history.state, "", location.pathname + location.search); const q = new URLSearchParams(h.slice(10)); let s = ""; try { s = (sessionStorage.getItem(SIGN_TRIP) || "").split("|")[0]; } catch {} return s && q.get("state") === s && q.get("access_token") ? {token: q.get("access_token"), secs: +q.get("expires_in") || 3600} : null; })();
/* At the start: go on with the sign-in from before, when it is still good, else ask for a new one. The decks always come fresh from Drive. */
async function resumeSignIn(){
  if (!driveUsable()) return; const k = await keptSign.load(), done = () => { DS.resuming = false; renderDrive(); };
  if (k && k.user && !DS.token){
    if (k.token && k.exp > Date.now() + 60e3){ DS.resuming = false; DS.token = k.token; DS.exp = k.exp; signedInAs(k.user); setDrive("ok"); if (DS.file){ DS.rev = null; await driveSync(false); } renewCheck(); return; }
    DS.hint = k.user; if (k.token){ DS.user = k.user; keptSign.save(); DS.user = null; }          // ran out: forget it
    if (signBack && await signOn(signBack.token, signBack.secs)) return;
    if (canSilent()){ DS.resuming = true; renderDrive(); if (await signAgain()) return; if (!DS.token && signTrip()) return; }
  }
  done();
}
/* Every minute, and when you come back to the app: in good time before it runs out, or as soon as it has. */
function renewCheck(){ if (DS.resuming || document.visibilityState !== "visible" || !signMail() || (DS.token && Date.now() < DS.exp - RENEW_AT)) return; signAgain(); }
/* The sign-in is no good any more. */
function lostToken(){ DS.token = null; if (DS.user){ DS.hint = DS.user; keptSign.save(); setTimeout(() => dispatchEvent(new Event("signlost"))); } }          // (panel.js: then a new one is asked for)
let tokenClient = null, tokWait = null, pickerP = null;
function initGoogle(){
  if (!driveUsable()) return;
  loadScript("https://accounts.google.com/gsi/client").then(() => {
    tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: GDRIVE.clientId, scope: SIGN_SCOPE,
      callback: r => { const w = tokWait; tokWait = null; if (r.error){ w && w.rej(new Error(r.error)); return; } if (DS.user) setTimeout(picsSync, 1500); DS.token = r.access_token; DS.exp = Date.now() + (+r.expires_in || 3600) * 1000; keptSign.save(); w && w.res(DS.token); },
      error_callback: e => { const w = tokWait; tokWait = null; w && w.rej(new Error(e && e.type === "popup_closed" ? "Sign-in was closed." : "Couldn’t open Google sign-in. Allow pop-ups for this site.")); }
    });
    renderDrive();
  }).catch(() => { DS.status = "error"; DS.msg = "Couldn’t load Google sign-in."; renderDrive(); });
}
// must run straight from a click, or the browser blocks the sign-in pop-up
function requestToken(){
  return new Promise((res, rej) => {
    if (!tokenClient){ rej(new Error("Google sign-in is still loading. Try again in a second.")); return; }
    tokWait = {res, rej}; tokenClient.requestAccessToken({prompt: "", ...((DS.user || DS.hint || {}).emailAddress ? {login_hint: (DS.user || DS.hint).emailAddress} : {})});
  });
}
/* Changes this page has that the library doesn't have yet. */
const pendingChanges = () => !!(DS.loaded && DS.known && aheadNow());
/* Where it can't be renewed silently: in its last 10 minutes, or after it ran out, the next tap or key press does it (a quick pop-up that closes by itself; it has to come from a tap or the browser blocks it),
   so saving never stops while you work and nobody has to look for a button. Closed or blocked: not again for ten minutes (the button stays). */
let renewing = false, renewNo = 0;
function renewSoon(){
  if (!tokenClient || renewing || tokWait || silentP || DS.resuming || !signMail() || !navigator.onLine || Date.now() < renewNo || (DS.token && Date.now() < DS.exp - 600e3)) return;
  renewing = true; const had = !!DS.token;
  requestToken().then(t => had ? (renderDrive(), pendingChanges() && driveSync(true)) : (DS.token = null, signOn(t, (DS.exp - Date.now()) / 1000))).catch(() => { renewNo = Date.now() + 600e3; }).finally(() => { renewing = false; });
}

function loadPicker(){ return pickerP || (pickerP = loadScript("https://apis.google.com/js/api.js").then(() => new Promise(r => gapi.load("picker", r)))); }
async function dfetch(path, opts = {}){
  if (!DS.token || Date.now() > DS.exp - 30e3){ lostToken(); setDrive("reconnect"); throw new Error("reconnect"); }
  const r = await fetch("https://www.googleapis.com" + path, {...opts, headers: {...(opts.headers || {}), Authorization: "Bearer " + DS.token}});
  if (r.status === 401){ lostToken(); setDrive("reconnect"); throw new Error("reconnect"); }
  if (!r.ok){
    let m = "Google Drive answered " + r.status, reason = "";
    try { const j = (await r.json()).error; m = j.message || m; reason = (j.errors && j.errors[0] && j.errors[0].reason) || ""; } catch {}
    const err = new Error(m); err.status = r.status; err.reason = reason; throw err;
  }
  return r;
}
const DFILES = "/drive/v3/files", jsonHead = {"Content-Type": "application/json"}, driveJson = async (path, opts) => (await dfetch(path, opts)).json();
