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
  const game = () => JSON.stringify([PL.z, PL.turn, PL.life, PL.dice, [...PL.cards].map(([id, k]) => [id, k.x, k.y, k.tap, k.down, k.alt])]);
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
  delete UI.playLands; delete UI.playLoose; const t0 = performance.now(); $("#playBtn").click();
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
  { const k = PL.z.hand.length; await tap(pile("lib").x, pile("lib").y); check("a tap on the library asks what to do, and changes nothing", PP && PP.kind === "lib" && PL.z.hand.length === k && !$("#plPanel .pp-step")); inside("library"); press("libact:draw"); check("then how many: one by default", PP.n === 1 && /Draw 1 card/.test($("#plPanel .pp-go").textContent)); inside("how many"); press("libgo"); await wait(450); check("two taps: one card", PL.z.hand.length === k + 1 && !PP, PL.z.hand.length);
    plPanelOpen({kind: "lib"}); press("libact:draw"); press("n:=2"); press("libgo"); await wait(450); check("or more", PL.z.hand.length === k + 3); plPanelOpen({kind: "lib"}); press("libact:gy"); press("libact"); check("back to the choices", !PP.act); press("libact:look"); press("n:1"); press("libgo"); check("look at the top 2", PP.kind === "look" && PP.ids.length === 2); plPanelClose(); }
  { const id = PL.z.hand[1]; await tap(grip(id).x, grip(id).y); check("a tap in the hand lifts the card", plSel === id); await tap(grip(id).x, grip(id).y); await wait(400); check("double tap plays it", plZoneOf(id) === (plLand(plC(id)) ? "ld" : "bf")); }
  { const top = PL.z.lib.slice(0, 3); plPanelOpen({kind: "look", n: 3}); await wait(250); check("look at the top 3", document.querySelectorAll("#plPanel .pb").length === 3 && PP.ids.join() === top.join()); inside("top of the library");
    document.querySelector(`#plPanel [data-pick="${top[0]}"]`).click(); press("to:bottom"); document.querySelector(`#plPanel [data-pick="${top[2]}"]`).click(); press("to:top"); check("put them on top or at the bottom", PL.z.lib[0] === top[2] && PL.z.lib[1] === top[1] && PL.z.lib[PL.z.lib.length - 1] === top[0]); press("panelclose"); }
  { plPanelOpen({kind: "search"}); await wait(100); const id = PL.z.lib[9]; document.querySelector(`#plPanel [data-pick="${id}"]`).click(); press("to:hand"); check("take any card from the library", plZoneOf(id) === "hand"); inside("search"); press("shuffleclose"); await wait(600); check("shuffle and close", !PP); }
  { plPanelOpen({kind: "browse", zone: "ex"}); await wait(60); const id = PL.z.ex[0], q = document.querySelector(`#plPanel [data-pick="${id}"]`), r = q.getBoundingClientRect(); await drag({x: r.left + r.width / 2, y: r.top + r.height / 2}, spot(.5, .15), type === "touch" ? 320 : 0); check("drag a card out of the exile list", plZoneOf(id) === "bf", plZoneOf(id)); plPanelClose(); }
  whole("the library");
  // ---- lands
  { const L = PL.z.lib.filter(i => plLand(plC(i))).slice(0, 8), n0 = PL.z.ld.length; L.forEach(plPlay); await wait(450); check("played lands share a pile", PL.z.ld.length === n0 + 8 && L.every(i => plZoneOf(i) === "ld")); check("only a few of them are drawn", L.filter(i => PLE.has(i)).length <= 4);
    const tapLand = i => $(`#plPanel [data-pick="${i}"]`).click(), at = plPileAt("ld"); await tap(PG.ox + at.x, PG.oy + at.y); check("a tap opens them", PP && PP.kind === "lands" && document.querySelectorAll("#plPanel .ld").length === n0 + 8); inside("lands"); plNoClick = 0;
    const node = $(`#plPanel [data-pick="${L[0]}"]`); tapLand(L[0]); tapLand(L[1]); check("tapping one turns it, without redrawing the list", plC(L[0]).tap && plC(L[1]).tap && !plC(L[2]).tap && node.isConnected && node.classList.contains("tap")); await wait(350);
    check("tapped ones lie sideways on the table", [L[0], L[1]].every(i => !PLE.has(i) || PLE.get(i)._gone || PLE.get(i)._t.r === 90) && PL.z.ld.filter(i => PLE.has(i) && !PLE.get(i)._gone).some(i => PLE.get(i)._t.r === 90)); check("the label counts", new RegExp(`^${n0 + 6}of ${n0 + 8}`).test($("#plLands .ld-chip").textContent), $("#plLands .ld-chip").textContent);
    press("ldall:1"); await wait(350); check("all tapped: the whole pile is sideways", PL.z.ld.every(i => plC(i).tap) && [...PLE.values()].filter(e => e._zone === "ld" && !e._gone).every(e => e._t.r === 90)); press("ldall:0"); check("untap all", !PL.z.ld.some(i => plC(i).tap));
    press("ldspread"); await wait(500); const loose = plLoose(); check("spread out: rows on the table, all in view", !PL.z.ld.length && loose.length >= n0 + 8 && loose.every(i => { const m = mid(i); return m.x > 0 && m.x < innerWidth && m.y > 40 && m.y < PG.oy + PG.bf.y + PG.bf.h; }), PCAM.z); inside("lands spread out");
    const one = PL.z.lib.find(i => plLand(plC(i))); plPlay(one); check("a new land joins the rows", plZoneOf(one) === "bf"); plPanelOpen({kind: "more"}); press("ldgather"); plPanelClose(); await wait(450); check("collected into the pile again", !plLoose().length && PL.z.ld.length >= n0 + 9);
    const id = PL.z.ld.find(i => PLE.has(i)); Object.assign(PCAM, {z: 1, u: 0, v: 0}); plCamDraw(true); await wait(100); const f = PL.z.ld.filter(i => PLE.has(i) && !PLE.get(i)._gone).pop(); await drag(mid(f), spot(.6, .1)); check("drag one land out", plZoneOf(f) === "bf"); const b = plLandBox(); await drag(mid(f), {x: PG.ox + b.x + 20, y: PG.oy + b.y + 30}); check("and back on the pile", plZoneOf(f) === "ld"); }
  whole("the lands");
  // ---- dice
  { const n = Math.max(0, 3 - PL.z.bf.length); if (n){ plAct(() => plMoveTo(PL.z.lib.filter(i => !plLand(plC(i))).slice(0, n), "bf")); await wait(400); }
    const id = PL.z.bf[0], b0 = $("#plDiceBtn").getBoundingClientRect(), box = {x: b0.left + b0.width / 2, y: b0.top + b0.height / 2}; await tap(box.x, box.y); await wait(1100); check("one tap: a die on the table", PL.dice.length === 1 && PL.dice[0].v === 1 && PLD.get(PL.dice[0].id)._n === 6 && !PL.dice[0].on); const d = PL.dice[0]; check("picked, with its buttons", plDieSel === d.id && !$("#plDieTools").hidden); inside("die buttons");
    press("dieset:1"); check("one more", plDie(d.id).v === 2); press("dieset:-1"); press("dieset:-1"); check("it goes around", plDie(d.id).v === 20); press("diepad"); inside("die numbers"); press("dieval:17"); await wait(450); check("any number at once", plDie(d.id).v === 17);
    { const g = dieGeo(20), q = PLD.get(d.id)._q, m = qRows(q), best = g.faces.reduce((a, f) => v3.dot(m[2], f.n) > v3.dot(m[2], a.n) ? f : a); check("and the 3D die really shows it", best.v === 17, best.v); }
    let ok = true; for (const n of [6, 8, 10, 12, 20]) for (let v = 1; v <= n; v++){ const m = qRows(dieRest(n, v)), g = dieGeo(n), best = g.faces.reduce((a, f) => v3.dot(m[2], f.n) > v3.dot(m[2], a.n) ? f : a); if (best.v !== v) ok = [n, v, best.v]; } check("every number of every shape", ok === true, ok);
    { const el = PLD.get(d.id), kinds = []; for (const v of [6, 7, 9, 11, 13]){ press("diepad"); press("dieval:" + v); await wait(540); kinds.push(el._n); } check("its shape follows the number", kinds.join() === "6,8,10,12,20", kinds); }
    press("dieroll"); await wait(1150); check("roll", plDie(d.id).v >= 1 && plDie(d.id).v <= 20 && !DIE_FX.size && PLD.get(d.id)._n === 20); plDieSelect(0);
    plFront(id); plLayout(); await wait(50); const p = PLD.get(d.id)._p, c = mid(id); await drag({x: PG.ox + p.x, y: PG.oy + p.y}, {x: c.x + 6, y: c.y + 10}); check("dropped on a card it belongs to it", plDie(d.id).on === id, plDie(d.id));
    const off = () => { const q = PLD.get(d.id)._p, m = mid(id); return [Math.round(PG.ox + q.x - m.x), Math.round(PG.oy + q.y - m.y)]; }, was = off(); await drag({x: mid(id).x - PG.bw * .36, y: mid(id).y - PG.bh * .4}, {x: mid(id).x + (mid(id).x > innerWidth / 2 ? -60 : 60), y: mid(id).y + 20}); const now = off(); check("and moves with it", Math.hypot(was[0] - now[0], was[1] - now[1]) < 3, [was, now]);
    press("undo"); press("undo"); check("undo takes it off again", plDie(d.id).on === 0); await wait(350); const c2 = mid(id); await drag(box, {x: c2.x, y: c2.y + 8}); check("drag one from the button onto a card, in another color", PL.dice.length === 2 && PL.dice[1].on === id && PL.dice[1].c !== PL.dice[0].c, PL.dice); plDieSelect(0);
    const e = PL.dice[1].id; plAct(() => plMoveTo([id], "gy")); await wait(300); check("the card leaves: its die is put away", !plDie(e) && PL.dice.length === 1); press("undo"); check("undo brings both back", !!plDie(e)); await wait(350);
    const q = PLD.get(d.id)._p; await drag({x: PG.ox + q.x, y: PG.oy + q.y}, {x: PG.ox + PG.hand.x + PG.hand.w / 2, y: PG.oy + PG.hand.y + PG.hand.h - 12}); await wait(300); check("dropped off the table it is gone", !plDie(d.id) && PLD.size === 1); check("no counters to click through any more", !$("#plTools .cn, #plPanel .cn-grid")); }
  whole("the dice");
  // ---- the endless table, reading cards
  { const home = {...PCAM}, a = PL.z.bf[0], x0 = plC(a).x, empty = () => { for (let y = .08; y < .9; y += .06) for (let x = .06; x < .8; x += .07){ const p = spot(x, y), el = document.elementFromPoint(p.x, p.y); if (el && !el.closest(".pc,.die,button,.pl-lands,.pl-zoom")) return p; } };
    const F = (t, id, x, y, pri) => (t === "pointerdown" ? document.elementFromPoint(x, y) : window).dispatchEvent(new PointerEvent(t, {bubbles: true, cancelable: true, pointerId: id, isPrimary: pri, pointerType: "touch", clientX: x, clientY: y})), m = {x: PG.ox + PG.bf.x + PG.bf.w / 2, y: PG.oy + PG.bf.y + PG.bf.h / 2};
    F("pointerdown", 21, m.x - 30, m.y, true); F("pointerdown", 22, m.x + 30, m.y, false); for (let i = 1; i <= 8; i++){ F("pointermove", 21, m.x - 30 - i * 6, m.y, true); F("pointermove", 22, m.x + 30 + i * 6, m.y, false); await wait(16); } F("pointerup", 22, m.x + 78, m.y, false); F("pointerup", 21, m.x - 78, m.y, true); await wait(150);
    check("pinch: closer, cards and distances together", Math.abs(PCAM.z / home.z - 2.6) < .15 && Math.abs(PG.bw / PG.bw1 - PCAM.z) < .01 && plC(a).x === x0, PCAM); check("hand and piles keep their size", [...PLE.values()].filter(e => !e._gone && ["hand", "cz", "gy", "ex"].includes(e._zone)).every(e => e._in.getBoundingClientRect().height < PG.hw * 1.7), [...PLE.values()].filter(e => !e._gone && ["hand", "cz", "gy", "ex"].includes(e._zone)).map(e => [e._zone, e.className, Math.round(e._in.getBoundingClientRect().height), e._t.s, PG.W0])); Object.assign(PCAM, home); plCamDraw(true); await wait(80);
    const p = empty(), u = PCAM.u; if (p){ await drag(p, {x: p.x - 60, y: p.y - 30}); check("drag the empty table to move around", PCAM.u > u + .02, [u, PCAM.u]); }
    press("zoom:1"); press("zoom:0"); await wait(350); check("show everything", PL.z.bf.every(i => { const q = mid(i); return q.x > -4 && q.x < innerWidth + 4 && q.y > 0 && q.y < PG.oy + PG.bf.y + PG.bf.h + 4; }));
    const far = PL.z.hand[0]; plAct(() => plMoveTo([far], "bf", {x: 2.4, y: -1.2})); plCamFit(); plCamDraw(true); await wait(350); const q = mid(far); check("cards can lie far outside, and are still found", q.x > 0 && q.x < innerWidth && q.y > 0 && PCAM.z < .7, [q, PCAM.z]); press("undo"); Object.assign(PCAM, {z: 1, u: 0, v: 0}); plCamDraw(true); await wait(350);
    const h = PL.z.hand[1], g = grip(h); fire("pointerdown", g.x, g.y); await wait(420); const pk = $("#plPeek").getBoundingClientRect(); check("hold a card: you see it big", !$("#plPeek").hidden && pk.width > Math.min(230, innerWidth * .25) && pk.left >= -1 && pk.top >= -1 && pk.right <= innerWidth + 1 && pk.bottom <= innerHeight + 1, pk.toJSON()); fire("pointerup", g.x, g.y); check("let go: gone, nothing happened", $("#plPeek").hidden && !plSel && plZoneOf(h) === "hand");
    await tap(grip(h).x, grip(h).y); await wait(420); const up = PLE.get(h)._in.getBoundingClientRect(); check("a tapped hand card grows so you can read it", up.width > PG.hw * 1.1 && up.left >= -1 && up.right <= innerWidth + 1 && up.top >= 0, [up.width, PG.hw]); plSelect(0); await wait(300); }
  { const id = PL.z.bf[0], k = PL.z.bf.length; plPanelOpen({kind: "card", id}); await wait(60); inside("card menu"); press("copy"); check("copy", PL.z.bf.length === k + 1); whole("a copy", 1); press("down"); await wait(350); check("face down", PLE.get(id).classList.contains("down")); press("down"); press("back"); check("to the back", PL.z.bf[0] === id); }
  { plPanelOpen({kind: "tokens"}); const f = $("#plPanel [data-owntok]"); f.n.value = "Squirrel"; f.pt.value = "1/1"; f.requestSubmit(); await wait(300); inside("tokens"); const f2 = $("#plPanel [data-owntok]"); f2.n.focus(); f2.n.value = "Half ty"; plPanelRefresh(); check("a redraw keeps what you are typing", document.activeElement === $("#plPanel [data-owntok]").n && document.activeElement.value === "Half ty"); plPanelClose(); const k = plC(PL.z.bf[PL.z.bf.length - 1]); check("your own token", k.tok && k.card.name === "Squirrel"); whole("a token", 2); }
  press("life:-1"); press("life:-1"); press("life:-1"); check("life", PL.life === 37); press("undo"); check("quick life taps are one undo", PL.life === 40);
  plPanelOpen({kind: "player"}); inside("life"); press("life:-10"); check("bigger life steps", PL.life === 30); press("undo"); plPanelClose();
  { const pileT = plTokPile(); if (pileT.length){ const k = PL.z.bf.length; await drag(pile("tk"), spot(.45, .12)); check("drag a token off its pile", PL.z.bf.length === k + 1 && plC(PL.z.bf[k]).tok); const id = PL.z.bf[k]; await drag(mid(id), pile("tk")); check("and put it back", !PL.cards.has(id)); await tap(pile("tk").x, pile("tk").y); await wait(250); check("a tap shows all tokens", PP && PP.kind === "tokens"); plNoClick = 0; const b = $("#plPanel [data-tokadd]").getBoundingClientRect(); await drag({x: b.left + b.width / 2, y: b.top + b.height / 2}, spot(.5, .1), type === "touch" ? 330 : 0); check("or drag one out of the list", PL.z.bf.length === k + 1 && !PP, [PL.z.bf.length, k]); press("undo"); await wait(200); plPanelClose(); } else out.push("(no tokens in this deck)"); }
  { const t = PL.turn, k = PL.z.hand.length; plTap(PL.z.bf[1]); press("next"); check("next turn: untaps and draws", PL.turn === t + 1 && PL.z.hand.length === k + 1 && !PL.z.bf.some(id => plC(id).tap)); }
  // ---- other changes meanwhile
  { const k = game(); render(); await wait(200); check("a redraw behind changes nothing", game() === k && PLE.size > 5); }
  for (const u of [40, 100, 200]){ UI.uiz = u; applyUiZoom(); dispatchEvent(new Event("resize")); await wait(250); inside(`interface ${u}%`); const r = $('#play .pl-bar [data-pa="restart"]').getBoundingClientRect(); check(`Restart in the bar at ${u}%`, r.width > 20 && r.right <= innerWidth); plPanelOpen({kind: "more"}); await wait(60); inside(`more, ${u}%`); plPanelClose(); }
  UI.uiz = JSON.parse(uiWas).uiz; applyUiZoom(); dispatchEvent(new Event("resize")); await wait(200);
  // ---- restart, undo
  { const k = game(), size = PL.cards.size; press("restart"); check("restart is on screen at once, without asking", !!PLFX && $("#confirmScrim").hidden); await idle(); whole("restart"); check("a fresh start", PL.turn === 1 && PL.life === 40 && !PL.dice.length && !PL.z.ld.length && PL.z.hand.length === 7 && !PL.z.bf.length && !PL.z.gy.length && !PL.z.ex.length && PL.z.cz.length === cmdrs(d).length && ![...PL.cards.values()].some(c => c.tap)); check("Keep and Mulligan again", !$("#plKeep").hidden); inside("restart");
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
