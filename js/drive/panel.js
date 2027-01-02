"use strict";
/* Google Drive: connect, open the library, sign out, and the one Google Drive window (sync status, details, actions)
   opened from any cloud (commander panel, rail, bar at the bottom) or the status under your name in the Decks window. */
function setDrive(status, msg){ DS.status = status; DS.msg = msg || ""; renderDrive(); }
function signedInAs(user){
  DS.user = user;
  if (DS.user && DS.user.permissionId){
    DS.me = {id: DS.user.permissionId, name: DS.user.displayName, photo: DS.user.photoLink || ""};
    LAST_ME = DS.me; try { if (CLOUD()) localStorage.removeItem("command-zone-me"); else localStorage.setItem("command-zone-me", JSON.stringify(DS.me)); } catch {}
  }
  render(); setTimeout(picsSync, 2500);
}
async function driveConnect(){
  const p = requestToken();                          // opened straight from the click
  try {
    await p;
    const j = await (await dfetch("/drive/v3/about?fields=user(displayName,emailAddress,permissionId,photoLink)")).json();
    signedInAs(j.user || null); keptSign.save();
    setDrive("ok");
    DS.deny = ""; if (LIBRARY.id){ if (!DS.file || DS.file.id !== LIBRARY.id) useLibraryFile({id: LIBRARY.id, name: LIB_NAME}); }
    else if (!DS.file){ const f = await findLibrary(); if (f) useLibraryFile(f); }
    if (DS.file){ DS.rev = null; await driveSync(false); if (DS.status === "ok") toast(`Synced with ${DS.file.name}`); }
    if (!DS.file || DS.deny === "none") driveOpen();          // the first time: Google wants everybody to confirm the file once, so its window comes by itself
  } catch (e){ if (e.message !== "reconnect") toast(e.message); renderDrive(); }
}
// A library this person already opened (on any device) or created stays reachable for their Google account,
// so a new computer finds it without the Google file chooser (which some browsers block).
async function findLibrary(){
  try {
    const q = encodeURIComponent("mimeType='application/json' and trashed=false");
    const j = await (await dfetch(`/drive/v3/files?q=${q}&orderBy=modifiedTime desc&pageSize=20&fields=files(id,name)`)).json();
    const fs = j.files || [];
    return fs.find(f => f.name === LIB_NAME) || fs.find(f => /deck/i.test(f.name)) || null;
  } catch { return null; }
}
function useLibraryFile(f){ DS.art = {}; DS.artKnown = {}; DS.pics = {}; DS.pins = []; DS.bak = ""; DS.file = {id: f.id, name: f.name}; DS.rev = null; DS.known = null; DS.remote = null; DS.members = {}; DS.perms = null; DS.permsAt = 0; saveDriveFile(); }
async function driveOpen(){
  if (!DS.token) return;
  if (!DS.file && !LIBRARY.id){ const f = await findLibrary(); if (f){ useLibraryFile(f); await driveSync(false); if (DS.status === "ok") toast(`Connected to ${DS.file.name}${DS.canEdit ? "" : " (view only)"}`); return; } }
  try {
    await loadPicker();
    const shared = new google.picker.DocsView(google.picker.ViewId.DOCS).setMimeTypes("application/json").setOwnedByMe(false);
    const own = new google.picker.DocsView(google.picker.ViewId.DOCS).setMimeTypes("application/json").setOwnedByMe(true);
    const only = LIBRARY.id && new google.picker.DocsView(google.picker.ViewId.DOCS).setFileIds(LIBRARY.id), pb = new google.picker.PickerBuilder(); if (only) pb.addView(only);
    // signed in to several Google accounts: the chooser must use the account that signed in here, or it says "The API developer key is invalid"
    if (DS.user && DS.user.emailAddress) pb.setAuthUser(DS.user.emailAddress);
    const picker = pb
      .addView(shared).addView(own)          // (with the one library set, the first list holds just that file)
      .setOAuthToken(DS.token).setDeveloperKey(GDRIVE.apiKey).setAppId(GDRIVE.appId).setOrigin(location.protocol + "//" + location.host)
      .setTitle("Tap “MTG Deck Builder”, then Select (only this once)")
      .setCallback(async d => {
        if (d.action !== google.picker.Action.PICKED || !d.docs || !d.docs[0]) return;
        if (LIBRARY.id && d.docs[0].id !== LIBRARY.id){ toast("That’s another file. This app only works with the deck library that was shared with you"); return; }
        DS.deny = ""; useLibraryFile(d.docs[0]);
        await driveSync(false);
        if (DS.status === "ok") toast(`Connected to ${DS.file.name}${DS.canEdit ? "" : " (view only)"}`);
      }).build();
    picker.setVisible(true);
  } catch (e){ toast("Couldn’t open the Google file chooser. " + (e.message || "")); }
}
async function driveSignOut(now){
  // custom art that isn't in Drive yet would be gone: first that
  if (now !== true && DS.token && artUnsaved()){ toast("Saving your pictures first…"); picsSync(); for (let i = 0; i < 80 && artUnsaved(); i++) await sleep(500); const n = artUnsaved(); if (n){ confirmTwice([{title: `${n} picture${n > 1 ? "s aren’t" : " isn’t"} saved yet`, text: "Google Drive isn’t answering. If you sign out now, they are gone for good.", yes: "Sign out anyway"}], () => driveSignOut(true)); return; } }
  // (the permission at Google stays, or everybody would have to pick the deck file again after signing out; this device forgets everything)
  DS.token = null; DS.user = null; DS.hint = null; DS.art = {}; DS.artKnown = {}; keptSign.drop(); try { sessionStorage.removeItem(SIGN_TRIP); } catch {} plGameForget(); aiForget();
  if (CLOUD()){ S.decks = {}; DS.loaded = false; DS.known = null; DS.rev = null; DS.remote = null; closeAllViews(); } addKeep();
  setDrive("off"); render(); toast("Signed out");
}
function driveForget(){
  confirmTwice([{title: "Stop syncing this library?", text: "Your decks stay in the Drive file. You can open the library again anytime.", yes: "Stop syncing", safe: true}], () => { DS.file = null; DS.rev = null; DS.known = null; saveDriveFile(); if (CLOUD()){ S.decks = {}; DS.loaded = false; closeAllViews(); } setDrive(DS.token ? "ok" : "off"); render(); });
}
/* No way in: the library isn't shared with this account (deny "none"), or only to look at ("view"). Nothing of it stays on the screen; changes that were
   still waiting are kept safe as always and go up when the owner lets them in again. It is checked again every few seconds, so access opens the app by itself. */
function noEntry(why){
  DS.deny = why; if (!DS.loaded) return;
  writeOutboxNow(); S.decks = {}; DS.loaded = false; DS.known = null; DS.remote = null; DS.rev = null; closeAllViews(); ["#chatScrim", "#picsScrim", "#statsScrim"].forEach(s => { $(s).hidden = true; }); AS = CH = null; if (PL) $("#play").hidden = true; render();
}
function closeAllViews(){ ["#addScrim", "#pdfScrim", "#confirmScrim", "#decksScrim"].forEach(s => { if (!$(s).hidden) $(s).hidden = true; }); if (V) closeDetail(true, {anim: false}); }
function agoText(t){ const s = Math.round((Date.now() - t) / 1000); return s < 10 ? "just now" : s < 60 ? `${s}s ago` : s < 3600 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} h ago`; }
/* The note at the cloud (the owner's wish: small, in the corner, at the icon it is about): only when the app needs you. Signed out and it couldn't be renewed by itself (silently, nor with your last tap), a problem that won't fix itself,
   view only, nothing could be kept, or changes that have been waiting for more than 2 minutes. Gone by itself once that is over; × puts it away until the next time (the cloud stays gold).
   It lies under every window and under the Play table, so it never covers what you are doing; only "can't be kept" is above everything. */
function syncNote(){
  const s = syncState(), now = Date.now(); if (s.k === "wait" || s.k === "bad"){ if (!DS.waitSince) DS.waitSince = now; } else DS.waitSince = 0;
  const mins = DS.waitSince ? Math.floor((now - DS.waitSince) / 60000) : 0; if (DS.token || !DS.loaded) DS.outAt = 0; else if (!DS.outAt) DS.outAt = now;
  if (s.k === "bad") return {id: "bad" + s.t, bad: true, t: s.t, p: s.why || "Your changes couldn’t be kept on this device. Don’t close this page.", btn: DS.token ? "Try again" : "Sign in", act: DS.token ? "sync" : "signin"};
  if (s.k !== "wait") return null;
  if (!DS.token && navigator.onLine){
    if (silentP || tokWait || DS.resuming || canSilent() || !(s.waiting || now < renewNo || now - DS.outAt > 20e3)) return null;          // (first what works by itself)
    return {id: "out", t: "You’re signed out", p: s.waiting ? "Your changes are safe on this device. They upload when you sign in." : "Sign in to save changes and see the latest decks.", btn: "Sign in", act: "signin"};
  }
  return mins >= 2 && s.waiting ? {id: "slow", t: `Not in Google Drive for ${mins} min`, p: `${navigator.onLine ? "Google Drive isn’t answering." : "No internet."} Your changes are safe on this device and upload by themselves.`, btn: "Try now", act: "sync"} : null;
}
function renderSaveBar(){
  if (!driveUsable()) return; const n = syncNote(); let bar = $("#saveBar"); if (!n || DS.noteOff !== n.id) DS.noteOff = "";
  if (!n || DS.noteOff){ if (bar) bar.remove(); return; }
  if (!bar){ bar = document.createElement("div"); bar.id = "saveBar"; bar.setAttribute("role", "alert"); document.body.appendChild(bar); }
  bar.className = `sync-note ${n.bad ? "bad" : ""}`;
  setHTML(bar, `<div class="sn-in">${syncIcon(n.bad ? "bad" : "wait")}<div><b>${esc(n.t)}</b><p>${esc(n.p)}</p></div>${n.bad ? "" : `<button class="sn-x" data-noteoff title="Close" aria-label="Close">${I.close}</button>`}<button class="btn sm primary" data-spact="${n.act}">${n.btn}</button></div><i class="sn-tip"></i>`);
  placeNote();
}
/* At the cloud you see: above it in the bar at the bottom, beside it in the rail, below it at the top. The smallest phones have no room for the cloud in their bar: then simply in the corner, without the tip. */
function placeNote(){
  const n = $("#saveBar"); if (!n) return; const at = document.body.classList.contains("playing") ? null : ["#rail", "#dock", "#welcomeBar"].map(h => [h, syncSpot(h)]).find(([, e]) => e && e.getBoundingClientRect().width), r = at && at[1].getBoundingClientRect(), w = n.offsetWidth, h = n.offsetHeight, in_ = (a, v, z) => Math.max(a, Math.min(z, v));
  const side = !at ? "none" : at[0] === "#rail" ? "left" : r.top > innerHeight / 2 ? "down" : "up", dock = $("#dock").getBoundingClientRect(), low = (dock.height && !document.body.classList.contains("playing") ? dock.top : innerHeight) - 10; n.dataset.tip = side;
  const x = side === "left" ? r.right + 10 : side === "none" ? innerWidth - w - 10 : in_(10, r.left + r.width / 2 - w + 34, innerWidth - w - 10), y = document.body.classList.contains("playing") ? 64 : side === "left" ? in_(10, r.top + r.height / 2 - 26, innerHeight - h - 10) : side === "up" ? r.bottom + 10 : low - h;
  n.style.left = Math.round(x) + "px"; n.style.top = Math.round(y) + "px"; if (r){ n.style.setProperty("--tx", Math.round(r.left + r.width / 2 - x) + "px"); n.style.setProperty("--ty", Math.round(r.top + r.height / 2 - y) + "px"); }
}
addEventListener("resize", placeNote); new ResizeObserver(placeNote).observe($("#dock"));
function renderDrive(){
  renderSyncUI(); renderSaveBar();
  renderProfile();
  if (gated() && !$("#welcome").hidden) renderGate();
}
setInterval(() => { if (DS.status === "ok" && DS.file) renderDrive(); }, 30000);
// renew Google's sign-in from a tap or key press in its last 10 minutes (see renewSoon in auth.js)
// (never from a text box: on a phone Google's window covers the app for a moment, and what you were typing would be interrupted)
const typingIn = e => !!(e.target && e.target.closest && e.target.closest("input:not([type=checkbox]):not([type=radio]):not([type=range]),textarea,select,.search"));
const signBtn = e => !!(e.target && e.target.closest && e.target.closest('#gateSignIn,#gateOut,[data-spact],#saveBar'));          // (these do it themselves)
addEventListener("click", e => { if (!typingIn(e) && !signBtn(e)) renewSoon(); }, true);
addEventListener("keydown", e => { if (!typingIn(e) && !signBtn(e)) renewSoon(); }, true);
setInterval(renewCheck, 60e3); ["online", "signlost"].forEach(n => addEventListener(n, renewCheck)); document.addEventListener("visibilitychange", renewCheck);
/* ---------- Sync status: always visible (the cloud in the commander panel, rail or bottom bar; your name in the Decks window), details on a tap ----------
   ok = everything on this page is in the library file · busy = uploading · wait = not in Drive yet but kept safe on this device
   (offline, signed out, Drive error: it retries by itself) · bad = not even the safety copy could be written · off = not syncing */
const waitingDecks = () => DS.known ? Object.values(S.decks).filter(d => !DS.known.has(d.ver) && isMine(d)) : [];
function syncState(){
  if (!driveUsable()) return {k: "off", t: "Not syncing"};
  const waiting = waitingDecks().length;
  const stuck = !DS.token || DS.status === "error";
  if (waiting && stuck && DS.outboxErr) return {k: "bad", t: "Not saved", waiting};
  if (DS.token && DS.file && DS.status === "error" && DS.fatal) return {k: "bad", t: "Can't save to Drive", waiting, why: DS.fatal};
  if (DS.token && DS.file && !DS.canEdit && waiting) return {k: "bad", t: "View only", waiting, why: "You have view-only access to this library, so your changes can't be saved to it. Ask its owner for Editor access."};
  if (!DS.token) return DS.file && DS.canEdit && waiting ? {k: "wait", t: "Waiting to upload", waiting} : DS.loaded && DS.hint ? {k: "wait", t: "Signed out", waiting} : {k: "off", t: DS.file ? "Signed out" : "Not signed in"};
  if (!DS.file) return {k: "off", t: "No library open"};
  if (DS.status === "error") return waiting ? {k: "wait", t: navigator.onLine ? "Waiting to upload" : "Offline", waiting} : {k: "wait", t: navigator.onLine ? "Can't reach Drive" : "Offline", waiting};
  if (DS.status === "pending" || (DS.canEdit && waiting) || (DS.status === "syncing" && !DS.loaded)) return {k: "busy", t: "Saving…", waiting};
  return {k: "ok", t: DS.canEdit ? "All saved" : "Up to date (view only)"};
}
function syncIcon(k){
  const cloud = '<path d="M7 18h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6.1 9.1 4.5 4.5 0 0 0 7 18z"/>';
  const mark = k === "ok" ? '<path class="sm" d="M9.5 13.5l2 2 3.5-4"/>' : k === "wait" ? '<path class="sm" d="M12 10.5v3l1.8 1.2"/>' : k === "bad" ? '<path class="sm" d="M12 10.5v3M12 16v.01"/>' : k === "busy" ? '<path class="sm spin" d="M14.6 12.4a2.7 2.7 0 1 1-1-2.1"/>' : '<path class="sm" d="M9 16l6-6"/>';
  return `<svg class="i sync-i k-${k}" viewBox="0 0 24 24">${cloud}${mark}</svg>`;
}
const clockText = t => new Date(t).toLocaleTimeString([], {hour: "2-digit", minute: "2-digit"});
function syncPopHTML(){
  const s = syncState(), me = meNow();
  if (!driveConfigured()) return `<div class="sp-head">${syncIcon("off")}<b>Google Drive</b></div><p>Sync isn't set up yet.</p>`;
  if (location.protocol !== "https:") return `<div class="sp-head">${syncIcon("off")}<b>Google Drive</b></div><p>Drive sync works on the website: <a href="https://callenilsson.github.io/mtg-deck-builder/" target="_blank" rel="noopener">open it</a>.</p>`;
  const head = {ok: DS.canEdit ? "Everything is saved" : "Up to date", busy: "Saving your changes…", wait: s.t, bad: s.why ? s.t : "Not saved", off: s.t}[s.k];
  const what = {
    ok: DS.canEdit ? "What you see here is exactly what's in the library file in Google Drive." : "You see the latest version of the library. You can look but not change it.",
    busy: "Your latest changes are on the way to Google Drive.",
    wait: !DS.token ? (s.waiting ? "Google sign-in ran out. Your changes are kept safe on this device and upload as soon as you sign in." : "Google sign-in ran out. Sign in to save changes and see the latest decks.")
      : !navigator.onLine ? "No internet. Your changes are kept safe on this device and upload by themselves when you're back online."
      : `Google Drive didn't answer (${esc(DS.msg || "error")}). Your changes are kept safe on this device; it tries again every few seconds.`,
    bad: s.why ? `${esc(s.why)}${s.waiting ? " Your changes are kept safe on this device meanwhile." : ""}` : "Your changes are only on this page and couldn't be kept on this device either. Don't close or refresh it: sign in or reconnect to save them.",
    off: DS.file ? "Sign in to see the latest decks and save changes." : "Sign in with Google to open your shared deck library."
  }[s.k];
  const rows = [];
  const wd = waitingDecks();
  if (wd.length && s.k !== "ok") rows.push(["Waiting", esc(wd.map(displayName).join(", "))]);
  if (DS.pushedAt) rows.push(["Last saved", `${clockText(DS.pushedAt)} (${agoText(DS.pushedAt)})`]);
  if (DS.token && DS.last) rows.push(["Checked Drive", agoText(DS.last)]);
  if (DS.token){
    const min = Math.max(0, Math.round((DS.exp - Date.now()) / 60000));
    rows.push(["Signed in", `${esc((me && me.name) || "Google")} · ${Date.now() > silentNo ? "renews by itself" : min > 10 ? `good for ${min} more min` : `renews on your next tap (${min} min left)`}`]);
  }
  if (DS.file) rows.push(["Library", `${DS.link ? `<a href="${esc(DS.link)}" target="_blank" rel="noopener" title="Open in Google Drive (to share it: Share there)">${esc(DS.file.name)} ↗</a>` : esc(DS.file.name)}${DS.token ? ` <span class="drv-role ${DS.canEdit ? "ed" : "vw"}">${DS.canEdit ? "Editor" : "View only"}</span>` : ""}`]);
  if (DS.token && DS.loaded) rows.push(["Pictures", `<button class="link-btn" data-openpics>See all pictures</button>`]);
  if (DS.token && DS.size > 1e6) rows.push(["Size", `${mb(DS.size)}${DS.size > LIB_BIG ? ` · <button class="link-btn" data-openroom>Make room</button>` : ""}`]);
  return `<div class="sp-head">${syncIcon(s.k)}<b>${head}</b></div><p>${what}</p>
    ${rows.length ? `<dl>${rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join("")}</dl>` : ""}
    ${DS.log && DS.log.length ? `<div class="sp-log"><span>Recent</span>${DS.log.slice(0, 5).map(x => `<div><time>${clockText(x.t)}</time>${esc(x.msg)}</div>`).join("")}</div>` : ""}
    <div class="sp-acts">${
      !DS.token ? `<span class="sp-links">${DS.file && !LIBRARY.id ? `<button class="link-btn" data-spact="forget">Stop syncing</button>` : ""}</span><span class="sp-btns"><button class="btn sm primary" data-spact="signin">${DS.file ? (waitingDecks().length ? "Sign in to upload" : "Sign in to sync") : "Sign in with Google"}</button></span>`
      : !DS.file ? `<span class="sp-links"><button class="link-btn" data-spact="out">Sign out</button></span><span class="sp-btns"><button class="btn sm primary" data-spact="open" title="Pick the library file that was shared with you">Open shared library</button></span>`
      : `<span class="sp-links"><button class="link-btn" data-spact="out">Sign out</button>${LIBRARY.id ? "" : `<button class="link-btn" data-spact="forget" title="Stop using this library on this device (the file stays in Drive)">Stop syncing</button><button class="link-btn" data-spact="open" title="Open a different library file">Switch library</button>`}</span><span class="sp-btns"><button class="btn sm" data-spact="sync">${I.flip}Sync now</button></span>`}</div>`;
}
let syncAnchor = null, syncHost = "";
const SYNC_HOSTS = ["#rail", "#dock", "#top", "#profile", "#welcomeBar"];
const syncSpot = host => host && document.querySelector(`${host} [data-syncpop]`);
function openSyncPop(anchor){
  closeSyncPop(); syncAnchor = anchor; syncHost = SYNC_HOSTS.find(h => anchor.closest(h)) || "";
  const m = document.createElement("div"); m.className = "menu sync-pop"; m.id = "syncPop"; m.setAttribute("role", "dialog"); m.setAttribute("aria-label", "Sync details");
  m.innerHTML = syncPopHTML(); document.body.appendChild(m); placeSyncPop();
}
function placeSyncPop(){
  const m = $("#syncPop"); if (!m || !syncAnchor) return;
  if (!syncAnchor.isConnected) syncAnchor = syncSpot(syncHost) || syncAnchor;     // redrawn meanwhile: its new copy
  const r = syncAnchor.getBoundingClientRect(); if (!r.width){ closeSyncPop(); return; }
  const mw = m.offsetWidth, mh = m.offsetHeight;
  // next to the rail (to its right), else below the button, or above it when there's no room (the bottom bar)
  const side = syncHost === "#rail", up = !side && r.bottom + 6 + mh > innerHeight - 8;
  m.style.left = Math.max(8, Math.min(innerWidth - mw - 8, side ? r.right + 8 : r.left)) + "px";
  m.style.top = Math.max(8, Math.min(innerHeight - mh - 8, side ? r.top - 10 : up ? r.top - mh - 8 : r.bottom + 6)) + "px";
}
function closeSyncPop(){ $("#syncPop")?.remove(); syncAnchor = null; }
/* redraw the status everywhere (state changes, and every few seconds for "2 min ago" and the sign-in time) */
function renderSyncUI(){
  const s = syncState(), on = driveUsable();
  document.querySelectorAll(".rail-sync").forEach(b => {
    b.hidden = !on; if (b.dataset.k === s.k + s.t) return;
    b.dataset.k = s.k + s.t; b.className = `rail-sync k-${s.k}`; b.innerHTML = syncIcon(s.k); b.title = `${s.t}. Tap for details`; b.setAttribute("aria-label", b.title);
  });
  $("#dock").dataset.sync = on ? s.k : "";
  const m = $("#syncPop"); if (m){ m.innerHTML = syncPopHTML(); placeSyncPop(); }
}
document.addEventListener("click", e => {
  const t = e.target.closest("[data-syncpop]");
  if (t){ e.stopPropagation(); if ($("#syncPop") && (syncAnchor === t || syncSpot(syncHost) === t)) closeSyncPop(); else openSyncPop(t); return; }
  if (e.target.closest("[data-noteoff]")){ const n = syncNote(); DS.noteOff = n ? n.id : ""; renderSaveBar(); return; }
  const a = e.target.closest("[data-spact]");
  if (a){
    const k = a.dataset.spact;
    if (k === "sync"){ DS.rev = null; DS.fatal = ""; driveSync(false); return; }
    if (k === "signin"){ driveConnect(); return; }
    closeSyncPop();
    if (k === "open") driveOpen(); else if (k === "forget") driveForget(); else if (k === "out") driveSignOut();
    return;
  }
  if (!e.target.closest("#syncPop")) closeSyncPop();
});
document.addEventListener("keydown", e => { if (e.key === "Escape" && $("#syncPop")){ closeSyncPop(); e.stopImmediatePropagation(); } });
addEventListener("resize", closeSyncPop);
setInterval(() => { renderSyncUI(); renderSaveBar(); if (DS.token) renderProfile(); }, 5000);
