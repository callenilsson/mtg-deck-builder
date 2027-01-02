"use strict";
/* Custom art belongs to the card, for everybody and in every deck (the owner's rule): a card you add gets the art somebody already made for it, and the card view shows all of it
   beside the printings. Versions of other decks are only lent (slot.lent) until you choose or change one: then this card gets its own copy and the other deck stays as it is. */
/* Every finished version on the cards of all decks: {key "c:" + deck + "|" + version, d: deck, c: the card there, k: the version, name, on: the one in use}.
   Your own decks first, the newest first, what is in use before what isn't; the same picture with the same name on it only once. */
let custMem = {sig: "", l: []};
function custsAll(name, notDeck){
  const ds = Object.values(S.decks).filter(d => !d.deleted), sig = (meNow() || {}).id + ds.map(d => d.id + d.ver).join();
  if (custMem.sig !== sig){
    const l = [], seen = new Set(); ds.sort((a, b) => !!isMine(b) - !!isMine(a) || (b.updated || 0) - (a.updated || 0));
    const all = ds.flatMap(d => cardsWithArt(d).flatMap(c => custList(c).filter(k => k.cid && k.base).map(k => ({key: `c:${d.id}|${k.cid}`, d, c, k, name: aiFront(c.name), on: !!(c.custom && c.custom.cid === k.cid)}))));
    for (const x of [...all.filter(x => x.on), ...all.filter(x => !x.on)]){ const same = custLook(x.k) + x.name; if (seen.has(same)) continue; seen.add(same); l.push(x); }
    custMem = {sig, l};
  }
  return custMem.l.filter(x => (!name || x.name === name) && x.d.id !== notDeck);
}
const custLook = k => (k.artKey || k.key) + "|" + (k.mode || "frame") + "|" + (k.name || "") + "|";
const custOf = key => { const m = /^c:([^|]+)\|(.+)$/.exec(key || ""), d = m && S.decks[m[1]]; if (!d || d.deleted) return null; for (const c of cardsWithArt(d)) for (const k of custList(c)) if (k.cid === m[2]) return {key, d, c, k, name: aiFront(c.name)}; return null; };
const isTok = c => /\bToken\b/.test(c.type || "");
/* All art made for this card (a token only gets that of the same token). */
const artFor = card => custsAll(aiFront(card.name)).filter(x => isTok(x.k.base) === isTok(card) && (!isTok(card) || sameToken(x.k.base, card)));
const custShow = x => custPic({custom: {key: x.k.key, cid: x.k.cid}, custs: [x.k], img: x.k.base.img}) || x.k.base.img;          // the finished card, for showing
async function custArt(key){ const x = custOf(key); if (!x || !x.k.artKey) return ""; await needPics([x.k.artKey]); return IMG.get(x.k.artKey) || ""; }
/* Whose and from where, under a picture. */
const custFrom = d => `${displayName(d)}${isMine(d) ? "" : ` · ${ownerName(d).split(" ")[0]}`}`;
/* A copy for another card: a version of its own (of = where it's from, by = whose it was, so it isn't stored twice), the same pictures. */
function custCopy(x){ const k = JSON.parse(JSON.stringify(x.k)), me = (meNow() || {}).id, by = k.by || (isMine(x.d) ? null : (x.d.owner || libOwner() || {}).id || "0"); k.cid = uid(); k.of = x.key; if (by && by !== me) k.by = by; else delete k.by; delete k.keep; return k; }
/* The card as it goes into a deck: with our art on it when there is some. Basic lands and others you play many of stay as they are: they count up on one tile. */
function withOurArt(card){
  const p = plainPrint(card); if (canMulti(p)) return p; const x = artFor(p)[0]; if (!x) return p; const k = custCopy(x);
  return {...plainPrint(k.base), ...(p.cheap ? {cheap: p.cheap} : {}), custom: {key: k.key, name: k.name || null, cid: k.cid, ...(k.pt ? {pt: k.pt} : {})}, custs: [k]};
}
/* For the card view: what others made for this card, beside its own versions. */
function lentSlots(card, own){ const had = new Set(own.map(custLook)); return artFor(card).filter(x => !had.has(custLook(x.k))).map(x => ({...slotFrom(custCopy(x), x.c), lent: x.key, near: true})); }
const ownCusts = v => v.custs.filter(s => !s.lent), lentOf = s => s && s.lent ? custOf(s.lent) : null;

/* A picture from the pictures window right on the card that is open: a version of this very card exactly like there, another card's only as a picture in this card's own frame. */
async function custPut(x){
  const v = V, same = x.name === aiFront(v.card.name); if (x.k.artKey){ await needPics([x.k.artKey]); if (!IMG.get(x.k.artKey)){ toast("That picture can’t be loaded right now"); return; } } if (V !== v) return;
  const lent = same && v.custs.find(s => s.lent === x.key); if (lent){ v.selKey = "c:" + lent.cid; renderFlow(); renderDetailParts(); }
  else {
    const s = slotFrom(custCopy(x), x.c), base = v.custBase || v.card; if (s.legacy && !same){ toast("That one was made before pictures were kept, so it can’t be used on another card"); return; }
    if (!same){ Object.assign(s, {name: "", pt: "", custBase: base, box: [...frameOf(base).box], baked: null, zoom: 1, pan: {x: 0, y: 0}}); if (s.look) delete s.look.t; if (isBack(base)){ s.mode = "whole"; s.look = null; } else if (isBack(x.c) && s.mode === "whole") s.mode = "full"; } stashCust(); newCustFrom(null, s);
  }
  await loadUserArt(); await loadBase(); if (V !== v) return; if (v.kind === "add"){ toast("On the card. It’s kept when you add the card"); return; } markDirty(); await saveInPlace(); toast("On the card and saved");
}
