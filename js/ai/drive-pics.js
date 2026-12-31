"use strict";
/* Your pictures in Google Drive, made by AI or uploaded: every one goes to MTG Deck Builder / Pictures / person / deck, so it stays, is there on all your devices, and never weighs
   on the shared deck file. The folder is the library owner's; friends it is shared with get their own folder in it
   (once they've pointed the app to it, see picsJoin). Nobody's pictures go anywhere else: until then they wait on the device. Also: how big the deck file is, and making room in it. */
/* The app may only see files it made itself (scope drive.file); it knows them by their appProperties "mtg", so you may rename and move them freely. */
const PDRV = {dirs: new Map(), files: new Map(), gone: null, busy: false, again: false, err: "", listed: false, t: 0, bytes: 0, join: false};
function picsDriveOn(){ return !!(driveUsable() && DS.token && DS.exp > Date.now() + 60e3); }
const DFILES = "/drive/v3/files", jsonHead = {"Content-Type": "application/json"}, driveJson = async (path, opts) => (await dfetch(path, opts)).json();
/* A folder of the app, found again by its role, made when it isn't there. The same request is never made twice at once. */
function driveDir(role, name, parent, from){
  if (!PDRV.dirs.has(role)) PDRV.dirs.set(role, (async () => {
    const q = `mimeType='application/vnd.google-apps.folder' and trashed=false and 'me' in owners and appProperties has { key='mtg' and value='${role}' }`, f = ((await driveJson(`${DFILES}?q=${encodeURIComponent(q)}&orderBy=createdTime&pageSize=5&fields=files(id,name,parents)`)).files || [])[0];
    // still where the app used to put it: to its new place (somewhere else = you moved it there: it stays)
    if (f && from && from !== parent && (f.parents || [])[0] === from) await dfetch(`${DFILES}/${f.id}?addParents=${parent}&removeParents=${from}&fields=id`, {method: "PATCH", headers: jsonHead, body: "{}"});
    if (f){ if ((role.startsWith("deck-") && f.name !== name) || f.name === "AI pictures") dfetch(`${DFILES}/${f.id}`, {method: "PATCH", headers: jsonHead, body: JSON.stringify({name})}).catch(() => {}); return f.id; }
    return (await driveJson(`${DFILES}?fields=id`, {method: "POST", headers: jsonHead, body: JSON.stringify({name, mimeType: "application/vnd.google-apps.folder", appProperties: {mtg: role}, ...(parent ? {parents: [parent]} : {})})})).id;
  })().catch(e => { PDRV.dirs.delete(role); throw e; }));
  return PDRV.dirs.get(role);
}
const ownLibrary = () => !!(DS.owner && DS.owner.me);
/* The library owner's Pictures folder; the others are told where it is through the deck file. */
async function ownPicsDir(){
  const root = await driveDir("root", "MTG Deck Builder"), pics = await driveDir("pics", "Pictures", root);
  tidyLibrary(root); if (DS.canEdit && DS.picsDir !== pics){ DS.picsDir = pics; driveSchedule(); } return pics;
}
/* For everybody else: that shared folder, once this person has shown it to the app (Google asks for that) and may add to it. */
async function sharedPicsDir(){
  if (!DS.picsDir) return null; let f = null;
  try { f = await driveJson(`${DFILES}/${DS.picsDir}?fields=id,trashed,capabilities(canAddChildren)&supportsAllDrives=true`); } catch (e){ if (e.status !== 404 && e.status !== 403) throw e; }
  const ok = !!(f && !f.trashed && f.capabilities && f.capabilities.canAddChildren); PDRV.join = !ok; return ok ? f.id : null;
}
/* Your folder with your name in it. */
const personDir = () => PDRV.person || (PDRV.person = (async () => {
  const own = ownLibrary(), all = own ? await ownPicsDir() : await sharedPicsDir(), me = DS.me || {}; if (!all) throw Object.assign(new Error("no folder yet"), {join: true});
  const was = own ? null : await driveOwn("pics"); if (was) PDRV.dirs.set("pics", Promise.resolve(was));          // one build put friends' pictures in their own Drive: they move over
  return driveDir("me-" + (me.id || "0"), me.name || "Me", all, was);
})().catch(e => { PDRV.person = null; throw e; }));
/* A folder of yours, only if there is one. */
const driveOwn = async role => (((await driveJson(`${DFILES}?q=${encodeURIComponent(`mimeType='application/vnd.google-apps.folder' and trashed=false and 'me' in owners and appProperties has { key='mtg' and value='${role}' }`)}&pageSize=1&fields=files(id)`)).files || [])[0] || {}).id || null;
const deckDir = async deck => { const me = await personDir(), d = S.decks[deck], old = PDRV.dirs.has("pics") ? await PDRV.dirs.get("pics") : null; return driveDir("deck-" + deck, d ? displayName(d) : "Other cards", me, old); };
/* Google only lets the app into a shared folder after you picked it once in Google's own window. */
async function picsJoin(){
  if (!picsDriveOn()){ toast("Sign in first"); return; }
  try {
    await loadPicker(); const G = google.picker, view = own => { const v = new G.DocsView(G.ViewId.FOLDERS).setIncludeFolders(true).setSelectFolderEnabled(true).setMimeTypes("application/vnd.google-apps.folder"); return own ? v.setFileIds(DS.picsDir) : v.setOwnedByMe(false); }, pb = new G.PickerBuilder();
    if (DS.user && DS.user.emailAddress) pb.setAuthUser(DS.user.emailAddress);
    pb.addView(view(true)).addView(view(false)).setOAuthToken(DS.token).setDeveloperKey(GDRIVE.apiKey).setAppId(GDRIVE.appId).setOrigin(location.protocol + "//" + location.host).setTitle("Pick the folder “Pictures”")
      .setCallback(d => { if (d.action !== G.Action.PICKED || !d.docs || !d.docs[0]) return; if (d.docs[0].id !== DS.picsDir){ toast("That’s another folder. Pick the one called Pictures"); return; } picsJoined(); }).build().setVisible(true);
  } catch (e){ toast("Couldn’t open the Google folder chooser. " + (e.message || "")); }
}
async function picsJoined(){
  PDRV.person = null; PDRV.dirs.clear(); PDRV.join = false;
  try { await personDir(); toast(PDRV.join ? "Google didn’t give access to that folder" : "Your pictures are in the shared folder now"); } catch { toast("Google Drive isn’t answering. Try again in a moment."); } picsSync(); if (!$("#picsScrim").hidden) picsDraw(true);
}
/* The deck file joins the folder, once, when it's yours and still lies loose in My Drive. Same file, same sharing. */
let tidied = false;
async function tidyLibrary(root){
  if (tidied || !DS.file || !DS.owner || !DS.owner.me) return; tidied = true;
  // Google doesn't let the app ask for "My Drive" itself, but the app's own folder was made right there: next to it = loose. In another folder = you put it there: it stays.
  try {
    const at = async id => ((await driveJson(`${DFILES}/${id}?fields=parents`)).parents || [])[0] || "", [f, my] = await Promise.all([at(DS.file.id), at(root)]);
    if (f !== root && f === my) await dfetch(`${DFILES}/${DS.file.id}?addParents=${root}${f ? `&removeParents=${f}` : ""}&fields=id`, {method: "PATCH", headers: jsonHead, body: "{}"});
  } catch (e){ if (e.message !== "reconnect") syncLog(`Couldn’t move the deck file into its folder: ${e.message}`); }
}
/* The deck folders from before there was one per person. */
const decksHome = async () => { for (const id of new Set(artAll().filter(x => x.v.gid).map(x => x.s.deck))) await deckDir(id); };
const cutBytes = (t, max) => { let s = String(t); while (new TextEncoder().encode(s).length > max) s = s.slice(0, -1); return s; };
async function picUpload(s, v){
  const src = await picGet(v.id); if (!src) { v.lost = true; return; }
  const blob = await (await fetch(src)).blob(), dir = await deckDir(s.deck), bd = "cz" + uid(), nm = aiFront(s.name);
  const meta = {name: `${nm}${v.mine ? " own" : ""} ${v.n}.${blob.type === "image/png" ? "png" : "jpg"}`.replace(/[\/\\:*?"<>|]/g, " "), parents: [dir], description: v.ask.slice(0, 2000), appProperties: {mtg: "pic", v: v.id, d: s.deck, c: cutBytes(nm, 110), n: String(v.n), k: v.kind, f: v.from, ...(v.used ? {u: "1"} : {}), ...(v.mine ? {m: "1"} : {}), ...(v.cid ? {i: v.cid} : {})}};
  const body = new Blob([`--${bd}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${bd}\r\nContent-Type: ${blob.type || "image/jpeg"}\r\n\r\n`, blob, `\r\n--${bd}--`]);
  const f = await driveJson("/upload/drive/v3/files?uploadType=multipart&fields=id,size", {method: "POST", headers: {"Content-Type": `multipart/related; boundary=${bd}`}, body});
  v.gid = f.id; v.bytes = +f.size || blob.size; PDRV.files.set(v.id, f.id); if (!verOf(s, v.id)) picGone(v); else { artSave(s); aiKeep.fade("pic|" + v.id); }          // (thrown away while it was on its way)
}
/* Thrown away: into Drive's own trash (30 days). Remembered until Drive knows. */
function picGone(v){ if (!v.gid) return; PDRV.files.delete(v.id); (PDRV.gone = PDRV.gone || new Set()).add(v.gid); aiKeep.set("gone", [...PDRV.gone]); picsSync(); }
/* What Drive has that this device doesn't, and the other way around. */
async function picsList(){
  const since = Date.now(), all = []; let page = "";
  do { const j = await driveJson(`${DFILES}?q=${encodeURIComponent("trashed=false and 'me' in owners and appProperties has { key='mtg' and value='pic' }")}&pageSize=1000&fields=nextPageToken,files(id,size,description,createdTime,appProperties)${page ? `&pageToken=${page}` : ""}`); all.push(...(j.files || [])); page = j.nextPageToken || ""; } while (page);
  const have = new Set(all.map(f => f.id));
  for (const f of all){
    const p = f.appProperties || {}; if (!p.v || !p.d || !p.c || PDRV.gone.has(f.id)) continue; PDRV.files.set(p.v, f.id); const id = artKey(p.d, p.c); let s = ART.get(id);
    if (!s){ const d = S.decks[p.d], own = d && !d.deleted && inThisDeck(d, p.c); s = {id, deck: p.d, name: own ? own.name : p.c, msgs: [], vers: [], refs: [], sel: "card", kind: "frame", card: own ? plainPrint(own) : null}; ART.set(id, s); }
    let v = verOf(s, p.v); if (!v){ v = {id: p.v, n: +p.n || 1, from: p.f || "card", ask: f.description || "", kind: p.k || "frame", refs: [], state: "ok", at: Date.parse(f.createdTime) || 0, used: p.u === "1", ...(p.m === "1" ? {mine: true} : {}), ...(p.i ? {cid: p.i} : {})}; s.vers.push(v); s.vers.sort((a, b) => !!b.mine - !!a.mine || a.n - b.n || (a.at || 0) - (b.at || 0)); }
    v.gid = f.id; v.bytes = +f.size || 0;
  }
  // thrown away on another device, or by you in Drive
  for (const s of ART.values()){ const n = s.vers.length; s.vers = s.vers.filter(v => !v.gid || have.has(v.gid) || (v.at || 0) > since - 60e3); if (s.vers.length !== n){ s.vers.forEach(k => { if (k.from !== "none" && k.from !== "card" && !verOf(s, k.from)) k.from = "card"; }); if (!verOf(s, s.sel) && s.sel !== "none") s.sel = "card"; artSave(s); } }
  PDRV.listed = true;
}
/* Everything that waits, one after the other; tried again by itself when Drive doesn't answer. */
async function picsSync(){
  if (PDRV.busy){ PDRV.again = true; return; } if (!picsDriveOn()) return; if (!DS.file || !DS.loaded){ clearTimeout(PDRV.t); PDRV.t = setTimeout(picsSync, 2000); return; }          // whose library it is comes with it
  PDRV.busy = true; clearTimeout(PDRV.t); const mine = ART; let ok = true;
  try {
    await artLoad(); if (!PDRV.gone) PDRV.gone = new Set((await aiKeep.get("gone")) || []);
    if (!PDRV.listed){ await picsList(); if (ownLibrary()) await ownPicsDir(); else await sharedPicsDir(); if (!PDRV.join && artAll().some(x => x.v.gid)){ await personDir(); await decksHome(); } artNews(); }
    for (const g of [...PDRV.gone]){ try { await dfetch(`${DFILES}/${g}`, {method: "PATCH", headers: jsonHead, body: JSON.stringify({trashed: true})}); } catch (e){ if (e.status !== 404 && e.status !== 403) throw e; } PDRV.gone.delete(g); aiKeep.set("gone", [...PDRV.gone]); }
    const marks = !PDRV.old && !PDRV.join && await ownBackfill();
    for (let x; (x = artAll().find(x => x.v.state === "ok" && !x.v.gid && !x.v.lost));) await picUpload(x.s, x.v);
    if (marks){ await dfetch(`${DFILES}/${marks}`, {method: "PATCH", headers: jsonHead, body: JSON.stringify({appProperties: {old: "1"}})}); PDRV.old = true; }
    PDRV.err = "";
  } catch (e){ ok = false; PDRV.err = e.message === "reconnect" || e.join ? "" : /storageQuota|quotaExceeded/i.test((e.reason || "") + e.message) ? "Your Google Drive is full, so new pictures only stay on this device." : "Google Drive isn’t answering. New pictures are safe on this device and go there by themselves."; if (e.message !== "reconnect") PDRV.t = setTimeout(() => { if (e.join) PDRV.person = null; picsSync(); }, 60e3); }
  PDRV.busy = false; if (!$("#picsScrim").hidden) picsDraw(); if (PDRV.again){ PDRV.again = false; if (ok) picsSync(); }
}
/* ---------- pictures you uploaded yourself ---------- */
/* Adds one to the card's pictures (at most 2560 px, without where a photo was taken). cid: the version of the card it is on. */
async function ownPicAdd(deck, card, cid, kind, src, used){
  const s = artOf(deck, card); if (s.vers.some(v => v.mine && v.cid === cid && v.len === src.length)) return null;
  s.vers.forEach(k => { if (k.cid === cid) k.cid = null; if (used && k.used){ k.used = false; picMark(k, false); } });
  const v = {id: uid(), n: Math.max(0, ...s.vers.filter(v => v.mine).map(v => v.n || 0)) + 1, mine: true, from: "none", ask: "Uploaded", kind, state: "ok", cid, len: src.length, used, at: Date.now()};
  picKeep(v.id, src.startsWith("data:image/png") && src.length < 3e6 ? src : await aiSend(src, 2560, .9)); s.vers.unshift(v); artSave(s); return v;
}
/* A card was saved: the pictures uploaded for it join the others. */
async function ownPics(v, chosen){
  const d = cur(), own = v.own; if (!own || !d) return; v.own = null;
  for (const k of v.custs) if (own[k.cid]) try { await ownPicAdd(d.id, k.custBase, k.cid, k.mode, own[k.cid], !!chosen && chosen.cid === k.cid); } catch {}
  artNews(); picsSync();
}
/* Once per person: pictures uploaded before there was a folder for them. Gives the folder to mark when they are all there. */
async function ownBackfill(){
  if (!ownDecks().some(d => cardsWithArt(d).length)) return null;
  const dir = await personDir(), f = await driveJson(`${DFILES}/${dir}?fields=appProperties`); if (f.appProperties && f.appProperties.old === "1"){ PDRV.old = true; return null; }
  for (const d of ownDecks()) for (const c of cardsWithArt(d)) for (const k of c.custs || [c.cust]){
    const cid = k && (k.cid || k.key), src = k && k.artKey && IMG.get(k.artKey), s = ART.get(artKey(d.id, c.name)); if (!src || (s && s.vers.some(v => v.cid === cid || (v.used && !v.mine && !v.cid)))) continue;
    try { await ownPicAdd(d.id, plainPrint(k.base || c), cid, k.mode || "frame", src, !!c.custom && (c.custom.cid || c.custom.key) === cid); } catch {}
  }
  return dir;
}
/* Marks in Drive which picture is on the card, so your other devices know. */
const picMark = (v, on) => { if (v.gid && picsDriveOn()) dfetch(`${DFILES}/${v.gid}`, {method: "PATCH", headers: jsonHead, body: JSON.stringify({appProperties: {u: on ? "1" : null}})}).catch(() => {}); };
async function picFetchDrive(id){
  const g = PDRV.files.get(id); if (!g || !picsDriveOn()) return "";
  try { const src = await fileUrl(await (await dfetch(`${DFILES}/${g}?alt=media`)).blob()); return src.startsWith("data:image/") ? src : src.replace(/^data:[^;,]*/, "data:image/jpeg"); } catch { return ""; }
}
function picsDriveForget(){ clearTimeout(PDRV.t); Object.assign(PDRV, {dirs: new Map(), files: new Map(), gone: null, again: false, err: "", listed: false, person: null, join: false, old: false}); tidied = false; }

/* ---------- how big it all is, and making room ---------- */
const mb = b => b >= 9.95e6 ? `${Math.round(b / 1e6)} MB` : b >= 1e5 ? `${(b / 1e6).toFixed(1)} MB` : b > 0 ? "under 0.1 MB" : "0 MB";
/* From here on the deck file gets slow to save on a phone. */
const LIB_BIG = 30e6;
const libBytes = () => DS.size || [...usedImageKeys()].reduce((a, k) => a + (IMG.get(k) || "").length, 0);
const cardsWithArt = d => [d.commander, d.partner, ...d.cards.map(c => c.card), ...(d.tokens || []).map(c => c.card)].filter(c => c && (c.custs || c.cust || c.custom));
const ownDecks = () => Object.values(S.decks).filter(d => !d.deleted && isMine(d));
/* Versions saved on your cards that aren't the one in use. */
const spareVersions = () => ownDecks().flatMap(d => cardsWithArt(d).filter(c => c.custs).flatMap(c => c.custs.filter(k => !c.custom || (k.cid || k.key) !== (c.custom.cid || c.custom.key)).map(k => ({d, c, k}))));
const bigPics = () => { const m = new Set(); for (const d of ownDecks()) for (const k of deckImageKeys(d)) if ((IMG.get(k) || "").length > 9e5) m.add(k); return [...m]; };
function openRoom(){
  const spare = spareVersions(), sb = spare.reduce((a, {k}) => a + [k.key, k.artKey].reduce((b, i) => b + (IMG.get(i) || "").length, 0), 0), big = bigPics(), bb = big.reduce((a, k) => a + IMG.get(k).length, 0); C = {report: true};
  $("#confirmModal").innerHTML = `<div class="modal-body room"><h2>Make room in the deck file</h2><p>It’s ${mb(libBytes())} now. The whole file is sent with every save, so a smaller one saves faster, above all on a phone.</p>
    <div class="rm-row"><span><b>Store pictures smaller</b><small>${big.length ? `${big.length} pictures (${mb(bb)}) take about half the room. You won’t see a difference on screen or in print.` : "All your pictures are already stored small."}</small></span><button class="btn" data-room="small" ${big.length ? "" : "disabled"}>Do it</button></div>
    <div class="rm-row"><span><b>Remove versions you don’t use</b><small>${spare.length ? `${spare.length} saved versions that aren’t on a card (${mb(sb)}). The ones on your cards stay.` : "There are none."}</small></span><button class="btn" data-room="spare" ${spare.length ? "" : "disabled"}>Remove</button></div>
    <div class="row"><button class="btn primary" data-c="no">Done</button></div></div>`; showScrim("#confirmScrim");
}
$("#confirmModal").addEventListener("click", async e => {
  const b = e.target.closest("[data-room]"); if (!b) return; if (gated()){ toast("Sign in first"); return; } b.disabled = true;
  if (b.dataset.room === "spare"){ const ds = new Set(); for (const {d, c, k} of spareVersions()){ c.custs = c.custs.filter(x => x !== k); if (!c.custs.length) delete c.custs; ds.add(d); } ds.forEach(touch); render(); toast("Removed"); }
  else { b.textContent = "Working…"; const n = await shrinkPics(p => { b.textContent = `${p} %`; }); render(); toast(n ? `${n} pictures stored smaller` : "They were already as small as they get"); }
  openRoom();
});
/* The same picture with less data. New key: every device then fetches the new one instead of keeping the old. */
async function smallerPic(src, max, q){
  const im = await loadImage(src), s = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), cv = document.createElement("canvas"); cv.width = Math.round(im.naturalWidth * s); cv.height = Math.round(im.naturalHeight * s);
  const x = cv.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(im, 0, 0, cv.width, cv.height); return cv.toDataURL("image/jpeg", q);
}
async function shrinkPics(tell){
  const keys = bigPics(), now = new Map(); let i = 0;
  for (const k of keys){ tell(Math.round(i++ / keys.length * 100)); try { const old = IMG.get(k), art = k.startsWith("art_"), src = await smallerPic(old, art ? 1400 : 1872, art ? .85 : .86); if (src.length < old.length * .85){ const id = (art ? "art_" : "img_") + uid(); IMG.set(id, src); await idb.set(id, src); now.set(k, id); } } catch {} }
  if (now.size) for (const d of ownDecks()){ let hit = false; const to = (o, f) => { if (o && now.has(o[f])){ o[f] = now.get(o[f]); hit = true; } }; for (const c of cardsWithArt(d)){ to(c.custom, "key"); for (const k of [...(c.custs || []), c.cust]){ to(k, "key"); to(k, "artKey"); } } if (hit) touch(d); }
  return now.size;
}
/* Once, when the deck file has become big; again only when it doubled since. */
function libCheck(){ const b = DS.size || 0; if (b < LIB_BIG){ if (UI.libBig){ UI.libBig = 0; saveUI(); } return; } if (!DS.canEdit || (UI.libBig && b < UI.libBig * 2)) return; UI.libBig = b; saveUI(); toast(`The deck file is ${mb(b)} because of the pictures on your cards. Make room: tap the cloud`); }

/* ---------- what's left at Google ----------
   Google gives no app your balance (there is no request for it); its own page shows it. */
function openBalance(){
  C = {report: true}; $("#confirmModal").innerHTML = `<div class="modal-body"><h2>Your credit at Google</h2><p>Google doesn’t let apps read what you have left. Its own page always shows it: your monthly credit, when it runs out, and your own money.</p><p>${AI.spent > 0 ? `Since you opened the app: ${aiCostText().toLowerCase()}, worked out from Google’s prices.` : "Nothing used since you opened the app."}</p>
    <div class="row"><button class="btn" data-c="no">Close</button><a class="btn primary" href="https://aistudio.google.com/billing" target="_blank" rel="noopener">See what’s left ↗</a></div></div>`; showScrim("#confirmScrim");
}
document.addEventListener("click", e => { if (e.target.closest(".ai-cost")) openBalance(); else if (e.target.closest("[data-openroom]")) openRoom(); else if (e.target.closest("[data-picsjoin]")) picsJoin(); else if (e.target.closest("[data-openpics]")){ closeSyncPop(); openPics(); } });
