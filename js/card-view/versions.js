"use strict";
/* Your customized versions: unsaved state, new version, change base card, remove, use a picture file. */
function markDirty(){ if (V && !V.dirty && isDirty()){ V.dirty = true; const a = document.activeElement, id = a && a.id, pos = a && a.selectionStart; renderDetailParts(); if (id === "artName2" || id === "artPT2"){ const n = $("#" + id); n.focus(); try { n.setSelectionRange(pos, pos); } catch {} } } }
function markCust(){ V.custChanged = true; const k = slotOf(V.cid); if (k) k.modeOnly = null; V.rev = (V.rev || 0) + 1; markDirty(); }
const isBlank = s => !!s && !s.draft && !s.lent && !s.user && !s.userKey && !s.custKey && !(s.name || "").trim() && !String(s.pt || "").trim() && !s.legacy, blankNow = () => !!(V && V.cid) && isBlank({...slotOf(V.cid), ...Object.fromEntries(SLOT_FIELDS.map(f => [f, V[f]]))});
/* One of yours in the middle (not a printing, not what somebody made in another deck)? */
const mineNow = () => centerIsCustom() && !lentOf(slotOf(V.cid));
/* Really changed? A different card in the middle than when it opened, or a new, edited or removed version.
   Swiping around and landing back on the same card is not a change. */
function isDirty(){
  if (!V) return false;
  if (V.custsRemoved) return true; const none = blankNow() || draftWaits();          // a new card nothing was done with yet, or one still being drawn: nothing to save
  if (V.selKey !== V.startKey && !none) return true;
  if (V.cid && V.custChanged && !none) return true;
  return V.custs.some(s => s.changed && s.cid !== V.cid && !isBlank(s));
}
/* Editing an official printing starts a new version of it, shown as its own card next to it. */
function newCustFrom(base, copy){
  const s = copy ? {...copy, cid: uid(), pan: {...copy.pan}, box: [...copy.box], custKey: null, changed: true, lent: null, draft: null, chat: null, near: false, of: copy.of || null}
                 : {cid: uid(), name: "", pt: "", userKey: null, user: null, mode: "frame", zoom: 1, pan: {x: 0, y: 0}, box: [...frameOf(base).box], custBase: base, legacy: false, legacyKey: null, custKey: null, snap: "", changed: true};
  const near = copy ? 0 : V.custs.findIndex(x => !x.near && x.custBase.id === base.id), at = copy ? V.custs.findIndex(x => x.cid === copy.cid) + 1 : near < 0 ? V.custs.length : near;          // right beside the one it came from
  V.custs.splice(at, 0, s);
  V.selKey = "c:" + s.cid;
  renderFlow(true); renderDetailParts(); markCust(); loadBase(); loadUserArt();
  return s;
}
function ensureCust(){
  if (centerIsCustom()) return;
  const e = entries()[V.fi];
  newCustFrom(e && e.t === "p" ? e.p : V.card);
}
const fileUrl = file => new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(file); });
/* From a file, pasted or dropped. Once the card is saved, the picture itself goes to your folder in Drive too (ownPics). */
const useUserFile = async file => { const url = await fileUrl(file); await useUserPicture(url); if (V && V.cid && V.user && V.user.src === url) V.own = {...V.own, [V.cid]: url}; };
/* mode: "frame", "full" or "whole" (left as it is when not given). */
async function useUserPicture(url, mode){
  try {
    const im = await loadImage(url);
    ensureCust(); if (mode) V.mode = mode;
    V.user = im; V.userKey = null; V.baked = null; if (slotOf(V.cid)) slotOf(V.cid).like = null; if (V.mode === "full" && !V.look) V.look = lookStart(); V.zoom = 1; V.pan = {x: 0, y: 0};
    // a picture now lives on its own, so an older customization's finished image is no longer needed as the base
    if (V.legacy){ V.legacy = false; V.base = null; V.baseFor = null; }
    await loadBase();
    markCust(); updateOverlay(); drawArt(); renderDetailParts();
  } catch { toast("That file isn’t a picture this browser can open."); }
}
/* Another original under your picture: the card around it changes at once (its frame, text and language), the picture and your words stay. Its place in the row stays too (at). */
async function setOriginal(id){
  const p = V && V.prints.find(p => p.id === id), k = mineNow() && slotOf(V.cid); if (!p || !k || V.custBase.id === id) return; const w = V, cid = V.cid;
  k.at = k.at || V.custBase.id; k.custBase = V.custBase = V.card = V.drawCard = p; V.box = [...frameOf(p).box];
  if (V.legacy){ V.legacy = false; if (!V.user) toast("This customization was made before pictures were kept separately. Upload the picture again if it’s missing."); }
  V.base = null; V.baseFor = null; if (k.ownArt && p.art) try { const im = await corsImage(p.art); if (V !== w || V.cid !== cid || V.custBase !== p) return; V.user = im; } catch {}
  markCust(); renderFlow(); renderDetailParts(); loadBase();
}
/* Throwing away: the version, its picture (here and in Drive) and, once saved, its place on the card. */
function removeCust(){
  const cid = V.cid, slot = slotOf(cid), v = AS && (draftOf(slot) || AS.vers.find(k => k.cid === cid)), chat = AS && asChatOf(AS, slot), all = AS ? AS.vers.filter(k => k === v || (k.chat && k.chat === chat)) : [], gone = () => {
    if (!V || V.cid !== cid) return; const base = V.custBase, was = !!slot.custKey; unloadCust(); V.custs = V.custs.filter(s => s.cid !== cid); if (was){ V.custsRemoved = true; V.drop = [...(V.drop || []), ...all.map(k => k.id)]; }
    V.selKey = base ? base.id : V.selKey; renderFlow(); if (!was) all.forEach(k => artDrop(AS, k)); V.dirty = isDirty(); renderDetailParts();
  };
  if ((blankNow() && !all.some(k => k.state === "ok")) || (v && v.state !== "ok" && all.length < 2)){ gone(); return; }
  confirmTwice([{title: "Throw this artwork away?", text: slot.custKey ? "It disappears from the row and from this card. Press Save changes to make it final. The official card stays." : `${all.length > 1 ? `All ${all.length} pictures made for it are` : "The picture is"} gone for good${all.some(k => k.gid) ? ", also in Google Drive" : ""}.`, yes: "Throw away"}], gone);
}
/* What the picture covers. Full art works right away: without a picture of your own it's the card's own art, large. */
async function setMode(m){
  if (!mineNow() || V.mode === m) return; const slot = slotOf(V.cid), w = V, cid = V.cid, first = draftNow() && !slot.changed && (!V.custChanged || slot.modeOnly) ? slot.modeOnly || V.mode : null;          // first: how it was made, when nothing else was changed (asDraw puts that back: you only chose what the next one covers)
  V.mode = m; if (m === "full" && !V.look) V.look = lookStart(); V.pan = {x: 0, y: 0};
  if (slot.ownArt && m !== "full"){ V.user = null; V.userKey = null; slot.ownArt = false; updateOverlay(); } renderDetailParts();
  if (m === "full" && !V.user && !V.userKey && !slot.draft && (V.custBase || V.card).art){ try { const im = await corsImage(V.custBase.art); if (V !== w || V.cid !== cid || V.mode !== "full" || V.user) return; V.user = im; slot.ownArt = true; updateOverlay(); } catch {} }
  if (V !== w || V.cid !== cid) return; drawArt(); markCust(); if (first){ slot.modeOnly = first === m ? null : first; if (first === m) V.custChanged = false; V.dirty = isDirty(); } renderDetailParts();
}
/* The finished card as a picture on this device. */
function artDownload(){
  if (!V || !V.base) return; const cv = document.createElement("canvas"); cv.width = 672 * ART_SCALE; cv.height = 936 * ART_SCALE; compose(cv.getContext("2d"), false);
  const l = document.createElement("a"); l.href = cv.toDataURL("image/jpeg", .93); l.download = `${slugify(V.name.trim() || V.card.name.split(" // ")[0])}.jpg`; document.body.appendChild(l); l.click(); l.remove();
}
