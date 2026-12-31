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
const driveUsable = () => driveConfigured() && location.protocol === "https:";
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
    likely: () => { try { return driveUsable() && +localStorage.getItem(SIGN_UNTIL) > Date.now() + 60e3; } catch { return false; } },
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
/* At the start: go on with the sign-in from before, when it is still good. The decks always come fresh from Drive. */
async function resumeSignIn(){
  if (!driveUsable()) return; const k = await keptSign.load(); DS.resuming = false;
  if (k && k.user && !DS.token){
    if (k.token && k.exp > Date.now() + 60e3){ DS.token = k.token; DS.exp = k.exp; signedInAs(k.user); setDrive("ok"); if (DS.file){ DS.rev = null; await driveSync(false); } return; }
    DS.hint = k.user; if (k.token){ DS.user = k.user; keptSign.save(); DS.user = null; }          // ran out: forget it
  }
  renderDrive();
}
/* The sign-in is no good any more. */
function lostToken(){ DS.token = null; if (DS.user){ DS.hint = DS.user; keptSign.save(); } }
let tokenClient = null, tokWait = null, pickerP = null;
function initGoogle(){
  if (!driveUsable()) return;
  loadScript("https://accounts.google.com/gsi/client").then(() => {
    tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: GDRIVE.clientId, scope: "https://www.googleapis.com/auth/drive.file",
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
/* Google's sign-in lasts one hour. In its last 10 minutes, the next tap or key press renews it (a quick pop-up that closes
   by itself; it has to come from a tap or the browser blocks it), so saving never stops while you work. */
let renewing = false;
function renewSoon(){
  if (!tokenClient || !DS.token || renewing || tokWait || Date.now() < DS.exp - 600e3) return;
  renewing = true;
  requestToken().then(() => { renderDrive(); if (pendingChanges()) driveSync(true); }).catch(() => {}).finally(() => { renewing = false; });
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
