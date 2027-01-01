// The board only draws again what changed (drawBoxes, setHTML, setParts): after many random actions it must look exactly like one drawn from scratch, with nothing left over on a card that stayed.
(async () => {
  const out = [], ok = (w, c, i = "") => out.push((c ? "ok: " : "FAIL: ") + w + (c ? "" : " → " + i)), wait = ms => new Promise(r => setTimeout(r, ms));
  let seed = 7; const rnd = n => (seed = (seed * 1103515245 + 12345) % 2147483648) % n, pick = a => a[rnd(a.length)];
  const until = async (f, ms = 4000) => { for (let t = 0; t < ms; t += 40){ if (f()) return true; await wait(40); } return false; };
  const errs = []; addEventListener("error", e => errs.push(e.message));
  const SPOTS = ["#optBoxes", "#deckBoxes", "#stats", "#cmds", "#rail", "#optMeta", "#deckMeta"];
  const look = q => { const c = $(q).cloneNode(true); for (const e of [c, ...c.querySelectorAll("*")]){ if (e.style){ e.style.removeProperty("--h"); if (!e.getAttribute("style")) e.removeAttribute("style"); } e.classList.remove("ld"); if (!e.getAttribute("class")) e.removeAttribute("class"); } return c.innerHTML.replace(/>\s+</g, "><").replace(/\s+/g, " "); };
  const calm = () => until(() => !LANDING.size && !document.getAnimations().some(a => a.playState === "running" && a.effect.target && a.effect.target.closest && a.effect.target.closest("#board") && a.effect.getTiming().iterations === 1));
  const same = async what => {
    if (!await calm()) return ok("calm after " + what, false, LANDING.size); render(); await wait(60); const a = SPOTS.map(look);
    for (const q of SPOTS){ const e = $(q); delete e._html; delete e._parts; e.innerHTML = ""; } render(); await wait(60); const b = SPOTS.map(look);
    a.forEach((h, i) => { if (h !== b[i]){ let k = 0; while (h[k] === b[i][k]) k++; ok(what + ": " + SPOTS[i], false, h.slice(Math.max(0, k - 90), k + 90) + " ≠ " + b[i].slice(Math.max(0, k - 30), k + 90)); } });
  };
  try {
    const d = cur(), any = z => pick(d.cards.filter(c => !z || c.zone === z)), $$q = s => [...document.querySelectorAll(s)];
    const acts = {
      lock: () => toggleLock(any("deck").uid), focus: () => toggleFocus(any().uid), move: () => { const c = pick(d.cards.filter(c => !c.locked)); if (c) moveOther(c.uid); },
      "move two at once": () => { for (let i = 0; i < 2; i++){ const c = pick(d.cards.filter(c => !c.locked)); if (c) moveOther(c.uid); } },
      remove: () => { const c = pick(d.cards.filter(c => !c.locked)); removeCard(c.uid, false); }, quantity: () => { const c = d.cards.find(c => canMulti(c.card)); if (c) changeQty(c.uid, 1); },
      sort: () => { setSort(pick(["deck", "options"]), pick(["cmc", "name", "price", "manual"])); animateBoard(() => render()); }, fold: () => pick($$q(".box-head[data-fold]")).click(),
      "card view": async () => { const c = any(); openDetail({kind: "item", uid: c.uid}, $(`[data-uid="${c.uid}"]`)); await wait(700); await closeDetail(true); await wait(500); },
      view: async () => { setView("deck"); await wait(300); acts.lock(); await wait(200); setView("both"); await wait(500); }, undoable: () => { const c = any("options"); if (c) moveZone(c.uid, "deck"); },
    };
    const names = Object.keys(acts), first = document.querySelector("#deckBoxes .cw");
    for (let i = 0; i < 66; i++){ const n = names[i % names.length]; await acts[n](); if (i % 3 === 0) await wait(rnd(200)); if (i % 11 === 10) await same("round " + (i + 1) / 11); }
    ok("the same as drawn from scratch, after 66 actions", !out.some(x => /^FAIL/.test(x)), "see above");
    // play, and back to the board
    openPlay(); await until(() => !$("#play").hidden); await wait(1800); closePlay(); await until(() => $("#play").hidden, 6000); await wait(900);
    const odd = $$q("#board .cw").filter(e => e.style.visibility || e.style.opacity || e.className.match(/dragging|lifted|landing/) || getComputedStyle(e.querySelector(".ct")).visibility === "hidden"); ok("after Play no card on the board stays empty", !odd.length, odd.length + " " + (odd[0] || {}).outerHTML); await same("after Play");
    // a card that didn't change is not drawn again
    const c = d.cards.find(c => c.zone === "deck" && !c.locked), els = new Map($$q("#board .cw[data-uid]").map(e => [e.dataset.uid, e])); toggleFocus(c.uid); await calm(); const kept = $$q("#board .cw[data-uid]").filter(e => els.get(e.dataset.uid) === e).length; ok("only the changed card is drawn again", kept >= els.size - 1 && kept > 20, kept + " of " + els.size);
    // another deck, and back
    const ids = Object.keys(S.decks), here = d.id || S.cur; if (ids.length > 1 && typeof openDeck === "function"){ openDeck(ids.find(x => x !== here)); await wait(900); await same("another deck"); openDeck(here); await wait(900); await same("and back"); }
    ok("no errors", !errs.length, errs.join(" | "));
  } catch (e){ out.push("FAIL: stopped: " + (e && e.stack || e)); }
  return out.join("\n");
})()
