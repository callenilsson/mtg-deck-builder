"use strict";
/* Card view state (V): what is open, its printings and your customized versions. */
let V = null, vTok = 0;
/* ---------------- Card view state ----------------
   The cover flow holds every official printing, plus your customization as its own card ("✦ Yours"), placed just before the
   printing it's built on. Whatever is in the middle when you press Save is what the deck uses; the customization is kept either way.
   A card stores it as  card.cust = {key (finished image), artKey (your picture), name, pt (power/toughness), mode, zoom, pan, box, base (the printing)}
   and, while the custom version is the one in use, card.custom = {key, name}. */
function viewTarget(v){
  const d = cur(); if (!d || !v) return null;
  if (v.kind === "item") return findCard(v.uid)?.card || null;
  if (v.kind === "commander") return d.commander;
  if (v.kind === "partner") return d.partner;
  if (v.kind === "back") return backOf(d);
  if (v.kind === "token") return (d.tokens || []).find(k => k.uid === v.uid)?.card || null;
  return v.card0;
}
const plainPrint = c => { const p = {...c}; delete p.custom; delete p.cust; delete p.custs; return p; };
const hasCustoms = c => !!(c && (c.custom || c.cust || (c.custs && c.custs.length)));
/* all customizations of a card (older single-customization and pre-customization cards included) */
function custList(card){
  if (card.custs) return card.custs;
  if (card.cust) return [card.cust];
  if (card.custom) return [{key: card.custom.key, name: card.custom.name || "", artKey: null, legacy: true, base: plainPrint(card)}];
  return [];
}
const SLOT_FIELDS = ["name", "pt", "userKey", "user", "mode", "zoom", "pan", "box", "custBase", "legacy", "legacyKey", "custKey", "snap", "baked", "look"];
function slotFrom(c, card){
  const base = plainPrint(c.base || card);
  return {cid: c.cid || uid(), name: c.name || "", pt: c.pt || "", userKey: c.artKey || null, user: null, mode: isBack(base) ? "whole" : c.mode || "frame", zoom: c.zoom || 1,
    pan: c.pan ? {...c.pan} : {x: 0, y: 0}, box: c.box ? [...c.box] : [...frameOf(base).box], custBase: base,
    legacy: !!c.legacy, legacyKey: c.legacy ? c.key : null, custKey: c.key || null, baked: c.baked || null, look: c.look ? {...c.look} : null, snap: (c.key && custPic({custom: {key: c.key}, custs: [c], img: card.img})) || "", changed: false, of: c.of || null, by: c.by || null};
}
function initView(o){
  const card = o.kind === "add" ? o.card : o.kind === "back" ? backOf(cur()) : o.kind === "token" ? cur().tokens.find(k => k.uid === o.uid).card : (o.kind === "item" ? findCard(o.uid).card : o.kind === "commander" ? cur().commander : cur().partner);
  const custs = custList(card).map(c => slotFrom(c, card));
  const active = card.custom ? (custs.find(s => card.custom.cid && s.cid === card.custom.cid) || custs.find(s => s.custKey === card.custom.key) || custs[0]) : null;
  const v = {kind: o.kind, uid: o.uid, card0: o.kind === "add" ? o.card : null, rec: o.rec || null,
    editable: !roDeck(cur()), token: ++vTok, flying: false, back: false, dirty: false, custChanged: false,
    prints: [plainPrint(active ? active.custBase : card)], custs, cid: null, hasCust: false,
    name: "", pt: "", userKey: null, user: null, mode: "frame", zoom: 1, pan: {x: 0, y: 0}, box: [...frameOf(card).box], custBase: null,
    legacy: false, legacyKey: null, custKey: null, snap: "", base: null, baseFor: null,
    selKey: active ? "c:" + active.cid : card.id, fi: 0, card: plainPrint(card)};
  for (const s of custs) if (!v.prints.some(p => p.id === s.custBase.id)) v.prints.push(s.custBase);
  // art made for this card in other decks stands right beside it; a card you are about to add starts with it
  if (v.editable){ const lent = lentSlots(card, custList(card)); v.nearId = v.prints[0].id; const none = !custs.length; v.custs.push(...lent); if (o.kind === "add" && lent.length && none && !canMulti(card)) v.selKey = "c:" + lent[0].cid; }
  return v;
}
const slotOf = cid => V.custs.find(s => s.cid === cid);
/* the version in the middle is "loaded": its settings live on V while you edit it */
function stashCust(){
  if (!V || !V.cid) return;
  const s = slotOf(V.cid); if (!s) return;
  for (const f of SLOT_FIELDS) s[f] = V[f];
  s.changed = s.changed || V.custChanged;
}
function loadCust(cid){
  if (V.cid === cid) return;
  clearTimeout(snapT);
  stashCust();
  const s = slotOf(cid); if (!s) return;
  for (const f of SLOT_FIELDS) V[f] = s[f];
  V.cid = cid; V.hasCust = true; V.custChanged = s.changed; V.base = null; V.baseFor = null;
  ["#artName", "#artName2"].forEach(x => { if ($(x)) $(x).value = V.name; });
  ["#artPT", "#artPT2"].forEach(x => { if ($(x)) $(x).value = V.pt; });
}
function unloadCust(){
  if (!V.cid) return;
  clearTimeout(snapT);
  stashCust();
  Object.assign(V, {cid: null, hasCust: false, custChanged: false, name: "", pt: "", user: null, userKey: null, custBase: null, legacy: false, legacyKey: null, custKey: null, snap: "", baked: null, look: null, base: null, baseFor: null, mode: "frame", zoom: 1, pan: {x: 0, y: 0}});
  ["#artName", "#artName2", "#artPT", "#artPT2"].forEach(x => { if ($(x)) $(x).value = ""; });
}
/* "Find art": only printings whose set name, set code, artist or year match every word */
function artMatch(p){
  const q = String(V.artQ || "").trim().toLowerCase(); if (!q) return true;
  const hay = `${p.set} ${p.setCode || ""} ${p.artist} ${p.year || ""}`.toLowerCase();
  return q.split(/\s+/).every(w => hay.includes(w));
}
function entries(){
  if (V.pick) return V.prints.filter(artMatch).map(p => ({t: "p", p}));          // (choosing an original: versions.js)
  const list = [], placed = new Set();
  const custsFor = id => V.custs.filter(s => s.near ? id === V.nearId : s.custBase.id === id);
  for (const p of V.prints){ if (artMatch(p)) list.push({t: "p", p}); for (const s of custsFor(p.id)){ list.push({t: "c", cid: s.cid}); placed.add(s.cid); } }          // (yours stand right after the one they came from: the owner's wish)
  V.custs.filter(s => !placed.has(s.cid)).forEach(s => list.unshift({t: "c", cid: s.cid}));
  return list;
}
const entryKey = e => e.t === "c" ? "c:" + e.cid : e.p.id;
function syncSel(){
  const list = entries();
  let i = list.findIndex(e => entryKey(e) === V.selKey);
  if (i < 0){ i = 0; V.selKey = list[0] ? entryKey(list[0]) : V.selKey; }
  V.fi = i;
  if (V.pick) return; const e = list[i];
  if (e && e.t === "c"){
    if (V.cid !== e.cid){ loadCust(e.cid); setTimeout(() => { if (V && V.cid === e.cid){ loadBase(); loadUserArt(); updateOverlay(); } }, 0); }
  } else if (e) unloadCust();
  V.card = e ? (e.t === "c" ? V.custBase : e.p) : V.card;
  V.drawCard = V.custBase;
}
const centerIsCustom = () => !!(V && String(V.selKey).startsWith("c:"));
/* What a version is called: the one on the card, yours, or whose deck it is from. */
const custTag = cid => { const x = lentOf(slotOf(cid)); const k = slotOf(cid), v = draftOf(k); return x ? custFrom(x.d) : V.startKey === "c:" + cid && V.kind !== "add" && !(k && k.wait) ? "On the card" : v && v.state !== "ok" ? v.state === "err" ? "Didn’t work" : v.state === "draw" ? "Drawing…" : "In line…" : k.wait ? "Drawing…" : "Yours"; };
function openDetail(o, srcEl){
  if (o.kind === "item" && !findCard(o.uid)) return;
  if (o.kind === "token" && !(cur().tokens || []).some(k => k.uid === o.uid)) return;
  const was = V; V = initView(o); if (was) emptySpot(was, false); V.srcEl = srcEl; syncSel(); V.startKey = V.selKey;
  prev.hidden = true; showScrim("#detailScrim"); renderDetail();
  animateOpen(srcEl);
  loadUserArt(); loadBase(); loadPrints(); artJoinView();
  // the card you opened gets its cheapest price right away (the background lookups wait meanwhile)
  const nm = V.card.name, tok = V.token;
  if (V.kind !== "back" && usesCheapest(V.card) && !V.card.cheap && !CHEAP_MEM[nm]) fetchCheapest(nm).then(() => { if (V && V.token === tok) renderDetailParts(); }).catch(() => {});
}
