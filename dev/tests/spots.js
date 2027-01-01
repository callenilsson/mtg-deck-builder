// A card's place on the board is never left empty after its card view closed: saving that hangs or fails, another card opened meanwhile, and a good deal of random pressing (new artwork, upload, draw, save, throw away, close).
(async () => {
  const out = [], ok = (w, c, i = "") => out.push((c ? "ok: " : "FAIL: ") + w + (c ? "" : " → " + i)), wait = ms => new Promise(r => setTimeout(r, ms)), until = async (f, ms = 5000) => { for (let t = 0; t < ms; t += 40){ if (f()) return true; await wait(40); } return false; }, d = cur(), its = d.cards.filter(c => c.zone === "deck" && c.card.pt).slice(0, 7);
  const tile = it => document.querySelector(`#board .cw[data-uid="${it.uid}"] .ct`), there = it => { const t = tile(it); return !!t && getComputedStyle(t).visibility === "visible" && getComputedStyle(t.querySelector("img")).visibility === "visible"; }, pic = async () => { const c = document.createElement("canvas"); c.width = 300; c.height = 200; c.getContext("2d").fillRect(0, 0, 300, 200); await until(() => !flipP); await useUserPicture(c.toDataURL(), "frame"); };
  const real = corsImage, open = async it => { tile(it).click(); await wait(700); }; AI.key = ""; await orConnect(ORT.key, true); GEM.ms = 250;
  try {
    const [a, b, c] = its; await open(a); ok("open: its place is empty", !there(a)); $("#artNew").click(); await pic(); V.custs.forEach(s => { s.custBase = {...s.custBase}; }); V.base = null; corsImage = () => new Promise(() => {});
    requestClose(); await wait(80); $('#confirmModal [data-c="save"]').click(); ok("saving hangs (no connection): the card is back anyway", await until(() => there(a), 3000)); await wait(300);
    await open(b); ok("another card opens meanwhile, and closes", !!V && V.uid === b.uid); requestClose(); ok("and is back too", await until(() => there(b) && !V, 2500)); corsImage = real;
    const rc = commitView; commitView = async () => { throw new Error("x"); }; await open(c); $("#artNew").click(); await pic(); requestClose(); await wait(80); $('#confirmModal [data-c="save"]').click(); ok("saving fails: the card is back", await until(() => there(c), 3000)); commitView = rc; await wait(600);
    hideSpot(`#board .cw[data-uid="${c.uid}"] .ct`); ok("(hidden for the next check)", !there(c)); const r = tile(c).getBoundingClientRect(); tile(c).closest(".cw").scrollIntoView({block: "center"}); await wait(60); const q = tile(c).getBoundingClientRect(); document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2).click(); ok("a tap on an empty place brings the card back", there(c));
    // at random, always the same way
    let seed = 7; const R = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >>> 9) % n; }, bad = []; corsImage = async (...x) => { await wait(R(3) ? R(700) : 0); return real(...x); };
    for (let n = 0; n < 12; n++){
      const it = its[R(its.length)], log = [it.card.name]; if (!there(it)){ bad.push("gone before: " + it.card.name); break; } tile(it).click(); await wait(R(3) ? 600 : R(300));
      for (let k = 1 + R(4); k && V; k--){ const what = R(9), press = s => { const e = $(s); if (e && !e.disabled){ e.click(); log.push(s); } };
        if (what < 3) press("#artNew"); else if (what === 3) setFlow(R(Math.max(1, entries().length))); else if (what === 4) press("#custRemove"); else if (what === 5 && mineNow()){ await pic(); log.push("upload"); } else if (what === 6 && AS && mineNow() && $("#asText")){ $("#asText").value = "cat"; asDraw(); log.push("draw"); } else if (what === 7) press("#artSave"); else press('#dvSide [data-mode="full"]');
        await wait(R(2) ? 500 : R(150)); }
      const how = R(3); if (how === 0) $("#detailModal [data-close]")?.click(); else if (how === 1) document.dispatchEvent(new KeyboardEvent("keydown", {key: "Escape", bubbles: true})); else $("#detailScrim").click(); log.push("close " + how); await wait(R(2) ? 200 : 20); if (R(3) === 0) render();
      for (let t = 0; t < 12 && (V || !$("#confirmScrim").hidden); t++){ if (!$("#confirmScrim").hidden) ((R(2) && $("#confirmModal [data-c=save]")) || $("#confirmModal [data-c=discard]") || $("#confirmModal .danger") || $("#confirmModal .primary") || $("#confirmModal [data-c]")).click(); else $("#detailModal [data-close]")?.click(); await wait(250); }
      if (!await until(() => !V && there(it) && $("#detailScrim").hidden, 4000)) bad.push(log.join(", "));
    }
    ok("twelve cards, pressing at random: every one is back on the board", !bad.length, bad.join(" | "));
  } catch (e){ ok("no crash", false, e.stack); }
  corsImage = real; return out.join("\n");
})()
