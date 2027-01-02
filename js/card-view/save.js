"use strict";
/* Close the card view; with unsaved changes, ask first (save, discard or keep editing). */
function requestClose(after, opts = {}){
  if (!V) return; pickClose(false);
  if (V.kind === "add"){
    stashCust();
    if (!V.custs.length || !V.custs.some(s => s.changed)){ closeDetail(true, opts).then(() => after && after()); return; }
    C = {save: true, after, opts};
    $("#confirmModal").innerHTML = `<div class="modal-body"><h2>Throw away your edits?</h2><p>You customized <b>${esc(V.card.name)}</b> but haven’t added it yet.</p>
      <div class="row"><button class="btn" data-c="no">Keep editing</button><button class="btn danger" data-c="discard">Discard</button></div></div>`;
    showScrim("#confirmScrim"); setTimeout(() => $('#confirmModal [data-c="no"]')?.focus(), 30); return;
  }
  if (V.editable) V.dirty = isDirty();
  if (!(V.editable && V.dirty)){ closeDetail(true, opts).then(() => after && after()); return; }
  C = {save: true, after, opts};
  $("#confirmModal").innerHTML = `<div class="modal-body"><h2>${V.selKey !== V.startKey ? "Use this artwork?" : "Save your changes?"}</h2><p>${V.selKey !== V.startKey ? `Another artwork is in the middle now for <b>${esc(V.card.name)}</b>. What you made stays in the row either way.` : `You changed your artwork of <b>${esc(V.card.name)}</b>.`}</p>
    <div class="row"><button class="btn" data-c="no">Keep editing</button><button class="btn danger" data-c="discard">${V.selKey !== V.startKey ? "Don’t use" : "Discard"}</button><button class="btn primary" data-c="save">${V.selKey !== V.startKey ? "Use it" : "Save"}</button></div></div>`;
  showScrim("#confirmScrim");
  setTimeout(() => $('#confirmModal [data-c="save"]')?.focus(), 30);
}
async function closeDetail(discard, opts = {}){
  const v = V;
  if (v && v.flyAnim) v.flyAnim.cancel(); if (v && v.fly) v.fly.remove();
  const f = opts.anim === false ? null : closeFly(v);
  stopGlide(); V = null; AS = null; flowDrag = null; artDrag = null; clearTimeout(flowT); clearTimeout(snapT);
  fadeOutDetail(v, opts.instant);
  // the card always gets back to its place, also when saving takes long (a slow connection) or fails: it lands, and the new art follows when it's ready
  const saved = v && !discard && v.editable && v.dirty ? commitView(v).catch(() => { toast("Your change couldn’t be saved. Try again."); }) : null;
  if (saved) await Promise.race([saved, sleep(900)]);
  if (f) landFly(f, v); else emptySpot(v, false);
  spotsCheck(); if (saved) await saved;
}
/* Save without leaving the card view: store it, then carry on from the saved state. */
/* What you change while it saves isn't in that save: the card stays "unsaved", and a second save waits for the first. */
async function saveInPlace(){
  if (V && V.saving){ const w = V; await w.saveP; if (V !== w) return; }
  if (!V || !V.dirty || V.saving) return;
  const v = V, rev = v.rev || 0; let done; v.saveP = new Promise(r => { done = r; }); v.saving = true;
  const btn = $("#artSave"); if (btn){ btn.disabled = true; btn.textContent = "Saving…"; }
  await commitView(v);
  v.saving = false; done();
  if (V !== v) return;
  if ((v.rev || 0) !== rev){ renderDetailParts(); return; }
  v.dirty = false; v.custChanged = false; v.removed = false; v.custsRemoved = false; v.startKey = v.selKey;
  renderFlow(); renderDetailParts();
}
/* Save: the card in the middle becomes the one the deck uses; every version is stored with it. */
const viewCust = (v, cid) => { const c = viewTarget(v); return c && custList(c).find(k => k.cid === cid); };
async function buildCust(v, s){
  let key = s.custKey; if (s.draft && !s.user) s.user = await loadImage(await picGet(s.draft));
  if (s.userKey && !s.user && (s.changed || !key)){ await needPics([s.userKey]); if (!IMG.has(s.userKey)) throw new Error("picture not here"); }
  if (s.changed || !key){
    let base = v.cid === s.cid && v.base && v.baseFor === (s.legacy && s.legacyKey ? "legacy:" + s.legacyKey : s.custBase.id) ? v.base : null;
    if (!base){
      const src = s.legacy && s.legacyKey && IMG.get(s.legacyKey) ? IMG.get(s.legacyKey) : (s.custBase.large || s.custBase.img);
      base = await corsImage(src);
    }
    let user = s.user;
    if (!user && s.userKey && IMG.get(s.userKey)) user = await loadImage(IMG.get(s.userKey));
    const cv = document.createElement("canvas"); cv.width = 672 * ART_SCALE; cv.height = 936 * ART_SCALE;
    if (s.mode === "full") await manaReady();
    const keep = V; V = {...v, ...s, user, base, drawCard: s.custBase};
    try { compose(cv.getContext("2d"), false); } finally { V = keep; }
    const data = cv.toDataURL("image/jpeg", .88);
    key = "img_" + uid(); IMG.set(key, data); await idb.set(key, data);
  }
  // keep your picture on its own (at most 1400 px), so the version can move to another printing later
  let artKey = s.userKey;
  if (s.user && !artKey){
    const sc = Math.min(1, 1400 / Math.max(s.user.width, s.user.height)), c2 = document.createElement("canvas");
    c2.width = Math.round(s.user.width * sc); c2.height = Math.round(s.user.height * sc);
    const x = c2.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(s.user, 0, 0, c2.width, c2.height);
    try { const art = c2.toDataURL("image/jpeg", .85); artKey = "art_" + uid(); IMG.set(artKey, art); await idb.set(artKey, art); } catch { artKey = null; }
  }
  if (IMG.has(key)) aiKeep.set("card|" + key, IMG.get(key), 30 * 864e5);
  // everybody can draw it again from the official card and the picture: the finished one isn't stored (card-pics.js)
  const old = s.custKey === key ? (viewCust(v, s.cid) || {}) : null, re = old ? old.re : !s.legacy && (!s.user || artKey);
  return {...(re ? {re: 1} : {}), ...(old && old.keep ? {keep: 1} : {}), cid: s.cid, key, artKey: s.user || s.userKey ? artKey : null, name: (s.name || "").trim(), ...(String(s.pt || "").trim() ? {pt: String(s.pt).trim()} : {}), mode: s.mode, zoom: s.zoom, pan: {...s.pan}, box: [...s.box], ...(s.baked ? {baked: [...s.baked]} : {}), ...(s.look && s.mode === "full" && Object.keys(s.look).length ? {look: {...s.look}} : {}),
          base: plainPrint(s.custBase), ...(s.legacy ? {legacy: true} : {}), ...(s.of ? {of: s.of} : {}), ...(s.by && s.userKey ? {by: s.by} : {})};
}
/* The card exactly as set up in the view: the one in the middle, plus every version. Null if an image couldn't load. */
async function buildViewCard(v){
  const keepV = V; V = v;
  try {
    stashCust();
    const custs = [], e = entries().find(x => entryKey(x) === v.selKey) || entries()[v.fi]; for (const s of v.custs) if (!isBlank(s) && (!(s.lent || s.draft) || s.changed || (e && e.t === "c" && e.cid === s.cid))) custs.push(await buildCust(v, s));          // (what was only drawn or lent stays where it is)
    const chosen = e && e.t === "c" ? custs.find(c => c.cid === e.cid) : null;
    const blank = e && e.t === "c" && !chosen ? v.custs.find(s => s.cid === e.cid) : null, baseOf = chosen ? v.custs.find(s => s.cid === chosen.cid).custBase : blank ? blank.custBase : (e && e.t === "p" ? e.p : v.card);
    ownPics(v, chosen); for (const c of custs) draftSaved(v.custs.find(s => s.cid === c.cid), c, c === chosen); if (custs.length && !chosen){ const a = ART.get(artKey(cur().id, v.card.name)); if (a && a.vers.some(k => k.used)) artUsed(a, null); }
    const ch = (viewTarget(v) || {}).cheap || CHEAP_MEM[baseOf.name];
    return {card: {...plainPrint(baseOf), ...(ch && usesCheapest(baseOf) ? {cheap: ch} : {}), ...(chosen ? {custom: {key: chosen.key, name: chosen.name || null, cid: chosen.cid, ...(chosen.pt ? {pt: chosen.pt} : {})}} : {}), ...(custs.length ? {custs} : {})}, custs, chosen};
  } catch { toast("Couldn’t build your custom card (an image didn’t load). Try again."); return null; }
  finally { if (V === v) V = keepV; }
}
async function commitView(v){
  if (roDeck(cur())) return;
  const d = cur(), orig = viewTarget(v); if (!d || !orig) return;
  const built = await buildViewCard(v); if (!built) return;
  const keepV = V; V = v;
  try {
    const {card, custs, chosen} = built;
    const before = [orig.custom && orig.custom.key, ...custList(orig).flatMap(c => [c.key, c.artKey])].filter(Boolean);
    if (v.kind === "commander") d.commander = card;
    else if (v.kind === "partner") d.partner = card;
    else if (v.kind === "back"){ if (custs.length) d.cardBack = card; else delete d.cardBack; }
    else if (v.kind === "token"){ const k = (d.tokens || []).find(x => x.uid === v.uid); if (!k) return; k.card = card; }
    else { const it = findCard(v.uid); if (!it) return; it.card = card; }
    // the view now continues from what was saved
    for (const c of custs){ const s = v.custs.find(x => x.cid === c.cid); if (s){ s.custKey = c.key; s.userKey = c.artKey; s.changed = false; s.lent = null; s.legacy = !!c.legacy; s.legacyKey = c.legacy ? c.key : null; } }
    if (v.cid){ const s = v.custs.find(x => x.cid === v.cid); if (s){ v.custKey = s.custKey; v.userKey = s.userKey; v.legacy = s.legacy; v.legacyKey = s.legacyKey; } }
    setTimeout(() => { const used = usedImageKeys(); for (const k of before) if (!used.has(k)){ IMG.delete(k); idb.del(k); } }, 0);
    touch(d); renderAll(); refreshPrices(d); if (!$("#pdfScrim").hidden) prDraw();
    if (AS && v.drop) for (const id of v.drop.splice(0)){ const a = verOf(AS, id); if (a) artDrop(AS, a); }
    if (V === keepV) renderFlow(); toast(v.kind === "back" ? card.custom ? "Saved. This is the back of every card in this deck now" : "Saved. Magic’s own back is used" : card.custom ? "Saved. Your artwork is on the card" : "Saved. The official card is used");
  } finally { if (V === v) V = keepV; }
}
/* ---------- leaving the page for a moment (the login at OpenRouter) ----------
   What you haven't saved yet is set aside on this device (encrypted, for half an hour) and is there again when you're back: nobody has to save first (the owner's wish). */
const VIEW_KEEP = "view|now", VIEW_MORE = ["cid", "draft", "chat", "like", "near", "changed", "of", "by", "ownArt", "modeOnly", "wait"];
const viewSpot = () => V.kind === "add" ? {kind: "add", card: V.card0, rec: V.rec} : {kind: V.kind, ...(V.uid ? {uid: V.uid} : {})};
async function viewKeep(){
  pickClose(false); stashCust(); const src = im => im && /^(data|https):/.test(im.src) ? im.src : null;
  const custs = V.custs.filter(s => !s.lent).map(s => ({...Object.fromEntries([...SLOT_FIELDS.filter(f => f !== "user"), ...VIEW_MORE].filter(f => s[f] !== undefined).map(f => [f, s[f]])), pic: src(s.user)})), name = V.card.name;
  await aiKeep.set(VIEW_KEEP, {name, selKey: V.selKey, tab: V.tab || "pic", custs, own: V.own || null, drop: V.drop || null, gone: !!V.custsRemoved}, 30 * 6e4); const k = await aiKeep.get(VIEW_KEEP); return !!k && k.custs.length === custs.length;
}
/* Into the card view that was just opened again. */
async function viewBack(){
  const k = await aiKeep.get(VIEW_KEEP), v = V; if (!k) return false; aiKeep.del([VIEW_KEEP]); if (!v || v.card.name !== k.name || !v.editable) return false;
  const custs = await Promise.all(k.custs.map(async ({pic, ...s}) => { let user = null; if (pic) try { user = await (pic.startsWith("data:") ? loadImage(pic) : corsImage(pic)); } catch {} return {...s, user}; })); if (V !== v) return false;
  V.custs = [...custs, ...V.custs.filter(s => s.lent)]; for (const s of custs) if (!s.near && !V.prints.some(p => p.id === s.custBase.id)) V.prints.push(s.custBase);
  V.cid = null; V.hasCust = false; Object.assign(V, {own: k.own, drop: k.drop, custsRemoved: k.gone, tab: k.tab, selKey: k.selKey}); renderFlow(); V.dirty = isDirty(); renderDetailParts(); loadBase(); loadUserArt(); if (AS) asUpdate(); return true;
}
