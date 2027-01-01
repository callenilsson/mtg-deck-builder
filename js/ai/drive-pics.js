"use strict";
/* Pictures in Google Drive: MTG Deck Builder / Pictures / card / "Version 3 - person - deck", all in the library owner's Drive, so they never weigh on the shared deck file. The owner's own go there as they are made or uploaded.
   Friends do nothing and nothing is ever put in their Drive: Google would make them pick the folder by hand first. All their custom art, on a card or not, travels with the deck file (card-pics.js:
   DS.art; here such a picture's `gid` is "lib:" + its key), and the owner's app copies it into the folder (friendPics). Everything stays until somebody throws it away. Also: how big the deck file is, and making room in it. */
/* The app may only see files it made itself (scope drive.file); it knows them by their appProperties "mtg", so you may rename and move them freely. */
const PDRV = {dirs: new Map(), cards: null, files: new Map(), gone: null, busy: false, again: false, err: "", listed: false, t: 0, bytes: 0, ft: 0};
function picsDriveOn(){ return !!(driveUsable() && DS.token && DS.exp > Date.now() + 60e3); }
/* A folder of the app, found again by its role, made when it isn't there. The same request is never made twice at once. */
function driveDir(role, name, parent, from){
  if ((role === "root" || role === "pics") && !ownLibrary()) return Promise.reject(new Error("only in the library owner's Drive"));          // never a folder of its own in a friend's Drive
  if (!PDRV.dirs.has(role)) PDRV.dirs.set(role, (async () => {
    const q = `mimeType='application/vnd.google-apps.folder' and trashed=false and 'me' in owners and appProperties has { key='mtg' and value='${role}' }`, f = ((await driveJson(`${DFILES}?q=${encodeURIComponent(q)}&orderBy=createdTime&pageSize=5&fields=files(id,name,parents)`)).files || [])[0];
    // still where the app used to put it: to its new place (somewhere else = you moved it there: it stays)
    if (f && from && from !== parent && (f.parents || [])[0] === from) await dfetch(`${DFILES}/${f.id}?addParents=${parent}&removeParents=${from}&fields=id`, {method: "PATCH", headers: jsonHead, body: "{}"});
    if (f){ if (f.name === "AI pictures") dfetch(`${DFILES}/${f.id}`, {method: "PATCH", headers: jsonHead, body: JSON.stringify({name})}).catch(() => {}); return f.id; }
    return (await driveJson(`${DFILES}?fields=id`, {method: "POST", headers: jsonHead, body: JSON.stringify({name, mimeType: "application/vnd.google-apps.folder", appProperties: {mtg: role}, ...(parent ? {parents: [parent]} : {})})})).id;
  })().catch(e => { PDRV.dirs.delete(role); throw e; }));
  return PDRV.dirs.get(role);
}
const ownLibrary = () => !!(DS.owner && DS.owner.me);
/* The library owner's Pictures folder. */
async function ownPicsDir(){ const root = await driveDir("root", "MTG Deck Builder"), pics = await driveDir("pics", "Pictures", root); tidyLibrary(root); return pics; }
/* One folder per card, whoever and whichever deck its pictures are from: so they are easy to find again (the owner's wish). All of them are looked up with one question; `dir: "card"` marks them. */
const fileName = t => String(t).replace(/[\/\\:*?"<>|]/g, " ").trim();
function cardDirs(){
  return PDRV.cards = PDRV.cards || (async () => {
    let page = ""; do { const j = await driveJson(`${DFILES}?q=${encodeURIComponent("mimeType='application/vnd.google-apps.folder' and trashed=false and 'me' in owners and appProperties has { key='dir' and value='card' }")}&orderBy=createdTime&pageSize=1000&fields=nextPageToken,files(id,appProperties)${page ? `&pageToken=${page}` : ""}`); for (const f of j.files || []) if (!PDRV.dirs.has(f.appProperties.mtg)) PDRV.dirs.set(f.appProperties.mtg, Promise.resolve(f.id)); page = j.nextPageToken || ""; } while (page);
  })().catch(e => { PDRV.cards = null; throw e; });
}
const cardRole = name => { const n = aiFront(name).toLowerCase(), t = n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); return "c-" + (t || [...n].map(x => x.codePointAt(0).toString(36)).join("-") || "card").slice(0, 90); };
async function cardDir(name){
  const pics = await ownPicsDir(), role = cardRole(name); await cardDirs();
  if (!PDRV.dirs.has(role)) PDRV.dirs.set(role, driveJson(`${DFILES}?fields=id`, {method: "POST", headers: jsonHead, body: JSON.stringify({name: fileName(aiFront(name)) || "Card", mimeType: "application/vnd.google-apps.folder", parents: [pics], appProperties: {mtg: role, dir: "card"}})}).then(f => f.id).catch(e => { PDRV.dirs.delete(role); throw e; }));
  return PDRV.dirs.get(role);
}
/* "Version 3 - Calle - Squirrels.jpg" */
const picName = (what, who, deck, png) => `${fileName([what, String(who || "").split(" ")[0], S.decks[deck] && displayName(S.decks[deck])].filter(Boolean).join(" - ")).slice(0, 150)}.${png ? "png" : "jpg"}`;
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
/* Once: pictures from before there was a folder per card (Pictures / person / deck) move to their card's folder. Only those that still lie where the app put them; what you moved or renamed yourself stays so.
   The old folders are gathered in "Old folders", never thrown away by the app: it can't see whether you put something of your own in them. Stopped halfway, it goes on the next time. */
async function cardsHome(){
  const pics = await ownPicsDir(), mark = (await driveJson(`${DFILES}/${pics}?fields=appProperties`)).appProperties || {}; if (mark.old === "1") PDRV.old = true; if (mark.by === "card") return;
  const all = async (q, f) => { const l = []; let page = ""; do { const j = await driveJson(`${DFILES}?q=${encodeURIComponent(q)}&pageSize=1000&fields=nextPageToken,files(${f})${page ? `&pageToken=${page}` : ""}`); l.push(...(j.files || [])); page = j.nextPageToken || ""; } while (page); return l; }, role = f => (f.appProperties || {}).mtg || "";
  const inside = id => all(`'${id}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`, "id,appProperties"), top = (await inside(pics)).filter(f => /^(me|deck)-/.test(role(f))), olds = [...top]; for (const f of top) olds.push(...(await inside(f.id)).filter(f => /^deck-/.test(role(f))));
  const from = new Set([pics, ...olds.map(f => f.id)]), move = []; for (const k of ["pic", "card"]) move.push(...(await all(`trashed=false and 'me' in owners and appProperties has { key='mtg' and value='${k}' }`, "id,name,parents,appProperties")).filter(f => from.has((f.parents || [])[0])));
  for (const f of move){
    const p = f.appProperties, d = S.decks[p.d], auto = new RegExp("^.+?( own)? \\d+\\.(jpg|png)$").test(f.name) && f.name.startsWith(fileName(aiFront(p.c)).slice(0, 40)), who = p.mtg === "pic" ? (DS.me || {}).name : ownerName(d);
    await dfetch(`${DFILES}/${f.id}?addParents=${await cardDir(p.c || "Card")}&removeParents=${f.parents[0]}&fields=id`, {method: "PATCH", headers: jsonHead, body: JSON.stringify(auto ? {name: picName(`${p.mtg === "card" ? "Picture" : p.m === "1" ? "Uploaded" : "Version"} ${p.n || 1}`, who, p.d, /png$/.test(f.name))} : {})});
  }
  if (top.length){ const old = await driveDir("old", "Old folders", pics); for (const f of top) await dfetch(`${DFILES}/${f.id}?addParents=${old}&removeParents=${pics}&fields=id`, {method: "PATCH", headers: jsonHead, body: "{}"}); }
  const had = mark.old === "1" || top.some(f => role(f) === "me-" + DS.me.id && f.appProperties.old === "1"); await dfetch(`${DFILES}/${pics}`, {method: "PATCH", headers: jsonHead, body: JSON.stringify({appProperties: {by: "card", ...(had ? {old: "1"} : {})}})}); PDRV.old = had;
}
const cutBytes = (t, max) => { let s = String(t); while (new TextEncoder().encode(s).length > max) s = s.slice(0, -1); return s; };
async function driveUpload(meta, blob){
  const bd = "cz" + uid(), body = new Blob([`--${bd}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${bd}\r\nContent-Type: ${blob.type || "image/jpeg"}\r\n\r\n`, blob, `\r\n--${bd}--`]);
  return driveJson("/upload/drive/v3/files?uploadType=multipart&fields=id,size", {method: "POST", headers: {"Content-Type": `multipart/related; boundary=${bd}`}, body});
}
async function picUpload(s, v){
  const src = await picGet(v.id); if (!src) { v.lost = true; return; }
  const blob = await (await fetch(src)).blob(), nm = aiFront(s.name), dir = await cardDir(nm);
  const meta = {name: picName(`${v.mine ? "Uploaded" : "Version"} ${v.n}`, (DS.me || {}).name, s.deck, blob.type === "image/png"), parents: [dir], description: v.ask.slice(0, 2000), appProperties: {mtg: "pic", v: v.id, d: s.deck, c: cutBytes(nm, 110), n: String(v.n), k: v.kind, f: v.from, ...(v.used ? {u: "1"} : {}), ...(v.mine ? {m: "1"} : {}), ...(v.cid ? {i: v.cid} : {})}};
  const f = await driveUpload(meta, blob);
  v.gid = f.id; v.bytes = +f.size || blob.size; PDRV.files.set(v.id, f.id); if (!verOf(s, v.id)) picGone(v); else { artSave(s); aiKeep.fade("pic|" + v.id); }          // (thrown away while it was on its way)
}
const inLib = v => String(v.gid || "").startsWith("lib:");
/* A friend's pictures: into the deck file, a few at a time, until it is certain that Drive has them. */
async function libUpload(){
  for (let l; (l = artAll().filter(x => x.v.state === "ok" && !inLib(x.v) && !x.v.lost && !((DS.art || {})[x.v.id] || {}).x)).length;){
    const pack = []; let sum = 0;
    for (const {s, v} of l){
      if (pack.length >= 12 || sum > 12e6) break; const d = S.decks[s.deck], on = v.mine && v.cid && d && !d.deleted && cardsWithArt(d).flatMap(custList).find(k => k.cid === v.cid && k.artKey); let key = on && on.artKey;          // an uploaded one that is on a card is stored already
      if (!key){ const src = await picGet(v.id); if (!src){ if (v.gid) throw new Error("not reachable now"); v.lost = true; continue; } key = "art_p" + v.id.replace(/[^\w-]/g, ""); if (!(DS.pics || {})[key]){ const q = src.length > 9e5 ? await aiSend(src, 2560, .9) : src; IMG.set(key, q); sum += q.length; v.bytes = Math.round(q.length * .75); } }
      artSet(v.id, {o: DS.me.id, a: key, d: s.deck, c: aiFront(s.name), n: v.n || 1, k: v.kind, f: v.from, q: String(v.ask || "").slice(0, 200), t: v.at || Date.now(), b: v.bytes || 0, ...(v.mine ? {m: 1} : {}), ...(v.cid ? {i: v.cid} : {}), ...(v.used ? {u: 1} : {})}); pack.push({s, v, key, on});
    }
    if (!pack.length) continue; const safe = k => (DS.pics || {})[k] || (DS.inFile && DS.inFile.has(k)) || pack.some(p => p.key === k && p.on);
    driveSync(true); for (let i = 0; i < 240 && !(pack.every(p => safe(p.key)) && !artAhead()); i++){ await sleep(250); if (!DS.busy && DS.status === "error") break; }
    if (artAhead() || !pack.every(p => safe(p.key))) throw new Error("not saved yet");
    for (const {s, v, key, on} of pack){ v.gid = "lib:" + key; PDRV.files.set(v.id, v.gid); if (!on && (DS.pics || {})[key]) IMG.delete(key); if (!verOf(s, v.id)) picGone(v); else { artSave(s); aiKeep.fade("pic|" + v.id); } }
    artNews();
  }
}
/* Friends: pictures on cards that aren't in the list yet (from before there was one). They are stored already, so this only names them. */
function libBackfill(){
  const known = new Set(Object.values(DS.art || {}).map(a => a.a)), n = new Map();
  for (const d of ownDecks()) for (const c of cardsWithArt(d)) for (const k of c.custs || []) if (k.artKey && !k.by && !known.has(k.artKey) && !artAll().some(x => x.v.cid === k.cid || (x.s.id === artKey(d.id, c.name) && x.v.used && !x.v.mine && !x.v.cid))){ known.add(k.artKey); const id = artKey(d.id, c.name), i = (n.get(id) || artAll().filter(x => x.s.id === id && x.v.mine).length) + 1; n.set(id, i); artSet(uid(), {o: DS.me.id, a: k.artKey, d: d.id, c: aiFront(c.name), n: i, k: k.mode || "frame", f: "none", q: "Uploaded", t: Date.now(), m: 1, i: k.cid, ...(c.custom && c.custom.cid === k.cid ? {u: 1} : {})}); }
}
/* Pictures that only this device has. */
const artUnsaved = () => artAll().filter(x => x.v.state === "ok" && !x.v.gid && !x.v.lost).length;
/* Thrown away: into Drive's own trash (30 days). Remembered until Drive knows. */
function picGone(v){ if (!v.gid) return; PDRV.files.delete(v.id); if (inLib(v)){ artSet(v.id, {x: Date.now()}); driveSchedule(); return; } (PDRV.gone = PDRV.gone || new Set()).add(v.gid); aiKeep.set("gone", [...PDRV.gone]); picsSync(); }
/* What Drive has that this device doesn't, and the other way around. */
async function picsList(){
  const since = Date.now(), all = [], own = ownLibrary(); let page = "";
  if (!own){ libBackfill(); for (const [v, a] of Object.entries(DS.art || {})) if (a.o === DS.me.id && !a.x) all.push({id: "lib:" + a.a, size: a.b, description: a.q, createdTime: new Date(a.t).toISOString(), appProperties: {v, d: a.d, c: a.c, n: String(a.n), k: a.k, f: a.f, ...(a.u ? {u: "1"} : {}), ...(a.m ? {m: "1"} : {}), ...(a.i ? {i: a.i} : {})}}); }
  do { const j = await driveJson(`${DFILES}?q=${encodeURIComponent("trashed=false and 'me' in owners and appProperties has { key='mtg' and value='pic' }")}&pageSize=1000&fields=nextPageToken,files(id,size,description,createdTime,appProperties)${page ? `&pageToken=${page}` : ""}`); all.push(...(j.files || [])); page = j.nextPageToken || ""; } while (page);
  const have = new Set(all.map(f => f.id)); if (!own) for (const {v} of artAll()) if (inLib(v) && !(DS.art || {})[v.id]) v.gid = null;          // the list doesn't know it (any more): saved again
  for (const f of all){
    const p = f.appProperties || {}; if (!p.v || !p.d || !p.c || PDRV.gone.has(f.id) || (!own && !f.id.startsWith("lib:") && (DS.art || {})[p.v])) continue; PDRV.files.set(p.v, f.id); const id = artKey(p.d, p.c); let s = ART.get(id);
    if (!s){ const d = S.decks[p.d], own = d && !d.deleted && inThisDeck(d, p.c); s = {id, deck: p.d, name: own ? own.name : p.c, msgs: [], vers: [], refs: [], sel: "card", kind: "frame", card: own ? plainPrint(own) : null}; ART.set(id, s); }
    let v = verOf(s, p.v), fresh = null; if (!v){ v = fresh = {id: p.v, n: +p.n || 1, from: p.f || "card", ask: f.description || "", kind: p.k || "frame", refs: [], state: "ok", at: Date.parse(f.createdTime) || 0, used: p.u === "1", ...(p.m === "1" ? {mine: true} : {}), ...(p.i ? {cid: p.i} : {})}; s.vers.push(v); s.vers.sort((a, b) => !!b.mine - !!a.mine || a.n - b.n || (a.at || 0) - (b.at || 0)); }
    if (!v.gid && f.id.startsWith("lib:") && fresh !== v && !(DS.pics || {})[f.id.slice(4)]) continue;          // on the list, but the picture itself didn't make it before the app was closed: this device still has it, so it goes up again
    v.gid = f.id; v.bytes = +f.size || 0;
  }
  // thrown away on another device, or by you in Drive
  for (const s of ART.values()){ const n = s.vers.length; s.vers = s.vers.filter(v => !(!own && ((DS.art || {})[v.id] || {}).x) && (!v.gid || have.has(v.gid) || (v.at || 0) > since - 60e3)); if (s.vers.length !== n){ s.vers.forEach(k => { if (k.from !== "none" && k.from !== "card" && !verOf(s, k.from)) k.from = "card"; }); if (!verOf(s, s.sel) && s.sel !== "none") s.sel = "card"; artSave(s); } }
  PDRV.listed = true;
}
/* The owner's app copies everybody else's custom art into the folder, each picture once (a = its key), on a card or not. Quietly, a few at a time. What they threw away goes to the trash there too. */
async function friendPics(){
  const todo = new Map(), me = (DS.me || {}).id, add = (key, deck, card, who, what) => { if (!todo.has(key)) todo.set(key, {key, deck, card, who, what}); };
  const theirs = Object.values(DS.art || {}).filter(a => a.o && a.o !== me && a.a); for (const a of theirs) if (!a.x){ const o = (S.decks[a.d] || {}).owner; add(a.a, a.d, a.c || "Card", o && o.id === a.o ? o : {id: a.o, name: ((DS.members || {})[a.o] || {}).name || "Friend"}, `${a.m ? "Uploaded" : "Version"} ${a.n || 1}`); }
  for (const d of Object.values(S.decks)) if (!d.deleted && d.owner && !isMine(d)) for (const c of cardsWithArt(d)) for (const k of custList(c)) if (k.artKey && !k.by) add(k.artKey, d.id, c.name, d.owner);
  if (!todo.size && !theirs.length) return; const have = new Map(), names = new Map(); let page = "";
  do { const j = await driveJson(`${DFILES}?q=${encodeURIComponent("'me' in owners and appProperties has { key='mtg' and value='card' }")}&pageSize=1000&fields=nextPageToken,files(id,trashed,appProperties)${page ? `&pageToken=${page}` : ""}`); for (const f of j.files || []){ const p = f.appProperties || {}; have.set(p.a, f); names.set(p.d + p.c, Math.max(names.get(p.d + p.c) || 0, +p.n || 1)); } page = j.nextPageToken || ""; } while (page);          // (thrown away ones too: they don't come back)
  for (const a of theirs) if (a.x && !todo.has(a.a)){ const f = have.get(a.a); if (f && !f.trashed) await dfetch(`${DFILES}/${f.id}`, {method: "PATCH", headers: jsonHead, body: JSON.stringify({trashed: true})}); }
  const next = [...todo.values()].filter(x => !have.has(x.key)); let left = 0;
  for (const {key, deck, card, who, what} of next.slice(0, 40)){
    const had = IMG.has(key); await needPics([key]); const src = IMG.get(key); if (!src){ left++; continue; } const nm = cutBytes(aiFront(card), 110), id = deck + nm, n = (names.get(id) || 0) + 1, blob = await (await fetch(src)).blob();
    await driveUpload({name: picName(what || `Picture ${n}`, who.name, deck, blob.type === "image/png"), parents: [await cardDir(card)], appProperties: {mtg: "card", a: key, d: deck, c: nm, n: String(n)}}, blob); names.set(id, n); if (!had && key.startsWith("art_p") && (DS.pics || {})[key]) IMG.delete(key);
  }
  if (next.length > 40 && left < 40) friendSoon();
}
/* A little after new decks or pictures came in. */
function friendSoon(){ if (!ownLibrary() && PDRV.listed) return; clearTimeout(PDRV.ft); PDRV.ft = setTimeout(picsSync, 15e3); }
/* Everything that waits, one after the other; tried again by itself when Drive doesn't answer. */
async function picsSync(){
  if (PDRV.busy){ PDRV.again = true; return; } if (!picsDriveOn()) return; if (!DS.file || !DS.loaded || !DS.me){ clearTimeout(PDRV.t); PDRV.t = setTimeout(picsSync, 2000); return; }          // whose library it is comes with it
  PDRV.busy = true; clearTimeout(PDRV.t); const own = ownLibrary(); let ok = true;
  try {
    await artLoad(); if (!PDRV.art){ const k = await aiKeep.get("artlist"); if (k && k.file === DS.file.id) artMerge(k.art); PDRV.art = true; } if (!PDRV.gone) PDRV.gone = new Set((await aiKeep.get("gone")) || []);
    if (!PDRV.listed){ await picsList(); if (own) await cardsHome(); artNews(); }
    for (const g of [...PDRV.gone]){ try { await dfetch(`${DFILES}/${g}`, {method: "PATCH", headers: jsonHead, body: JSON.stringify({trashed: true})}); } catch (e){ if (e.status !== 404 && e.status !== 403) throw e; } PDRV.gone.delete(g); aiKeep.set("gone", [...PDRV.gone]); }
    if (own){
    const marks = !PDRV.old && await ownBackfill();
    for (let x; (x = artAll().find(x => x.v.state === "ok" && !x.v.gid && !x.v.lost));) await picUpload(x.s, x.v);
    if (marks){ await dfetch(`${DFILES}/${marks}`, {method: "PATCH", headers: jsonHead, body: JSON.stringify({appProperties: {old: "1"}})}); PDRV.old = true; }
    await friendPics();
    } else await libUpload();
    PDRV.err = "";
  } catch (e){ ok = false; PDRV.err = e.message === "reconnect" ? "" : /storageQuota|quotaExceeded/i.test((e.reason || "") + e.message) ? "Google Drive is full, so new pictures only stay on this device." : "Google Drive isn’t answering. New pictures are safe on this device and go there by themselves."; if (e.message !== "reconnect") PDRV.t = setTimeout(picsSync, 60e3); }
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
  for (const k of v.custs) if (own[k.cid]) try { const p = await ownPicAdd(d.id, k.custBase, k.cid, k.mode, own[k.cid], !!chosen && chosen.cid === k.cid); if (p && k.chat) p.chat = k.chat; } catch {}
  artNews(); picsSync();
}
/* Once per person: pictures uploaded before there was a folder for them. Gives the folder to mark when they are all there. */
async function ownBackfill(){
  if (!ownDecks().some(d => cardsWithArt(d).length)) return null;
  const dir = await ownPicsDir();
  for (const d of ownDecks()) for (const c of cardsWithArt(d)) for (const k of c.custs || [c.cust]){
    if (k && (k.by || k.of)) continue;          // taken over from another deck: it is there already
    if (k && k.artKey) await needPics([k.artKey]); const cid = k && (k.cid || k.key), src = k && k.artKey && IMG.get(k.artKey), s = ART.get(artKey(d.id, c.name)); if (!src || (s && s.vers.some(v => v.cid === cid || (v.used && !v.mine && !v.cid)))) continue;
    try { await ownPicAdd(d.id, plainPrint(k.base || c), cid, k.mode || "frame", src, !!c.custom && (c.custom.cid || c.custom.key) === cid); } catch {}
  }
  return dir;
}
/* Marks in Drive which picture is on the card, so your other devices know. */
const picMark = (v, on) => { if (inLib(v)){ artSet(v.id, {u: on ? 1 : 0}); driveSchedule(); } else if (v.gid && picsDriveOn()) dfetch(`${DFILES}/${v.gid}`, {method: "PATCH", headers: jsonHead, body: JSON.stringify({appProperties: {u: on ? "1" : null}})}).catch(() => {}); };
async function picFetchDrive(id){
  const g = PDRV.files.get(id); if (!g || !picsDriveOn()) return ""; if (g.startsWith("lib:")){ const k = g.slice(4); await needPics([k]); return IMG.get(k) || ""; }
  try { const src = await fileUrl(await (await dfetch(`${DFILES}/${g}?alt=media`)).blob()); return src.startsWith("data:image/") ? src : src.replace(/^data:[^;,]*/, "data:image/jpeg"); } catch { return ""; }
}
function picsDriveForget(){ clearTimeout(PDRV.t); clearTimeout(PDRV.ft); Object.assign(PDRV, {dirs: new Map(), cards: null, files: new Map(), gone: null, again: false, err: "", listed: false, art: false, old: false}); tidied = false; }

/* ---------- how big it all is, and making room ---------- */
const libBytes = () => DS.size || [...usedImageKeys()].reduce((a, k) => a + (IMG.get(k) || "").length, 0);
/* Versions saved on your cards that aren't the one in use. */
const spareVersions = () => ownDecks().flatMap(d => cardsWithArt(d).filter(c => c.custs).flatMap(c => c.custs.filter(k => !c.custom || (k.cid || k.key) !== (c.custom.cid || c.custom.key)).map(k => ({d, c, k}))));
const bigPics = () => { const m = new Set(); for (const d of ownDecks()) for (const k of deckImageKeys(d)) if ((IMG.get(k) || "").length > 9e5 && (k.startsWith("art_") || !cardsWithArt(d).some(c => custList(c).some(v => v.key === k && v.re)))) m.add(k); return [...m]; };
function openRoom(){
  const spare = spareVersions(), sb = spare.reduce((a, {k}) => a + [k.key, k.artKey].reduce((b, i) => b + (IMG.get(i) || "").length, 0), 0), big = bigPics(), bb = big.reduce((a, k) => a + IMG.get(k).length, 0); C = {report: true};
  $("#confirmModal").innerHTML = `<div class="modal-body room"><h2>Make room in the deck file</h2><p>It’s ${mb(libBytes())} now. The whole file is sent with every save, so a smaller one saves faster, above all on a phone.</p>
    <div class="rm-row"><span><b>Store pictures smaller</b><small>${big.length ? `${big.length} pictures (${mb(bb)}) can be stored smaller, so they load faster. You won’t see a difference on screen or in print.` : "All your pictures are already stored small."}</small></span><button class="btn" data-room="small" ${big.length ? "" : "disabled"}>Do it</button></div>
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

/* ---------- what's left at OpenRouter ---------- */
function openBalance(){
  orLeftSoon(); C = {report: true}; $("#confirmModal").innerHTML = `<div class="modal-body"><h2>Your credit</h2>${AI.left != null ? `<p><b>$${AI.left.toFixed(2)} left</b>, from OpenRouter itself.</p>` : "<p>OpenRouter doesn’t let the app see what this account has left. Its own page always shows it.</p>"}<p>${AI.spent > 0 ? `Used since you opened the app: $${AI.spent < .01 ? AI.spent.toFixed(3) : AI.spent.toFixed(2)}, as OpenRouter counted it.` : "Nothing used since you opened the app."}</p>
    <div class="row"><button class="btn" data-c="no">Close</button><button class="btn" data-aiout>Disconnect</button><a class="btn primary" href="https://openrouter.ai/settings/credits" target="_blank" rel="noopener">Fill up ↗</a></div></div>`; showScrim("#confirmScrim");
}
/* Forgets the key and shows the first page again; pictures on their way are finished first. */
function aiOut(){ if (AIQ.jobs.size || AIQ.list.length || (CH && CH.busy) || asTalking){ toast("Wait until the AI is done, then try again"); return; } $("#confirmScrim").hidden = true; AI.key = ""; AI.spent = 0; AI.left = null; if (AS && V){ asBox(); asUpdate(); } if (!$("#chatScrim").hidden && CH) chRender(); if (!$("#picsScrim").hidden) picsDraw(); }
document.addEventListener("click", e => { if (e.target.closest(".ai-cost")) openBalance(); else if (e.target.closest("[data-aiout]")) aiOut(); else if (e.target.closest("[data-openroom]")) openRoom(); else if (e.target.closest("[data-openpics]")){ closeSyncPop(); openPics(); } });
