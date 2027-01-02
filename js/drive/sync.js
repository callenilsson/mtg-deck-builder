"use strict";
/* Google Drive: the shared library file, pulling and pushing decks safely, polling for other people's changes. */
const DMETA = "id,name,size,trashed,headRevisionId,modifiedTime,webViewLink,capabilities(canEdit,canShare),owners(displayName,me,permissionId,photoLink)";
/* a is a later version of b (b's version is in a's history). */
const isLater = (a, b) => !!a && !!b && a.ver !== b.ver && (a.past || []).includes(b.ver);
/* What the library file becomes. Of every deck the latest version goes in, whoever made it: never an older one over a newer one.
   basedOn: the version of the file this was merged with, so anyone who opens it later can tell if another save slipped in between (healSlipped). */
function libraryPayload(){
  const decks = {};
  for (const [id, d] of Object.entries(S.decks)){ const lib = DS.remote && DS.remote[id]; decks[id] = lib && (isLater(lib, d) || (!isMine(d) && !isLater(d, lib))) ? lib : d; }
  const keys = new Set(); for (const d of [...Object.values(decks), ...Object.values(S.decks)]) if (!d.deleted) for (const k of storedKeys(d)) keys.add(k);
  for (const a of artLive()) keys.add(a.a);
  const {images, pics, pins} = picsPayload(keys);          // only pictures that aren't in a pinned version yet (card-pics.js)
  const members = {...(DS.members || {})};
  if (DS.me) members[DS.me.id] = {name: DS.me.name, photo: DS.me.photo, seen: Date.now()};
  DS.members = members;
  return JSON.stringify({version: 2, savedAt: Date.now(), app: "mtg-deck-builder", basedOn: DS.rev || "", decks, images, pics, pins, ...(Object.keys(images).length ? {pin: true} : {}), ...(DS.bak ? {bak: DS.bak} : {}), art: DS.art || {}, members});
}
/* Versions the library has, from its decks. */
function knowDecks(decks){ DS.known = new Set(); for (const d of Object.values(decks || {})){ DS.known.add(d.ver); (d.past || []).forEach(v => DS.known.add(v)); } }
/* Decks (or custom art) here that are newer than the library's. */
const aheadNow = () => !!DS.known && (artAhead() || Object.values(S.decks).some(d => !DS.known.has(d.ver) && (isMine(d) || !(DS.remote && DS.remote[d.id]) || isLater(d, DS.remote[d.id]))));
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
function writeOutbox(){ clearTimeout(outboxT); outboxT = setTimeout(writeOutboxNow, 200); }
async function writeOutboxNow(){
  clearTimeout(outboxT); outboxT = 0;
  if (!CLOUD() || !DS.loaded || !DS.known) return;
  const pend = Object.values(S.decks).filter(d => !DS.known.has(d.ver) && isMine(d));
  try {
    if (!pend.length){ await outbox.del(OUT_KEY); DS.outboxErr = false; renderSyncUI(); return; }
    const images = {}, bases = {};
    for (const d of pend){ for (const k of storedKeys(d)) if (IMG.has(k) && !(DS.pics || {})[k]) images[k] = IMG.get(k); if (DS.remote && DS.remote[d.id]) bases[d.id] = DS.remote[d.id]; }
    await outbox.set(OUT_KEY, {at: Date.now(), decks: Object.fromEntries(pend.map(d => [d.id, d])), bases, images});
    DS.outboxErr = false;
  } catch { DS.outboxErr = true; }
  renderSyncUI();
}
/* Leaving the app (another app, the screen off): phones may close it any moment, so keep and send everything right now. */
function leaveNow(){ if (outboxT) writeOutboxNow(); if (DS.status === "pending" && DS.token){ clearTimeout(DS.pushT); driveSync(true); } }
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") leaveNow(); });
addEventListener("pagehide", () => leaveNow());
/* Two versions of a deck went separate ways and the one they both come from isn't here: look for it in the file's version history. */
async function fetchBases(incoming, more){
  if (!needBase(incoming, more).length) return;
  try {
    const F = `/drive/v3/files/${DS.file.id}/revisions`, revs = ((await (await dfetch(`${F}?fields=revisions(id,modifiedTime)&pageSize=1000`)).json()).revisions || []).reverse();
    for (const x of revs.slice(0, 30)){ if (!needBase(incoming, more).length) return; try { keepBasesFor(incoming, (await revGet(x.id)).decks || {}); } catch (e){ if (!(e instanceof SyntaxError)) throw e; } }
  } catch (e){ if (e.message === "reconnect") throw e; if (e.status !== 403 && e.status !== 404) throw e; }        // a lost connection: the whole sync is tried again
}
/* Keeps from an old version of the file only what helps here. */
function keepBasesFor(incoming, old){ for (const i of Object.values(incoming || {})){ const o = i && old[i.id], L = i && S.decks[i.id]; if (o && L && !o.deleted && findBase(L, i, {[i.id]: o}) === o) BASES.set(i.id, [o, ...(BASES.get(i.id) || [])].slice(0, 6)); } }
/* After the first download: bring back changes a previous visit couldn't upload (merged by version, so ones Drive already has are skipped). */
async function restoreOutbox(){
  let obs = [];
  try { for (const k of await outbox.keys()) if (String(k).startsWith("pending")){ const v = await outbox.get(k); if (v && v.decks) obs.push([k, v]); } } catch {}
  if (!obs.length) return 0;
  const before = new Set(Object.values(S.decks).map(d => d.ver));
  const rep = {updated: [], added: [], combined: [], conflicts: []};
  for (const [k, ob] of obs.sort((a, b) => a[1].at - b[1].at)){
    await storeImages(ob.images);
    await fetchBases(ob.decks, ob.bases); const r = mergeDecks(ob.decks, ob.bases); for (const f in rep) rep[f].push(...r[f]);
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
  renderDecks();
}
const LIB_NAME = "MTG Deck Builder.json";
function useMeta(m){
  DS.canEdit = !!(m.capabilities && m.capabilities.canEdit); if (m.size != null){ DS.size = +m.size; libCheck(); }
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
  let m;
  try { m = await (await dfetch(`/drive/v3/files/${DS.file.id}?fields=${DMETA}&supportsAllDrives=true`)).json(); }
  catch (e){ if (e.status === 404 || (e.status === 403 && /insufficientFilePerm|appNotAuthorized|forbidden/i.test(e.reason || ""))){ DS.denied = (DS.denied || 0) + 1; if (!DS.loaded || DS.denied > 2) noEntry("none"); } throw e; }
  useMeta(m); DS.denied = 0;
  // only people who may edit get in (the owner's rule)
  if (!DS.canEdit){ noEntry("view"); const e = new Error("The library is shared with you to look at only."); e.status = 403; e.reason = "forbidden"; throw e; }
  DS.deny = "";
  const rev = m.headRevisionId || m.modifiedTime;
  if (rev === DS.rev && DS.known) return {ahead: aheadNow()};
  if (m.trashed){ const e = new Error("The library file is in the Google Drive trash. Restore it from the trash to keep saving."); e.status = 404; throw e; }
  // a download that fails or can't be read is an error, never "an empty library" (that would let the next save wipe it)
  let data = {};
  if (+m.size !== 0){
    const txt = await (await dfetch(`/drive/v3/files/${DS.file.id}?alt=media&supportsAllDrives=true`)).text();
    try { data = JSON.parse(txt); } catch { const e = new Error("The library file couldn't be read (it may be damaged). Nothing was changed. Open its version history in Drive to restore an earlier version."); e.status = 422; throw e; }
    if (!data || typeof data !== "object" || (data.decks && typeof data.decks !== "object")){ const e = new Error("The library file doesn't look like a deck library. Nothing was changed."); e.status = 422; throw e; }
  }
  // another save can land between asking for the version and downloading the file: then the pictures in it belong to that newer version, not to this one (the next pull looks again)
  const sure = !data.pin || !Object.keys(data.images || {}).length || await (async () => { const n = await driveJson(`/drive/v3/files/${DS.file.id}?fields=headRevisionId,modifiedTime&supportsAllDrives=true`); return (n.headRevisionId || n.modifiedTime) === rev; })();
  await storeImages(data.images); await picsFrom(data, sure ? rev : ""); DS.artKnown = data.art || {};
  const sig = () => Object.values(S.decks).map(d => d.id + d.ver).sort().join();
  const fresh = CLOUD() && !DS.loaded;
  if (fresh){ const keep = S.active; S.decks = {}; S.active = keep; }
  const before = fresh ? "" : sig();
  const prevVer = fresh ? null : Object.fromEntries(Object.values(S.decks).map(d => [d.id, d.ver]));
  if (!fresh) await fetchBases(data.decks, DS.remote);
  const rep = mergeDecks(data.decks || {}, DS.remote); keepBases(data.decks);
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
  knowDecks(data.decks);
  DS.remote = data.decks || {};
  DS.check = data.basedOn ? {rev, parent: data.basedOn} : null;
  DS.members = data.members || {}; friendSoon();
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
    setTimeout(cardPicsTidy, 15e3);
    if (!LEGACY) setTimeout(() => { try { ["command-zone-me", PKEY, KEY].forEach(k => localStorage.removeItem(k)); } catch {} idb.wipe(); }, 3000);
  }
  claimNewDecks();
  // the library's owner takes over decks made before decks had owners, so everyone sees them in the same folder
  if (DS.owner && DS.owner.me && DS.me) for (const d of Object.values(S.decks)) if (!d.owner && !d.deleted){ d.owner = {...DS.me}; touch(d); }
  if (drag){ DS.renderAfterDrag = true; return {ahead: aheadNow()}; }
  if (fresh || sig() !== before){ save(false); render(); }
  if (fresh){ plComeBack(); addComeBack(); orComeBack(); }
  return {ahead: aheadNow()};
}
/* Did another save land between a save (rev) and the version it was based on (parent)? Then the library doesn't have it: get it from the
   file's version history and merge it in. Everyone who opens a new version checks this, not only who made it: that person's app may be
   closed right after the upload. Only saves of the last minutes before it count: going back to an old version in Drive is on purpose. */
async function healSlipped(){
  const c = DS.check; if (!c) return false; let revs, changed = false; const F = `/drive/v3/files/${DS.file.id}/revisions`;
  try { revs = (await (await dfetch(`${F}?fields=revisions(id,modifiedTime)&pageSize=1000`)).json()).revisions || []; }
  catch (e){ if (e.message === "reconnect") throw e; if (e.status === 403 || e.status === 404) DS.check = null; return false; }      // otherwise: tried again with the next sync
  const i = revs.findIndex(x => x.id === c.rev), p = revs.findIndex(x => x.id === c.parent);
  if (i < 0){ if ((c.tries = (c.tries || 0) + 1) > 5) DS.check = null; return false; }           // not in the list yet
  const at = Date.parse(revs[i].modifiedTime) || 0, slipped = revs.slice(p < 0 ? Math.max(0, i - 5) : p + 1, i).filter(x => !at || !x.modifiedTime || at - Date.parse(x.modifiedTime) < 300e3);
  if (slipped.length){
    const get = revGet; let base = {};
    try {
      if (p >= 0) try { base = (await get(c.parent)).decks || {}; } catch (e){ if (e.message === "reconnect") throw e; }
      for (const x of slipped){
        let data; try { data = await get(x.id); } catch (e){ if (e instanceof SyntaxError) continue; throw e; }
        await storeImages(data.images); await picsFrom(data, x.id); if (artAhead()) changed = true; await fetchBases(data.decks, base); const rep = mergeDecks(data.decks || {}, base); keepBases(data.decks);
        if (rep.combined.length) syncLog(`Combined a save that landed at the same moment: ${rep.combined.join(", ")}`);
        if (["added", "updated", "conflicts", "restored", "combined", "kept"].some(k => rep[k].length)) changed = true;
        for (const [id, mm] of Object.entries(data.members || {})) if (!DS.members[id]) DS.members[id] = mm;
      }
    } catch (e){ if (changed){ save(false); render(); } if (e.message === "reconnect") throw e; return changed; }        // the rest: with the next sync
  }
  if (DS.check === c) DS.check = null;
  if (changed){ save(false); render(); }
  return changed;
}
/* Upload without losing anyone's work when several people save at once:
   1. right before uploading, if the file changed since we last merged it, merge it again;
   2. after uploading, look at the file's version history: if someone else's save landed just before ours, merge that version too
      and upload again (healSlipped). Every deck carries its full version history, so merging is safe.
   Only what was really in the upload counts as saved: a change made while it was on its way waits for the next one. */
async function drivePushNow(){
  for (let attempt = 0; attempt < 5; attempt++){
    const m0 = await (await dfetch(`/drive/v3/files/${DS.file.id}?fields=headRevisionId,modifiedTime&supportsAllDrives=true`)).json();
    if ((m0.headRevisionId || m0.modifiedTime) !== DS.rev){ DS.rev = null; await drivePull(); }
    if (DS.check) await healSlipped();
    const basedOn = DS.rev, saving = Object.values(S.decks).filter(d => DS.known && !DS.known.has(d.ver) && isMine(d)).map(displayName);
    const body = libraryPayload();
    // safety stop: an upload must keep every deck the library has (deleted ones stay as markers), never fewer
    const will = JSON.parse(body).decks || {}, lost = Object.keys(DS.remote || {}).filter(id => !will[id]);
    if (!DS.loaded || lost.length){ const e = new Error(`Safety stop: that save would have removed ${lost.length || "all"} deck(s) from the library, so it wasn't sent. Your decks in Drive are untouched; refresh the page.`); e.status = 409; throw e; }
    const {m, sent} = await sendLibrary(body); useMeta(m);
    DS.remote = sent; knowDecks(sent); keepBases(sent);
    DS.rev = m.headRevisionId || m.modifiedTime; DS.pushedAt = Date.now();
    if (saving.length) syncLog(`Saved ${saving.join(", ")}`);
    DS.check = basedOn ? {rev: DS.rev, parent: basedOn} : null;
    if (!(await healSlipped()) || !aheadNow()) break;
  }
  writeOutbox();
}
async function driveSync(push){
  if (!DS.token || !DS.file) return;
  if (DS.busy){ DS.again = DS.again || push || "pull"; return; }
  DS.busy = true; setDrive("syncing");
  try {
    let {ahead} = await drivePull();
    if (DS.check && await healSlipped()) ahead = aheadNow();
    if (!DS.permsAt || Date.now() - DS.permsAt > 120000){ DS.permsAt = Date.now(); loadPerms(); }
    if ((push || ahead) && DS.canEdit) await drivePushNow();
    if (DS.light){ DS.light = false; await drivePushNow(); }          // the pictures are safe in their pinned version: on with a file of only text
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
