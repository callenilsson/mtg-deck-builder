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
  if (V.pick) return V.pick.dirty; if (V.custsRemoved) return true; const none = blankNow() || draftWaits();          // a new card nothing was done with yet, or one still being drawn: nothing to save
  if (V.selKey !== V.startKey && !none) return true;
  if (V.cid && V.custChanged && !none) return true;
  return V.custs.some(s => s.changed && s.cid !== V.cid && !isBlank(s));
}
/* Editing an official printing starts a new version of it, shown as its own card next to it. */
function newCustFrom(base, copy, how = true){
  const s = copy ? {...copy, cid: uid(), pan: {...copy.pan}, box: [...copy.box], custKey: null, changed: true, lent: null, draft: null, chat: null, near: false, of: copy.of || null}
                 : {cid: uid(), name: "", pt: "", userKey: null, user: null, mode: isBack(base) ? "whole" : "frame", zoom: 1, pan: {x: 0, y: 0}, box: [...frameOf(base).box], custBase: base, legacy: false, legacyKey: null, custKey: null, snap: "", changed: true};
  const near = copy ? 0 : V.custs.findIndex(x => !x.near && x.custBase.id === base.id), at = copy ? V.custs.findIndex(x => x.cid === copy.cid) + 1 : near < 0 ? V.custs.length : near;          // right beside the one it came from
  V.custs.splice(at, 0, s);
  V.selKey = "c:" + s.cid;
  renderFlow(how); renderDetailParts(); markCust(); loadBase(); loadUserArt();
  return s;
}
function ensureCust(how){
  if (centerIsCustom()) return;
  const e = entries()[V.fi];
  newCustFrom(e && e.t === "p" ? e.p : V.card, null, how);
}
const fileUrl = file => new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(file); });
/* From a file, pasted or dropped. Once the card is saved, the picture itself goes to your folder in Drive too (ownPics). */
const useUserFile = async file => { const url = await fileUrl(file); await useUserPicture(url); if (V && V.cid && V.user && V.user.src === url) V.own = {...V.own, [V.cid]: url}; };
/* mode: "frame", "full" or "whole" (left as it is when not given). */
async function useUserPicture(url, mode){
  pickClose(false);
  try {
    const im = await loadImage(url);
    ensureCust(); if (mode && !isBack(V.card)) V.mode = mode;
    V.user = im; V.userKey = null; V.baked = null; if (slotOf(V.cid)) slotOf(V.cid).like = null; if (V.mode === "full" && !V.look) V.look = lookStart(); V.zoom = 1; V.pan = {x: 0, y: 0};
    // a picture now lives on its own, so an older customization's finished image is no longer needed as the base
    if (V.legacy){ V.legacy = false; V.base = null; V.baseFor = null; }
    await loadBase();
    markCust(); updateOverlay(); drawArt(); renderDetailParts();
  } catch { toast("That file isn’t a picture this browser can open."); }
}
/* ---------- another original around your picture ----------
   The row is the place to choose it, however many there are (the owner's wish): V.pick = while you choose. The row then holds only the printings, each with your picture already in it
   (the ones near the middle, drawn one after another); swipe, drag the bar, Find art. Your version stays loaded meanwhile and only changes when you take one; then it stands right beside that printing. */
function pickOpen(){
  if (!V || !mineNow() || V.pick) return; stashCust(); const b = V.custBase; V.pick = {cid: V.cid, dirty: V.dirty, q: V.artQ || "", faces: new Map(V.snap ? [[b.id, V.snap]] : []), big: new Set(), no: new Set()};
  V.artQ = ""; if ($("#artQ")) $("#artQ").value = ""; V.back = false; V.selKey = b.id; renderFlow(); renderDetailParts(); pickFaces();
  if (!SIDE_Q.matches) $("#detailModal .dv-scroll").scrollTo({top: 0, behavior: REDUCED.matches ? "auto" : "smooth"});
}
function pickClose(use){
  const k = V && V.pick; if (!k) return; stopGlide(); V.pos = null; const e = entries()[V.fi], p = use && e ? e.p : null, face = p && k.faces.get(p.id), s = slotOf(k.cid);
  V.pick = null; V.artQ = k.q; if ($("#artQ")) $("#artQ").value = k.q; V.selKey = "c:" + k.cid;
  if (p && s && p.id !== V.custBase.id){
    s.custBase = V.custBase = p; V.box = [...frameOf(p).box]; s.near = false; V.base = null; V.baseFor = null; if (face) V.snap = s.snap = face;
    if (V.legacy){ V.legacy = false; if (!V.user) toast("This customization was made before pictures were kept separately. Upload the picture again if it’s missing."); }
    renderFlow("part"); markCust(); V.dirty = isDirty();
  } else { V.dirty = k.dirty; renderFlow(); }
  renderDetailParts(); loadBase(); loadUserArt(); if (AS) asUpdate();
  if (!SIDE_Q.matches && $("#dvSide")) $("#dvSide").scrollIntoView({block: "start", behavior: REDUCED.matches ? "auto" : "smooth"});
}
/* Your picture in the printings around the middle; the one in the middle a second time, sharp. */
let pickBusy = false;
async function pickFaces(){
  if (pickBusy) return; pickBusy = true;
  try {
    for (;;){
      const v = V, k = v && v.pick; if (!k || !v.user) break; if (flowDrag || flowGlide){ await sleep(70); continue; }
      const l = entries(), at = v.fi, next = [0, 1, -1, 2, -2, 3, -3, 4, -4].map(o => [l[at + o], o]).find(([e]) => e && !k.faces.has(e.p.id) && !k.no.has(e.p.id)) || (l[at] && !k.big.has(l[at].p.id) && !k.no.has(l[at].p.id) ? [l[at], 0, true] : null); if (!next) break;
      const p = next[0].p, sharp = !!next[2];
      try {
        const base = await corsImage(p.large || p.img); if (V !== v || v.pick !== k) break;
        const cv = document.createElement("canvas"); cv.width = sharp ? 976 : 488; cv.height = sharp ? 1360 : 680; V = {...v, base, custBase: p, drawCard: p, box: [...frameOf(p).box]}; try { compose(cv.getContext("2d"), false); } finally { V = v; }
        const src = cv.toDataURL("image/jpeg", .88); k.faces.set(p.id, src); if (sharp) k.big.add(p.id); const el = $(`#flowStage .fl[data-pid="${CSS.escape(p.id)}"]`); if (el) flSetSrc(el, src);
        if (k.faces.size > 40) for (const id of [...k.faces.keys()]){ if (k.faces.size <= 30) break; const i = l.findIndex(e => e.p.id === id); if (Math.abs(i - v.fi) > 8){ k.faces.delete(id); k.big.delete(id); } }
      } catch { k.no.add(p.id); }
      await sleep(0);
    }
  } finally { pickBusy = false; }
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
/* Another way to lie on the card, but the picture stays where it is, just as large (the owner's wish): the art window only shows a part of what Full art shows.
   Only where it would leave a part of the card empty it grows, around the middle of what you saw. Going back without having moved it gives exactly what was there before (V.kept). */
function placeFor(m){
  const to = m === "frame", was = V.mode === "frame"; if (to === was) return; const im = V.user, k = V.kept, old = {zoom: V.zoom, pan: {...V.pan}}, like = (a, b) => Math.abs(a.zoom - b.zoom) < .005 && Math.hypot(a.pan.x - b.pan.x, a.pan.y - b.pan.y) < .5; let now = {zoom: 1, pan: {x: 0, y: 0}};
  if (k && k.cid === V.cid && k.im === im && k.to === to && like(old, k.then)) now = {zoom: k.was.zoom, pan: {...k.was.pan}};
  else if (im){
    const a = artArea(), b = to ? V.box : [0, 0, 672, 936], fit = r => Math.max((r[2] - r[0]) / im.width, (r[3] - r[1]) / im.height), mid = r => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2], [ax, ay] = mid(a), [bx, by] = mid(b);
    const size = fit(a) * V.zoom, zoom = Math.max(1, size / fit(b)), grow = zoom * fit(b) / size; now = {zoom, pan: {x: ax + V.pan.x * grow - bx, y: ay + V.pan.y * grow - by}}; coverClamp(im, b[2] - b[0], b[3] - b[1], zoom, now.pan);
  } else if (V.userKey) now.zoom = V.zoom;
  V.kept = {cid: V.cid, im, to: was, was: old, then: {zoom: now.zoom, pan: {...now.pan}}}; V.zoom = now.zoom; V.pan = now.pan;
}
/* What the picture covers. Full art works right away: without a picture of your own it's the card's own art, large. */
async function setMode(m){
  if (!mineNow() || V.mode === m) return; const slot = slotOf(V.cid), w = V, cid = V.cid, first = draftNow() && !slot.changed && (!V.custChanged || slot.modeOnly) ? slot.modeOnly || V.mode : null;          // first: how it was made, when nothing else was changed (asDraw puts that back: you only chose what the next one covers)
  placeFor(m); V.mode = m; if (m === "full" && !V.look) V.look = lookStart();
  if (slot.ownArt && m !== "full"){ V.user = null; V.userKey = null; V.zoom = 1; V.pan = {x: 0, y: 0}; slot.ownArt = false; updateOverlay(); } renderDetailParts();
  if (m === "full" && !V.user && !V.userKey && !slot.draft && (V.custBase || V.card).art){ try { const im = await corsImage(V.custBase.art); if (V !== w || V.cid !== cid || V.mode !== "full" || V.user) return; V.user = im; slot.ownArt = true; updateOverlay(); } catch {} }
  if (V !== w || V.cid !== cid) return; drawArt(); markCust(); if (first){ slot.modeOnly = first === m ? null : first; if (first === m) V.custChanged = false; V.dirty = isDirty(); } renderDetailParts();
}
/* The finished card as a picture on this device. */
function artDownload(){
  if (!V || !V.base) return; const cv = document.createElement("canvas"); cv.width = 672 * ART_SCALE; cv.height = 936 * ART_SCALE; compose(cv.getContext("2d"), false);
  const l = document.createElement("a"); l.href = cv.toDataURL("image/jpeg", .93); l.download = `${slugify(V.name.trim() || V.card.name.split(" // ")[0])}.jpg`; document.body.appendChild(l); l.click(); l.remove();
}
