"use strict";
/* Add cards window: loading picks and search results, its events, choosing a commander.
   A card whose name you typed is always shown: when your colors or the chosen type leave it out, it stands in its own part and says why. */
const plainQ = q => !!q && !/[:<>=!]/.test(q);
/* How well a name fits what was typed: 0 is the name itself, 3 not in the name. */
function nameRank(c, q){ const n = c.name.toLowerCase().replace(/[^a-z0-9 ]/g, ""), w = q.toLowerCase().replace(/[^a-z0-9 ]/g, "").trim(), ws = w.split(/\s+/); return !w ? 3 : n === w ? 0 : n.startsWith(w) ? 1 : ws.every(x => n.includes(x)) ? 2 : 3; }
const COLORS_IN = cs => { const l = cs.map(c => COLOR_NAME[c]); return l.length < 2 ? l[0] : l.slice(0, -1).join(", ") + " and " + l[l.length - 1]; };
/* Why the filters leave it out: {color} or {type}; null when they don't. */
function leftOut(d, c){
  const no = A.colors ? (c.ci || []).filter(x => !deckCI(d).includes(x)) : []; if (no.length){ const t = COLORS_IN(no); return `${t[0].toUpperCase()}${t.slice(1)} ${no.length > 1 ? "aren’t" : "isn’t"} in this deck`; }
  if (A.bucket !== "Any" && !new RegExp(`\\b${A.bucket}\\b`).test(c.type)) return `Not one of the ${PLURAL[A.bucket].toLowerCase()}`; return "";
}
/* Nothing by those words: a small misspelling, or a word too many ("tasha witch card"): the names that have most of them. */
async function nearNames(q, more){
  const f = await sf(`/cards/named?fuzzy=${encodeURIComponent(q)}`).catch(() => null), hit = f && f.name ? [toCard(f)] : [];
  const ws = [...new Set(q.toLowerCase().replace(/[^a-z0-9' -]/g, " ").split(/\s+/))].filter(w => w.length > 2 && !/^(the|and|for|card|cards|magic|with|from)$/.test(w)).slice(0, 6); let l = [];
  if (ws.length > 1 || (ws.length && ws[0] !== q.toLowerCase().trim())){ const r = await sfSearch(`(${ws.map(w => `name:"${w}"`).join(" or ")}) ${more}`.trim()), n = c => ws.filter(w => c.name.toLowerCase().includes(w)).length, best = Math.max(0, ...r.cards.map(n)); l = r.cards.filter(c => n(c) === best); }
  const ok = more.includes("is:commander") && hit.length ? (await sfSearch(`!"${hit[0].name.split(" // ")[0]}" ${more}`)).cards : hit; return [...ok, ...l.filter(c => !ok.some(h => h.name === c.name))].slice(0, 12);
}
async function loadAdd(append = false){
  const d = cur(); const tok = ++A.token;
  A.loading = true; A.error = "";
  if (!append){ A.results = []; A.page = 1; A.more = false; A.near = false; }
  renderAddBody();
  try {
    const raw = A.q.trim();
    if (A.mode === "token" && !raw){
      const recs = await deckTokens(d, A.side);
      if (tok !== A.token) return;
      A.results = recs; A.more = false;
    } else if (A.mode === "token"){
      const res = await sfSearch(`${raw} t:token`, A.page, true);
      if (tok !== A.token) return;
      const lo = raw.toLowerCase(), rank = c => c.name.toLowerCase() === lo ? 0 : c.name.toLowerCase().startsWith(lo) ? 1 : c.name.includes("//") ? 3 : 2;
      // one result per distinct token; its other artworks are in its card view
      for (const card of res.cards.sort((a, b) => rank(a) - rank(b))){
        const g = A.results.find(r => sameToken(r.card, card));
        if (g) g.arts = (g.arts || 1) + 1; else A.results.push({card, arts: 1});
      }
      A.more = res.more;
    } else if (A.mode !== "cards" || raw){
      let q = raw;
      if (q && !/[:<>=!]/.test(q)) q = `(${q} or o:"${q.replace(/"/g, "")}")`;
      if (A.mode === "commander") q = `${q} is:commander game:paper`;
      else if (A.mode === "partner") q = `${q} ${partnerQuery(d.commander) || "is:commander keyword:partner"} game:paper`;
      else {
        if (A.bucket !== "Any") q += ` t:${A.bucket.toLowerCase()}`;
        if (A.colors) q += ` id<=${deckCI(d).join("").toLowerCase() || "c"}`;
        q += " game:paper";
      }
      // the name on its own as well, without the filters: what they leave out is shown apart
      const all = A.mode === "cards" && !append && plainQ(raw) && (A.colors || A.bucket !== "Any");
      const [res, any] = await Promise.all([sfSearch(q.trim(), A.page), all ? sfSearch(`${raw} game:paper`).catch(() => null) : null]);
      if (tok !== A.token) return;
      if (!append && plainQ(raw)){
        res.cards = res.cards.map((c, i) => [nameRank(c, raw), i, c]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
        let out = any ? any.cards.filter(c => leftOut(d, c)).sort((a, b) => nameRank(a, raw) - nameRank(b, raw)).slice(0, 12) : [];
        if (!res.cards.length && !out.length){
          const near = await nearNames(raw, A.mode === "commander" ? "is:commander game:paper" : A.mode === "partner" ? partnerQuery(d.commander) || "is:commander keyword:partner" : "game:paper"); if (tok !== A.token) return;
          out = A.mode === "cards" ? near.filter(c => leftOut(d, c)) : []; res.cards = near.filter(c => !out.includes(c)); A.near = near.length > 0;
        }
        A.results = out.map(card => ({card, out: leftOut(d, card)}));
      }
      A.results = A.results.concat(res.cards.filter(c => A.mode !== "partner" || c.name !== d.commander.name).map(card => ({card})));
      A.more = res.more;
    } else {
      const recs = await recommend(d, A.bucket);
      if (tok !== A.token) return;
      A.results = recs;
    }
  } catch (err){
    if (tok !== A.token) return;
    A.error = navigator.onLine === false ? "You’re offline. Recommendations and search need an internet connection." : (err.message || "Something went wrong loading cards. Try again.");
  }
  A.loading = false; renderAddBody();
}
let qT;
$("#addModal").addEventListener("input", e => {
  if (e.target.id === "addQ"){ A.q = e.target.value; $("#clearQ").hidden = !A.q; clearTimeout(qT); qT = setTimeout(() => loadAdd(), 300); }
});
$("#addModal").addEventListener("change", e => {
  if (e.target.id === "onlyColors"){ A.colors = e.target.checked; if (A.q.trim()) loadAdd(); }
  if (e.target.id === "hideMine"){ UI.hideMine = e.target.checked; saveUI(); A.addedNow = new Set(); renderAddBody(); }
  if (e.target.id === "addSort"){ UI.addSort = e.target.value; saveUI(); renderAddBody(); }
});
$("#addModal").addEventListener("keydown", e => { if (e.key === "Enter" && e.target.id === "newName") $("#addQ").focus(); });
$("#addModal").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.hasAttribute("data-close")) return hideScrim("#addScrim");
  if (b.dataset.unfocus){ toggleFocus(b.dataset.unfocus); loadAdd(); return; }
  if (b.id === "clearQ"){ A.q = ""; $("#addQ").value = ""; loadAdd(); if (HOVER.matches) $("#addQ").focus(); return; }
  if (b.dataset.bucket){ A.bucket = b.dataset.bucket; A.hl = null; loadAdd(); return; }
  if (b.dataset.hl){ const on = A.hl === b.dataset.hl; A.hl = on ? null : b.dataset.hl; if (A.bucket !== "Any"){ A.bucket = "Any"; loadAdd(); } else renderAddBody(); return; }
  if (b.id === "moreBtn"){ A.page++; loadAdd(true); return; }
  if (b.dataset.zoom != null){ const r = A.results[+b.dataset.zoom]; openDetail({kind: "add", card: r.card, rec: r}, b); return; }
  if (b.dataset.pick != null){ setCommander(A.results[+b.dataset.pick].card); return; }
  if (b.dataset.addtok != null){ const r = A.results[+b.dataset.addtok]; if (addToken(r.card, A.side)){ toast(`${r.card.name} token added`); renderAddBody(); } return; }
  if (b.dataset.addto){
    const r = A.results[+b.dataset.i];
    if (addCard(r.card, b.dataset.addto)){ A.addedNow.add(r.card.name); toast(addedText(r.card, b.dataset.addto)); refreshResults(); }
  }
});
/* "Swamp added to deck", and how many you have now when it's more than one (with a quiet note when Commander allows only one). */
function addedText(card, zone, extra = ""){
  const h = haveOf(card), n = h ? h.deck + h.pool : 1;
  return `${card.name} added to ${zone === "deck" ? "deck" : "card pool"}${extra}${n < 2 ? "" : canMulti(card) ? ` · ${n} in all` : ` · you now have ${n} (Commander allows one)`}`;
}
function setCommander(card, keep){
  const d = cur(); if (!d || guard(d)) return;
  card = keep ? JSON.parse(JSON.stringify(card)) : withOurArt(card);
  if (A.mode === "partner"){
    d.partner = card;
    d.cards = d.cards.filter(c => c.card.name !== card.name);
    touch(d); hideScrim("#addScrim"); closeDetail(true, {anim: false}); render();
    toast(`${card.name} joins as partner`); return;
  }
  const old = d.commander;
  const typed = $("#newName") ? $("#newName").value.trim() : null;
  d.commander = card;
  if (d.partner && !partnerQuery(card)) d.partner = null;
  if (typed) d.name = typed;
  else if (!d.name || (old && d.name === old.name)) d.name = card.name;
  touch(d); hideScrim("#addScrim"); closeDetail(true, {anim: false}); render();
  toast(`${card.name} leads this deck`);
}
