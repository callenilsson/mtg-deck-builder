"use strict";
/* The pictures on cards, kept out of the way of the deck file.
   1. What the internet has is never stored: a card with your art, name or power/toughness is drawn again on every device (drawCust) from the official card, your picture
      and its settings. Such a version is marked `re`. Only when that can't give the same card (very old ones) the finished picture stays stored.
   2. Your pictures themselves travel inside a version of the deck file that Drive keeps forever ("pinned"); from then on the deck file only says where each one is
      (DS.pics: picture → version of the file). So everybody who may open the deck file gets the pictures too, and the file sent with every change is only text.
      A picture leaves the file only when it is certain that its version is pinned. Google lets the app read old versions only when they are pinned, and allows 200 of them. */
const mb = b => b >= 9.95e6 ? `${Math.round(b / 1e6)} MB` : b >= 1e5 ? `${(b / 1e6).toFixed(1)} MB` : b > 0 ? "under 0.1 MB" : "0 MB";
/* From here on the deck file gets slow to save on a phone. */
const LIB_BIG = 30e6;
const cardsWithArt = d => [d.commander, d.partner, d.cardBack, ...d.cards.map(c => c.card), ...(d.tokens || []).map(c => c.card)].filter(c => c && (c.custs || c.cust || c.custom));
const ownDecks = () => Object.values(S.decks).filter(d => !d.deleted && isMine(d));
const REVS = () => `/drive/v3/files/${DS.file.id}/revisions`;
/* Every picture that has to be stored for a deck (a finished card that can be drawn again isn't one). */
function storedKeys(d){
  const keys = new Set();
  for (const c of cardsWithArt(d)){
    const vs = custList(c); for (const k of vs){ if (k.artKey) keys.add(k.artKey); if (k.key && !k.re) keys.add(k.key); }
    if (c.custom && !vs.some(k => k.key === c.custom.key)) keys.add(c.custom.key);
  }
  return keys;
}
/* ---------- the list of everybody's custom art that isn't in the owner's folder as their own ----------
   Custom art stays forever, also what isn't on a card (the owner's rule). Friends' apps can't write in the folder, so their pictures travel like the ones on cards, and the deck file lists them:
   DS.art = {id: {o whose, a picture's key, d deck, c card, n, k kind, f from, q what was asked, m uploaded, i version of the card, u on the card, t made, w last change, x thrown away}}.
   Combined by last change; what was thrown away stays in the list for a while, so it doesn't come back from another device. */
const artLive = () => Object.values(DS.art || {}).filter(a => a && a.a && !a.x);
const artAhead = () => { const k = DS.artKnown; if (!k) return false; for (const id in DS.art || {}) if (!k[id] || k[id].w < DS.art[id].w) return true; return false; };
function artMerge(list){
  let hit = false; const all = {...(DS.art || {})}; for (const [id, a] of Object.entries(list || {})) if (a && typeof a === "object" && /^[\w-]+$/.test(a.a || "") && !(all[id] && all[id].w >= a.w)){ all[id] = a; hit = true; }
  if (hit){ DS.art = all; artKept(); } return hit;
}
function artSet(id, o){ DS.art = {...(DS.art || {}), [id]: {...((DS.art || {})[id] || {}), ...o, w: Math.max(Date.now(), (((DS.art || {})[id] || {}).w || 0) + 1)}}; artKept(); }
let artKeptT = 0; const artKept = () => { clearTimeout(artKeptT); artKeptT = setTimeout(() => { if (DS.loaded) aiKeep.set("artlist", {file: DS.file.id, art: DS.art}, AI_EVER); }, 500); };          // also on the device: an old copy of the app could save the file without the list
/* ---------- showing them ---------- */
/* Until a card's own picture is here, a quiet empty card stands in for it; it carries the picture's key, so wherever it is shown it is swapped at once. */
const picBlank = key => `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='488' height='680'%3E%3Crect width='488' height='680' rx='22' fill='%23252939'/%3E%3C/svg%3E#ck=${key}`;
const blankKey = src => (/#ck=([\w-]+)$/.exec(src || "") || [])[1] || "";
const PWANT = new Map(), PLOST = new Map();         // being fetched: key → promise; couldn't: key → when
/* The picture of a card with your own art, for showing: the real one, or the stand-in while it's on its way ("" = there's nothing to wait for: the official card). */
function custPic(c){
  const key = c.custom && c.custom.key; if (!key) return ""; if (IMG.has(key)) return IMG.get(key);
  if (Date.now() - (PLOST.get(key) || 0) < 60e3) return ""; if (!PWANT.has(key)) custGet(c.custom, c); return picBlank(key);
}
function picShown(key, src){
  document.querySelectorAll(`img[src$="#ck=${key}"]`).forEach(im => { im.src = src; }); document.querySelectorAll(`[data-img$="#ck=${key}"]`).forEach(e => { e.dataset.img = src; });
}
/* Only the art, for the small wide pictures (Decks window, dock, Versus): your own picture when the card has one, a finished card by its upper half (CSS: object-position). */
function artPic(c){
  const k = c.custom && custList(c).find(x => x.cid === c.custom.cid || x.key === c.custom.key), key = k && k.mode !== "whole" && k.artKey, plain = sfPic(c.art) || c.img; if (!c.custom) return plain; if (!key) return custPic(c) || plain;
  if (IMG.get(key)) return IMG.get(key); if (Date.now() - (PLOST.get(key) || 0) < 60e3) return plain;
  if (!PWANT.has(key)){ const p = needPics([key]).then(() => { if (!IMG.get(key)) throw new Error("not here"); return IMG.get(key); }); PWANT.set(key, p); p.then(src => { PWANT.delete(key); picShown(key, src); }, () => { PWANT.delete(key); PLOST.set(key, Date.now()); picShown(key, plain); }); }
  return picBlank(key);
}
/* Finds or draws one finished card. k: the version (or {key}), card: the card it is on. */
function custGet(k, card){
  const key = k.key; if (IMG.has(key)) return Promise.resolve(IMG.get(key)); if (PWANT.has(key)) return PWANT.get(key);
  const v = custList(card).find(x => x.key === key) || k, p = (async () => {
    let src = await aiKeep.get("card|" + key);
    if (!src){ if (v.re){ if (v.artKey) await needPics([v.artKey]); src = await custLine(() => drawCust(v)); } else { await needPics([key]); src = IMG.get(key); } if (src) aiKeep.set("card|" + key, src, 30 * 864e5); }
    if (!src) throw new Error("not here"); IMG.set(key, src); PLOST.delete(key); return src;
  })();
  PWANT.set(key, p); p.then(src => { PWANT.delete(key); picShown(key, src); }, () => { PWANT.delete(key); PLOST.set(key, Date.now()); picShown(key, card.img || ""); }); return p;
}
/* Before printing: every card of the deck as it should be. */
const custsReady = d => Promise.allSettled(cardsWithArt(d).filter(c => c.custom).map(c => custGet(c.custom, c)));
/* One after the other: drawing is heavy for a phone. */
let custLast = Promise.resolve(); const custLine = fn => (custLast = custLast.catch(() => {}).then(fn));
/* The finished card at print size, from the official card, your picture and the settings. */
async function drawCust(k, userIm, baseIm){
  const card = k.base, user = userIm || (k.artKey ? await loadImage(IMG.get(k.artKey)) : null), base = baseIm || (k.mode === "whole" && user && !k.name && !k.pt ? null : await corsImage(card.large || card.img)); if (k.mode === "full") await manaReady();
  const cv = document.createElement("canvas"); cv.width = 672 * ART_SCALE; cv.height = 936 * ART_SCALE; const keep = V;
  V = {card, drawCard: card, custBase: card, hasCust: true, name: k.name || "", pt: String(k.pt || ""), mode: k.mode || "frame", zoom: k.zoom || 1, pan: {...(k.pan || {x: 0, y: 0})}, box: [...(k.box || frameOf(card).box)], baked: k.baked || null, look: k.look || null, user, base};
  try { compose(cv.getContext("2d"), false); } finally { V = keep; } return cv.toDataURL("image/jpeg", .88);
}
/* ---------- fetching them ---------- */
const REVGET = new Map();
/* What a version of the deck file holds. Not pinned yet (someone's save that slipped past another): pinned first, or Google doesn't hand it out. */
function revGet(id){
  if (!REVGET.has(id)) REVGET.set(id, (async () => {
    const get = async () => JSON.parse(await (await dfetch(`${REVS()}/${id}?alt=media`)).text());
    try { return await get(); }
    catch (e){ if (!/downloadRestricted|keep ?forever/i.test((e.reason || "") + (e.message || ""))) throw e; await dfetch(`${REVS()}/${id}`, {method: "PATCH", headers: jsonHead, body: JSON.stringify({keepForever: true})}); madePin(id); return get(); }
  })().finally(() => setTimeout(() => REVGET.delete(id), 20e3)));
  return REVGET.get(id);
}
const madePin = id => { DS.pins = [...new Set([...(DS.pins || []), id])]; };
/* Makes sure these pictures are in memory: from this device, else from the version of the file that holds them. Quietly leaves out what can't be found. */
async function needPics(keys){
  keys = [...new Set(keys)].filter(k => k && !IMG.has(k)); if (!keys.length) return;
  await Promise.all(keys.map(async k => { const src = await aiKeep.get("card|" + k); if (src && !IMG.has(k)) IMG.set(k, src); }));
  const by = new Map(); for (const k of keys) if (!IMG.has(k) && (DS.pics || {})[k]) by.set(DS.pics[k], [...(by.get(DS.pics[k]) || []), k]);
  for (const [rev, ks] of by) try { const im = (await revGet(rev)).images || {}; takePics(im, ks); for (const k of ks) if (!im[k]){ PBAD.add(k + rev); if (DS.pics[k] === rev) delete DS.pics[k]; } } catch (e){ if (e.status === 404) for (const k of ks) if (DS.pics[k] === rev) delete DS.pics[k]; }
  const lost = keys.filter(k => !IMG.has(k)); if (lost.length && picsReadable()) await findPics(lost);
}
const picsReadable = () => !!(DS.token && DS.file && DS.canEdit && DS.loaded);
function takePics(images, want){ for (const k of want){ const src = (images || {})[k]; if (typeof src === "string" && src.startsWith("data:image/") && !IMG.has(k)){ IMG.set(k, src); aiKeep.set("card|" + k, src, 30 * 864e5); } } }
/* The deck file doesn't say where they are (an old copy of the app saved it), or it named the wrong version: look through the pinned versions, newest first. For each picture at most once every few minutes.
   PBAD: picture + version that doesn't hold it. PFIX: where it really was, so the deck file is put right with the next save. */
const SOUGHT = new Map(), PBAD = new Set(), PFIX = {};
async function findPics(keys){
  keys = keys.filter(k => Date.now() - (SOUGHT.get(k) || 0) > 180e3); if (!keys.length) return; keys.forEach(k => SOUGHT.set(k, Date.now()));
  try { for (const r of (await revList()).filter(r => r.keepForever).reverse()){ if (keys.every(k => IMG.has(k))) return; let j; try { j = await revGet(r.id); } catch { continue; } for (const k of Object.keys(j.images || {})) if (!(DS.pics || {})[k] || PBAD.has(k + DS.pics[k])){ DS.pics = {...DS.pics, [k]: r.id}; PFIX[k] = r.id; }          // (a download meanwhile may have brought the wrong place back)
      takePics(j.images, keys); } } catch {}
}
const revList = async () => (await driveJson(`${REVS()}?fields=revisions(id,modifiedTime,keepForever,size)&pageSize=1000`)).revisions || [];
/* ---------- saving them (sync.js) ---------- */
/* For the deck file: where each picture is, and the ones that are nowhere else yet. */
function picsPayload(keys){
  const images = {}, pack = DS.pack || new Set(); for (const k of keys) if (IMG.has(k) && (pack.has(k) || !(DS.pics || {})[k])) images[k] = IMG.get(k);
  return {images, pics: {...(DS.pics || {})}, pins: DS.pins || []};
}
/* What a downloaded deck file says about pictures. rev: its version. */
async function picsFrom(data, rev){
  if (data.pics && typeof data.pics === "object") { DS.pics = {...DS.pics, ...data.pics}; for (const k in PFIX){ const r = data.pics[k]; if (!r || PBAD.has(k + r)) DS.pics[k] = PFIX[k]; else delete PFIX[k]; } } if (Array.isArray(data.pins)) DS.pins = [...new Set([...(DS.pins || []), ...data.pins])]; if (data.bak) DS.bak = data.bak; if (artMerge(data.art)){ PDRV.listed = PDRV.listed && ownLibrary(); friendSoon(); }
  const ks = Object.keys(data.images || {}); if (data.pin && ks.length && rev && ks.some(k => !(DS.pics || {})[k]) && await isPinned(rev)) knowPics(ks, rev);
}
const knowPics = (ks, rev) => { DS.pics = {...DS.pics, ...Object.fromEntries(ks.map(k => [k, rev]))}; madePin(rev); };
async function isPinned(rev){ try { return (await driveJson(`${REVS()}/${rev}?fields=id,keepForever`)).keepForever === true; } catch (e){ if (e.message === "reconnect") throw e; return false; } }
/* Sends the deck file. With new pictures in it that version is pinned; once that is certain, the next one is sent without them. */
async function sendLibrary(body){
  const j = JSON.parse(body), ks = Object.keys(j.images), url = pin => `/upload/drive/v3/files/${DS.file.id}?uploadType=media&fields=${DMETA}&supportsAllDrives=true${pin ? "&keepRevisionForever=true" : ""}`, put = pin => driveJson(url(pin), {method: "PATCH", headers: jsonHead, body});
  let m, pin = ks.length > 0 && !(DS.noPin > 1);          // (twice not possible: not tried again until the app opens anew)
  try { m = await put(pin); } catch (e){ if (!pin || !e.status || e.status >= 500 || e.message === "reconnect" || /storageQuota/i.test(e.reason || "")) throw e; pin = false; m = await put(false); }          // (no more versions can be pinned: the pictures simply stay in the file)
  const rev = m.headRevisionId; if (pin && rev && await isPinned(rev)){ knowPics(ks, rev); DS.light = true; DS.noPin = 0; } else if (ks.length) DS.noPin = (DS.noPin || 0) + 1; DS.pack = null; DS.inFile = new Set(ks); DS.artKnown = j.art || {}; return {m, sent: j.decks || {}};
}
/* ---------- housekeeping, a little while after opening ---------- */
let tidyRan = false;
async function cardPicsTidy(){
  if (tidyRan) return; if (!picsReadable() || DS.busy || pendingChanges()){ setTimeout(cardPicsTidy, 20e3); return; } tidyRan = true;
  try { await cardPicsTidyNow(); } catch { tidyRan = false; }
}
async function cardPicsTidyNow(){ await oldCusts(); if (ownLibrary()) await packPins(); }
/* Far from Google's limit of 200: once the pictures in use are spread over more than 110 versions, those in the smallest ones move together into one new pinned version
   (at most about 40 MB at a time; the rest at the next openings). Versions nobody needs any more are only deleted when it really gets full. */
async function packPins(){
  const need = new Set(artLive().map(a => a.a)); for (const d of Object.values(S.decks)) if (!d.deleted) for (const k of storedKeys(d)) need.add(k);
  const by = new Map(); for (const k of need){ const r = (DS.pics || {})[k]; if (r) by.set(r, [...(by.get(r) || []), k]); } const list = await revList(), size = new Map(list.map(r => [r.id, +r.size || 0]));
  if (by.size > 110){
    const keys = []; let sum = 0, n = 0; for (const [r, ks] of [...by].sort((a, b) => (size.get(a[0]) || 0) - (size.get(b[0]) || 0))){ if (n >= 2 && (sum += size.get(r) || 0) > 40e6) break; await needPics(ks); if (ks.every(k => IMG.has(k))){ keys.push(...ks); n++; } }
    if (n > 1){ DS.pack = new Set(keys); await driveSync(true); } return;
  }
  const mine = new Set(DS.pins || []), pinned = list.filter(r => r.keepForever); if (pinned.length <= 150) return;
  for (const r of pinned.filter(r => mine.has(r.id) && !by.has(r.id) && r.id !== DS.rev && Date.now() - Date.parse(r.modifiedTime) > 3 * 864e5).slice(0, 25)){
    const ks = Object.keys((await revGet(r.id)).images || {}).filter(k => need.has(k)); let only = false; for (const k of ks) if (!(((await revGet(DS.pics[k])).images || {})[k])){ only = true; PBAD.add(k + DS.pics[k]); DS.pics[k] = PFIX[k] = r.id; } if (only) continue;          // (never the last place a picture is in, whatever the list says)
    await dfetch(`${REVS()}/${r.id}`, {method: "DELETE"}); DS.pins = DS.pins.filter(x => x !== r.id); }
}
/* Versions from before `re`: draws each one again and compares. The same card: its finished picture needn't be stored any more. Otherwise it stays (`keep`).
   Before the first of these the owner's app puts a full copy of the deck file next to it. */
async function oldCusts(){
  const old = ds => ds.flatMap(d => cardsWithArt(d).flatMap(c => (c.custs || []).filter(k => k.key && k.base && !k.re && !k.keep && !k.legacy).map(k => ({d, c, k})))), todo = old(ownDecks()); if (!old(Object.values(S.decks).filter(d => !d.deleted)).length) return;
  if (!DS.bak){ if (!ownLibrary()) return; const root = await driveDir("root", "MTG Deck Builder"); DS.bak = (await driveJson(`${DFILES}/${DS.file.id}/copy?fields=id`, {method: "POST", headers: jsonHead, body: JSON.stringify({name: `Safety copy of all decks ${new Date().toISOString().slice(0, 10)}.json`, parents: [root], appProperties: {mtg: "copy"}})})).id; driveSchedule(); }
  await needPics(todo.flatMap(({k}) => [k.key, k.artKey])); const hit = new Set();
  for (const {d, k} of todo){
    if (!IMG.has(k.key) || (k.artKey && !IMG.has(k.artKey))) continue; let same;
    try { same = await looksSame(await custLine(() => drawCust(k)), IMG.get(k.key)); } catch { continue; }          // the official card couldn't be loaded: another time
    if (same) k.re = 1; else k.keep = 1; hit.add(d); await sleep(30);
  }
  hit.forEach(touch); if (hit.size) syncLog("Made the deck file smaller");
}
/* Two pictures of a card, compared at a small size: tiny differences (letters, JPEG) are fine, another picture isn't. */
async function looksSame(a, b){
  const px = async s => { const c = document.createElement("canvas"); c.width = 42; c.height = 58; const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; const im = await loadImage(s); let w = im.naturalWidth, h = im.naturalHeight, cur = im; while (w > 168){ const t = document.createElement("canvas"); t.width = w >> 1; t.height = h >> 1; t.getContext("2d").drawImage(cur, 0, 0, t.width, t.height); cur = t; w = t.width; h = t.height; } x.drawImage(cur, 0, 0, 42, 58); return x.getImageData(0, 0, 42, 58).data; };
  const [p, q] = await Promise.all([px(a), px(b)]); let sum = 0, far = 0; for (let i = 0; i < p.length; i += 4){ const e = (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2])) / 3; sum += e; if (e > 45) far++; }
  const n = p.length / 4; return sum / n < 7 && far / n < .03;
}
