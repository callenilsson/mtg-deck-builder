// Opens every window and checks it fits the screen, nothing inside sticks out sideways, and it closes again.
(async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms)), out = [];
  const vis = el => el && !el.closest("[hidden]") && el.getBoundingClientRect().width > 0;
  const check = (name, sel) => {
    const m = document.querySelector(sel); if (!vis(m)) return out.push(name + ": NOT OPEN");
    const r = m.getBoundingClientRect(), bad = [];
    if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) bad.push(`window ${Math.round(r.left)},${Math.round(r.top)}-${Math.round(r.right)},${Math.round(r.bottom)}`);
    for (const e of m.querySelectorAll("button,input,select")){
      if (!e.offsetWidth || e.closest("[hidden]") || getComputedStyle(e).opacity === "0") continue;
      let sc = e.parentElement, scrolls = false; while (sc && sc !== m){ if (/auto|scroll/.test(getComputedStyle(sc).overflowX)){ scrolls = true; break; } sc = sc.parentElement; } if (scrolls) continue;
      const b = e.getBoundingClientRect(); if (b.right > Math.min(r.right, innerWidth) + 2 || b.left < Math.max(r.left, 0) - 2) bad.push(`${e.id || e.className || e.tagName} sticks out`);
    }
    out.push(`${name}: ${bad.length ? bad.slice(0, 3).join("; ") : "ok"}`);
  };
  const closeAll = async () => { document.dispatchEvent(new KeyboardEvent("keydown", {key: "Escape", bubbles: true})); await wait(450); if (V) { closeDetail(true, {anim: false}); await wait(300); } document.querySelectorAll(".scrim:not([hidden])").forEach(s => { s.hidden = true; }); };
  const d = cur(), card = d.cards.find(c => c.zone === "deck");
  openDetail({kind: "item", uid: card.uid}, document.querySelector(`#board .cw[data-uid="${card.uid}"] .ct`)); await wait(1600); check("card view", "#detailModal"); await closeAll();
  openDetail({kind: "commander"}, null); await wait(900); check("commander card view", "#detailModal"); await closeAll();
  openAdd("Any", "options"); await wait(2500); check("add cards", "#addModal");
  const res = document.querySelector("#addModal [data-open], #addModal .rt img, #addModal .result img"); if (res){ res.click(); await wait(1500); check("card view from add cards", "#detailModal"); await closeAll(); } else await closeAll();
  openSim(); await wait(700); check("simulate", "#simModal"); await closeAll();
  openPlay(); for (let i = 0; i < 60 && (PLFX || plHold); i++) await wait(50); await wait(600); check("play", "#play");
  for (const k of ["foe", "player", "tokens", "ask", "help", "search", "look"]){ plPanelOpen({kind: k}); await wait(220); check("play: " + k, "#plPanel"); plPanelClose(); }
  plLibTools(); await wait(200); check("play: library buttons", "#plLibTools"); plLibToolsHide(); plTokOpen(); await wait(500); check("play: tokens out", "#play"); plTokClose(); await wait(300); plAct(() => plMoveTo(PL.z.lib.slice(0, 5), "gy")); plPileOpen("gy"); await wait(500); check("play: graveyard out", "#play"); plTokClose(); await wait(300); plAct(() => plMoveTo([PL.z.hand[0]], "bf")); plSelect(PL.z.bf[PL.z.bf.length - 1]); await wait(400); check("play: card buttons", "#plTools"); closePlay(); for (let i = 0; i < 60 && PL; i++) await wait(50); PL_LAST = null; out.push("play closes: " + ($("#play").hidden ? "ok" : "STILL OPEN"));
  openStats(); await wait(400); if (vis($("#statsModal"))) check("stats window", "#statsModal"); await closeAll();
  const q = document.querySelector(".info-q"); if (q){ q.click(); await wait(300); const b = document.querySelector("#infoPop"); out.push("info bubble: " + (b && vis(b) ? "ok" : "not found")); document.body.click(); await wait(200); }
  openPdf(); await wait(2500); check("print", "#pdfModal"); await closeAll();
  openDecks(); await wait(400); check("decks window", "#decksModal");
  const more = document.querySelector("[data-deckmenu]"); if (more){ more.click(); await wait(200); check("deck menu", "#deckRowMenu"); document.body.click(); await wait(200); } await closeAll();
  if (isPhone()){ setMini(false); await wait(400); check("commander panel", "#top"); setMini(true); await wait(400); out.push("panel closes: " + ($("#top").offsetWidth ? "STILL OPEN" : "ok")); }
  for (const z of ["options", "deck"]){ const b = document.querySelector(`[data-pmore="${z}"]`); if (b && vis(b)){ b.click(); await wait(200); check(`${z} filter menu`, "#panelMenu"); document.body.click(); await wait(200); } }
  showReport("Test", ["One line"]); await wait(200); check("confirm dialog", "#confirmModal"); await closeAll();
  return out.map(l => (/: ok$/.test(l) ? "ok: " : "FAIL: ") + l.replace(/: ok$/, "")).join("\n");
})()
