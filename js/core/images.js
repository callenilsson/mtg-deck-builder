"use strict";
/* Pictures: custom art kept in IndexedDB, card image URLs, image loading (with CORS for canvas use). */
const IMG = new Map();
const idb = (() => {
  let p;
  const open = () => p || (p = new Promise((res, rej) => {
    const r = indexedDB.open("commandzone", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("imgs");
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
  const run = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction("imgs", mode); const q = fn(t.objectStore("imgs")); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); };
  const cloud = () => typeof CLOUD === "function" && CLOUD();
  return {
    set: (k, v) => cloud() ? Promise.resolve() : run("readwrite", st => st.put(v, k)).catch(() => {}),
    del: k => cloud() ? Promise.resolve() : run("readwrite", st => st.delete(k)).catch(() => {}),
    wipe: () => { try { indexedDB.deleteDatabase("commandzone"); } catch {} },
    loadAll: async () => { try { const keys = await run("readonly", st => st.getAllKeys()); const vals = await run("readonly", st => st.getAll()); keys.forEach((k, i) => IMG.set(k, vals[i])); } catch {} }
  };
})();
const imgOf = c => (c.custom && custPic(c)) || c.img;
const largeOf = c => (c.custom && custPic(c)) || sfPic(c.large) || c.img;
/* Since January 2027 Scryfall serves its big pictures and artworks only at new addresses (WebP); the normal one (488 px JPEG) stays where it was.
   Saved decks may still hold the old addresses: always show a card's .large and .art through sfPic. */
const SF_PIC = {small: "thumb", large: "display", png: "display", art_crop: "art", border_crop: "crop"};
const sfPic = u => String(u || "").replace(/^(https:\/\/cards\.scryfall\.io\/)(small|large|png|art_crop|border_crop)(\/[^?]+)\.(?:jpg|png)/, (_, a, v, p) => a + SF_PIC[v] + p + ".webp");
/* The same card as the picture that stays. */
const sfPlain = u => String(u || "").replace(/^(https:\/\/cards\.scryfall\.io\/)(?!normal\/)[a-z_]+(\/[^?]+)\.(?:jpg|png|webp)/, "$1normal$2.jpg");
/* A picture that doesn't load is tried once more as the one that stays (before its own error handler gives up on it). */
window.addEventListener("error", e => {
  const im = e.target; if (!(im instanceof HTMLImageElement)) return; const u = im.currentSrc || im.src, p = sfPlain(u); if (p === u || im._plain) return;
  e.stopImmediatePropagation(); im._plain = true; im.removeAttribute("srcset"); im.src = p;
}, true);
async function picFetch(url){
  const u = sfPic(url), p = sfPlain(u); let r = null; try { r = await fetch(u); } catch {}
  if ((!r || !r.ok) && p !== u) r = await fetch(p); if (!r || !r.ok) throw new Error("Couldn’t load the card image."); return r.blob();
}
/* As a JPEG, for files and the PDF (which can't hold WebP). */
async function picJpeg(url){
  const b = await picFetch(url); if (/jpe?g$/.test(b.type)) return b; const u = URL.createObjectURL(b), im = await loadImage(u), cv = document.createElement("canvas");
  cv.width = im.naturalWidth; cv.height = im.naturalHeight; cv.getContext("2d").drawImage(im, 0, 0); URL.revokeObjectURL(u); return new Promise((res, rej) => cv.toBlob(x => x ? res(x) : rej(new Error("Couldn’t load the card image.")), "image/jpeg", .94));
}
function deckImageKeys(d){
  const keys = new Set();
  for (const k of [d.commander, d.partner, d.cardBack, ...(d.cards || []).map(c => c.card), ...(d.tokens || []).map(c => c.card)]){
    if (!k) continue;
    if (k.custom) keys.add(k.custom.key);
    for (const c of custList(k)){ if (c.key) keys.add(c.key); if (c.artKey) keys.add(c.artKey); }
  }
  return keys;
}
function usedImageKeys(){
  const keys = new Set();
  for (const d of Object.values(S.decks)) if (!d.deleted) for (const k of deckImageKeys(d)) keys.add(k);
  for (const a of artLive()) keys.add(a.a); return keys;
}
async function storeImages(images){
  let n = 0;
  for (const [k, v] of Object.entries(images || {})) if (!IMG.has(k) && typeof v === "string" && v.startsWith("data:image/")){ IMG.set(k, v); await idb.set(k, v); n++; }
  return n;
}
function loadImage(src){
  return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error("Couldn’t load that image.")); im.src = src; });
}
async function corsImage(url){
  if (url.startsWith("data:")) return loadImage(url);
  try { return await loadImage(URL.createObjectURL(await picFetch(url))); } catch (e){ if (url === PL_BACK_PIC) return loadImage(ownBack()); throw e; }
}
