// Play: opens from the button, every gesture works, no card is ever lost or doubled, undo restores, nothing sticks out of the screen,
// leaving puts the board back exactly, and the deck itself never changes.
(async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms)), out = [], check = (w, c, i) => out.push((c ? "ok: " : "FAIL: ") + w + (c ? "" : " → " + JSON.stringify(i)));
  const d = cur(), deckWas = JSON.stringify(d), saved = S.lastChange, uiWas = JSON.stringify(UI), store = JSON.stringify({...localStorage});
  const idle = async () => { for (let i = 0; i < 80 && (PLFX || plHold); i++) await wait(50); await wait(420); };
  const boardLook = () => [...document.querySelectorAll("#board .cw[data-uid]")].map(e => e.dataset.uid + getComputedStyle(e.querySelector(".ct")).visibility).join();
  const boardWas = boardLook(), scrollWas = [...document.querySelectorAll(".panel-scroll")].map(s => s.scrollTop).join(), n = sumQ(d.cards.filter(c => c.zone === "deck")) + cmdrs(d).length;
  // every card is somewhere, exactly once
  const all = () => Object.values(PL.z).flat(), whole = (what, extra = 0) => { const a = all(); check(`all cards there after ${what}`, a.length === n + extra && new Set(a).size === a.length && a.every(id => PL.cards.has(id)) && PL.cards.size === a.length, [a.length, new Set(a).size, PL.cards.size, n + extra]); };
  const game = () => JSON.stringify([PL.z, PL.turn, PL.life, PL.pc, [...PL.cards].map(([id, k]) => [id, k.x, k.y, k.tap, k.down, k.alt, k.cnt])]);
  const inside = what => {
    $("#plPanel").getAnimations().forEach(a => a.finish()); const bad = []; for (const e of document.querySelectorAll("#play .pc-in, #play button, #play .pl-slot")){
      if (e.closest("[hidden]") || e.closest(".pp-body") || !e.offsetWidth) continue; const r = e.getBoundingClientRect();
      if (r.left < -2 || r.top < -2 || r.right > innerWidth + 2 || r.bottom > innerHeight + 2) bad.push([e.dataset.pa || e.parentNode.className, Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]); }
    check(`nothing sticks out: ${what}`, !bad.length, bad.slice(0, 3));
  };
  // a finger or mouse, as events
  const type = HOVER.matches ? "mouse" : "touch";
  const fire = (t, x, y, el) => (el || document.elementFromPoint(Math.max(0, Math.min(innerWidth - 1, x)), Math.max(0, Math.min(innerHeight - 1, y))) || document.body).dispatchEvent(new PointerEvent(t, {bubbles: true, cancelable: true, pointerId: 7, isPrimary: true, pointerType: type, clientX: x, clientY: y, button: t === "pointermove" ? -1 : 0, buttons: t === "pointerup" ? 0 : 1}));
  const tap = async (x, y, times = 1) => { for (let i = 0; i < times; i++){ fire("pointerdown", x, y); fire("pointerup", x, y); await wait(60); } };
  let follow = 0;
  const drag = async (a, b, hold) => {
    fire("pointerdown", a.x, a.y); const el0 = PD && PD.id; if (hold) await wait(hold);
    for (let i = 1; i <= 10; i++){ const x = a.x + (b.x - a.x) * i / 10, y = a.y + (b.y - a.y) * i / 10; fire("pointermove", x, y, window);
      if (PD && PD.moved && PD.el){ const m = new DOMMatrix(getComputedStyle(PD.el).transform); follow = Math.max(follow, Math.hypot(m.e + PD.o.x + PG.ox - x, m.f + PD.o.y + PG.oy - y)); } await wait(12); }
    fire("pointerup", b.x, b.y, window); await wait(430); return el0;
  };
  const mid = id => { const r = PLE.get(id)._in.getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2}; };
  // the part of a hand card that isn't covered by the next one
  const grip = id => { const m = mid(id), w = PG.hw; return {x: m.x - w * .38, y: m.y}; };
  const pile = z => ({x: PG.ox + PG.pile[z].x, y: PG.oy + PG.pile[z].y}), spot = (x, y) => ({x: PG.ox + PG.bf.x + PG.bf.w * x, y: PG.oy + PG.bf.y + PG.bf.h * y});
  const press = s => { const b = [...document.querySelectorAll(`#play [data-pa="${s}"]`)].find(e => e.offsetWidth); if (b) b.click(); return !!b; };

  // ---- open
  const btn = [...document.querySelectorAll("[data-play],[data-ract=play]")]; check("there is a Play button", btn.length >= 2, btn.length);
  const t0 = performance.now(); $("#playBtn").click();
  check("the deck's places on the board are empty at once", [...document.querySelectorAll(PL_SPOTS)].every(e => getComputedStyle(e).visibility === "hidden"));
  const flying = document.querySelectorAll(".pl-fly .pf").length; check("not too many flying cards", flying > 5 && flying <= 50, flying);
  for (let i = 0; i < 80 && (PLFX || plHold); i++) await wait(25); const ms = Math.round(performance.now() - t0); await wait(700);
  check("open quickly", ms < 2600, ms); out.push(`(library in place after ${ms} ms, ${flying} cards flying)`);
  check("seven cards in the hand, the rest in the library", PL.z.hand.length === 7 && PL.z.lib.length === n - 7 - cmdrs(d).length, [PL.z.hand.length, PL.z.lib.length]);
  check("commander in the command zone", PL.z.cz.length === cmdrs(d).length); check("no flying leftovers", !document.querySelector(".pl-fly"));
  whole("opening"); inside("opening hand"); check("Keep and Mulligan are offered", !$("#plKeep").hidden && !!$('#plKeep [data-pa="keep"]').offsetWidth && !!$('#plKeep [data-pa="mull"]').offsetWidth);
  { const k = $("#plKeep").getBoundingClientRect(), over = [...document.querySelectorAll("#play .pl-slot, #play .in-hand .pc-in, #plBar")].some(e => { const r = e.getBoundingClientRect(); return r.left < k.right - 1 && r.right > k.left + 1 && r.top < k.bottom - 8 && r.bottom > k.top + 1; }); check("and cover nothing", !over); }
  // ---- mulligan, restart
  const h0 = [...PL.z.hand], g0 = game(); press("mull"); check("mulligan is on screen at once", !!PLFX); await idle(); whole("mulligan");
  check("mulligan: seven new cards", PL.z.hand.length === 7 && PL.mull === 1 && PL.z.hand.join() !== h0.join(), PL.z.hand); check("and offered again", !$("#plKeep").hidden);
  press("undo"); await wait(500); check("undo brings the first hand back", game() === g0 && PL.mull === 0); inside("after undoing the mulligan");
  press("keep"); check("Keep makes the choice go away", $("#plKeep").hidden && PL.kept);
  // ---- drag everywhere
  const a = PL.z.hand[0]; await drag(grip(a), spot(.3, .3)); check("drag from the hand to the table", plZoneOf(a) === "bf", plZoneOf(a)); check("the card stayed under the finger", follow < 1.5, follow);
  { const m = mid(a), s = spot(.3, .3); check("and lies where it was dropped", Math.abs(m.x - s.x) < PG.bw * .6 && Math.abs(m.y - s.y) < PG.bh * .6, [m, s]); }
  const b = PL.z.hand[0]; await drag(grip(b), {x: mid(a).x + PG.bw * .3, y: mid(a).y + 6}); check("cards may overlap", plZoneOf(b) === "bf" && Math.abs(mid(a).x - mid(b).x) < PG.bw, [mid(a), mid(b)]);
  check("the last one is in front", PL.z.bf[PL.z.bf.length - 1] === b);
  await tap(mid(a).x - PG.bw * .4, mid(a).y); check("a tap brings the other one to the front", PL.z.bf[PL.z.bf.length - 1] === a && +PLE.get(a).style.zIndex > +PLE.get(b).style.zIndex && plSel === a); await wait(400); check("and shows its buttons", !$("#plTools").hidden); inside("buttons by a card");
  { const t = $("#plTools").getBoundingClientRect(), c = PLE.get(a)._in.getBoundingClientRect(); check("next to it, not over it", t.bottom <= c.top + 1 || t.top >= c.bottom - 1, [t.top, t.bottom, c.top, c.bottom]); }
  plSelect(0); await tap(mid(a).x - PG.bw * .4, mid(a).y, 2); await wait(420); { const r = PLE.get(a)._in.getBoundingClientRect(); check("double tap turns it sideways", plC(a).tap && r.width > r.height, [r.width, r.height]); }
  await tap(mid(a).x - PG.bw * .4, mid(a).y, 2); await wait(400); check("and back", !plC(a).tap);
  for (const z of ["gy", "ex", "cz"]){ const id = PL.z.hand[0]; await drag(grip(id), pile(z)); check(`drag to ${PLZ_NAME[z].toLowerCase()}`, plZoneOf(id) === z && PL.z[z][PL.z[z].length - 1] === id, plZoneOf(id)); }
  { const id = PL.z.hand[0]; await drag(grip(id), pile("lib")); check("drag onto the library: on top", PL.z.lib[0] === id && !$("#plSnack").hidden); inside("library message"); press("snackbottom"); await wait(350); check("or to the bottom with one tap", PL.z.lib[PL.z.lib.length - 1] === id); }
  { const id = PL.z.gy[0]; await drag(pile("gy"), spot(.7, .6)); check("drag from the graveyard to the table", plZoneOf(id) === "bf"); }
  { const id = PL.z.lib[0]; await drag(pile("lib"), spot(.7, .2)); check("drag from the library to the table, face up", plZoneOf(id) === "bf" && !PLE.get(id).classList.contains("down")); }
  { const id = PL.z.bf[0], m = mid(id), k = PL.z.hand.length; plFront(id); plLayout(); await wait(50); await drag(m, {x: PG.ox + PG.hand.x + PG.hand.w / 2, y: PG.oy + PG.hand.y + PG.hand.h * .6}); check("drag back to the hand", plZoneOf(id) === "hand" && PL.z.hand.length === k + 1); }
  { const id = PL.z.bf[0], k = game(); fire("pointerdown", mid(id).x, mid(id).y); const who = PD.id; fire("pointermove", mid(who).x + 40, mid(who).y + 40, window); window.dispatchEvent(new PointerEvent("pointercancel", {pointerId: 7})); await wait(350); check("an interrupted drag changes nothing", !PD && JSON.parse(k)[0].bf.length === PL.z.bf.length); }
  whole("dragging"); inside("a table in use");
  // ---- library, hand
  { const k = PL.z.hand.length; await tap(pile("lib").x, pile("lib").y); await tap(pile("lib").x, pile("lib").y); await wait(450); check("a tap on the library draws", PL.z.hand.length === k + 2, PL.z.hand.length); }
  { const id = PL.z.hand[1]; await tap(grip(id).x, grip(id).y); check("a tap in the hand lifts the card", plSel === id); await tap(grip(id).x, grip(id).y); await wait(400); check("double tap plays it", plZoneOf(id) === "bf"); }
  { const top = PL.z.lib.slice(0, 3); plPanelOpen({kind: "look", n: 3}); await wait(250); check("look at the top 3", document.querySelectorAll("#plPanel .pb").length === 3 && PP.ids.join() === top.join()); inside("top of the library");
    document.querySelector(`#plPanel [data-pick="${top[0]}"]`).click(); press("to:bottom"); document.querySelector(`#plPanel [data-pick="${top[2]}"]`).click(); press("to:top"); check("put them on top or at the bottom", PL.z.lib[0] === top[2] && PL.z.lib[1] === top[1] && PL.z.lib[PL.z.lib.length - 1] === top[0]); press("panelclose"); }
  { plPanelOpen({kind: "search"}); await wait(100); const id = PL.z.lib[9]; document.querySelector(`#plPanel [data-pick="${id}"]`).click(); press("to:hand"); check("take any card from the library", plZoneOf(id) === "hand"); inside("search"); press("shuffleclose"); await wait(600); check("shuffle and close", !PP); }
  { plPanelOpen({kind: "browse", zone: "ex"}); await wait(60); const id = PL.z.ex[0], q = document.querySelector(`#plPanel [data-pick="${id}"]`), r = q.getBoundingClientRect(); await drag({x: r.left + r.width / 2, y: r.top + r.height / 2}, spot(.5, .15), type === "touch" ? 320 : 0); check("drag a card out of the exile list", plZoneOf(id) === "bf", plZoneOf(id)); plPanelClose(); }
  whole("the library");
  // ---- counters
  { const id = PL.z.bf[0]; plNoClick = 0; plPanelOpen({kind: "counters", id}); const plus = () => $('#plPanel [data-pa="cnt:1"][data-n="+1/+1"]').click(); plus(); plus(); plus(); $('#plPanel [data-pa="cnt:-1"][data-n="+1/+1"]').click(); $('#plPanel [data-n="Vigilance"]').click();
    const f = $("#plPanel .cn-own"); f.n.value = "Test note"; f.v.value = "4"; f.requestSubmit(); check("counters on a card", plHas(plC(id), "+1/+1") === 2 && plHas(plC(id), "Vigilance") === 1 && plHas(plC(id), "Test note") === 4, plC(id).cnt);
    const chips = PLE.get(id)._cnt.textContent; check("and shown on it", /\+2\/\+2/.test(chips) && /Vigilance/.test(chips) && /4 Test note/.test(chips), chips); check("your own counter is remembered", (UI.playCounters || []).includes("Test note"));
    const px = parseFloat(getComputedStyle(PLE.get(id)._cnt.querySelector(".plus")).fontSize) * PG.bw / PG.W0; check("readable on the card", px >= 11, px); inside("counters"); plPanelClose(); }
  { const id = PL.z.bf[0], k = PL.z.bf.length; plPanelOpen({kind: "card", id}); await wait(60); inside("card menu"); press("copy"); check("copy, with its counters", PL.z.bf.length === k + 1 && plHas(plC(PL.z.bf[k]), "+1/+1") === 2); whole("a copy", 1); press("down"); await wait(350); check("face down", PLE.get(id).classList.contains("down")); press("down"); press("back"); check("to the back", PL.z.bf[0] === id); }
  { plPanelOpen({kind: "tokens"}); const f = $("#plPanel [data-owntok]"); f.n.value = "Squirrel"; f.pt.value = "1/1"; f.requestSubmit(); await wait(300); inside("tokens"); const f2 = $("#plPanel [data-owntok]"); f2.n.focus(); f2.n.value = "Half ty"; plPanelRefresh(); check("a redraw keeps what you are typing", document.activeElement === $("#plPanel [data-owntok]").n && document.activeElement.value === "Half ty"); plPanelClose(); const k = plC(PL.z.bf[PL.z.bf.length - 1]); check("your own token", k.tok && k.card.name === "Squirrel"); whole("a token", 2); }
  press("life:-1"); press("life:-1"); press("life:-1"); check("life", PL.life === 37); press("undo"); check("quick life taps are one undo", PL.life === 40);
  plPanelOpen({kind: "player"}); $('#plPanel [data-pa="cnt:1"][data-n="Poison"]').click(); check("your own counters", PL.pc[0].n === "Poison" && /Poison 1/.test($("#plPc").textContent)); plPanelClose();
  { const t = PL.turn, k = PL.z.hand.length; plTap(PL.z.bf[1]); press("next"); check("next turn: untaps and draws", PL.turn === t + 1 && PL.z.hand.length === k + 1 && !PL.z.bf.some(id => plC(id).tap)); }
  // ---- other changes meanwhile
  { const k = game(); render(); await wait(200); check("a redraw behind changes nothing", game() === k && PLE.size > 5); }
  for (const u of [40, 100, 200]){ UI.uiz = u; applyUiZoom(); dispatchEvent(new Event("resize")); await wait(250); inside(`interface ${u}%`); const r = $('#play .pl-bar [data-pa="restart"]').getBoundingClientRect(); check(`Restart in the bar at ${u}%`, r.width > 20 && r.right <= innerWidth); plPanelOpen({kind: "more"}); await wait(60); inside(`more, ${u}%`); plPanelClose(); }
  UI.uiz = JSON.parse(uiWas).uiz; applyUiZoom(); dispatchEvent(new Event("resize")); await wait(200);
  // ---- restart, undo
  { const k = game(), size = PL.cards.size; press("restart"); check("restart is on screen at once, without asking", !!PLFX && $("#confirmScrim").hidden); await idle(); whole("restart"); check("a fresh start", PL.turn === 1 && PL.life === 40 && !PL.pc.length && PL.z.hand.length === 7 && !PL.z.bf.length && !PL.z.gy.length && !PL.z.ex.length && PL.z.cz.length === cmdrs(d).length && ![...PL.cards.values()].some(c => c.cnt.length || c.tap)); check("Keep and Mulligan again", !$("#plKeep").hidden); inside("restart");
    press("undo"); await wait(600); check("one undo brings the whole table back", game() === k && PL.cards.size === size && PL.z.bf.every(id => PLE.has(id))); inside("after undoing the restart"); }
  { const steps = PL.undo.length; for (let i = 0; i < steps; i++) plUndo(); await wait(500); check("undo all the way back", game() === g0, steps); whole("undoing everything"); }
  press("restart"); await wait(150); window.dispatchEvent(new PointerEvent("pointerdown", {bubbles: true, cancelable: true, pointerId: 9})); await wait(700); check("a tap skips the animation", !PLFX && !plHold && PL.z.hand.length === 7 && !document.querySelector(".pl-fly")); plSkipClick = 0;
  // ---- leave
  plAct(() => plMoveTo(PL.z.hand.slice(0, 3), "bf")); await wait(350); const t1 = performance.now(); document.dispatchEvent(new KeyboardEvent("keydown", {key: "Escape", bubbles: true}));
  for (let i = 0; i < 80 && PL; i++) await wait(25); out.push(`(back on the board after ${Math.round(performance.now() - t1)} ms)`); await wait(400);
  check("closed", $("#play").hidden && !PL && !document.querySelector(".pl-fly") && !$("#app").inert); check("every card back in its place", boardLook() === boardWas); check("the lists didn't move", [...document.querySelectorAll(".panel-scroll")].map(s => s.scrollTop).join() === scrollWas);
  check("the deck never changed", JSON.stringify(cur()) === deckWas && S.lastChange === saved);
  const now = {...localStorage}; check("only preferences are remembered", Object.keys(now).every(k => k === UIKEY || JSON.parse(store)[k] === now[k]), Object.keys(now));
  // ---- again: the last game is still there
  openPlay(); await idle(); check("a new game offers the last one", !$("#plSnack").hidden && !!$('#plSnack [data-pa="lastgame"]')); press("lastgame"); await wait(400); check("and goes on where it was", PL.z.bf.length === 3); inside("continued game"); closePlay(); for (let i = 0; i < 80 && PL; i++) await wait(25); await wait(300); check("closed again", boardLook() === boardWas);
  for (const k of Object.keys(UI)) delete UI[k]; Object.assign(UI, JSON.parse(uiWas)); saveUI(); applyUiZoom(); PL_LAST = null;
  return out.join("\n");
})()
