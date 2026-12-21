"use strict";
/* Google Drive box in the deck list: connect, create or open a library, sign out, status. */
function setDrive(status, msg){ DS.status = status; DS.msg = msg || ""; renderDrive(); }
async function driveConnect(){
  const p = requestToken();                          // opened straight from the click
  try {
    await p;
    const j = await (await dfetch("/drive/v3/about?fields=user(displayName,emailAddress,permissionId,photoLink)")).json();
    DS.user = j.user || null;
    if (DS.user && DS.user.permissionId){
      DS.me = {id: DS.user.permissionId, name: DS.user.displayName, photo: DS.user.photoLink || ""};
      LAST_ME = DS.me; try { if (CLOUD()) localStorage.removeItem("command-zone-me"); else localStorage.setItem("command-zone-me", JSON.stringify(DS.me)); } catch {}
    }
    render();
    setDrive("ok");
    if (!DS.file){ const f = await findLibrary(); if (f) useLibraryFile(f); }
    if (DS.file){ DS.rev = null; await driveSync(false); toast(`Synced with ${DS.file.name}`); }
  } catch (e){ if (e.message !== "reconnect") toast(e.message); renderDrive(); }
}
async function driveCreate(){
  if (!DS.token) return;
  setDrive("syncing");
  try {
    if (LEGACY){ mergeDecks(LEGACY.decks); LEGACY = null; try { localStorage.removeItem(KEY); } catch {} }
    if (DS.me) for (const d of Object.values(S.decks)) if (!d.owner && !d.deleted) d.owner = {...DS.me};
    DS.loaded = true; if (!cur()) S.active = liveDecks()[0]?.id || null;
    save(false);
    const bd = "cz" + uid(), meta = {name: LIB_NAME, mimeType: "application/json", description: "Decks for MTG Deck Builder. Share this file to give friends access: Editor can edit decks, Viewer can only look."};
    const body = `--${bd}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${bd}\r\nContent-Type: application/json\r\n\r\n${libraryPayload()}\r\n--${bd}--`;
    const m = await (await dfetch(`/upload/drive/v3/files?uploadType=multipart&fields=${DMETA}`, {method: "POST", headers: {"Content-Type": `multipart/related; boundary=${bd}`}, body})).json();
    useMeta(m); DS.rev = m.headRevisionId || m.modifiedTime; DS.known = null; DS.remote = {...S.decks}; render(); loadPerms();
    DS.last = Date.now(); setDrive("ok");
    showReport("Your shared deck library is ready", [
      `It's a file called “${m.name}” in your Google Drive, and all your decks are in it.`,
      "To invite friends: open it in Drive (the link under Google Drive in the sidebar), press Share and add their email. Editor = can create and edit decks. Viewer = can only look.",
      "Friends then open this website, press “Connect Google Drive” and “Open shared library”, and pick the file."]);
  } catch (e){ if (e.message !== "reconnect") setDrive("error", e.message); }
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
function useLibraryFile(f){ DS.file = {id: f.id, name: f.name}; DS.rev = null; DS.known = null; DS.remote = null; DS.members = {}; DS.perms = null; DS.permsAt = 0; saveDriveFile(); }
async function driveOpen(){
  if (!DS.token) return;
  if (!DS.file){ const f = await findLibrary(); if (f){ useLibraryFile(f); await driveSync(false); if (DS.status === "ok") toast(`Connected to ${DS.file.name}${DS.canEdit ? "" : " (view only)"}`); return; } }
  try {
    await loadPicker();
    const shared = new google.picker.DocsView(google.picker.ViewId.DOCS).setMimeTypes("application/json").setOwnedByMe(false);
    const own = new google.picker.DocsView(google.picker.ViewId.DOCS).setMimeTypes("application/json").setOwnedByMe(true);
    const pb = new google.picker.PickerBuilder();
    // signed in to several Google accounts: the chooser must use the account that signed in here, or it says "The API developer key is invalid"
    if (DS.user && DS.user.emailAddress) pb.setAuthUser(DS.user.emailAddress);
    const picker = pb
      .addView(shared).addView(own)
      .setOAuthToken(DS.token).setDeveloperKey(GDRIVE.apiKey).setAppId(GDRIVE.appId).setOrigin(location.protocol + "//" + location.host)
      .setTitle("Pick the “MTG Deck Builder” file")
      .setCallback(async d => {
        if (d.action !== google.picker.Action.PICKED || !d.docs || !d.docs[0]) return;
        useLibraryFile(d.docs[0]);
        await driveSync(false);
        if (DS.status === "ok") toast(`Connected to ${DS.file.name}${DS.canEdit ? "" : " (view only)"}`);
      }).build();
    picker.setVisible(true);
  } catch (e){ toast("Couldn’t open the Google file chooser. " + (e.message || "")); }
}
function driveSignOut(){
  try { if (DS.token && window.google) google.accounts.oauth2.revoke(DS.token, () => {}); } catch {}
  DS.token = null; DS.user = null;
  if (CLOUD()){ S.decks = {}; DS.loaded = false; DS.known = null; DS.rev = null; DS.remote = null; closeAllViews(); }
  setDrive("off"); render(); toast("Signed out");
}
function driveForget(){
  confirmTwice([{title: "Stop syncing this library?", text: "Your decks stay in the Drive file. You can open the library again anytime.", yes: "Stop syncing", safe: true}], () => { DS.file = null; DS.rev = null; DS.known = null; saveDriveFile(); if (CLOUD()){ S.decks = {}; DS.loaded = false; closeAllViews(); } setDrive(DS.token ? "ok" : "off"); render(); });
}
function closeAllViews(){ ["#addScrim", "#pdfScrim", "#confirmScrim"].forEach(s => { if (!$(s).hidden) $(s).hidden = true; }); if (V) closeDetail(true, {anim: false}); }
function agoText(t){ const s = Math.round((Date.now() - t) / 1000); return s < 10 ? "just now" : s < 60 ? `${s}s ago` : s < 3600 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} h ago`; }
/* Signed out (Google's sign-in ran out) while there are changes the library doesn't have: say so clearly, one tap fixes it. */
/* The bar at the bottom: whenever saving needs you (signed out, a problem that won't fix itself, view only, nothing could
   be kept), or changes have been waiting for more than 2 minutes. Gone by itself once everything is saved. */
function renderSaveBar(){
  if (!driveUsable()) return;
  const s = syncState(), now = Date.now();
  if (s.k === "wait" || s.k === "bad"){ if (!DS.waitSince) DS.waitSince = now; } else DS.waitSince = 0;
  const mins = DS.waitSince ? Math.floor((now - DS.waitSince) / 60000) : 0;
  let msg = "", btn = "", act = "";
  if (s.k === "bad"){ msg = `<b>${esc(s.t)}.</b> ${esc(s.why || "Your changes couldn't be kept on this device. Don't close this page.")}`; btn = DS.token ? "Try again" : "Sign in"; act = DS.token ? "sync" : "signin"; }
  else if (s.k === "wait" && !DS.token){ msg = "<b>Not in Google Drive yet.</b> Google sign-in ran out. Your changes are kept safe on this device until you sign in."; btn = "Sign in to upload"; act = "signin"; }
  else if (s.k === "wait" && mins >= 2){ msg = `<b>Not in Google Drive for ${mins} min.</b> ${navigator.onLine ? "Google Drive isn't answering" : "No internet"}; your changes are safe on this device and upload by themselves.`; btn = "Try now"; act = "sync"; }
  let bar = $("#saveBar");
  if (!msg){ if (bar) bar.remove(); return; }
  if (!bar){ bar = document.createElement("div"); bar.id = "saveBar"; bar.setAttribute("role", "alert"); document.body.appendChild(bar); }
  bar.className = `save-bar k-${s.k}`;
  const html = `<span>${msg}</span><button class="btn sm ${s.k === "bad" ? "" : "primary"}" data-spact="${act}">${btn}</button>`;
  if (bar.innerHTML !== html) bar.innerHTML = html;
}
function renderDrive(){
  renderSaveBar(); renderSyncUI();
  renderProfile();
  if (gated() && !$("#welcome").hidden) renderGate();
  const box = $("#driveBox"); if (!box) return;
  const cloud = '<svg class="i" viewBox="0 0 24 24"><path d="M7 18h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6.1 9.1 4.5 4.5 0 0 0 7 18z"/></svg>';
  let h = `<div class="drv-title">${cloud}Google Drive</div>`;
  if (!driveConfigured()) h += `<div class="drv-note">Sync isn’t set up yet.</div>`;
  else if (location.protocol !== "https:") h += `<div class="drv-note">Drive sync works on the website: <a href="https://callenilsson.github.io/mtg-deck-builder/" target="_blank" rel="noopener">open it</a>.</div>`;
  else if (!DS.token){
    h += DS.file ? `<div class="drv-note">Library: <b>${esc(DS.file.name)}</b>${DS.status === "reconnect" ? " · signed out" : ""}</div>` : `<div class="drv-note">Share decks with friends through one file in Google Drive.</div>`;
    h += `<button class="btn drv-main" id="drvConnect">${DS.file ? "Sync with Google Drive" : "Connect Google Drive"}</button>`;
  } else if (!DS.file){
    h += `<div class="drv-note">Signed in as <b>${esc(DS.user ? DS.user.displayName : "you")}</b></div>
      <button class="btn drv-main" id="drvCreate" title="Make a new library file in your Drive with all your decks">Create shared library</button>
      <button class="btn" id="drvOpen" title="Pick a library file someone shared with you">Open shared library</button>
      <button class="link-btn" id="drvOut">Sign out</button>`;
  } else {
    const st = DS.status === "syncing" ? "Syncing…" : DS.status === "pending" ? "Saving…" : DS.status === "error" ? "Sync problem" : DS.last ? `Synced ${agoText(DS.last)}` : "Connected";
    h += `<div class="drv-status ${DS.status}" title="${esc(DS.msg)}"><i></i>${st}${DS.status === "error" ? `: ${esc(DS.msg).slice(0, 80)}` : ""}</div>
      <div class="drv-note"><a href="${esc(DS.link || "#")}" target="_blank" rel="noopener" title="Open in Google Drive to share it">${esc(DS.file.name)} ↗</a>
        <span class="drv-role ${DS.canEdit ? "ed" : "vw"}">${DS.canEdit ? "Editor" : "View only"}</span></div>
      <div class="drv-row"><button class="btn sm" id="drvSync">Sync now</button><button class="btn sm" id="drvOpen" title="Open a different library file">Switch</button><button class="link-btn" id="drvForget">Stop</button><button class="link-btn" id="drvOut">Sign out</button></div>`;
  }
  box.innerHTML = h;
}
setInterval(() => { if (DS.status === "ok" && DS.file) renderDrive(); }, 30000);
$("#driveBox").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.id === "drvConnect") driveConnect();
  else if (b.id === "drvCreate") driveCreate();
  else if (b.id === "drvOpen") driveOpen();
  else if (b.id === "drvSync"){ DS.rev = null; driveSync(false); }
  else if (b.id === "drvOut") driveSignOut();
  else if (b.id === "drvForget") driveForget();
});
// renew Google's sign-in from a tap or key press in its last 10 minutes (see renewSoon in auth.js)
addEventListener("click", renewSoon, true);
addEventListener("keydown", renewSoon, true);
/* ---------- Sync status: always visible (deck list rail, or the profile at its top), details on a tap ----------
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
  if (!DS.token) return DS.file && DS.canEdit && waiting ? {k: "wait", t: "Waiting to upload", waiting} : {k: "off", t: DS.file ? "Signed out" : "Not signed in"};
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
  const head = {ok: DS.canEdit ? "Everything is saved" : "Up to date", busy: "Saving your changes…", wait: s.t, bad: s.why ? s.t : "Not saved", off: s.t}[s.k];
  const what = {
    ok: DS.canEdit ? "What you see here is exactly what's in the library file in Google Drive." : "You see the latest version of the library. You can look but not change it.",
    busy: "Your latest changes are on the way to Google Drive.",
    wait: !DS.token ? "Google sign-in ran out. Your changes are kept safe on this device and upload as soon as you sign in."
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
    rows.push(["Signed in", `${esc((me && me.name) || "Google")} · ${min > 10 ? `good for ${min} more min` : `renews on your next tap (${min} min left)`}`]);
  }
  if (DS.file) rows.push(["Library", `${DS.link ? `<a href="${esc(DS.link)}" target="_blank" rel="noopener">${esc(DS.file.name)} ↗</a>` : esc(DS.file.name)}${DS.file && !DS.canEdit && DS.token ? " · view only" : ""}`]);
  return `<div class="sp-head">${syncIcon(s.k)}<b>${head}</b></div><p>${what}</p>
    ${rows.length ? `<dl>${rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join("")}</dl>` : ""}
    ${DS.log && DS.log.length ? `<div class="sp-log"><span>Recent</span>${DS.log.slice(0, 5).map(x => `<div><time>${clockText(x.t)}</time>${esc(x.msg)}</div>`).join("")}</div>` : ""}
    <div class="sp-acts">${DS.token && DS.file ? `<button class="btn sm" data-spact="sync">${I.flip}Sync now</button>` : `<button class="btn sm primary" data-spact="signin">${DS.file ? "Sign in to save" : "Sign in with Google"}</button>`}</div>`;
}
let syncAnchor = null;
function openSyncPop(anchor){
  closeSyncPop(); syncAnchor = anchor;
  const m = document.createElement("div"); m.className = "menu sync-pop"; m.id = "syncPop"; m.setAttribute("role", "dialog"); m.setAttribute("aria-label", "Sync details");
  m.innerHTML = syncPopHTML(); document.body.appendChild(m); placeSyncPop();
}
function placeSyncPop(){
  const m = $("#syncPop"); if (!m || !syncAnchor) return;
  if (!syncAnchor.isConnected) syncAnchor = $(syncAnchor.id === "railSync" ? "#railSync" : "#profile [data-syncpop]") || syncAnchor;
  const r = syncAnchor.getBoundingClientRect(); if (!r.width){ closeSyncPop(); return; }
  const mw = m.offsetWidth, mh = m.offsetHeight;
  // next to the rail (to its right), or under the profile status
  const side = syncAnchor.id === "railSync";
  m.style.left = Math.max(8, Math.min(innerWidth - mw - 8, side ? r.right + 8 : r.left)) + "px";
  m.style.top = Math.max(8, Math.min(innerHeight - mh - 8, side ? r.top - 10 : r.bottom + 6)) + "px";
}
function closeSyncPop(){ $("#syncPop")?.remove(); syncAnchor = null; }
/* redraw the status everywhere (state changes, and every few seconds for "2 min ago" and the sign-in time) */
function renderSyncUI(){
  const s = syncState(), b = $("#railSync");
  if (b){ b.hidden = !driveUsable(); b.className = `rail-sync k-${s.k}`; b.innerHTML = syncIcon(s.k); b.title = `${s.t}. Tap for details`; }
  const m = $("#syncPop"); if (m){ m.innerHTML = syncPopHTML(); placeSyncPop(); }
}
document.addEventListener("click", e => {
  const t = e.target.closest("[data-syncpop]");
  if (t){ e.stopPropagation(); if ($("#syncPop") && syncAnchor === t) closeSyncPop(); else openSyncPop(t); return; }
  const a = e.target.closest("[data-spact]");
  if (a){ if (a.dataset.spact === "sync"){ DS.rev = null; DS.fatal = ""; driveSync(false); } else driveConnect(); return; }
  if (!e.target.closest("#syncPop")) closeSyncPop();
});
document.addEventListener("keydown", e => { if (e.key === "Escape") closeSyncPop(); });
addEventListener("resize", closeSyncPop);
setInterval(() => { renderSyncUI(); renderSaveBar(); if (DS.token) renderProfile(); }, 5000);
