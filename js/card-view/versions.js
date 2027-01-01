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
  const s = copy ? {...copy, cid: uid(), pan: {...copy.pan}, box: [...copy.box], custKey: null, changed: true, lent: null, draft: null, near: false, of: copy.of || null}
                 : {cid: uid(), name: "", pt: "", userKey: null, user: null, mode: "frame", zoom: 1, pan: {x: 0, y: 0}, box: [...frameOf(base).box], custBase: base, legacy: false, legacyKey: null, custKey: null, snap: "", changed: true};
  const at = copy ? V.custs.findIndex(x => x.cid === copy.cid) + 1 : V.custs.length;
  V.custs.splice(at, 0, s);
  V.selKey = "c:" + s.cid;
  renderFlow(true); renderDetailParts(); markCust(); loadBase(); loadUserArt();
  return s;
}
function ensureCust(){
  if (centerIsCustom() || V.rebase) return;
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
    V.user = im; V.userKey = null; V.baked = null; if (V.mode === "full" && !V.look) V.look = lookStart(); V.zoom = 1; V.pan = {x: 0, y: 0};
    // a picture now lives on its own, so an older customization's finished image is no longer needed as the base
    if (V.legacy){ V.legacy = false; V.base = null; V.baseFor = null; }
    await loadBase();
    markCust(); updateOverlay(); drawArt(); renderDetailParts();
  } catch { toast("That file isn’t a picture this browser can open."); }
}
function startRebase(){
  if (!V.cid) return;
  V.rebase = true; V.selKey = V.custBase.id;
  renderFlow(); renderDetailParts(); loadBase();
}
function finishRebase(){
  if (!V.rebase) return;
  const changed = V.card.id !== V.custBase.id;
  V.rebase = false;
  if (changed){
    V.custBase = V.card; V.box = [...frameOf(V.custBase).box]; const k = slotOf(V.cid); if (k){ k.custBase = V.custBase; k.near = false; }          // (its place in the row goes by the printing)
    if (V.legacy){ V.legacy = false; if (!V.user) toast("This customization was made before pictures were kept separately. Upload the picture again if it’s missing."); }
    V.base = null; V.baseFor = null; markCust();
  }
  V.selKey = "c:" + V.cid;
  renderFlow(); renderDetailParts(); loadBase();
}
/* Throwing away: the version, its picture (here and in Drive) and, once saved, its place on the card. */
function removeCust(){
  const cid = V.cid, slot = slotOf(cid), v = AS && (draftOf(slot) || AS.vers.find(k => k.cid === cid)), gone = () => {
    if (!V || V.cid !== cid) return; const base = V.custBase, was = !!slot.custKey; V.rebase = false; unloadCust(); V.custs = V.custs.filter(s => s.cid !== cid); if (was){ V.custsRemoved = true; if (v) V.drop = [...(V.drop || []), v.id]; }
    V.selKey = base ? base.id : V.selKey; renderFlow(); if (!was && v) artDrop(AS, v); V.dirty = isDirty(); renderDetailParts();
  };
  if (blankNow() || (v && v.state !== "ok")){ gone(); return; }
  confirmTwice([{title: "Throw this artwork away?", text: slot.custKey ? "It disappears from the row and from this card. Press Save changes to make it final. The official card stays." : `The picture is gone for good${v && v.gid ? ", also in Google Drive" : ""}. What was made from it stays.`, yes: "Throw away"}], gone);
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
