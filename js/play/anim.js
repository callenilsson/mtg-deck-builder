"use strict";
/* Play: the big animations. Cards lift off the board, tumble together in 3D into one pile, get shuffled and become the library;
   leaving puts every card back in its place. Only transforms and opacity, one animation per card.
   So phones keep up (the owner's wish: super smooth), the cards come in a stream: each is made just before it takes off (plStream), and is gone as soon as it has landed on the pile. Only cards you see on the board turn over in 3D;
   the others (not in view) come as small bundles of backs, a flat picture each (plBundle). Never make the whole deck at once again: a slow phone stood still for half a second. */
let PLFX = null;          // the animation on screen: {anims, layer}; a tap finishes it at once
const PL_BACK = '<div class="pf-b"></div>';
let plVW = 0, plVH = 0;          // the screen, measured once per flight (asking for every card would lay the page out again each time)
/* on: "on" = on the table, under its buttons and piles (never over the menus: the owner's wish); "on below" = also under the strip they stand on, so cards come out from under it. Else over everything. */
function plLayer(on = ""){ plVW = innerWidth; plVH = innerHeight; const l = document.createElement("div"); l.className = "pl-fly " + on; (on ? $("#plStage") : document.body).appendChild(l); return l; }
/* While you still (or already) see the board, flying cards also stay under its headings, its bar at the bottom and its rail. */
function plUnderBoard(layer, on){
  const b = $("#board").getBoundingClientRect(), h = panelOf("deck").querySelector(".panel-head"), r = h && h.getBoundingClientRect(), top = r && r.width ? r.bottom : b.top, in_ = {clipPath: `inset(${Math.max(0, top).toFixed(1)}px 0 ${Math.max(0, innerHeight - b.bottom).toFixed(1)}px ${Math.max(0, b.left).toFixed(1)}px)`}, out = {clipPath: "inset(0 0 0 0)"};
  return layer.animate(on ? [in_, {...in_, offset: .7}, out] : [out, {...out, offset: .45}, in_], {duration: on ? 250 : 270, fill: on ? "none" : "forwards"});
}
/* One flying card with a front and a back. front: an element or a picture address. */
function plFlier(layer, w, front){
  const el = document.createElement("div"), f = document.createElement("div"); el.className = "pf"; f.className = "pf-f";
  Object.assign(el.style, {width: w + "px", height: w * 88 / 63 + "px", left: -w / 2 + "px", top: -w * 44 / 63 + "px"});
  if (front instanceof Element) f.appendChild(front); else if (front) f.innerHTML = `<img src="${esc(front)}" alt="" decoding="sync">`; else f.className = "pf-f pf-b";
  el.appendChild(f); el.insertAdjacentHTML("beforeend", PL_BACK); layer.appendChild(el); return el;
}
/* A few cards lying a little askew on each other, seen from behind: one flat picture for the phone, however many they are. */
function plBundle(layer, w, n = 1){
  const el = document.createElement("div"); el.className = "pf one"; el._n = n; Object.assign(el.style, {width: w + "px", height: w * 88 / 63 + "px", left: -w / 2 + "px", top: -w * 44 / 63 + "px"});
  for (let i = n - 1; i >= 0; i--){ const b = document.createElement("i"); if (i) b.style.transform = `translate(${plRnd(-9, 9).toFixed(1)}%,${plRnd(-7, 7).toFixed(1)}%) rotate(${plRnd(-9, 9).toFixed(1)}deg)`; el.appendChild(b); }
  layer.appendChild(el); return el;
}
/* Starts things one after the other: jobs = [{t: when (ms), run(ms until then)}] in order. Each is prepared a moment before its time, at most a few per picture on the screen.
   A phone that can't keep up gets a longer stream instead of jerks: what is late moves everything after it. Returns stop(). */
function plStream(jobs){
  let i = 0, late = 0, raf = 0; const t0 = performance.now(), tick = () => {
    const now = performance.now() - t0; for (let k = 0; i < jobs.length && k < 3 && jobs[i].t + late - 70 <= now; k++){ const j = jobs[i++]; let ms = j.t + late - now; if (ms < 0){ late -= ms; ms = 0; } j.run(ms); }
    if (i < jobs.length) raf = requestAnimationFrame(tick);
  }; tick(); return () => { i = jobs.length; cancelAnimationFrame(raf); };
}
const plT = p => `translate3d(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px,${(p.z || 0).toFixed(1)}px) rotateX(${(p.rx || 0).toFixed(1)}deg) rotateY(${(p.ry || 0).toFixed(1)}deg) rotateZ(${(p.rz || 0).toFixed(1)}deg) scale(${(p.s == null ? 1 : p.s).toFixed(4)})`;
/* The flight from a to b along one bow, sampled finely: up towards you, turning over on the way. */
function plArc(a, b, t0, ms, spin, high, w = 80){
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, bow = Math.min(130, len * .3) * plRnd(.3, 1.1) * spin.side, out = [], N = 14, sa = a.s == null ? 1 : a.s, sb = b.s == null ? 1 : b.s;
  high *= Math.min(1, plVW / 1300);          // (lower on small screens: close to the eye a card would grow past the edge)
  // how far a card sticks out of the screen on its way, at the most; the bow that keeps it in view wins
  const past = q => { let far = 0; for (const u of [.2, .35, .5, .65, .8, .92]){ const e = FLY_EASE(u), h = Math.sin(Math.PI * u), k = 1200 / (1200 - h * high), S = w * (sa + (sb - sa) * e) * k, W = plVW / 2, H = plVH / 2, x = (a.x + dx * e - dy / len * q * h - W) * k, y = (a.y + dy * e + dx / len * q * h - h * 14 - H) * k; far = Math.max(far, Math.abs(x) + S * .52 - W, Math.abs(y) + S * .74 - H); } return far; };
  const bend = [bow, -bow, bow * .4, -bow * .4, 0].map(q => [q, past(q)]).reduce((m, q) => q[1] < m[1] - 6 ? q : m)[0], nx = -dy / len * bend, ny = dx / len * bend;
  for (let i = 0; i <= N; i++){
    const u = i / N, e = FLY_EASE(u), h = Math.sin(Math.PI * u), m = (p, q) => (p || 0) + ((q || 0) - (p || 0)) * e;
    out.push([t0 + ms * u, {x: a.x + dx * e + nx * h, y: a.y + dy * e + ny * h - h * 14, z: m(a.z, b.z) + h * high, rx: m(a.rx, b.rx) + h * spin.rx, ry: m(a.ry, b.ry), rz: m(a.rz, b.rz) + h * spin.rz, s: m(a.s, b.s)}]);
  }
  return out;
}
/* Turns [ms, pose, easing] steps into one animation. Fading happens on the two faces: fading the card itself would flatten its 3D. */
function plRun(el, steps, total, delay = 0){
  const at = t => Math.max(0, Math.min(1, t / total)), o = {duration: total, delay, fill: "both"};
  if (steps.some(s => s[1].o != null && s[1].o !== 1)) for (const f of el.classList.contains("one") ? [el] : el.children) f.animate(steps.map(([t, p]) => ({offset: at(t), opacity: p.o == null ? 1 : p.o})), o);
  return el.animate(steps.map(([t, p, ez]) => ({offset: at(t), transform: plT(p), easing: ez || "linear"})), o);
}
const plRnd = (a, b) => a + Math.random() * (b - a);
/* Gathers cards into a pile, shuffles it with a riffle and slides it to the library.
   src: [{x, y, w, rz, ry (180 = face down), s, front, o}] in screen px; n = a bundle of so many backs that isn't in view yet. at: where the pile forms. f: speed. span: how long the cards keep coming. */
function plGather(src, {at, lib, pileW, f = 1, tumble = 1, also = [], span = 190 * f, board}){
  if (REDUCED.matches || (!src.length && !also.length)) return Promise.resolve();
  const layer = plLayer(board ? "on below" : "on"), far = Math.max(1, ...src.map(s => Math.hypot(s.x - at.x, s.y - at.y))), FLY = 480 * f, EZ = "cubic-bezier(.45,0,.25,1)", anims = [...also], up = 14; if (board) plUnderBoard(layer, true);
  // what lies in view goes first, the near ones a little before the far ones; the bundles fill the stream from early on to its end
  const seen = src.filter(s => !s.n).map(s => ({...s, d: (Math.random() * .6 + .4 * (1 - Math.hypot(s.x - at.x, s.y - at.y) / far)) * span * (src.some(q => q.n) ? .6 : 1)})), rest = src.filter(s => s.n).map((s, i, l) => ({...s, d: span * (.1 + .9 * i / l.length)}));
  const list = [...seen, ...rest].sort((a, b) => a.d - b.d), n = list.length, messy = []; let landed = 0, stop = () => {}, over = false, finish; const done = new Promise(res => { finish = res; });
  // the pile itself: a few flat cards, more of them the more have landed; they are also the ones that get shuffled
  const P = Math.min(12, Math.max(6, n)), pile = Array.from({length: n ? P : 0}, () => plBundle(layer, pileW)), home = i => ({x: at.x, y: at.y - i * .5, z: i * .35}); pile.forEach((el, i) => { el._pile = true; el.style.transform = plT(home(i)); el.style.visibility = "hidden"; });
  const fly = (s, ms, el) => {
    const sc = pileW / s.w, turns = tumble && Math.random() < .5 ? -1 : 1, a = {x: s.x, y: s.y, rz: s.rz || 0, ry: s.ry || 0, s: s.s || 1, o: s.o};
    // it always ends face down: half a turn, or a whole one more if it was face down already; a bundle only leans
    const b = {x: at.x + plRnd(-9, 9), y: at.y - P * .5 + plRnd(-8, 8), z: up, s: sc, rz: plRnd(-15, 15), ry: s.n ? 0 : s.ry ? 180 + 360 * tumble * turns : (tumble && Math.random() < .3 ? 540 : 180) * turns, rx: !s.n && tumble && Math.random() < .22 ? 360 * (Math.random() < .5 ? -1 : 1) : 0};
    const steps = plArc(a, b, 0, FLY, {side: Math.random() < .5 ? -1 : 1, rx: plRnd(-35, 35), rz: plRnd(-22, 22) * (s.n ? 1.8 : 1)}, 60 + Math.random() * 120 * tumble, s.w); steps[0][1] = a;
    if (!el) el = plBundle(layer, s.w, s.n); const an = plRun(el, steps, FLY, ms); anims.push(an); an.finished.then(() => land(el), () => {});
  };
  const land = el => {
    if (over) return; landed++; messy.push(el); while (messy.length > 5) messy.shift().remove(); pile.forEach((p, i) => { if (i < Math.ceil(landed / n * P) - 1) p.style.visibility = ""; }); if (landed === n) riffle();
  };
  /* All there: made straight, split in two, one card from each side in turn, and off to the library. */
  const riffle = () => {
    const half = Math.ceil(P / 2), t1 = 90 * f, tSplit = t1 + 80 * f, tNeat = tSplit + 250 * f, total = tNeat + 170 * f, k = lib.w / pileW; layer.classList.remove("below"); messy.forEach(el => el.remove());
    const top = pile.map((el, i) => {
      el.style.visibility = ""; const h = home(i), N = o => ({...h, ...o}), side = i < half ? -1 : 1, q = i < half ? i / half : (i - half) / Math.max(1, P - half), lean = side * 9;
      return plRun(el, [[0, N({rz: i === P - 1 ? 0 : plRnd(-6, 6)}), EZ], [t1, N({}), EZ], [tSplit, N({x: at.x + side * pileW * .58, y: h.y - 5, rz: lean, z: h.z + 30}), EZ], [tSplit + (30 + q * 110) * f, N({x: at.x + side * pileW * .56, y: h.y - 7, rz: lean, z: h.z + 34}), "cubic-bezier(.4,0,.3,1)"],
        [tSplit + (90 + q * 110) * f, N({x: at.x + side * pileW * .05, y: h.y - 2, rz: lean * .12, z: h.z + 6}), "ease-out"], [tNeat, N({}), "cubic-bezier(.5,0,.2,1)"], [total, N({x: lib.x, y: lib.y, z: 0, s: k})]], total);
    });
    anims.push(...top); Promise.all(top.map(a => a.finished.catch(() => {}))).then(finish);
  };
  const ready = new Map(); for (const s of list) if (!s.n) ready.set(s, plFlier(layer, s.w, s.front)); for (const [s, el] of ready) el.style.transform = plT({x: s.x, y: s.y, rz: s.rz || 0, ry: s.ry || 0, s: s.s || 1});
  const fx = PLFX = {anims, layer, skip(){ if (over) return; over = true; stop(); anims.forEach(a => { try { a.finish(); } catch {} }); finish(); }};
  if (n) stop = plStream(list.map(s => ({t: s.d, run: ms => fly(s, ms, ready.get(s))}))); else finish();
  return Promise.all([done, ...also.map(a => a.finished.catch(() => {}))]).then(() => { over = true; if (PLFX === fx) PLFX = null; layer.remove(); });
}
/* ---------------- The board's side ---------------- */
const plSpots = uids => [...uids].map(u => `#board .panel[data-zone="deck"] .cw[data-uid="${u}"] .ct`).join(",");
/* While cards fly from or to them, exactly their places on the board are empty. Everything else on the board stays and fades with it. */
let plSpotsOff = [];
function plClearSpots(list){ plSpotsOff.forEach(x => hideSpot(x, false)); plSpotsOff = list.filter(Boolean); plSpotsOff.forEach(x => hideSpot(x)); }
/* The table itself: its ground, and what lies around it (the bar, life and dice, the piles). Coming in they follow the ground, going out they leave first, so you never see the buttons of two screens through each other. */
function plShell(on){
  const root = $("#play"), out = [], add = (el, from, delay, ms) => { if (!el || el.hidden) return; const k = [{opacity: 0, ...(from ? {transform: from} : {})}, {opacity: 1, ...(from ? {transform: "none"} : {})}]; out.push(el.animate(on ? k : k.reverse(), {duration: ms, delay, easing: on ? EASE : "ease-out", fill: on ? "backwards" : "forwards"})); };
  for (const s of [".pl-ground", ".pl-line", ".pl-floor", ".pl-side", ".pl-handzone", ".pl-dim", ".pl-divide"]){ const el = root.querySelector(s); if (el) out.push(el.animate(on ? [{opacity: 0}, {opacity: 1}] : [{opacity: getComputedStyle(el).opacity}, {opacity: 0}], {duration: on ? 280 : 300, delay: on ? 0 : 60, easing: "ease-in-out", fill: on ? "backwards" : "forwards"})); }
  add($("#plBar"), "translateY(-100%)", on ? 170 : 0, on ? 320 : 170); add($("#plGame"), "translateY(28px)", on ? 200 : 0, on ? 340 : 150);
  PL_PILES.forEach((z, i) => add($(`#plStage [data-pz="${z}"]`), "translateY(28px)", on ? 230 + i * 24 : 0, on ? 340 : 150));
  if (!on) for (const el of [...PLE.values(), ...PLD.values(), $("#plHandBtn"), $("#plFitBtn"), $("#plKeep")]) if (el && el._part) out.push(el.animate([{opacity: 1}, {opacity: 1, offset: .9}, {opacity: 0}], {duration: 110, fill: "forwards"})); else if (el && el.style.visibility !== "hidden") add(el, "", 0, 170);
  else for (const id of PL.z.cz) add(PLE.get(id), "", 260, 300);
  return out;
}
/* The deck's cards on the board, the ones you see first. out: not in view at all, then its place is
   moved to just beyond the edge of the screen it lies behind. */
function plBoardTiles(){
  const panel = panelOf("deck"), sc = panel && panel.querySelector(".panel-scroll"); if (!sc || !sc.clientHeight || $("#board").hidden) return [];
  const s = sc.getBoundingClientRect(), top = panel.querySelector(".panel-head").getBoundingClientRect().bottom, see = [], far = [];
  for (const cw of sc.querySelectorAll(".cw[data-uid]")){
    // (only the card itself where it can be seen: measuring inside the others makes the browser lay them all out, a third of a second on a slow computer)
    const o = cw.getBoundingClientRect(); if (!o.width) continue; const ct = cw.querySelector(".ct"), near = o.top < s.bottom && o.bottom > top, q = near ? ct.getBoundingClientRect() : {left: o.left, top: o.top, width: o.width, height: o.width * 88 / 63, bottom: o.top + o.width * 88 / 63};
    const h = q.height, t = {uid: cw.dataset.uid, ct, x: q.left + q.width / 2, y: q.top + h / 2, w: q.width};
    const up = Math.max(0, (top - q.top) / h), down = Math.max(0, (q.bottom - s.bottom) / h); if (up + down < .97){ see.push(t); continue; }
    t.out = true; t.y = down > up ? innerHeight + h * .65 + Math.min(260, Math.max(0, q.top - innerHeight)) : -h * .65 - Math.min(260, Math.max(0, -q.bottom)); far.push(t);
  }
  return [...plMix(see), ...plMix(far)];
}
const plShown = ct => { const im = ct.querySelector("img"); return !!im && im.complete && im.naturalWidth > 0; };
/* A copy of a card tile exactly as it looks on the board (frame, lock, count and all). */
function plTileCopy(ct){
  const cw = ct.closest(".cw"), shell = document.createElement("div"); shell.className = cw.className.replace(/\b(landing|dragging|lifted)\b/g, "");
  const c = ct.cloneNode(true); c.querySelectorAll("img").forEach(im => { im.loading = "eager"; im.decoding = "sync"; }); shell.appendChild(c); return shell;
}
/* Where the deck is when its cards can't be seen: the button that shows it, else the bottom edge. */
function plDeckDoor(){
  const p = panelOf("deck").getBoundingClientRect(), b = !p.width && (sideBtn("deck") || $("#dockPanel") || $("#railOpen")), r = b && b.getBoundingClientRect();
  return r && r.width ? {x: () => r.left + r.width / 2, y: r.top + r.height / 2, s: .12} : {x: () => p.width ? plRnd(p.left + p.width * .15, p.right - p.width * .15) : innerWidth / 2, y: innerHeight + 90, s: 1};
}
const plCmdSpot = kind => [$(`#cmds [data-cmd="${kind}"]`), ...(kind === "commander" ? [$("#rail .r-thumb"), $("#dockPanel img")] : [])].find(e => { if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 4 && r.bottom > 0 && r.top < innerHeight; });
/* At most so many cards fly: a whole deck. */
const plCap = () => 110;
/* Cards that aren't in view travel in bundles: so many bundles at most, whatever the deck. */
const PL_BUNDLES = 20, plBundles = (list, most = PL_BUNDLES) => { const k = Math.max(1, Math.ceil(list.length / most)), out = []; for (let i = 0; i < list.length; i += k) out.push({...list[i], n: Math.min(k, list.length - i)}); return out; };
/* Opening: the cards fly from the board; resolves when the library lies in its place. tiles: where they lie (measured before anything changed: that is quick). */
function plOpenFlight(tiles = plBoardTiles()){
  // every card flies (the owner's wish), also what is half under a heading or not in view: that comes in from beyond the edge
  const cap = plCap(), lib = {x: PG.ox + PG.pile.lib.x, y: PG.oy + PG.pile.lib.y, w: PG.pw + 3};
  const src = tiles.slice(0, cap), here = src.filter(t => !t.out).map(t => ({...t, front: plTileCopy(t.ct)})), away = src.filter(t => t.out), seen = new Set(tiles.map(t => t.uid)), door = plDeckDoor(), w = tiles[0] ? tiles[0].w : Math.min(tilePx(), 150);
  // cards of folded types, or of a deck that is hidden
  const more = [...PL.cards.values()].filter(k => k.uid && !k.cmd && !seen.has(k.uid)).slice(0, cap - src.length); for (const _ of more) away.push({x: door.x(), y: door.y, w, s: door.s, o: door.s < 1 ? 0 : 1, rz: plRnd(-10, 10)});
  const at = {x: PG.ox + PG.W / 2, y: PG.oy + PG.bf.y + PG.bf.h * .52}, pileW = Math.min(Math.max(PG.bw * 1.35, PG.hw), PG.bf.h * .5), shell = plShell(true), fliers = [...here, ...plBundles(plMix(away))];
  const cmd = plCmdFlight(), done = plGather(fliers, {at, lib, pileW, f: .6, also: shell, board: true, span: Math.max(180, Math.min(380, fliers.length * 14))});
  plClearSpots([plSpots(here.map(t => t.uid)), ...cmd]);
  return done;
}
/* The commander takes its own way to the command zone, turning once around. Returns the places it left. */
function plCmdFlight(){
  const left = [];
  for (const id of PL.z.cz){
    const k = plC(id), from = plCmdSpot(k.uid), el = PLE.get(id); if (!from || !el) continue;
    const r = from.getBoundingClientRect(), w = Math.min(r.width, 260), layer = plLayer("on"), f = plFlier(layer, w, plImg(k)), to = el._t, slot = from.matches("#cmds [data-cmd]"), ms = 500;
    const a = {x: r.left + r.width / 2, y: r.top + r.height / 2, s: r.width / w}, b = {x: PG.ox + to.x, y: PG.oy + to.y, ry: 360, s: PG.pw / w}, steps = plArc(a, b, 0, ms, {side: 1, rx: 10, rz: -7}, 110, w);
    if (slot) left.push(`#cmds [data-cmd="${k.uid}"]`); else steps.forEach((s, i) => { s[1].o = Math.min(1, i / 3); });          // (from its small picture in the bar: it appears out of it)
    el.style.visibility = "hidden"; const an = plRun(f, steps, ms);
    layer._a = an; an.onfinish = an.oncancel = () => { layer.remove(); el.style.visibility = ""; };
    PL.cmdA = PL.cmdA || []; PL.cmdA.push(an);
  }
  return left;
}
/* Where a card really is at this moment, also halfway through a movement. */
function plSeen(el){ const m = new DOMMatrix(getComputedStyle(el).transform), n = new DOMMatrix(getComputedStyle(el._in).transform); return {x: PG.ox + m.e + PG.W0 / 2, y: PG.oy + m.f + PG.H0 / 2, w: Math.hypot(n.a, n.b) * PG.W0, rz: Math.atan2(n.b, n.a) * 180 / Math.PI, down: !!el._down, z: el.style.zIndex | 0}; }
/* Leaving: every card flies from the table, hand or library back to its own place on the board. */
function plReturnFlight(){
  const tiles = plBoardTiles(), cap = plCap(), byUid = new Map(), layer = plLayer("on"), anims = [], libAt = PG.pile.lib, f = PG.bf;
  const pose = k => { const el = PLE.get(k.id); if (!el || !el._t) return null; const p = plSeen(el), h = p.w * 44 / 63, y = p.y - PG.oy;
    p.el = el; p.part = !p.down && plZoneOf(k.id) === "bf" && (y - h < f.y - 4 || y + h > f.y + f.h + 4); p.tap = k.tap && plZoneOf(k.id) === "bf"; return p; };          // part: partly under the bar or the hand (its copy then comes in softly, as it would lie over them)
  for (const k of PL.cards.values()) if (k.uid && !k.tok && !k.p){ if (!byUid.has(k.uid)) byUid.set(k.uid, []); byUid.get(k.uid).push({k, p: pose(k)}); }
  const FLY = 360, spread = 90, total = FLY + spread, list = tiles.slice(0, cap), used = new Set(), empty = [], go = [];
  const add = (w, k, tile, p, b, d, out) => go.push({w, k, tile, p, b, d, out, z: p.z || 0});
  for (const t of list){
    const opts = byUid.get(t.uid); if (!opts) continue;                    // added to the deck meanwhile: it lies there already
    const o = opts.find(x => x.p) || opts[0], p = o.p || {x: PG.ox + libAt.x, y: PG.oy + libAt.y, w: PG.pw, rz: 0, down: true, lib: true}; used.add(o.k.id); if (!t.out) empty.push(t.uid);
    add(t.w, o.k, t, p, {x: t.x, y: t.y, ry: p.down ? (Math.random() < .5 ? 360 : 0) : (Math.random() < .25 ? 360 : 0), s: 1}, Math.random() * spread);
  }
  // cards of folded types (or of a hidden deck), and more of the same card: they leave towards their place, those on the table and in your hand first
  const door = plDeckDoor(), rest = [...PL.cards.values()].filter(k => k.uid && !k.tok && !k.p && !k.cmd && !used.has(k.id)).map(k => ({k, p: pose(k)})).sort((a, b) => !a.p - !b.p), here = new Set(tiles.map(t => t.uid));
  for (const {k, p: q} of rest){
    if (go.length >= cap) break; if (!q && here.has(k.uid)) continue; const p = q || {x: PG.ox + libAt.x, y: PG.oy + libAt.y, w: PG.pw, rz: 0, down: true, lib: true};
    add(p.w, k, null, p, {x: door.x(), y: door.y, ry: p.down ? 180 : 0, s: Math.min(door.s < 1 ? 34 : tilePx() * .9, p.w) / p.w}, Math.random() * spread, .7);
  }
  const slots = [];
  for (const k of [...PL.cards.values()].filter(k => k.cmd && !k.p)){
    const to = plCmdSpot(k.uid), p = pose(k) || {x: PG.ox + libAt.x, y: PG.oy + libAt.y, w: PG.pw, rz: 0, lib: true}; if (!to) continue;
    const r = to.getBoundingClientRect(), w = Math.min(r.width, 260), slot = to.matches("[data-cmd]") && to.closest("#cmds"); if (slot) slots.push(`#cmds [data-cmd="${k.uid}"]`);
    add(w, k, null, p, {x: r.left + r.width / 2, y: r.top + r.height / 2, ry: 360, s: r.width / w}, 30, slot ? 0 : .7);
  }
  // in the order they lie on the table, so nothing changes places when they lift off. What comes out of the library is made just before its turn; what goes where you can't see it leaves in bundles
  const show = ({w, k, tile, p, b, d, out}, wait = 0) => {
    const pic = plImg(k), up = !p.down && tile && pic, el = plFlier(layer, w, tile && !up ? tile.out && !plShown(tile.ct) ? null : plTileCopy(tile.ct) : pic), a = {x: p.x, y: p.y, rz: p.rz, ry: p.down ? 180 : 0, s: p.w / w}, steps = [[0, a]]; if (d > 1) steps.push([d, {...a}]);
    if (up){ const c = plTileCopy(tile.ct); el.firstChild.appendChild(c); anims.push(c.animate([{opacity: 0}, {opacity: 0, offset: .3}, {opacity: 1, offset: .75}, {opacity: 1}], {duration: total, fill: "both"})); }          // the plain card, on the way it gets the look it has on the board (its frame, lock and count)
    if (p.tap && !p.down){ const c = document.createElement("i"); c.className = "pf-dim"; el.firstChild.appendChild(c); anims.push(c.animate([{opacity: .36}, {opacity: 0}], {duration: 200, fill: "both"})); }
    if (p.lib) el.classList.add("flat");
    plArc(a, b, d, FLY, {side: Math.random() < .5 ? -1 : 1, rx: plRnd(-24, 24), rz: plRnd(-16, 16)}, 60 + Math.random() * 90, w).forEach(([t, q], j) => { if (!j) return; const u = (t - d) / FLY; q.o = out ? Math.max(0, Math.min(1, (out + .2 - u) / .2)) : 1; steps.push([t, q]); });
    steps.push([total, {...b, o: out ? 0 : 1}]); anims.push(plRun(el, steps, total)); if (p.el && !p.part) p.el.style.visibility = "hidden";
    else if (p.part){ p.el._part = true; const c = el.firstChild.firstChild; if (c) anims.push(c.animate([{opacity: 0}, {opacity: 1}], {duration: 90, fill: "both"})); }          // (the one on the table goes when its copy is there)
  };
  const fromLib = go.filter(g => g.p.lib), away = plMix(fromLib.filter(g => g.out || g.tile && g.tile.out)), home = plMix(fromLib.filter(g => !away.includes(g))), bundles = plBundles(away, 14), span = Math.max(100, Math.min(210, (home.length + bundles.length) * 9)), jobs = [];
  if (fromLib.length){ const pile = plBundle(layer, PG.pw); pile.style.transform = plT({x: PG.ox + libAt.x, y: PG.oy + libAt.y}); jobs.push({t: span, run: ms => { anims.push(pile.animate([{opacity: 1}, {opacity: 0}], {duration: 110, delay: ms, fill: "forwards"})); }}); }          // (the library stays until its last card has left)
  go.filter(g => !g.p.lib).sort((x, y) => x.z - y.z).forEach(g => show(g));
  home.forEach((g, i) => jobs.push({t: span * i / home.length, run: ms => show({...g, d: ms})}));
  bundles.forEach((g, i) => jobs.push({t: span * (i + .5) / bundles.length, run: ms => { const el = plBundle(layer, PG.pw, g.n), a = {x: g.p.x, y: g.p.y, s: 1}, b = {x: g.b.x, y: g.b.y, rz: plRnd(-25, 25), s: g.out ? Math.min(1.2, g.b.s * g.w / PG.pw) : g.w / PG.pw}, st = plArc(a, b, 0, FLY, {side: Math.random() < .5 ? -1 : 1, rx: plRnd(-24, 24), rz: plRnd(-20, 20)}, 60 + Math.random() * 90, PG.pw); if (g.out) st.forEach(([t, q]) => { q.o = Math.max(0, Math.min(1, (g.out + .2 - t / FLY) / .2)); }); const an = plRun(el, st, FLY, ms); anims.push(an); an.finished.then(() => el.remove(), () => {}); }}));
  plClearSpots([plSpots(empty), ...slots]);
  const shell = plShell(false); anims.push(...shell, plUnderBoard(layer, false)); let left = jobs.length, all; const made = new Promise(res => { all = res; }); if (!left) all();
  const stop = plStream(jobs.sort((a, b) => a.t - b.t).map(j => ({t: j.t, run: ms => { j.run(ms); if (!--left) all(); }}))), fx = PLFX = {anims, layer, skip(){ stop(); all(); anims.forEach(a => { try { a.finish(); } catch {} }); }};
  return made.then(() => Promise.all(anims.map(a => a.finished.catch(() => {})))).then(() => { if (PLFX === fx) PLFX = null; return {layer, shell}; });
}
/* Single cards on their way between the library and a window (Scry, Search), over everything. Nothing waits for it and nothing is changed by it: the game is already as it will be.
   list: [{k, from, to: {x, y, w, rz} on the screen, a, b: face up at the start / at the end?, under: slides in under the library, fade: 1 = gone at the end, -1 = comes out of nothing, land()}] */
const plLibAt = () => ({x: PG.ox + PG.pile.lib.x, y: PG.oy + PG.pile.lib.y, w: PG.pw});
function plFlyCards(list, {ms = 320, span = 0} = {}){
  if (!list.length) return []; if (REDUCED.matches){ list.forEach(c => c.land?.()); return []; }
  const layer = plLayer(), n = list.length; let left = n, hit = list.some(c => !c.b); const all = list.map((c, i) => ({c, t: n > 1 ? span * i / (n - 1) : 0}));
  const go = ({c}, wait) => {
    if (c.off){ if (!--left) layer.remove(); return; }
    const w = Math.max(c.from.w, c.to.w), H = c.to.w * 88 / 63, src = plImg(c.k), front = src || (() => { const q = document.createElement("div"); q.className = "pb"; q.style.cssText = "width:100%;height:100%"; q.innerHTML = `<span class="pb-n">${esc(plName(c.k))}</span>`; return q; })(), el = c.el = plFlier(layer, w, front);
    const a = {x: c.from.x, y: c.from.y, rz: c.from.rz || 0, ry: c.a ? 0 : 180, s: c.from.w / w}, b = {x: c.to.x, y: c.to.y - (c.under ? H * 1.02 : 0), rz: c.to.rz || 0, ry: c.b ? 0 : 180, s: c.to.w / w}, steps = plArc(a, b, 0, ms, {side: Math.random() < .5 ? -1 : 1, rx: plRnd(-10, 10), rz: plRnd(-5, 5)}, 60, w), total = ms + (c.under ? 170 : 0);
    if (c.fade) steps.forEach(([t, p]) => { const u = t / ms; p.o = c.fade > 0 ? Math.min(1, (1 - u) / .3) : Math.min(1, u / .2); });
    if (c.under){ steps.push([total, {...b, y: c.to.y}]); for (const f of el.children) f.animate([{clipPath: "inset(-20% -20% 0 -20%)"}, {clipPath: "inset(-20% -20% 0 -20%)", offset: ms / total}, {clipPath: "inset(-20% -20% 100% -20%)"}], {duration: total, delay: wait, fill: "both"}); }          // (what is under the pile already can't be seen)
    const an = plRun(el, steps, total, wait), end = () => { if (c.done) return; c.done = true; el.remove(); if (!c.off) c.land?.(); if (!--left) layer.remove(); if (hit && !c.b && !c.fade && PL && !PL.closing){ const p = $('#plStage [data-pz="lib"] .pl-slot'); p.getAnimations().forEach(x => x.cancel()); p.animate([{transform: c.under ? "translateY(-2px)" : "scale(.95)"}, {transform: "none"}], {duration: 170, easing: "ease-out"}); } };
    an.onfinish = an.oncancel = end; c.stop = () => { c.off = true; an.cancel(); };
  };
  const now = all.filter(j => j.c.a), later = all.filter(j => !j.c.a); now.forEach(j => go(j, j.t)); if (later.length) plStream(later.map(j => ({t: j.t, run: d => go(j, d)})));          // (face up at the start: you see it, so it is there at once)
  return list;
}
/* A quick riffle right on the library. */
function plRiffleLib(){
  if (REDUCED.matches || !PG || PLFX || !PL.z.lib.length) return Promise.resolve();
  const lib = {x: PG.ox + PG.pile.lib.x, y: PG.oy + PG.pile.lib.y}, layer = plLayer(), n = Math.min(14, PL.z.lib.length), total = 420;
  const anims = Array.from({length: n}, (_, i) => {
    const el = plFlier(layer, PG.pw, null), half = i < n / 2, r = (half ? i : i - Math.ceil(n / 2)) / (n / 2), h = {x: lib.x, y: lib.y}, out = {x: lib.x - PG.pw * (half ? 1.05 : .02), y: lib.y - 8, rz: half ? -8 : 4, z: 40, rx: 14};
    return plRun(el, [[0, h, "ease-out"], [120, out, "linear"], [130 + r * 130, out, "ease-in-out"], [230 + r * 130, {x: lib.x + (half ? -2 : 1), y: lib.y - 2, z: 8}, "ease-out"], [total, h]], total);
  });
  return Promise.all(anims.map(a => a.finished.catch(() => {}))).then(() => layer.remove());          // nothing waits for it: you can go on at once
}
/* Mulligan and Restart: the change happens at once (and is one step to undo); on screen the cards gather, get shuffled, then the new hand is dealt. */
function plStaged(kind, change){
  plPanelClose(); plTokClose(); plSelect(0); plHideSnack(); if (kind === "restart" && !plCamHome()){ if (PL.o) plCamFit(); else Object.assign(PCAM, {z: 1, u: 0, v: 0}); plCamDraw(true); }
  const src = [], ids = kind === "mull" ? PL.z.hand : [...PLE.keys()];
  for (const id of ids){
    const el = PLE.get(id), k = plC(id); if (!el || !el._t || el._gone || !k || (kind === "restart" && k.cmd && plZoneOf(id) === "cz")) continue;
    const t = el._t; if (!k.tok && !(k.cmd && kind === "restart")) src.push({x: PG.ox + t.x, y: PG.oy + t.y, w: PG.W0, s: t.s, rz: t.r, ry: el._down ? 180 : 0, front: plImg(k) || null});
  }
  const lib = {x: PG.ox + PG.pile.lib.x, y: PG.oy + PG.pile.lib.y, w: PG.pw}, had = PL.z.lib.length, quick = REDUCED.matches;
  plHold = !quick;
  if (!quick) for (const [id, el] of [...PLE]){ const k = plC(id); if (ids.includes(id) && !(k && (k.cmd || k.tok))){ clearTimeout(el._gone); el.remove(); PLE.delete(id); } }
  plAct(change, null, quick ? {deal: plHandSize()} : {}); if (quick) return;
  // hand and table are empty now; the library joins in with some of its own cards
  const at = kind === "mull" ? lib : {x: PG.ox + PG.W / 2, y: PG.oy + PG.bf.y + PG.bf.h * .52}, pileW = kind === "mull" ? PG.pw : Math.min(Math.max(PG.bw * 1.2, PG.hw), PG.bf.h * .5);
  const add = Math.max(0, Math.min(had, (kind === "mull" ? 16 : 24) - src.length));
  for (let i = 0; i < add; i++) src.push({x: lib.x, y: lib.y, w: PG.W0, s: PG.pw / PG.W0, n: 1});
  if (src.length > plCap()) src.length = plCap();
  if (kind === "restart") $("#play").classList.add("nolib");
  for (const id of PL.z.hand.concat(PL.z.lib)) PLAT.set(id, "lib");
  plGather(src, {at, lib, pileW, f: kind === "mull" ? .55 : .6, tumble: kind === "mull" ? 0 : 1}).then(plDeal);
}
/* Deals the opening hand out of the library. */
function plDeal(){
  if (!PL || PL.closing) return;
  plHold = false; $("#play").classList.remove("nolib", "opening"); for (const id of PL.z.hand) PLAT.set(id, "lib");
  plDraw({deal: PL.z.hand.length});
}
