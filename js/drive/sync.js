"use strict";
/* Google Drive: the shared library file, pulling and pushing decks safely, polling for other people's changes. */
const DMETA = "id,name,size,trashed,headRevisionId,modifiedTime,webViewLink,capabilities(canEdit,canShare),owners(displayName,me,permissionId,photoLink)";
function libraryPayload(){
  const images = {}; for (const k of usedImageKeys()) if (IMG.has(k)) images[k] = IMG.get(k);
  // never upload other people's decks as this browser has them: always send the library's own copy of those
  const decks = {};
  for (const [id, d] of Object.entries(S.decks)) decks[id] = (!isMine(d) && DS.remote && DS.remote[id]) ? DS.remote[id] : d;
  const members = {...(DS.members || {})};
  if (DS.me) members[DS.me.id] = {name: DS.me.name, photo: DS.me.photo, seen: Date.now()};
  DS.members = members;
  return JSON.stringify({version: 2, savedAt: Date.now(), app: "mtg-deck-builder", decks, images, members});
}
/* What happened, newest first: shown in the sync details so you can see it working. */
function syncLog(msg){ DS.log = [{t: Date.now(), msg}, ...(DS.log || [])].slice(0, 8); }
/* Safety copy: changes the library doesn't have yet are also kept on this device (its own small database), until Drive
   has them. A refresh, a crash or a lost connection can't lose them: they're merged back and uploaded at the next sign-in.
   It holds only unsaved decks (plus the version each started from, so they can be combined with newer work), never the library. */
const outbox = (() => {
  let p;
  const open = () => p || (p = new Promise((res, rej) => { const r = indexedDB.open("mtg-outbox", 1); r.onupgradeneeded = () => r.result.createObjectStore("o"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const run = (mode, fn) => open().then(db => new Promise((res, rej) => { const t = db.transaction("o", mode), q = fn(t.objectStore("o")); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }));
  return {get: k => run("readonly", s => s.get(k)), set: (k, v) => run("readwrite", s => s.put(v, k)), del: k => run("readwrite", s => s.delete(k)),
    keys: () => run("readonly", s => s.getAllKeys())};
})();
const OUT_KEY = "pending:" + uid();     // this tab's own safety copy (other tabs keep theirs)
let outboxT = 0;
function writeOutbox(){
  clearTimeout(outboxT);
  outboxT = setTimeout(async () => {
    outboxT = 0;
    if (!CLOUD() || !DS.loaded || !DS.known) return;
    const pend = Object.values(S.decks).filter(d => !DS.known.has(d.ver) && isMine(d));
    try {
      if (!pend.length){ await outbox.del(OUT_KEY); DS.outboxErr = false; renderSyncUI(); return; }
      const images = {}, bases = {};
      for (const d of pend){ for (const k of deckImageKeys(d)) if (IMG.has(k)) images[k] = IMG.get(k); if (DS.remote && DS.remote[d.id]) bases[d.id] = DS.remote[d.id]; }
      await outbox.set(OUT_KEY, {at: Date.now(), decks: Object.fromEntries(pend.map(d => [d.id, d])), bases, images});
      DS.outboxErr = false;
    } catch { DS.outboxErr = true; }
    renderSyncUI();
  }, 200);
}
/* After the first download: bring back changes a previous visit couldn't upload (merged by version, so ones Drive already has are skipped). */
async function restoreOutbox(){
  let obs = [];
  try { for (const k of await outbox.keys()) if (String(k).startsWith("pending")){ const v = await outbox.get(k); if (v && v.decks) obs.push([k, v]); } } catch {}
  if (!obs.length) return 0;
  const before = new Set(Object.values(S.decks).map(d => d.ver));
  const rep = {updated: [], added: [], combined: [], conflicts: []};
  for (const [k, ob] of obs.sort((a, b) => a[1].at - b[1].at)){
    await storeImages(ob.images);
    const r = mergeDecks(ob.decks, ob.bases); for (const f in rep) rep[f].push(...r[f]);
    // other tabs' copies: taken over by this one (ours is rewritten below while anything is still waiting)
    if (k !== OUT_KEY) try { await outbox.del(k); } catch {}
  }
  writeOutbox();
  const back = Object.values(S.decks).filter(d => !before.has(d.ver) && !DS.known.has(d.ver)).length;
  if (back){ syncLog(`Brought back unsaved changes from last time (${[...rep.updated, ...rep.added, ...rep.combined, ...rep.conflicts].join(", ")})`); setTimeout(() => toast("Unsaved changes from last time were brought back and are being saved"), 500); }
  return back;
}
/* Decks made in this browser that the library hasn't seen yet belong to whoever is signed in. */
function claimNewDecks(){
  const me = DS.me; if (!me) return;
  for (const d of Object.values(S.decks)) if (!d.owner && !d.deleted && !(DS.known && DS.known.has(d.ver))) d.owner = {...me};
}
async function loadPerms(){
  try { const j = await (await dfetch(`/drive/v3/files/${DS.file.id}/permissions?fields=permissions(id,type,role,displayName,photoLink)&supportsAllDrives=true`)).json(); DS.perms = j.permissions || []; DS.permErr = ""; }
  catch (e){ DS.perms = DS.perms || null; if (e.message !== "reconnect") DS.permErr = e.message; }
  renderSidebar();
}
const LIB_NAME = "MTG Deck Builder.json";
function useMeta(m){
  DS.canEdit = !!(m.capabilities && m.capabilities.canEdit);
  // libraries made before the rename are called "Command Zone decks.json": rename them once (same file, sharing kept)
  if (/^command zone/i.test(m.name || "") && DS.canEdit && !DS.renaming){
    DS.renaming = true;
    dfetch(`/drive/v3/files/${m.id}?supportsAllDrives=true`, {method: "PATCH", headers: {"Content-Type": "application/json"}, body: JSON.stringify({name: LIB_NAME})})
      .then(() => { if (DS.file && DS.file.id === m.id){ DS.file.name = LIB_NAME; saveDriveFile(); renderDrive(); } })
      .catch(e => { if (e.message !== "reconnect") toast(`Couldn’t rename the library file in Drive (${e.message}). You can rename it there yourself.`); }).finally(() => { DS.renaming = false; });
    m = {...m, name: LIB_NAME};
  }
  DS.link = m.webViewLink || `https://drive.google.com/file/d/${m.id}/view`;
  DS.owner = (m.owners || [])[0] || null;
  DS.file = {id: m.id, name: m.name}; saveDriveFile();
}
/* Pull: merge the library into this browser. Returns whether this browser has decks the library doesn't know yet. */
async function drivePull(){
  const m = await (await dfetch(`/drive/v3/files/${DS.file.id}?fields=${DMETA}&supportsAllDrives=true`)).json();
  useMeta(m);
  const rev = m.headRevisionId || m.modifiedTime;
  if (rev === DS.rev && DS.known) return {ahead: Object.values(S.decks).some(d => !DS.known.has(d.ver))};
  if (m.trashed){ const e = new Error("The library file is in the Google Drive trash. Restore it from the trash to keep saving."); e.status = 404; throw e; }
  // a download that fails or can't be read is an error, never "an empty library" (that would let the next save wipe it)
  let data = {};
  if (+m.size !== 0){
    const txt = await (await dfetch(`/drive/v3/files/${DS.file.id}?alt=media&supportsAllDrives=true`)).text();
    try { data = JSON.parse(txt); } catch { const e = new Error("The library file couldn't be read (it may be damaged). Nothing was changed. Open its version history in Drive to restore an earlier version."); e.status = 422; throw e; }
    if (!data || typeof data !== "object" || (data.decks && typeof data.decks !== "object")){ const e = new Error("The library file doesn't look like a deck library. Nothing was changed."); e.status = 422; throw e; }
  }
  await storeImages(data.images);
  const sig = () => Object.values(S.decks).map(d => d.id + d.ver).sort().join();
  const fresh = CLOUD() && !DS.loaded;
  if (fresh){ const keep = S.active; S.decks = {}; S.active = keep; }
  const before = fresh ? "" : sig();
  const prevVer = fresh ? null : Object.fromEntries(Object.values(S.decks).map(d => [d.id, d.ver]));
  const rep = mergeDecks(data.decks || {}, DS.remote);
  if (rep.combined.length) syncLog(`Combined changes from another device in ${rep.combined.join(", ")}`);
  if (rep.conflicts.length) syncLog(`Kept both versions of ${rep.conflicts.join(", ")}`);
  if (prevVer){
    const me = meNow(), news = Object.values(S.decks).filter(d => !d.deleted && prevVer[d.id] !== d.ver && d.owner && (!me || d.owner.id !== me.id));
    if (news.length){
      const who = [...new Set(news.map(d => (d.owner.name || "Someone").split(" ")[0]))];
      toast(news.length === 1 ? `${who[0]} updated ${displayName(news[0])}` : `${who.join(", ")} updated ${news.length} decks`);
      syncLog(`${who.join(", ")} updated ${news.map(displayName).join(", ")}`);
      if (V && V.kind === "item" && !findCard(V.uid)) closeDetail(true, {anim: false});
    }
  }
  if (!cur()) S.active = liveDecks()[0]?.id || null;
  DS.known = new Set(); for (const d of Object.values(data.decks || {})){ DS.known.add(d.ver); (d.past || []).forEach(v => DS.known.add(v)); }
  DS.remote = data.decks || {};
  DS.members = data.members || {};
  DS.rev = rev;
  if (fresh){
    DS.loaded = true;
    syncLog("Opened the library");
    await restoreOutbox();
    if (LEGACY && DS.canEdit){
      const rep2 = mergeDecks(LEGACY.decks); LEGACY = null;
      try { localStorage.removeItem(KEY); } catch {}
      if (rep2.added.length || rep2.conflicts.length) setTimeout(() => toast(`Decks that were only in this browser were added to the library: ${[...rep2.added, ...rep2.conflicts].join(", ")}`), 400);
    }
    if (!cur()) S.active = liveDecks()[0]?.id || null;
    if (!LEGACY) setTimeout(() => { try { ["command-zone-me", PKEY, KEY].forEach(k => localStorage.removeItem(k)); } catch {} idb.wipe(); }, 3000);
  }
  claimNewDecks();
  // the library's owner takes over decks made before decks had owners, so everyone sees them in the same folder
  if (DS.owner && DS.owner.me && DS.me) for (const d of Object.values(S.decks)) if (!d.owner && !d.deleted){ d.owner = {...DS.me}; touch(d); }
  if (drag){ DS.renderAfterDrag = true; return {ahead: Object.values(S.decks).some(d => !DS.known.has(d.ver))}; }
  if (fresh || sig() !== before){ save(false); render(); }
  return {ahead: Object.values(S.decks).some(d => !DS.known.has(d.ver))};
}
/* Upload without losing anyone's work when several people save at once:
   1. right before uploading, if the file changed since we last merged it, merge it again;
   2. after uploading, look at the file's version history: if someone else's save landed just before ours,
      merge that version too and upload again. Every deck carries its full version history, so merging is safe. */
async function drivePushNow(){
  for (let attempt = 0; attempt < 4; attempt++){
    const m0 = await (await dfetch(`/drive/v3/files/${DS.file.id}?fields=headRevisionId,modifiedTime&supportsAllDrives=true`)).json();
    if ((m0.headRevisionId || m0.modifiedTime) !== DS.rev){ DS.rev = null; await drivePull(); }
    const basedOn = DS.rev, baseLib = DS.remote;
    const saving = Object.values(S.decks).filter(d => DS.known && !DS.known.has(d.ver) && isMine(d)).map(displayName);
    const body = libraryPayload();
    // safety stop: an upload must keep every deck the library has (deleted ones stay as markers), never fewer
    const sent = JSON.parse(body).decks || {}, lost = Object.keys(DS.remote || {}).filter(id => !sent[id]);
    if (!DS.loaded || lost.length){ const e = new Error(`Safety stop: that save would have removed ${lost.length || "all"} deck(s) from the library, so it wasn't sent. Your decks in Drive are untouched; refresh the page.`); e.status = 409; throw e; }
    const r = await dfetch(`/upload/drive/v3/files/${DS.file.id}?uploadType=media&fields=${DMETA}&supportsAllDrives=true`, {method: "PATCH", headers: {"Content-Type": "application/json"}, body});
    try { DS.remote = JSON.parse(body).decks; } catch {}
    const m = await r.json(); useMeta(m);
    DS.rev = m.headRevisionId || m.modifiedTime; DS.pushedAt = Date.now();
    if (saving.length) syncLog(`Saved ${saving.join(", ")}`);
    DS.known = new Set(); for (const d of Object.values(S.decks)){ DS.known.add(d.ver); (d.past || []).forEach(v => DS.known.add(v)); }
    // did anyone else save between our check and our upload?
    let slipped = null;
    try {
      const revs = ((await (await dfetch(`/drive/v3/files/${DS.file.id}/revisions?fields=revisions(id)&pageSize=1000`)).json()).revisions || []).map(x => x.id);
      const i = revs.indexOf(m.headRevisionId);
      if (i > 0 && basedOn && revs[i - 1] !== basedOn && revs.indexOf(basedOn) < i - 1) slipped = revs.slice(Math.max(0, revs.indexOf(basedOn) + 1), i);
    } catch (e){ if (e.message === "reconnect") throw e; }      // version history unavailable: the 40-second sync still repairs it
    if (!slipped || !slipped.length){ writeOutbox(); return; }
    let changed = false;
    for (const rid of slipped){
      try {
        const data = await (await dfetch(`/drive/v3/files/${DS.file.id}/revisions/${rid}?alt=media`)).json();
        await storeImages(data.images);
        const rep = mergeDecks(data.decks || {}, baseLib);
        if (rep.combined.length) syncLog(`Combined a save that landed at the same moment: ${rep.combined.join(", ")}`);
        if (rep.added.length || rep.updated.length || rep.conflicts.length || rep.restored.length) changed = true;
        for (const [id, mm] of Object.entries(data.members || {})) if (!DS.members[id]) DS.members[id] = mm;
      } catch (e){ if (e.message === "reconnect") throw e; }
    }
    if (!changed){ writeOutbox(); return; }
    save(false); render();
  }
  writeOutbox();
}
async function driveSync(push){
  if (!DS.token || !DS.file) return;
  if (DS.busy){ DS.again = DS.again || push || "pull"; return; }
  DS.busy = true; setDrive("syncing");
  try {
    const {ahead} = await drivePull();
    if (!DS.permsAt || Date.now() - DS.permsAt > 120000){ DS.permsAt = Date.now(); loadPerms(); }
    if (!DS.permsAt || Date.now() - DS.permsAt > 120000){ DS.permsAt = Date.now(); loadPerms(); }
    if ((push || ahead) && DS.canEdit) await drivePushNow();
    DS.last = Date.now(); DS.fatal = ""; setDrive("ok");
  } catch (e){
    if (e.message !== "reconnect"){
      const off = !navigator.onLine || /failed to fetch|network|load failed/i.test(e.message);
      // problems that won't fix themselves (need you) vs ones that retry by themselves
      DS.fatal = off ? "" : e.status === 404 ? (e.message.includes("trash") ? e.message : "The library file wasn't found: it was deleted, or this Google account no longer has access to it.")
        : e.status === 403 && /storageQuota|quotaExceeded/i.test(e.reason + e.message) ? "Google Drive is full, so nothing more can be saved. Free up space in Google Drive."
        : e.status === 403 && /insufficient|forbidden|permission|cannotModify/i.test(e.reason + e.message) ? "This Google account isn't allowed to save to the library file (ask its owner for Editor access)."
        : e.status === 409 || e.status === 422 ? e.message : "";
      if (DS.status !== "error" || DS.msg !== (off ? "No internet connection" : e.message)) syncLog(off ? "No connection: changes wait safely on this device" : `Problem: ${DS.fatal || e.message}`);
      setDrive("error", off ? "No internet connection" : e.message);
    } else if (pendingChanges()) syncLog("Google sign-in ran out: changes wait safely on this device");
  }
  DS.busy = false;
  if (DS.again){ const p = DS.again === true; DS.again = false; driveSync(p); }
}
function driveSchedule(){
  if (typeof DS === "undefined" || !DS.file) return;
  writeOutbox();
  if (!DS.token){ renderSaveBar(); return; }        // signed out: the changes wait here, and the bar says so
  if (!DS.canEdit){ if (!DS.warnedView){ DS.warnedView = true; toast("View only: your changes stay on this device and aren’t shared"); } return; }
  setDrive("pending");
  clearTimeout(DS.pushT); DS.pushT = setTimeout(() => driveSync(true), 800);
}
/* Checking for other people's changes: a tiny "has the file changed?" request (about 1 KB); the decks are only downloaded
   when something did change. Every 5 s while you use the app (10 s on mobile data or with data saver on: about 0.36 MB an hour),
   every minute after 2 minutes without activity, paused while the tab is hidden. */
function pollDelay(){
  if (Date.now() - lastInput > 120000) return 60000;
  const c = navigator.connection;
  const mobile = c && (c.saveData || c.type === "cellular" || /^(slow-2g|2g|3g)$/.test(c.effectiveType || ""));
  return mobile ? 10000 : 5000;
}
let lastInput = Date.now();
["pointerdown", "keydown", "wheel", "touchstart"].forEach(ev => addEventListener(ev, () => { lastInput = Date.now(); }, {passive: true, capture: true}));
async function pollLoop(){
  try { if (DS.token && DS.file && document.visibilityState === "visible" && !DS.busy && DS.status !== "pending") await driveSync(false); } catch {}
  setTimeout(pollLoop, pollDelay());
}
setTimeout(pollLoop, 5000);
addEventListener("online", () => { if (DS.token && DS.file){ syncLog("Back online"); driveSync(false); } });
addEventListener("offline", () => renderSyncUI());
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && DS.token && DS.file) driveSync(false); });
// leaving with changes on their way, or that couldn't be kept on this device: ask first (the safety copy covers the rest)
addEventListener("beforeunload", e => { if (DS.status === "pending" || (DS.busy && DS.canEdit) || (DS.canEdit && pendingChanges() && (DS.outboxErr || outboxT))){ e.preventDefault(); e.returnValue = ""; } });
