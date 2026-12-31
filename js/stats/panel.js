"use strict";
/* The stats area: card types table, mana curve, creature types, and the stats window on phones. */
function curveHTML(deck, avg){
  const b = Array(8).fill(0);
  for (const c of deck) if (c.bucket !== "Land") b[Math.min(7, Math.floor(c.card.cmc || 0))] += qOf(c);
  const max = Math.max(1, ...b);
  return `<div class="viz"><div class="viz-h"><span class="eyebrow">Mana curve ${infoBtn("curve")}</span><small>spells by mana value</small></div>${infoText("curve")}<div class="curve" title="Mana curve: how many spells cost 0, 1, 2 … 7+ mana. Average ${avg.toFixed(2)} (lands not counted). A lower, left-leaning curve means a faster deck.">
    <div class="cv-bars">${b.map((n, i) => `<div class="cv-col"><span class="cv-n">${n || ""}</span><i style="height:${Math.round(n / max * 100)}%"></i><span class="cv-l">${i === 7 ? "7+" : i}</span></div>`).join("")}</div>
    <div class="cv-avg"><b>${avg.toFixed(1)}</b><small>average</small></div></div></div>`;
}
function typesHTML(deck){
  const cnt = new Map(); let ch = 0;
  for (const c of deck){
    if (!/Creature/.test(String(c.card.type).split("//")[0])) continue;
    if (/\bchangeling\b/i.test(c.card.text || "")){ ch += qOf(c); continue; }
    for (const s of subtypes(c.card)) cnt.set(s, (cnt.get(s) || 0) + qOf(c));
  }
  const top = [...cnt.entries()].sort((a, b) => b[1] - a[1]);
  if (!top.length || top[0][1] + ch < 8) return "";
  const show = top.slice(0, 3), max = show[0][1] + ch, more = top.length - show.length;
  return `<div class="viz"><div class="viz-h"><span class="eyebrow">Creature types ${infoBtn("ctypes")}</span>${ch ? `<small title="Changelings are every creature type, so they count for each">✦ incl. ${ch} changeling${ch > 1 ? "s" : ""}</small>` : ""}</div>
    ${infoText("ctypes")}${show.map(([s, n]) => `<button class="vrow ctype ${F.deck.ctype === s ? "on" : ""}" data-ctype="${esc(s)}" title="${n + ch} ${esc(s)}${ch ? ` (with ${ch} changeling${ch > 1 ? "s" : ""})` : ""}. Click to show only these.">
      <span class="vl">${esc(s)}</span><span class="vbar"><i style="width:${(n + ch) / max * 100}%"></i></span><span class="vn"><b>${n + ch}</b></span></button>`).join("")}
    ${more ? `<small class="viz-more">+ ${more} more type${more > 1 ? "s" : ""}</small>` : ""}</div>`;
}
function renderStats(){
  const d = cur(); if (!d || !d.commander){ $("#stats").innerHTML = ""; return; }
  const deck = d.cards.filter(c => c.zone === "deck");
  const key = suggestKey(d), sg = SUGG[key] && !SUGG[key].loading ? SUGG[key] : null;
  if (!SUGG[key]) loadSuggestion(d, key);
  const err = SUGG[key] && SUGG[key].error;
  const edhCell = want => {
    if (want == null && sg) return `<td class="edh">–</td>`;
    if (want == null) return `<td class="edh" title="${err ? esc(err) : "Loading EDHREC…"}">${err ? "–" : "…"}</td>`;
    return `<td class="edh">${want}</td>`;
  };
  const rows = d.typeOrder.map(t => {
    const items = deck.filter(c => c.bucket === t), k = sumQ(items), lk = sumQ(items.filter(c => c.locked)), lim = d.limits[t] ?? 0;
    const cls = k > lim ? "over" : (k === lim && lim > 0 ? "met" : "");
    let r = `<tr class="${cls}" title="${PLURAL[t]}: ${k} in deck, ${lk} locked, your limit is ${lim}${sg ? `, similar decks have ${sg.counts[t]}` : ""}"><td class="ic"><i class="ms ${MS[t]}"></i></td><td class="sname">${PLURAL[t]}</td><td class="num dn">${k}</td><td class="num lk">${lk || ""}</td>
      <td><input type="number" min="0" max="99" inputmode="numeric" value="${lim}" data-lim="${t}" aria-label="${t} limit"></td>${edhCell(sg ? sg.counts[t] : null)}</tr>`;
    if (t === "Land"){
      const basics = sumQ(items.filter(c => c.card.basic));
      r += `<tr class="sub"><td class="ic"></td><td class="sname">Basic</td><td class="num">${basics}</td><td></td><td></td>${edhCell(sg ? sg.basic : null)}</tr>
        <tr class="sub"><td class="ic"></td><td class="sname">Other lands</td><td class="num">${k - basics}</td><td></td><td></td>${edhCell(sg ? sg.nonbasic : null)}</tr>`;
    }
    return r;
  }).join("");
  const cnt = {W:0,U:0,B:0,R:0,G:0,C:0};
  for (const c of deck){ const n = qOf(c); if (!c.card.ci.length) cnt.C += n; else c.card.ci.forEach(x => cnt[x] = (cnt[x] || 0) + n); }
  const ci = deckCI(d);
  const show = [...COLORS.filter(x => ci.includes(x) || cnt[x]), "C"];
  const colors = show.map(x => `<span title="${cnt[x]} cards with ${COLOR_NAME[x]} in their color identity"><i class="ms ms-${x.toLowerCase()} ms-cost"></i>${cnt[x]}</span>`).join("");
  const sum = Object.values(d.limits).reduce((a, b) => a + (+b || 0), 0) + cmdrs(d).length;
  const sumTxt = sum === 100 ? "Limits = 100 ✓" : `Limits = ${sum} (${sum > 100 ? `${sum - 100} over` : `${100 - sum} short`})`;
  const same = sg && d.typeOrder.every(t => (sg.counts[t] ?? 0) === (d.limits[t] ?? 0));
  const basicsHave = sumQ(deck.filter(c => c.card.basic));
  const needBasics = sg && sg.basic ? Math.max(0, Math.min(sg.basic, (d.limits.Land ?? 0) - sumQ(deck.filter(c => c.bucket === "Land" && !c.card.basic))) - basicsHave) : 0;
  if (!GC) loadGameChangers();
  const spellsQ = deck.filter(c => c.bucket !== "Land").reduce((a, c) => a + qOf(c), 0);
  const avgMV = spellsQ ? deck.filter(c => c.bucket !== "Land").reduce((a, c) => a + (c.card.cmc || 0) * qOf(c), 0) / spellsQ : 0;
  // the commander counts too, tokens never do
  const nc = cmdrs(d).length, lands = deck.filter(c => c.bucket === "Land"), all = sumQ(deck) + nc, lk = sumQ(deck.filter(c => c.locked)), lkL = sumQ(lands.filter(c => c.locked)), sug = sg ? d.typeOrder.reduce((a, t) => a + (sg.counts[t] || 0), 0) + nc : null, lim0 = sum - (+d.limits.Land || 0);
  const cmdRow = `<tr title="Your commander is one of the 100 cards"><td class="ic"><i class="ms ms-commander"></i></td><td class="sname">${nc > 1 ? "Commanders" : "Commander"}</td><td class="num">${nc}</td><td></td><td class="num fix">${nc}</td>${edhCell(nc)}</tr>`;
  const totRows = `<tr class="tot first" title="Every card that isn’t a land, with your commander"><td class="ic"></td><td class="sname">Without lands</td><td class="num">${all - sumQ(lands)}</td><td class="num lk">${lk - lkL || ""}</td><td class="num fix">${lim0}</td>${edhCell(sg ? sug - (sg.counts.Land || 0) : null)}</tr>
    <tr class="tot" title="The whole deck with your commander. Tokens aren’t part of the 100, so they don’t count"><td class="ic"></td><td class="sname">All cards</td><td class="num ${all > 100 ? "bad" : all === 100 ? "good" : ""}">${all}</td><td class="num lk">${lk || ""}</td><td class="num fix">${sum}</td>${edhCell(sug)}</tr>
    <tr class="tok" title="Tokens lie beside the deck: they aren’t part of the 100"><td class="ic"><i class="ms ms-token"></i></td><td class="sname">Tokens</td><td class="num">${sumQ((d.tokens || []).filter(k => (k.zone || "deck") === "deck"))}</td><td colspan="3" class="aside">not in the 100</td></tr>`;
  const gcBtn = GC ? (() => { const g = [...cmdrs(d), ...deck.map(c => c.card)].filter(isGC).map(c => c.name); return `<button class="gc ${g.length ? "has" : ""}" id="gcBtn" title="${g.length ? `Game Changers in this deck: ${esc(g.join(", "))}` : "No Game Changers in this deck"}. Game Changers are the official list of the strongest Commander cards. Even one moves a deck up a power bracket.">◆ Game Changers <b>${g.length}</b></button>`; })() : "";
  const limitBtns = (sum === 100 ? "" : `<span class="sumline bad">${sumTxt}</span>`)
    + (sg && !same ? `<button class="pill-btn" id="useSugg" title="Set your limits to the suggested numbers">Use suggested numbers</button>` : "")
    + (needBasics > 0 ? `<button class="pill-btn" id="addBasics" title="Add basic lands, split by the colors your spells need">+ ${needBasics} basic land${needBasics > 1 ? "s" : ""}</button>` : "");
  $("#stats").innerHTML = `<div class="viz first"><div class="viz-h"><span class="eyebrow">Card types ${infoBtn("types")}</span></div>${infoText("types", sg)}
    <table class="stbl"><thead><tr><th></th><th class="l sname">Type</th><th title="Cards in your deck">Deck</th><th title="Locked final picks">${I.lock.replace('class="i"', 'class="i" style="width:11px;height:11px"')}</th><th title="Your limit">Limit</th><th title="What decks like yours have on average, from EDHREC${sg ? `. ${esc(sg.short)}${sg.why ? `. ${esc(sg.why)}` : ""}` : ""}">Suggested<small>by EDHREC</small></th></tr></thead><tbody>${cmdRow}${rows}${totRows}</tbody></table>
    ${limitBtns ? `<div class="stats-foot">${limitBtns}</div>` : ""}</div>
    <div class="viz"><div class="viz-h"><span class="eyebrow">Colors & power ${infoBtn("power")}</span></div>${infoText("power")}<div class="stats-foot"><div class="colors">${colors}</div>${gcBtn}</div></div>
    ${spellsQ ? curveHTML(deck, avgMV) : ""}
    ${deck.length ? openingHTML(d, deck) : ""}
    ${deck.length ? rolesHTML(deck) + colorBalanceHTML(d, deck) + typesHTML(deck) : ""}`;
  foldableSections($("#stats"));
}
$("#stats").addEventListener("click", e => {
  if (e.target.closest("#cbAll")){ CB_ALL = !CB_ALL; renderStats(); return; }
  const op = e.target.closest(".cb-item[data-open]"); if (op){ openDetail({kind: "item", uid: op.dataset.open}, null); return; }
  const ro = e.target.closest("[data-role]"); if (ro){ const on = toggleStatFilter("role", ro.dataset.role); if (on) toast(`Showing ${ROLES.find(x => x.k === on).label.toLowerCase()} cards. Click again to show all.`); return; }
  const ct = e.target.closest("[data-ctype]"); if (ct){ toggleStatFilter("ctype", ct.dataset.ctype); return; }
  if (e.target.closest("#gcBtn")){ const d = cur(); const g = [...cmdrs(d), ...d.cards.filter(c => c.zone === "deck").map(c => c.card)].filter(isGC).map(c => c.name); toast(g.length ? `Game Changers: ${g.join(", ")}` : "No Game Changers in this deck"); return; }
  if (e.target.closest("#useSugg")){
    if (guard()) return;
    const d = cur(), sg = SUGG[suggestKey(d)]; if (!sg || !sg.counts) return;
    d.limits = {...sg.counts}; touch(d); renderBoard(); renderStats();
    toast("Your limits are the suggested numbers now");
  }
  const ab = e.target.closest("#addBasics");
  if (ab){ const n = parseInt(ab.textContent.replace(/\D+/g, ""), 10) || 0; if (n) addBasics(n); }
});
$("#stats").addEventListener("change", e => {
  const inp = e.target.closest("[data-lim]"); if (!inp) return;
  if (guard()){ renderStats(); return; }
  const d = cur(); d.limits[inp.dataset.lim] = Math.max(0, Math.min(99, parseInt(inp.value, 10) || 0));
  touch(d); renderBoard(); renderStats();
});
let statsSpot = null;
function openStats(){
  const st = $("#stats"); if (!st) return;
  if (!statsSpot){ statsSpot = document.createComment("stats"); st.before(statsSpot); }
  $("#statsHost").appendChild(st); showScrim("#statsScrim");
}
function closeStats(){ const st = $("#stats"); if (statsSpot && st && st.parentElement !== statsSpot.parentElement) statsSpot.after(st); $("#statsScrim").hidden = true; hideInfo(); }
$("#statsBtn").onclick = openStats;
$("#statsModal").addEventListener("click", e => { if (e.target.closest("[data-close]")) closeStats(); else if (e.target.closest("[data-open]")) closeStats(); });
/* Every section of the commander panel (Card types, Colors & power, Mana curve, …) folds up on a tap of
   its title. Which ones are folded is a screen preference. */
const vizKey = v => v.dataset.viz || (v.querySelector(".eyebrow")?.firstChild?.textContent || "").trim().toLowerCase().replace(/[^a-z]+/g, "-");
function foldableSections(root){
  const shut = UI.vizShut || {};
  root.querySelectorAll(".viz").forEach(v => {
    const k = vizKey(v); if (!k) return;
    v.dataset.vk = k; v.classList.add("foldable"); v.classList.toggle("shut", !!shut[k]);
    const h = v.querySelector(".viz-h");
    if (h && !h.querySelector(".viz-fold")) h.insertAdjacentHTML("beforeend", `<button class="viz-fold" aria-label="Fold or unfold this section"><svg class="i" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></button>`);
    h?.querySelector(".viz-fold")?.setAttribute("aria-expanded", String(!shut[k]));
  });
}
document.addEventListener("click", e => {
  const h = e.target.closest(".viz.foldable > .viz-h"); if (!h) return;
  if (e.target.closest("[data-info], input, select, a, button:not(.viz-fold)")) return;
  const v = h.parentElement, k = v.dataset.vk, on = !v.classList.contains("shut");
  UI.vizShut = {...(UI.vizShut || {}), [k]: on}; if (!on) delete UI.vizShut[k]; saveUI();
  v.classList.toggle("shut", on); h.querySelector(".viz-fold")?.setAttribute("aria-expanded", String(!on));
});
