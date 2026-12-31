"use strict";
/* The Decks window: everyone's decks per person (tap one to open it), deck menu (⋯), profile, and their events. */
/* One ⋯ per deck (like databases in a data browser): Rename, Duplicate, Delete, or Copy for others' decks. */
function closeDeckMenu(){ const m = document.getElementById("deckRowMenu"); if (m) m.remove(); document.querySelectorAll(".deck-item.menu-open").forEach(e => e.classList.remove("menu-open")); }
function openDeckMenu(btn){
  const id = btn.dataset.deckmenu, mine = !!btn.dataset.mine, open = document.getElementById("deckRowMenu");
  closeDeckMenu(); if (open && open.dataset.id === id) return;
  const ic = (p, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24">${p}</svg>`;
  const m = document.createElement("div"); m.className = "menu row-menu"; m.id = "deckRowMenu"; m.dataset.id = id; m.setAttribute("role", "menu");
  m.innerHTML = mine
    ? `<button role="menuitem" data-act="ren">${I.pencil}<span><b>Rename</b></span></button>
       <button role="menuitem" data-act="dup">${I.copy}<span><b>Duplicate</b></span></button>
       <div class="menu-sep"></div>
       <button role="menuitem" data-act="wipe" class="danger" title="Empties the pool and the deck. Commander and limits stay.">${I.trash}<span><b>Delete all cards</b></span></button>
       <button role="menuitem" data-act="del" class="danger" title="Removes the whole deck from your list.">${I.trash}<span><b>Delete deck</b></span></button>`
    : `<button role="menuitem" data-act="dup" title="Make your own copy you can change">${I.copy}<span><b>Copy to my decks</b></span></button>`;
  document.body.appendChild(m);
  const r = btn.getBoundingClientRect(), mw = m.offsetWidth, mh = m.offsetHeight;
  m.style.left = Math.max(8, Math.min(innerWidth - mw - 8, r.right - mw)) + "px";
  m.style.top = (r.bottom + 4 + mh > innerHeight - 8 ? r.top - mh - 4 : r.bottom + 4) + "px";
  btn.closest(".deck-item").classList.add("menu-open");
  m.onclick = e => { const b = e.target.closest("[data-act]"); if (!b) return; closeDeckMenu();
    if (b.dataset.act === "ren") renameInList(id); else if (b.dataset.act === "dup") duplicateDeck(id);
    else if (b.dataset.act === "wipe"){ if (S.active !== id){ S.active = id; save(false); render(); } wipeDeck(); }
    else deleteDeck(id); };
}
document.addEventListener("click", e => { if (!e.target.closest("#deckRowMenu,[data-deckmenu]")) closeDeckMenu(); });
document.addEventListener("keydown", e => { if (e.key === "Escape" && document.getElementById("deckRowMenu")){ closeDeckMenu(); e.stopImmediatePropagation(); } });
addEventListener("resize", closeDeckMenu);
document.addEventListener("scroll", e => { if (e.target && e.target.id === "deckList") closeDeckMenu(); }, true);
/* One deck: its commander's art, name, colors and count. */
function deckItemHTML(d, mine){
  const n = inDeckCount(d), c = d.commander, art = c && artPic(c);
  return `<div class="deck-item ${d.id === S.active ? "active" : ""}" data-deck="${d.id}" role="button" tabindex="0" title="${esc(displayName(d))}">
      <span class="deck-art">${art ? `<img src="${esc(art)}" alt="" loading="lazy">` : '<i class="ms ms-commander"></i>'}</span>
      <span class="deck-meta"><b>${esc(displayName(d))}</b>
      <small>${c ? `<span class="pips">${pipsHTML(deckCI(d))}</span>` : ""}${n}/100</small></span>
      <button class="deck-more" data-deckmenu="${d.id}" data-mine="${mine ? 1 : ""}" title="Deck actions" aria-label="Deck actions" aria-haspopup="menu"><svg class="i" viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="19" cy="12" r="1.6" fill="currentColor"/></svg></button></div>`;
}
/* Everyone with their decks: {me, mine: decks, others: [{id, name, photo, decks}]}, people with decks first, then the ones who have none yet. */
function deckPeople(){
  const me = meNow(), people = new Map(), mine = [];
  const add = (id, p) => { if (!people.has(id)) people.set(id, {id, name: p.name || "Someone", photo: p.photo || "", decks: []}); const q = people.get(id); if (p.photo && !q.photo) q.photo = p.photo; return q; };
  for (const d of liveDecks()){
    if (isMine(d)) mine.push(d);
    else if (d.owner) add(d.owner.id, d.owner).decks.push(d);
    else { const lo = libOwner() || {}; add(lo.permissionId || "library-owner", {name: lo.displayName || "Library owner", photo: lo.photoLink || ""}).decks.push(d); }
  }
  for (const [id, m] of Object.entries(DS.members || {})) if (!me || id !== me.id) add(id, m);
  for (const p of DS.perms || []) if (p.type === "user" && p.id && (!me || p.id !== me.id)) add(p.id, {name: p.displayName, photo: p.photoLink});
  return {me, mine, others: [...people.values()].sort((a, b) => !a.decks.length - !b.decks.length || a.name.localeCompare(b.name))};
}
/* Whose decks are shown: "" = everyone's, "me", or a person. The row at the top of the window has everybody who has decks, so a friend's decks are two taps away. */
let DK_WHO = "";
const whoChip = (id, person, name, n) => `<button class="dk-chip${DK_WHO === id ? " on" : ""}" data-who="${esc(id)}" role="tab" aria-selected="${DK_WHO === id}">${person ? personAvatar(person) : I.decks}<span>${esc(name)}</span><small>${n}</small></button>`;
function renderWho(me, mine, others){
  const box = $("#deckWho"), have = others.filter(p => p.decks.length); box.hidden = !have.length; if (box.hidden){ DK_WHO = ""; return; }
  if (DK_WHO && DK_WHO !== "me" && !have.some(p => p.id === DK_WHO)) DK_WHO = "";
  const first = p => p.name.split(" ")[0], same = p => have.filter(q => first(q) === first(p)).length > 1;          // two people called the same: with their last name
  const html = whoChip("", null, "Everyone", mine.length + have.reduce((a, p) => a + p.decks.length, 0)) + whoChip("me", me || {name: "You"}, "You", mine.length) + have.map(p => whoChip(p.id, p, same(p) ? p.name : first(p), p.decks.length)).join("");
  if (box._sig === html) return; const y = box.scrollTop; box._sig = html; box.innerHTML = html; box.scrollTop = y;
}
/* Decks grouped by who made them: yours first (with New deck), then everyone else in the library (also people without decks yet).
   Only drawn while the window is open. */
function renderDecks(){
  if ($("#decksScrim").hidden) return;
  renderProfile();
  if (gated()){ $("#deckWho").hidden = true; $("#deckList").innerHTML = `<div class="side-note people-hint">${DS.token ? "Loading your decks…" : "Sign in to see your decks."}</div>`; return; }
  const {me, mine, others} = deckPeople(); renderWho(me, mine, others);
  const roleOf = id => { const p = (DS.perms || []).find(x => x.id === id); return p ? (p.role === "owner" ? "Owner" : p.role === "writer" ? "Editor" : p.role === "commenter" || p.role === "reader" ? "Viewer" : "") : ""; };
  const section = (person, decks, isMe) => {
    const role = isMe ? "You" : roleOf(person.id);
    return `<section class="dk-person ${isMe ? "mine" : ""}"><header class="dk-head">${personAvatar(person)}<span class="p-name">${esc(person.name)}</span>${role ? `<span class="p-role">${role}</span>` : ""}<span class="p-count">${decks.length ? `${decks.length} deck${decks.length > 1 ? "s" : ""}` : "No decks yet"}</span></header>
      ${decks.length || isMe ? `<div class="dk-grid">${isMe ? `<button class="new-deck" data-newdeck="1"><span class="card-plus-ico">+</span>New deck</button>` : ""}${decks.map(d => deckItemHTML(d, isMe)).join("")}</div>` : ""}</section>`;
  };
  let h = (!DK_WHO || DK_WHO === "me" ? section(me || {name: "My decks"}, mine, true) : "") + others.filter(p => !DK_WHO || p.id === DK_WHO).map(p => section(p, p.decks, false)).join("");
  if (!others.length) h += `<div class="side-note people-hint">${!me ? "Sign in with Google to share decks with friends." : DS.file ? (DS.permErr ? `Couldn’t read who the library is shared with (${esc(DS.permErr)}).` : "When friends join your library, their decks show up here.") : "Create or open a shared library (tap the status by your name) to see friends’ decks here."}</div>`;
  const box = $("#deckList"), y = box.scrollTop; box.innerHTML = h; box.scrollTop = y;
}
function openDecks(who = ""){
  DK_WHO = who; showScrim("#decksScrim"); $("#deckList").scrollTop = 0; renderDecks();
  // the open deck may be further down (a friend's): start there
  const on = $("#deckList .deck-item.active"), box = $("#deckList");
  if (on && on.getBoundingClientRect().bottom > box.getBoundingClientRect().bottom) box.scrollTop += on.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 3;
}
function openDeck(id){
  S.active = id; hideScrim("#decksScrim"); if (isPhone()) CMP_OPEN = false;       // phones: straight to its cards
  save(false); render();
  document.querySelectorAll("#board .panel-scroll").forEach(s => { s.scrollTop = 0; }); for (const z in VIEW_AT) delete VIEW_AT[z];
}
document.addEventListener("click", e => { const b = e.target.closest("[data-decks]"); if (b) openDecks(b.dataset.decks); });
$("#deckWho").addEventListener("click", e => { const b = e.target.closest("[data-who]"); if (!b) return; DK_WHO = b.dataset.who; $("#deckList").scrollTop = 0; renderDecks(); });
$("#decksModal [data-close]").onclick = () => hideScrim("#decksScrim");
/* Signed-in person at the top of the Decks window. */
function renderProfile(){
  const box = $("#profile"); if (!box) return;
  const me = meNow();
  if (!driveUsable()){ box.innerHTML = me ? `${personAvatar(me, "lg")}<div class="pf-text"><b>${esc(me.name)}</b><small>Decks on this device</small></div>` : ""; box.hidden = !me; return; }
  box.hidden = false;
  if (!DS.token){
    box.innerHTML = me
      ? `${personAvatar(me, "lg")}<div class="pf-text"><b>${esc(me.name)}</b><small>Not syncing</small></div><button class="btn sm drv-main" id="profConnect">Sync</button>`
      : `<div class="pf-text"><b>Sign in</b><small>to sync and share decks</small></div><button class="btn sm drv-main" id="profConnect">Sign in with Google</button>`;
    return;
  }
  const s = syncState();
  box.innerHTML = `${personAvatar(me || {name: "?"}, "lg")}<div class="pf-text"><b>${esc((me && me.name) || "Signed in")}</b><button class="pf-status k-${s.k}" data-syncpop title="Sync details">${syncIcon(s.k)}${esc(s.t)}</button></div>
`;
}
$("#profile").addEventListener("click", e => { if (e.target.closest("#profConnect")) driveConnect(); });
$("#deckList").addEventListener("click", e => {
  const dm = e.target.closest("[data-deckmenu]"); if (dm){ e.stopPropagation(); openDeckMenu(dm); return; }
  if (e.target.closest("[data-newdeck]")){ newDeck(); return; }
  if (e.target.closest(".deck-rename")) return;
  const it = e.target.closest("[data-deck]"); if (it) openDeck(it.dataset.deck);
});
function renameInList(id){
  if (guard(S.decks[id])) return;
  const d = S.decks[id]; const b = document.querySelector(`.deck-item[data-deck="${id}"] .deck-meta b`); if (!d || !b) return;
  const inp = document.createElement("input"); inp.className = "deck-rename"; inp.value = d.name || displayName(d); inp.setAttribute("aria-label", "Deck name");
  b.replaceWith(inp); inp.focus(); inp.select();
  let done = false;
  const finish = ok => { if (done) return; done = true; if (ok){ const v = inp.value.trim(); if (v && v !== d.name){ d.name = v; touch(d); } } renderDecks(); renderHeader(); };
  inp.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter") finish(true); if (e.key === "Escape") finish(false); });
  inp.addEventListener("blur", () => finish(true));
}
function duplicateDeck(id){
  const src = S.decks[id]; if (!src) return;
  const d = JSON.parse(JSON.stringify(src));
  d.id = uid(); d.ver = uid(); d.past = []; d.created = d.updated = Date.now();
  d.name = isMine(src) ? displayName(src) + " (copy)" : `${displayName(src)} (from ${ownerName(src).split(" ")[0]})`;
  d.owner = meNow() || undefined; delete d.by;
  d.cards.forEach(c => { c.locked = c.locked && isMine(src); });
  d.cards.forEach(c => c.uid = uid());
  if (!isMine(src)) for (const c of cardsWithArt(d)) for (const k of c.custs || []) k.by = k.by || (src.owner || libOwner() || {}).id || "0";          // the pictures stay theirs: not stored a second time
  S.decks[d.id] = d; save(); openDeck(d.id);
  toast(`Copied to your decks: ${d.name}`);
}
$("#deckList").addEventListener("keydown", e => { if (e.key === "Enter" && e.target.dataset.deck) e.target.click(); });
