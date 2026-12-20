"use strict";
/* AI review prompt: copies the deck and a full review request as plain text, to paste into any AI chat (Claude, ChatGPT, Gemini…).
   Nothing is sent anywhere by the app and the AI gets only a copy, so it can't change the deck. */
const AI_SITES = [["Claude", "https://claude.ai/new"], ["ChatGPT", "https://chatgpt.com/"], ["Gemini", "https://gemini.google.com/app"]];
const oneLine = s => String(s || "").replace(/\s*\n+\s*/g, " / ").trim();
function aiCardLine(c, m, ctx){
  const k = c.card, p = priceOf(k), s = statFor(m, k.name), roles = rolesOf(k).map(r => ROLES.find(x => x.k === r)?.label).filter(Boolean);
  const bits = [`${qOf(c)}x ${k.name}`];
  if (k.mana) bits.push(k.mana);
  bits.push(k.type || "");
  if (k.pt) bits.push(k.pt);
  if (p) bits.push(`${p.sym}${p.v.toFixed(2)}`);
  bits.push(s ? `EDHREC ${Math.round(s.incl * 100)}% of decks${s.syn != null ? `, synergy ${s.syn >= 0 ? "+" : ""}${Math.round(s.syn * 100)}%` : ""}` : (m ? "not on EDHREC" : ""));
  if (roles.length) bits.push(`role: ${roles.join(", ")}`);
  if (isGC(k)) bits.push("GAME CHANGER");
  const ot = ctx && castOnTime(cur(), k, ctx);
  if (ot && ot.p < .5) bits.push(`only ${Math.round(ot.p * 100)}% castable by turn ${ot.turn}`);
  if (c.locked) bits.push("[LOCKED]");
  return bits.filter(Boolean).join(" · ") + (k.text ? `\n   ${oneLine(k.text)}` : "");
}
function aiReviewText(d){
  const deck = d.cards.filter(c => c.zone === "deck"), pool = d.cards.filter(c => c.zone === "options");
  const m = edhStats(d), ci = deckCI(d), ctx = castCtx(d), n = inDeckCount(d);
  // castability only means something once the lands are (nearly) all in, like the warnings on the board
  const cast = ctx.ready ? ctx : null;
  const val = sumPrice([...cmdrs(d), ...cardsQ(deck)]), th = priceyTh(d), sym = val.sym;
  const gcs = [...cmdrs(d), ...deck.map(c => c.card)].filter(isGC).map(c => c.name);
  const cmdName = cmdrs(d).map(c => c.name).join(" + ");
  const COLOR = {W: "White", U: "Blue", B: "Black", R: "Red", G: "Green"};
  const ciTxt = ci.length ? ci.map(x => COLOR[x]).join(", ") : "Colorless";
  // stats
  const spells = deck.filter(c => c.bucket !== "Land"), lands = sumQ(deck.filter(c => c.bucket === "Land"));
  const curve = {}; let mvSum = 0, nSp = 0;
  for (const c of spells){ const g = mvGroup(c.card), q = qOf(c); curve[g] = (curve[g] || 0) + q; mvSum += (+c.card.cmc || 0) * q; nSp += q; }
  const curveTxt = [["0", "0–1"], ["2", "2"], ["3", "3"], ["4", "4"], ["5", "5"], ["6", "6+"]].map(([k, l]) => `${l}: ${curve[k] || 0}`).join(", ");
  const order = (d.typeOrder || []).filter(t => deck.some(c => c.bucket === t));
  for (const c of deck) if (!order.includes(c.bucket)) order.push(c.bucket);
  const typesTxt = order.map(t => `${t} ${sumQ(deck.filter(c => c.bucket === t))}${d.limits && d.limits[t] ? ` (our target ${d.limits[t]})` : ""}`).join(", ");
  const rolesTxt = ROLES.map(r => `${r.label} ${sumQ(deck.filter(c => rolesOf(c.card).includes(r.k)))} (usual goal ${r.goal}+)`).join(", ");
  const srcTxt = ci.map(x => `${COLOR[x]} ${ctx.src[x] || 0}`).join(", ");
  const cmdTxt = cmdrs(d).map((k, i) => `${i ? "Partner" : "Commander"}: ${k.name} · ${k.mana || ""} · ${k.type}${k.pt ? ` · ${k.pt}` : ""}\n   ${oneLine(k.text)}`).join("\n");
  const list = order.map(t => {
    const cs = deck.filter(c => c.bucket === t).sort((a, b) => !!b.locked - !!a.locked);
    return `## ${t} (${sumQ(cs)})\n${cs.map(c => aiCardLine(c, m, cast)).join("\n")}`;
  }).join("\n\n");
  return `You are an expert Magic: The Gathering Commander (EDH) deckbuilder and player. Please give us a thorough, honest review of our deck below. Be specific: name real cards and explain why.

CONTEXT
- Format: Commander (exactly 100 cards including the commander, singleton except basic lands). Only suggest cards that are legal in Commander, inside the color identity (${ciTxt}), and not already in the deck.
- Cards marked [LOCKED] are picks we have decided to keep. Respect them, but tell us if one is clearly holding the deck back.
- Prices are the cheapest paper printing (${sym}). We call a card expensive at ${sym}${th} or more: prefer suggestions in our price range and mark anything above it.
- EDHREC: "% of decks" = share of ${cmdName} decks on EDHREC that play the card; "synergy" = how much more often it is played with this commander than in other decks of these colors. "Not on EDHREC" means an unusual pick: judge it on its merits.
- Roles (ramp, card draw, removal, board wipes) and castability were worked out automatically from the rules text, so they can be slightly off.

PLEASE ANSWER WITH THESE SECTIONS
1. Verdict: 2–3 sentences on how good the deck is, its biggest strength and its biggest weakness. Estimate the power bracket (1 Exhibition, 2 Core, 3 Upgraded, 4 Optimized, 5 cEDH) and say why (Game Changers, fast mana, tutors, extra turns, two-card combos, mass land destruction).
2. Game plan: what the deck is trying to do and how it wins (list the main win conditions). Do the cards support that plan consistently? Name cards that don't fit it.
3. Balance: a short table of our count vs a healthy range for lands, ramp, card draw, targeted removal, board wipes, protection, win conditions and recursion, with what to fix.
4. Mana: curve and average mana value, land count, color sources vs what the spells need, cards that will often be hard to cast on time, and land upgrades worth making (budget-friendly first).
5. Size: we have ${n} of 100 cards. If that isn't exactly 100, say how many to cut or add and exactly which ones.
6. Cuts: the 5–10 weakest or most off-plan cards, weakest first, one line each on why.
7. Adds: the 5–10 most impactful missing cards, with their role, why they fit this commander, and a rough price. Look at our card pool (at the end) first.
8. Swaps: concrete "Cut X → Add Y" pairs that keep the deck at 100 cards, most impactful first.
9. Synergies and combos: the best interactions already in the deck, and strong combos we are one card away from (say if a combo would raise the bracket).
10. Weak spots: how the deck copes with graveyard hate, board wipes, flyers, fast combo decks and problem artifacts/enchantments, and how to cover the biggest hole.
11. How to play it: what a keepable opening hand looks like and when to mulligan, the first 3–4 turns, which pieces to protect or hold back, and how to close out a game.
Use headings and bullet points and keep it to the point. If something important is unclear (like our playgroup's power level), say what you assumed.

DECK: ${displayName(d)}
${cmdTxt}
Color identity: ${ciTxt} · Cards: ${n}/100 · Value: ${sym}${val.tot.toFixed(0)} · Game Changers: ${gcs.length ? gcs.join(", ") : "none"}

STATS
- Card types: ${typesTxt}
- Lands: ${lands}
- Mana curve (non-land cards): ${curveTxt} · average mana value ${nSp ? (mvSum / nSp).toFixed(2) : "–"}
- Roles: ${rolesTxt}
- Color sources (lands, mana rocks and mana creatures): ${srcTxt || "–"}

DECKLIST (quantity · name · mana cost · type · power/toughness · price · EDHREC · role · notes, then the rules text)
${list}
${pool.length ? `
CARD POOL (cards we set aside as options, not in the deck. Don't review these; consider them first when suggesting additions)
${pool.map(c => c.card.name).join(", ")}
` : ""}`;
}
async function copyText(t){
  try { await navigator.clipboard.writeText(t); return true; }
  catch {
    const ta = document.createElement("textarea"); ta.value = t; ta.style.cssText = "position:fixed;opacity:0;top:0;left:0";
    document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand("copy"); } catch {} ta.remove(); return ok;
  }
}
let AI_TEXT = "";
function openAskAI(){
  const d = cur(); if (!d || !d.commander) return;
  AI_TEXT = aiReviewText(d);
  const words = AI_TEXT.split(/\s+/).length;
  C = {report: true};
  $("#confirmModal").innerHTML = `<div class="modal-body ai-box">
    <h2>${I.sparkle}AI review prompt</h2>
    <p>Copies your deck and a full review request: strategy, balance, mana, what to cut and add, combos and how to play it. Paste it into any AI chat. The AI only gets a copy, so it can't change your deck.</p>
    <button class="btn primary ai-copy" data-ai="copy">${I.copy}<span>Copy review prompt</span></button>
    <div class="ai-open"><span>Copy and open</span>${AI_SITES.map(([n, u]) => `<a class="btn" href="${u}" target="_blank" rel="noopener" data-ai="open">${n}</a>`).join("")}</div>
    <details class="ai-peek"><summary>See what's copied (${words.toLocaleString()} words)</summary><textarea readonly spellcheck="false">${esc(AI_TEXT)}</textarea></details>
    <div class="row"><button class="btn" data-c="no">Close</button></div></div>`;
  showScrim("#confirmScrim");
}
$("#confirmModal").addEventListener("click", async e => {
  const b = e.target.closest("[data-ai]"); if (!b) return;
  if (b.dataset.ai === "copy"){
    const ok = await copyText(AI_TEXT);
    b.querySelector("span").textContent = ok ? "Copied. Paste it into your AI chat" : "Couldn’t copy: open “See what's copied” and copy it there";
    b.classList.toggle("done", ok);
  } else { const ok = await copyText(AI_TEXT); toast(ok ? "Copied. Paste it into the chat (long-press or Ctrl+V)" : "Couldn’t copy: open “See what's copied” and copy it there"); }
});
$("#aiBtn").onclick = openAskAI;
