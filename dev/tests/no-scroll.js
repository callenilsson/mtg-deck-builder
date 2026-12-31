// Moving, removing, locking or counting cards never scrolls: on both sides the topmost visible card that still exists keeps its place
// on screen, in every frame, wherever the list is scrolled to. Also: no leftover flying or hidden cards. (Sets window.NS, used by no-scroll.json.)
(async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms)), frame = () => new Promise(r => requestAnimationFrame(r));
  const out = [], check = (w, c, i) => out.push((c ? "ok: " : "FAIL: ") + w + (c ? "" : " → " + i));
  const keep = {view: UI.view, deck: JSON.stringify(cur()), sorts: JSON.stringify(UI.sorts || {}), collapsed: JSON.stringify(UI.collapsed || {})};
  const scOf = z => panelOf(z).querySelector(".panel-scroll"), key = e => e.dataset.uid || "tok:" + e.dataset.tok;
  const tileOf = u => document.querySelector(u.startsWith("tok:") ? `#board .cw[data-tok="${u.slice(4)}"]` : `#board .cw[data-uid="${u}"]`);
  // where a card rests: its running glide taken off
  const yOf = e => e.getBoundingClientRect().top - new DOMMatrixReadOnly(getComputedStyle(e).transform === "none" ? undefined : getComputedStyle(e).transform).m42;
  // the cards you can see on a side (below its headings), top to bottom
  function seen(z){
    const sc = scOf(z); if (!sc.clientHeight) return [];
    const bottom = sc.getBoundingClientRect().bottom, list = [];
    for (const e of sc.querySelectorAll(".cw")){
      const y = yOf(e), h = e.offsetHeight; if (!h) continue;
      if (y + h > e.closest(".box").querySelector(".box-head").getBoundingClientRect().bottom + 10 && y < bottom - 10) list.push({u: key(e), y});
    }
    return list.sort((a, b) => a.y - b.y);
  }
  const at = {top: 0, middle: .5, end: 1};
  async function scrollTo(p){
    for (const z of ZONES){ const sc = scOf(z); for (let i = 0; i < 6; i++){ sc.scrollTop = Math.round((sc.scrollHeight - sc.clientHeight) * p); await frame(); } }
    await wait(80);
  }
  const reset = async () => { S.decks[S.active] = JSON.parse(keep.deck); UI.sorts = JSON.parse(keep.sorts); UI.collapsed = JSON.parse(keep.collapsed); render(); await wait(120); };
  const leftovers = () => [document.querySelectorAll("body > .fly, .ghost").length && "flying card", [...document.querySelectorAll("#board .cw")].some(e => e.style.visibility === "hidden" || e.classList.contains("landing") || getComputedStyle(e.querySelector(".ct")).visibility === "hidden") && "hidden card", document.querySelector("#detailScrim:not([hidden])") && "card view open"].filter(Boolean).join(", ");
  function begin(but = []){ return Object.fromEntries(ZONES.map(z => [z, seen(z).filter(k => !but.includes(k.u))])); }
  // how far the reference card of each side is from where it was (0 when the list can't scroll any further to keep it)
  function drift(was){
    const r = {};
    for (const z of ZONES){
      const sc = scOf(z), ref = was[z].find(k => { const e = tileOf(k.u); return e && e.offsetHeight && e.closest(".panel").dataset.zone === z; }); if (!ref) continue;
      const d = yOf(tileOf(ref.u)) - ref.y, max = sc.scrollHeight - sc.clientHeight;
      r[z] = (d < 0 && sc.scrollTop < 1) || (d > 0 && sc.scrollTop > max - 1.5) ? 0 : d;
    }
    return r;
  }
  // act, then watch both sides in every frame for 1.5 s. `but`: the card that moves itself is no reference
  async function hold(name, but, act, ms = 800){
    const was = begin(but); let worst = {options: 0, deck: 0};
    await act();
    const t0 = performance.now(), note = () => { const d = drift(was); for (const z in d) if (Math.abs(d[z]) > Math.abs(worst[z])) worst[z] = d[z]; };
    note(); const now = {...worst};
    while (performance.now() - t0 < ms){ await frame(); note(); }
    const end = drift(was), bad = Math.max(...Object.values(worst).map(Math.abs)) > 1.5 || Math.max(0, ...Object.values(end).map(Math.abs)) > 1.1;
    const f = o => Object.entries(o).map(([z, v]) => `${z} ${v.toFixed(1)}`).join(" ");
    check(name, !bad, `at once: ${f(now)} | worst: ${f(worst)} | after: ${f(end)}`);
    const l = leftovers(); if (l) check(name + ", nothing left behind", false, l);
  }
  // the i-th card you can see on a side that fits; when none does, scrolls to one first
  async function pick(z, i, ok = () => true){
    const l = () => seen(z).map(k => k.u).filter(u => findCard(u) && ok(findCard(u)));
    if (!l().length){ const c = cur().cards.find(k => k.zone === z && !k.locked) ; if (!c) return null; for (let n = 0; n < 6; n++){ tileOf(c.uid).scrollIntoView({block: "center"}); await frame(); } await wait(80); }
    return l()[Math.min(i, l().length - 1)];
  }
  const free = c => { const r = tileOf(c.uid).querySelector(".ct").getBoundingClientRect(), v = scOf(c.zone).getBoundingClientRect(); return !c.locked && r.bottom > v.top + 130 && r.top < v.bottom - 30; };   // its picture shows, so it can be tapped
  // like a finger or mouse: the first tap opens the card view, the second closes it and moves the card
  async function doubleTap(u, gap = 110){
    const r = tileOf(u).querySelector(".ct").getBoundingClientRect(), x = r.left + r.width / 2, low = Math.min(r.bottom - 6, scOf(findCard(u).zone).getBoundingClientRect().bottom - 6);
    // neighbors still gliding to their places can lie over a part of it: like a finger, tap where you see this card
    let y = low; for (let k = 0; k < 9 && document.elementFromPoint(x, y)?.closest(".cw")?.dataset.uid !== u; k++) y = low - (low - Math.max(r.top + 6, 60)) * k / 8;
    const send = e => (document.elementFromPoint(x, y) || document.body).dispatchEvent(e), o = {bubbles: true, cancelable: true, clientX: x, clientY: y};
    send(new MouseEvent("click", o)); await wait(gap);
    send(new PointerEvent("pointerdown", {...o, pointerType: "touch"})); send(new MouseEvent("click", o));
  }
  async function dragTo(u, x, y){
    const ct = tileOf(u).querySelector(".ct"), r = ct.getBoundingClientRect(), x0 = r.left + r.width / 2, v = ct.closest(".panel-scroll").getBoundingClientRect(), y0 = Math.max(v.top + 85, Math.min(r.top + r.height / 2, v.bottom - 85));          // (not at an edge: there the list scrolls on purpose)
    const P = (t, el, px, py) => el.dispatchEvent(new PointerEvent(t, {bubbles: true, cancelable: true, pointerType: "mouse", button: 0, clientX: px, clientY: py}));
    P("pointerdown", ct, x0, y0);
    for (let i = 1; i <= 10; i++){ P("pointermove", document.body, x0 + (x - x0) * i / 10, y0 + (y - y0) * i / 10); await wait(16); }
    await wait(60); P("pointerup", document.body, x, y);
  }
  const mid = z => { const r = scOf(z).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * .55]; };

  for (const v of ["both", "pool", "deck"]){
    UI.view = v; applyView(); applyZoom(); await reset();
    for (const p of Object.keys(at)) for (const z of ZONES.filter(k => !zoneHidden(k))){
      await scrollTo(at[p]); const u = await pick(z, 1, free); if (!u) continue;
      await hold(`${v}, ${p}: double-tap moves a card out of the ${z === "deck" ? "deck" : "pool"}`, [u], () => doubleTap(u));
    }
    const z = v === "pool" ? "options" : "deck";
    await reset(); await scrollTo(.5);
    { const u = await pick(z, 0, free); await hold(`${v}: the topmost card moves`, [u], () => moveOther(u)); }
    { const u = await pick(z, 1, free); await hold(`${v}: a card is removed`, [u], () => removeCard(u, false)); }
    if (z === "deck") for (const p of ["top", "middle"]){
      await scrollTo(at[p] || .35);
      { const u = await pick(z, 2, free); if (u) await hold(`${v}, ${p}: lock`, [u], () => toggleLock(u)); }
      { const u = await pick(z, 1, c => c.locked); if (u) await hold(`${v}, ${p}: unlock`, [u], () => toggleLock(u)); }
    }
    await scrollTo(1);
    { const c = cur().cards.find(k => k.zone === z && canMulti(k.card)) || cur().cards.find(k => k.zone === z); await hold(`${v}: another quantity`, [], () => changeQty(c.uid, 1), 600); }
    await scrollTo(.6);
    { const u = await pick(z, 1, free); await hold(`${v}: moved from the card view`, [u], async () => { openDetail({kind: "item", uid: u}, tileOf(u).querySelector(".ct")); await wait(700); requestClose(() => moveOther(u), {anim: false}); await wait(20); }); }
    // several double-taps in a row, faster than the flights take
    await reset(); await scrollTo(.4);
    { const us = seen(z).map(k => k.u).filter(u => free(findCard(u))).slice(1, 5); await hold(`${v}: ${us.length} quick double-taps in a row`, us, async () => { for (const u of us){ await doubleTap(u, 60); await wait(60); } });
      check(`${v}: all of them moved`, us.every(u => findCard(u).zone !== z), us.map(u => findCard(u).zone)); }
    { const u = await pick(z, 1, free); await hold(`${v}: there and back again in flight`, [u], async () => { moveOther(u); await wait(150); moveOther(u); }); }
    // the redraws that come by themselves (prices, EDHREC, another device)
    await scrollTo(.7); await hold(`${v}: a plain redraw`, [], () => render(), 600);
    await reset(); await scrollTo(.5);
    await hold(`${v}: Move all`, [], () => { moveAll(z === "deck" ? "options" : "deck"); $('#confirmModal [data-c="yes"]').click(); });
  }

  UI.view = "both"; applyView(); applyZoom();
  // the other side sorted: the card may land anywhere in its section; and with its section folded
  for (const p of Object.keys(at)){
    await reset(); UI.sorts = {options: "name", deck: "name"}; renderBoard(); await scrollTo(at[p]);
    for (const z of ZONES){ const u = await pick(z, 1, free); if (u) await hold(`sorted, ${p}: out of the ${z === "deck" ? "deck" : "pool"}`, [u], () => moveOther(u)); }
  }
  await reset(); await scrollTo(.5);
  { const u = await pick("options", 0), t = findCard(u).bucket; setFolded("deck:" + t, true); await wait(100); await hold("to a folded section", [u], () => moveOther(u)); }
  // drag and drop to the other side, its section above, in or below the view, in "Your order" and sorted
  for (const sort of ["manual", "name"]) for (const [zf, zt] of [["options", "deck"], ["deck", "options"]]) for (const p of ["top", "middle", "end"]){
    await reset(); UI.sorts = {options: "manual", deck: "manual", [zt]: sort}; renderBoard(); await scrollTo(1 - at[p]); const far = scOf(zt);
    for (let i = 0; i < 5; i++){ far.scrollTop = Math.round((far.scrollHeight - far.clientHeight) * at[p]); await frame(); } await wait(80);
    const u = await pick(zf, 1, free); if (!u) continue; await wait(200); const [x, y] = mid(zt);
    const grid = far.querySelector(`.box[data-type="${findCard(u).bucket}"]`).getBoundingClientRect(), view = far.getBoundingClientRect(), inView = grid.bottom > view.top + 60 && grid.top < view.bottom;
    // a card dropped in view in "Your order" opens its gap where you point: only the side it came from is checked then
    if (inView && sort === "manual"){ let top; await hold(`drag to the ${zt === "deck" ? "deck" : "pool"} (${p}), dropped in view`, [u, ...seen(zt).map(k => k.u)], async () => { top = far.scrollTop; await dragTo(u, x, y); }); check(`… and lands there without scrolling`, Math.abs(far.scrollTop - top) < 1.1 && findCard(u).zone === zt, [top, far.scrollTop, findCard(u).zone]); }
    else { await hold(`drag to the ${zt === "deck" ? "deck" : "pool"} (${p}, ${sort})`, [u], () => dragTo(u, x, y)); if (findCard(u).zone !== zt) check("… dropped", false, findCard(u).zone); }
  }
  await reset();
  UI.view = keep.view; applyView(); applyZoom();
  window.NS = {hold, seen, pick, free, scrollTo, tileOf, reset, out};
  return out.join("\n");
})()
