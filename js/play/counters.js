"use strict";
/* Play: counters and markers on a card, and your own (life, poison, commander damage). Your own names are remembered as a preference. */
const PL_COUNTS = ["+1/+1", "−1/−1", "Loyalty", "Charge", "Stun", "Shield"];
const PL_WORDS = ["Flying", "Vigilance", "Trample", "Haste", "Lifelink", "Deathtouch", "First strike", "Double strike", "Hexproof", "Indestructible", "Menace", "Reach", "Ward", "Can’t be blocked"];
const PL_MINE = ["Commander damage", "Poison", "Energy", "Experience"];
const plOwn = me => (UI[me ? "playMine" : "playCounters"] || []).filter(x => typeof x === "string");
function plRemember(name, me){ const f = me ? "playMine" : "playCounters"; UI[f] = [name, ...plOwn(me).filter(x => x !== name)].slice(0, 12); saveUI(); }
function plForget(name, me){ const f = me ? "playMine" : "playCounters"; UI[f] = plOwn(me).filter(x => x !== name); saveUI(); }
/* One counter: − number +. id 0 = yours, not a card's. */
function plCountRow(id, n, own){
  const v = plHas(id ? plC(id) : null, n);
  return `<div class="cn ${v ? "on" : ""}"><span title="${esc(n)}">${esc(n)}</span>${own ? `<button class="cn-x" data-pa="forget:${id ? "" : "me"}" data-n="${esc(n)}" title="Forget this counter" aria-label="Forget ${esc(n)}">×</button>` : ""}
    <button data-pa="cnt:-1" data-n="${esc(n)}" ${v ? "" : "disabled"} aria-label="One fewer ${esc(n)}">−</button><b>${v}</b><button data-pa="cnt:1" data-n="${esc(n)}" aria-label="One more ${esc(n)}">+</button></div>`;
}
function plCountersHTML(id){
  const base = id ? PL_COUNTS : PL_MINE, mine = plOwn(!id), have = plList(id ? plC(id) : null).filter(c => !c.kw).map(c => c.n);
  const rest = [...new Set([...mine, ...have])].filter(n => !base.includes(n));
  return `<div class="cn-grid">${base.map(n => plCountRow(id, n)).join("")}${rest.map(n => plCountRow(id, n, mine.includes(n))).join("")}</div>
    <form class="cn-own" data-own="${id}"><input name="n" maxlength="24" placeholder="Your own counter" autocomplete="off" aria-label="Name of your own counter"><input name="v" type="number" inputmode="numeric" min="1" max="999" value="1" aria-label="How many"><button class="btn sm">Add</button></form>
    ${id ? `<div class="kw-row">${PL_WORDS.map(w => `<button class="chip ${plHas(plC(id), w) ? "on" : ""}" data-pa="word" data-n="${esc(w)}" aria-pressed="${!!plHas(plC(id), w)}">${esc(w)}</button>`).join("")}</div>` : ""}`;
}
function plAddOwn(form){
  const n = form.n.value.trim(), v = Math.max(1, Math.min(999, Math.round(+form.v.value) || 1)), id = +form.dataset.own; if (!n){ form.n.focus(); return; }
  if (![...PL_COUNTS, ...PL_WORDS, ...PL_MINE].includes(n)) plRemember(n, !id);
  form.reset(); if (document.activeElement) document.activeElement.blur(); PL.key = null; plCount(id, n, v);
}
