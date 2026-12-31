// One side at a time, the bottom bar / rail, and the Decks window: the hidden side takes no room, card sizes and scroll places come back,
// a card moved to the hidden side arrives, and picking a deck opens it.
(async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms)), out = [], check = (w, c, i) => out.push((c ? "ok: " : "FAIL: ") + w + (c ? "" : " → " + i));
  const W = z => panelOf(z).getBoundingClientRect().width, room = () => innerWidth - (isPhone() ? 0 : $("#top").getBoundingClientRect().width);
  const keep = {view: UI.view, zoom: UI.zoom, zooms: UI.zooms, uiz: UI.uiz, active: S.active, deck: JSON.stringify(cur())};
  setView("both"); await wait(300);
  check("both sides show", W("options") > 60 && W("deck") > 60, [W("options"), W("deck")]);
  check("folded panel takes no width", !isDock() || !$("#top").classList.contains("mini") || Math.abs($("#board").getBoundingClientRect().width - innerWidth) < 1, $("#board").getBoundingClientRect().width);
  const sc = panelOf("deck").querySelector(".panel-scroll"); sc.scrollTop = 900; await wait(150);
  const z2 = UI.zoom, topCard = () => { const t = sc.getBoundingClientRect().top; return [...sc.querySelectorAll(".cw[data-uid]")].find(e => e.getBoundingClientRect().bottom > t + 60)?.dataset.uid; }, first = topCard();
  setView("pool"); await wait(400);
  check("deck fully hidden", W("deck") === 0 && Math.abs(W("options") - room()) < 2, [W("deck"), W("options"), room()]);
  setView("both"); await wait(400);
  check("deck comes back at the same place", sc.scrollTop > 100 && sc.querySelector(`[data-uid="${first}"]`).getBoundingClientRect().bottom > sc.getBoundingClientRect().top, [first, topCard()]);
  check("card size comes back", UI.zoom === z2, [z2, UI.zoom]);
  setView("deck"); await wait(400);
  check("pool fully hidden", W("options") === 0 && Math.abs(W("deck") - room()) < 2, [W("options"), W("deck")]);
  const c = cur().cards.find(k => k.zone === "deck" && !k.locked); moveOther(c.uid); await wait(900);
  check("card moved to the hidden pool", findCard(c.uid).zone === "options" && !document.querySelector(".fly"), findCard(c.uid).zone);
  check("no leftovers in the corner", ![...document.querySelectorAll("#board .cw")].some(e => e.style.visibility === "hidden"), "hidden card");
  moveOther(c.uid); await wait(900);
  check("and back", findCard(c.uid).zone === "deck", findCard(c.uid).zone);
  // the switch at the bottom left, on every screen
  { const sw = () => [...document.querySelectorAll(":is(#dock,#viewSeg) [data-setview]")].filter(b => b.offsetWidth), b = sw(), r = b[0] && b[b.length - 1].getBoundingClientRect(); check("the Pool / Both / Deck switch is at the bottom left", b.length && r.bottom > innerHeight - 40 && r.left < 450 && r.bottom <= innerHeight, b.length && [r.left, r.bottom]); check("nothing shows under it", isDock() || !$("#viewSeg").offsetWidth || $("#panelFoot").getBoundingClientRect().bottom >= innerHeight - 1); const seen = []; for (let i = 0; i < 3; i++){ (b.length === 1 ? sw()[0] : sw()[i]).click(); await wait(350); seen.push(viewNow()); } check("and shows each of the three", new Set(seen).size === 3, seen.join()); setView("both"); await wait(300); }
  // every interface size, every view: nothing sticks out of the bar, rail or headings
  for (const u of [40, 100, 150, 200]) for (const v of ["both", "pool", "deck"]){
    UI.uiz = u; applyUiZoom(); setView(v); applyZoom(); await wait(200); for (let i = 0; i < 4; i++) await new Promise(r => requestAnimationFrame(r)); fitDock();
    document.querySelectorAll(".rail-sync").forEach(b => { b.hidden = false; }); fitDock();     // as on the website, where the cloud shows
    const bad = [];
    for (const root of [$("#dock"), $("#rail"), ...document.querySelectorAll(".panel-head")]){
      const R = root.getBoundingClientRect(); if (!R.width) continue;
      for (const e of root.querySelectorAll("button,label")){ const r = e.getBoundingClientRect(); if (r.width && !e.closest(".jump") && (r.right > Math.min(R.right, innerWidth) + 1.5 || r.left < Math.max(0, R.left) - 1.5)) bad.push(e.title || e.id || e.className); }
    }
    if (document.scrollingElement.scrollWidth > innerWidth + 1) bad.push("page scrolls sideways");
    check(`ui ${u}% ${v}`, !bad.length, [...new Set(bad)].slice(0, 4).join("; "));
  }
  UI.uiz = keep.uiz; applyUiZoom(); setView("both");
  // every button is in the bar at every interface size: nothing comes or goes
  if (isDock()){ const must = ["[data-decks]", "#dockPanel", "[data-setview=pool]", "[data-setview=both]", "[data-setview=deck]", ...["play", "sim", "stats", "print", "ai"].map(a => `[data-ract=${a}]`)], bad = [], hs = {}; for (const u of [40, 60, 70, 80, 85, 90, 95, 100, 110, 115, 120, 130, 150, 175, 200]) for (const cloud of [true, false]){ UI.uiz = u; applyUiZoom(); document.querySelectorAll(".rail-sync").forEach(b => { b.hidden = !cloud; }); fitDock(); const D = $("#dock").getBoundingClientRect(); hs[u] = D.height;
      for (const q of must){ const e = $("#dock " + q), r = e && e.getBoundingClientRect(); if (!r || r.width < 22 || r.height < 22 || r.left < -1 || r.right > innerWidth + 1 || r.top < D.top - 1 || r.bottom > innerHeight + 1) bad.push(u + "% " + q); else { const t = e.querySelector("small"), tr = t && t.getBoundingClientRect(); if (tr && tr.width && (tr.left < r.left || tr.right > r.right)) bad.push(u + "% words of " + q); } } if (over($("#dock"))) bad.push(u + "% too wide"); }
    check("every button is in the bar at every interface size", !bad.length, bad.slice(0, 6).join("; ")); check("a bigger interface makes the bar bigger", hs[200] > hs[80] * 1.3, JSON.stringify(hs)); }
  // the Decks window
  for (const u of [40, 100, 200]){
    UI.uiz = u; applyUiZoom(); openDecks(); await wait(350);
    const m = $("#decksModal").getBoundingClientRect(), items = [...document.querySelectorAll("#deckList .deck-item")];
    const over = items.filter(i => { const r = i.getBoundingClientRect(); return r.right > m.right + 1 || r.width < 40; }).length;
    check(`decks window ${u}%`, items.length === liveDecks().length && !over && m.right <= innerWidth + 1 && m.bottom <= innerHeight + 1, [items.length, over, m.right, m.bottom]);
    hideScrim("#decksScrim");
  }
  UI.uiz = keep.uiz; applyUiZoom(); await wait(200);
  // the bottom bar: its commander button opens and closes the panel, so there are no Decks and fold buttons in it
  if (isDock()){ const p = $("#dockPanel"), open = () => !$("#top").classList.contains("mini") && $("#top").offsetWidth > 100; if (open()){ $("#dockPanel").click(); await wait(400); } $("#dockPanel").click(); await wait(400); check("the commander button opens the panel", open() && !$(".deck-bar").offsetHeight); $("#dockPanel").click(); await wait(400); check("and closes it again", !open()); const b = [...document.querySelectorAll("#dock > *, #dock .r-act")].filter(e => e.offsetWidth).map(e => e.getBoundingClientRect()).sort((x, y) => x.left - y.left); let gap = 0, end = 0; for (const r of b){ if (end) gap = Math.max(gap, r.left - end); end = Math.max(end, r.right); } check("no big hole between the buttons", gap < 60 || innerWidth > 1000, gap); check("same bar on every screen", b.length > 3 && $("#rail").offsetWidth === 0); check("Decks is furthest left, then the commander", $("#dock .dk-decks").getBoundingClientRect().left < $("#dockPanel").getBoundingClientRect().left); }
  else check("elsewhere the panel keeps its fold button", !!$("#foldTop"));
  // the commander view looks the same on every screen, decided only by its own width: the card never bigger than 284 (on the screen: pictures don't follow the interface size), the stats beside it from 556 on
  if (isDock()){ if (!panelOpen()){ $("#dockPanel").click(); await wait(450); } const w = UI.topW, dw = UI.drawW, uz = UI.uiz, t = $("#top"), R = q => $(q).getBoundingClientRect(); for (const u of [70, 100, 140]) for (const x of [250, 360, 560, 5000]){ UI.uiz = u; applyUiZoom(); UI.topW = x; UI.drawW = x; applyPanes(); await wait(120); const wide = t.classList.contains("wide"), z = u / 100, C = R("#cmds .cmd-slot"); check(`commander view ${x} wide at ${u}%`, wide === (t.clientWidth >= 556) && t.scrollWidth <= t.clientWidth + 1 && R(".stbl").right <= R("#top").right - 8 * z && R("#total .pricey-row").right <= R("#total").right && R(".name-row").bottom <= R("#cmds").top + 1 && C.width <= 285 && C.width >= Math.min(190, t.clientWidth - 46) * z && (wide ? R("#stats").left > R("#cmds").right && R("#stats").top < R("#cmds").top + 30 : R("#stats").top > R("#cmds").bottom) && (isPhone() || R("#board").width > 230), [t.clientWidth, t.scrollWidth, wide, C.width, R("#board").width]); }
    UI.uiz = uz; applyUiZoom(); if (w) UI.topW = w; else delete UI.topW; if (dw) UI.drawW = dw; else delete UI.drawW; applyPanes(); await wait(100); if (isPhone() || isCompact()){ $("#dockPanel").click(); await wait(400); } }
  // phones: the commander panel can be dragged wider too, and stays so
  // both edges: the same look and the same way to drag on every screen, gold while you drag and never after
  if (isDock()){
    const g = $("#topGrip"), key = paneKey(), w0 = UI[key], sp0 = UI.split, W = () => $("#top").getBoundingClientRect().width, look = el => { const a = getComputedStyle(el.querySelector("i")), b = getComputedStyle(el, "::after"); return [a.width, a.height, a.backgroundColor, b.width, b.backgroundColor, b.boxShadow].join(" "); };
    const calm = "6px 46px rgb(74, 79, 107) 1px", drag = async (el, to) => { const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, f = (t, x) => el.dispatchEvent(new PointerEvent(t, {bubbles: true, cancelable: true, pointerId: 1, pointerType: "touch", clientX: x, clientY: y})), cap = el.setPointerCapture; el.setPointerCapture = () => {}; f("pointerdown", x); for (let i = 1; i < 6; i++) f("pointermove", x + (to - x) * i / 5); await wait(260); for (let i = 0; i < 40 && el.getAnimations({subtree: true}).length; i++) await wait(30); const l = look(el); f("pointerup", to); el.setPointerCapture = cap; await wait(260); return l; };
    delete UI[key]; applyPanes(); setView("both"); if (!panelOpen()) $("#dockPanel").click(); await wait(450);
    check("both edges look the same", look(g) === look($("#splitter")) && look(g).startsWith(calm), [look(g), look($("#splitter"))]);
    const was = W(), c = () => { const r = g.getBoundingClientRect(); return r.left + r.width / 2; }; check("the handle stands on the edge", Math.abs(c() - W()) < 1.5, [c(), W()]); const ga = g.getBoundingClientRect(), sa = $("#splitter").getBoundingClientRect(), da = $("#dock").getBoundingClientRect(); check("both lines end at the bar, handles equally high", Math.abs(ga.bottom - da.top) < 1.5 && Math.abs(sa.bottom - da.top) < 1.5 && Math.abs(ga.top - sa.top) < 1.5, [ga.bottom, sa.bottom, da.top]);
    const gold = await drag(g, innerWidth + 50); check("dragged as wide as it goes", W() > was + 15 && Math.abs(W() - paneCap()) < 1.5 && $("#top").scrollWidth <= $("#top").clientWidth + 1 && Math.abs(c() - W()) < 1.5, [was, W(), paneCap()]);
    const at = g.getBoundingClientRect(); check("the handle can be reached", g.contains(document.elementFromPoint(at.left + 6, at.top + at.height / 2)));
    await drag(g, 60); check("narrower down to a limit", Math.abs(W() - PANE.min * UI.uiz / 100) < 1.5, W()); check("calm again after dragging", look(g).startsWith(calm) && !document.body.classList.contains("edging"), look(g));
    $("#dockPanel").click(); await wait(400); check("closed: no handle left", !g.offsetWidth); 
    const gold2 = await drag($("#splitter"), innerWidth * .4); check("both turn gold the same way", gold === gold2 && /rgb\(217, 171, 79\).*1px rgb\(217, 171, 79\)/.test(gold), [gold, gold2]); check("the line between the sides moves", Math.abs(UI.split - .4) < .03, UI.split);
    $("#dockPanel").click(); await wait(450); check("opened again just as wide", Math.abs(W() - PANE.min * UI.uiz / 100) < 1.5, W());
    if (isPhone() || isCompact()){ $("#dockPanel").click(); await wait(400); } if (w0) UI[key] = w0; else delete UI[key]; UI.split = sp0; applySplit(); applyPanes(); saveUI(); }
  // a friend's decks: two taps, and from an open one straight to their others
  { const all = liveDecks(), mine0 = all.map(d => [d, d.owner]), me = meNow() || {id: "me", name: "Me"}, lm = LAST_ME; LAST_ME = me; const fs = all.filter(d => d.id !== S.active).slice(0, 2); all.forEach(d => { d.owner = {...me}; }); fs.forEach(d => { d.owner = {id: "fr", name: "Frida Friend"}; });
    for (const u of [40, 100, 200]){ UI.uiz = u; applyUiZoom(); openDecks(); await wait(300); const chips = [...document.querySelectorAll("#deckWho .dk-chip")], h = $("#decksModal").getBoundingClientRect().height, W = $("#deckWho"); check(`everybody is at the top of the window ${u}%`, chips.length === 3 && W.scrollWidth <= W.clientWidth + 1 && /Frida/.test(chips[2].textContent), chips.map(c => c.textContent).join()); chips[2].click(); await wait(60); check(`one tap shows only their decks, the window stays as it is ${u}%`, document.querySelectorAll("#deckList .deck-item").length === fs.length && Math.abs($("#decksModal").getBoundingClientRect().height - h) < 1); hideScrim("#decksScrim"); }
    UI.uiz = keep.uiz; applyUiZoom(); const was = S.active; openDeck(fs[0].id); await wait(300); $("#roBanner .ro-who").click(); await wait(200); check("from a friend's deck to all their decks", !$("#decksScrim").hidden && DK_WHO === "fr" && document.querySelectorAll("#deckList .deck-item").length === fs.length); hideScrim("#decksScrim"); openDecks(); check("the button opens everyone's again", DK_WHO === ""); hideScrim("#decksScrim"); mine0.forEach(([d, o]) => { if (o) d.owner = o; else delete d.owner; }); LAST_ME = lm; openDeck(was); await wait(300); }
  UI.uiz = keep.uiz; applyUiZoom();
  // card size and interface size: right there at the foot of the open commander panel
  { const sizes = async () => { const b = $("#sizes"), f = $("#panelFoot").getBoundingClientRect(), z = UI.uiz, c = UI.zoom; if (!b.offsetWidth) return "not there"; if (f.bottom > innerHeight + 1 || f.right > innerWidth + 1 || [...b.querySelectorAll("*")].some(e => e.getBoundingClientRect().right > $("#top").getBoundingClientRect().right + 1)) return "sticks out"; b.querySelector('[data-ustep="5"]').click(); if (UI.uiz === z) return "interface"; b.querySelector('[data-ustep="-5"]').click(); $("#zoom").value = 60; $("#zoom").dispatchEvent(new Event("input", {bubbles: true})); await wait(100); if (UI.zoom !== 60) return "cards"; UI.zoom = c; applyZoom(); return true; };
    const phone = isPhone(), side = document.body.classList.contains("compact") && !isDock(); if (phone && $("#top").classList.contains("mini")){ $("#dockPanel").click(); await wait(400); } if (!side){ if (isDock() && $("#top").classList.contains("mini")){ $("#dockPanel").click(); await wait(400); } const o = await sizes(); check("card size and interface size are in sight in the commander panel, and work", o === true, o); } if (isDock()){ if ($("#top").classList.contains("mini")){ $("#dockPanel").click(); await wait(400); } const seen = q => [...document.querySelectorAll(q)].filter(e => e.offsetWidth).length; check("no button is there twice", seen("#playBtn,[data-ract=play]") === 1 && seen("#simBtn,[data-ract=sim]") === 1 && seen("#pdfBtn,[data-ract=print]") === 1 && seen("#aiBtn,[data-ract=ai]") === 1 && seen("[data-ract=add]") === 0 && seen(".ph-add") === ZONES.filter(z => !zoneHidden(z)).length); if (!phone){ $("#dockPanel").click(); await wait(400); } } if (phone){ $("#dockPanel").click(); await wait(400); }
    const hs = ["options", "deck"].map(z => document.querySelector(`.panel[data-zone="${z}"] .panel-head`).getBoundingClientRect().height); check("both headings are equally tall", Math.abs(hs[0] - hs[1]) < 1, hs.join()); openPanelMenu(document.querySelector('[data-pmore="deck"]')); check("Move all is in the filter menu", !!document.querySelector("#panelMenu [data-pact=moveAll]")); closePanelMenu(); }
  openDecks(); await wait(200); const other = liveDecks().find(d => d.id !== S.active);
  document.querySelector(`#deckList [data-deck="${other.id}"] .deck-art`).click(); await wait(300);
  check("picking a deck opens it and closes the window", S.active === other.id && $("#decksScrim").hidden, S.active);
  S.decks[keep.active] = JSON.parse(keep.deck); S.active = keep.active; UI.zoom = keep.zoom; UI.zooms = keep.zooms; setView(keep.view || "both"); render(); applyZoom();
  return out.join("\n");
})()
