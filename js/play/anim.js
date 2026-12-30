"use strict";
/* Play: the big animations. Cards lift off the board, tumble together in 3D into one pile, get shuffled and become the library;
   leaving puts every card back in its place. Only transforms and opacity, one animation per card, so phones keep up. */
let PLFX = null;          // the animation on screen: {anims, layer}; a tap finishes it at once
const PL_BACK = '<div class="pf-b"></div>';
function plLayer(){ const l = document.createElement("div"); l.className = "pl-fly"; document.body.appendChild(l); return l; }
/* One flying card with a front and a back. front: an element or a picture address. */
function plFlier(layer, w, front){
  const el = document.createElement("div"), f = document.createElement("div"); el.className = "pf"; f.className = "pf-f";
  Object.assign(el.style, {width: w + "px", height: w * 88 / 63 + "px", left: -w / 2 + "px", top: -w * 44 / 63 + "px"});
  if (front instanceof Element) f.appendChild(front); else if (front) f.innerHTML = `<img src="${esc(front)}" alt="" decoding="sync">`; else f.className = "pf-f pf-b";
  el.appendChild(f); el.insertAdjacentHTML("beforeend", PL_BACK); layer.appendChild(el); return el;
}
const plT = p => `translate3d(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px,${(p.z || 0).toFixed(1)}px) rotateX(${(p.rx || 0).toFixed(1)}deg) rotateY(${(p.ry || 0).toFixed(1)}deg) rotateZ(${(p.rz || 0).toFixed(1)}deg) scale(${(p.s == null ? 1 : p.s).toFixed(4)})`;
/* The flight from a to b along one bow, sampled finely: up towards you, turning over on the way. */
function plArc(a, b, t0, ms, spin, high){
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, bow = Math.min(130, len * .3) * spin.side, mx = (a.x + b.x) / 2 - dy / len * bow;
  const bend = mx < 40 || mx > innerWidth - 40 ? -bow : bow, nx = -dy / len * bend, ny = dx / len * bend, out = [], N = 14;             // (never bowing out of the screen)
  for (let i = 0; i <= N; i++){
    const u = i / N, e = FLY_EASE(u), h = Math.sin(Math.PI * u), m = (p, q) => (p || 0) + ((q || 0) - (p || 0)) * e;
    out.push([t0 + ms * u, {x: a.x + dx * e + nx * h, y: a.y + dy * e + ny * h - h * 14, z: m(a.z, b.z) + h * high, rx: m(a.rx, b.rx) + h * spin.rx, ry: m(a.ry, b.ry), rz: m(a.rz, b.rz) + h * spin.rz, s: m(a.s, b.s)}]);
  }
  return out;
}
/* Turns [ms, pose, easing] steps into one animation. Fading happens on the two faces: fading the card itself would flatten its 3D. */
function plRun(el, steps, total){
  const at = t => Math.max(0, Math.min(1, t / total)), o = {duration: total, fill: "both"};
  if (steps.some(s => s[1].o != null && s[1].o !== 1)) for (const f of el.children) f.animate(steps.map(([t, p]) => ({offset: at(t), opacity: p.o == null ? 1 : p.o})), o);
  return el.animate(steps.map(([t, p, ez]) => ({offset: at(t), transform: plT(p), easing: ez || "linear"})), o);
}
const plRnd = (a, b) => a + Math.random() * (b - a);
/* Gathers cards into a pile, shuffles it with a riffle and slides it to the library.
   src: [{x, y, w, rz, ry (180 = face down), s, front, o}] in screen px. at: where the pile forms. f: speed (1 = the opening). */
function plGather(src, {at, lib, pileW, f = 1, tumble = 1}){
  if (REDUCED.matches || !src.length) return Promise.resolve();
  const layer = plLayer(), n = src.length, far = Math.max(1, ...src.map(s => Math.hypot(s.x - at.x, s.y - at.y)));
  const list = src.map(s => ({...s, d: (Math.random() * .6 + .4 * (1 - Math.hypot(s.x - at.x, s.y - at.y) / far)) * 190 * f})).sort((a, b) => a.d - b.d);
  const FLY = 480 * f, tIn = 190 * f + FLY, tSplit = tIn + 110 * f, tMerge = tSplit + 200 * f, tNeat = tMerge + 50 * f, total = tNeat + 170 * f, EZ = "cubic-bezier(.45,0,.25,1)";
  const half = Math.ceil(n / 2), anims = list.map((s, i) => {
    const el = plFlier(layer, s.w, s.front), sc = pileW / s.w, up = i * .35, home = {x: at.x, y: at.y - i * .12, z: up, ry: 180, s: sc};
    const turns = tumble && Math.random() < .5 ? -1 : 1, a = {x: s.x, y: s.y, rz: s.rz || 0, ry: s.ry || 0, s: s.s || 1, o: s.o};
    // it always ends face down: half a turn, or a whole one more if it was face down already
    const b = {...home, x: at.x + plRnd(-9, 9), y: at.y + plRnd(-8, 8), rz: plRnd(-15, 15), ry: s.ry ? 180 + 360 * tumble * turns : (tumble && Math.random() < .6 ? 540 : 180) * turns, rx: tumble && Math.random() < .5 ? 360 * (Math.random() < .5 ? -1 : 1) : 0};
    const steps = [[0, a]]; if (s.d > 1) steps.push([s.d, a]);
    plArc(a, b, s.d, FLY, {side: Math.random() < .5 ? -1 : 1, rx: plRnd(-35, 35), rz: plRnd(-30, 30)}, 90 + Math.random() * 170 * tumble).forEach((k, j) => { if (j) steps.push(k); });
    // from here on the same turns stay in the numbers (rotating back would show), only the pile moves
    const N = o => ({...b, x: at.x, y: home.y, rz: 0, z: up, ...o}), side = i < half ? -1 : 1, r = i < half ? i / half : (i - half) / Math.max(1, n - half);
    const flip = Math.round(b.ry / 180) % 2 ? -1 : 1, lean = side * flip * 9;
    steps.push([tIn + 40 * f, N({rz: b.rz * .25}), EZ]);
    steps.push([tSplit, N({x: at.x + side * pileW * .58, y: home.y - 5, rz: lean, z: up + 30}), EZ]);
    steps.push([tSplit + (30 + r * 110) * f, N({x: at.x + side * pileW * .56, y: home.y - 7, rz: lean, z: up + 34}), "cubic-bezier(.4,0,.3,1)"]);
    steps.push([tSplit + (90 + r * 110) * f, N({x: at.x + side * pileW * .05, y: home.y - 2, rz: lean * .12, z: up + 6}), "ease-out"]);
    steps.push([tNeat, N({}), "cubic-bezier(.5,0,.2,1)"]);
    const k = lib.w / s.w; steps.push([total, N({x: lib.x, y: lib.y, z: 0, s: k})]);
    return plRun(el, steps, total);
  });
  return plPlaying(anims, layer);
}
/* Keeps track of what's on screen; resolves when it is over (or skipped). */
function plPlaying(anims, layer, fade){
  const fx = PLFX = {anims, layer, skip(){ anims.forEach(a => { try { a.finish(); } catch {} }); }};
  return Promise.all(anims.map(a => a.finished.catch(() => {}))).then(() => { if (PLFX === fx) PLFX = null; if (!fade) layer.remove(); });
}
/* ---------------- The board's side ---------------- */
const PL_SPOTS = '#board .panel[data-zone="deck"] .cw[data-uid] .ct';
/* The deck's cards you can see on the board now (not the ones under the heading or below the screen). */
function plBoardTiles(){
  const panel = panelOf("deck"), sc = panel && panel.querySelector(".panel-scroll"); if (!sc || !sc.clientHeight || $("#board").hidden) return [];
  const s = sc.getBoundingClientRect(), top = panel.querySelector(".panel-head").getBoundingClientRect().bottom, out = [];
  for (const cw of sc.querySelectorAll(".cw[data-uid]")){
    const r = cw.getBoundingClientRect(); if (!r.width || r.bottom < top || r.top > s.bottom) continue;
    const c = cw.querySelector(".ct"), q = c.getBoundingClientRect(), y = q.top + q.height / 2; if (y > top && y < s.bottom) out.push({uid: cw.dataset.uid, ct: c, x: q.left + q.width / 2, y, w: q.width, cut: q.top < top - 2 || q.bottom > s.bottom + 2});
  }
  return out;
}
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
const plCap = () => isCompact() ? 34 : 46;
/* Opening: the cards fly from the board; resolves when the library lies in its place. */
function plOpenFlight(){
  const tiles = plBoardTiles(), cap = plCap(), lib = {x: PG.ox + PG.pile.lib.x, y: PG.oy + PG.pile.lib.y, w: PG.pw};
  const src = plMix(tiles.map(t => ({...t, front: plTileCopy(t.ct)}))).slice(0, cap), seen = new Set(tiles.map(t => t.uid)), door = plDeckDoor(), w = tiles[0] ? tiles[0].w : Math.min(tilePx(), 150);
  // a few more from further down the deck, so the pile is a real pile
  const more = [...PL.cards.values()].filter(k => k.uid && !k.cmd && !seen.has(k.uid)).slice(0, Math.max(0, Math.min(cap, 26) - src.length));
  for (const k of more){ const im = document.querySelector(`#board .cw[data-uid="${k.uid}"] .ct img`); src.push({x: door.x(), y: door.y, w, s: door.s, o: door.s < 1 ? 0 : 1, rz: plRnd(-10, 10), front: im && im.complete && im.naturalWidth ? imgOf(k.card) : null}); }
  const at = {x: PG.ox + PG.W / 2, y: PG.oy + PG.bf.y + PG.bf.h * .52}, pileW = Math.min(Math.max(PG.bw * 1.35, PG.hw), PG.bf.h * .5);
  plCmdFlight();
  const done = plGather(src, {at, lib, pileW});
  hideSpot(PL_SPOTS); for (const k of ["commander", "partner"]) hideSpot(`#cmds [data-cmd="${k}"]`);
  return done;
}
/* The commander takes its own way to the command zone, turning once around. */
function plCmdFlight(){
  if (REDUCED.matches) return;
  for (const id of PL.z.cz){
    const k = plC(id), from = plCmdSpot(k.uid), el = PLE.get(id); if (!from || !el) continue;
    const r = from.getBoundingClientRect(), w = Math.min(r.width, 260), layer = plLayer(), f = plFlier(layer, w, plImg(k)), to = el._t;
    const a = {x: r.left + r.width / 2, y: r.top + r.height / 2, s: 1}, b = {x: PG.ox + to.x, y: PG.oy + to.y, ry: 360, s: PG.pw / w};
    el.style.visibility = "hidden"; const an = plRun(f, plArc(a, b, 0, 720, {side: 1, rx: 12, rz: -8}, 140), 720);
    layer._a = an; an.onfinish = an.oncancel = () => { layer.remove(); el.style.visibility = ""; };
    PL.cmdA = PL.cmdA || []; PL.cmdA.push(an);
  }
}
/* Leaving: every card flies from the table, hand or library back to its own place on the board. */
function plReturnFlight(){
  const tiles = plBoardTiles(), cap = plCap(), byUid = new Map(), layer = plLayer(), anims = [], libAt = PG.pile.lib;
  const pose = (id) => { const el = PLE.get(id), t = el && !el._gone && el._t; return t ? {x: PG.ox + t.x, y: PG.oy + t.y, w: t.s * PG.W0, rz: t.r, down: !!el._down, z: el.style.zIndex | 0} : null; };
  for (const k of PL.cards.values()) if (k.uid && !k.tok){ const p = pose(k.id); if (!byUid.has(k.uid)) byUid.set(k.uid, []); byUid.get(k.uid).push({k, p}); }
  const total = 780, FLY = 500, spread = 190, list = plMix([...tiles]).slice(0, cap), used = new Set(), left = new Set();
  const add = (w, front, a, b, d, fadeOut) => {
    const el = plFlier(layer, w, front), side = Math.random() < .5 ? -1 : 1, steps = [[0, a]]; if (d > 1) steps.push([d, a]);
    plArc(a, b, d, FLY, {side, rx: plRnd(-30, 30), rz: plRnd(-20, 20)}, 80 + Math.random() * 120).forEach((s, j) => { if (j){ if (fadeOut && s[0] > d + FLY * .7) s[1].o = 0; steps.push(s); } });
    steps.push([total, {...b, o: fadeOut ? 0 : 1}]); anims.push(plRun(el, steps, total));
  };
  for (const t of list){
    const opts = byUid.get(t.uid); if (!opts) continue;                    // added to the deck meanwhile: it just appears
    const o = opts.find(x => x.p) || opts[0], ld = !o.p && PL.z.ld.includes(o.k.id) && plPileAt("ld"), p = o.p || (ld ? {x: PG.ox + ld.x, y: PG.oy + ld.y, w: PG.lw, rz: 0} : null) || {x: PG.ox + libAt.x, y: PG.oy + libAt.y, w: PG.pw, rz: 0, down: true}; used.add(o.k.id); if (!t.cut) left.add(t.uid);
    add(t.w, plTileCopy(t.ct), {x: p.x, y: p.y, rz: p.rz, ry: p.down ? 180 : 0, s: p.w / t.w}, {x: t.x, y: t.y, ry: p.down ? (Math.random() < .5 ? 360 : 0) : (Math.random() < .4 ? 360 : 0), s: 1}, Math.random() * spread, t.cut);          // (half under a heading or the bar: it fades into its place)
  }
  // cards whose place isn't in view leave towards it
  const door = plDeckDoor(); let extra = 0;
  for (const el of PLE.values()){
    const id = +el.dataset.pc, k = plC(id); if (!k || !k.uid || k.tok || used.has(id) || !el._t || el._gone || k.cmd) continue;
    if (extra++ > 16) break; const p = pose(id), w = p.w;
    add(w, plImg(k), {x: p.x, y: p.y, rz: p.rz, ry: p.down ? 180 : 0, s: 1}, {x: door.x(), y: door.y, ry: p.down ? 180 : 360, s: door.s < 1 ? .3 : .9}, Math.random() * spread, true);
  }
  for (const k of [...PL.cards.values()].filter(k => k.cmd)){
    const to = plCmdSpot(k.uid), p = pose(k.id) || {x: PG.ox + libAt.x, y: PG.oy + libAt.y, w: PG.pw, rz: 0}; if (!to) continue;
    const r = to.getBoundingClientRect(), w = Math.min(r.width, 260), slot = to.matches("[data-cmd]") && to.closest("#cmds");
    add(w, plImg(k), {x: p.x, y: p.y, rz: p.rz, s: p.w / w}, {x: r.left + r.width / 2, y: r.top + r.height / 2, ry: 360, s: 1}, 40, !slot);
  }
  return plPlaying(anims, layer, true).then(() => ({layer, flown: left}));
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
  plPanelClose(); plSelect(0); plHideSnack(); if (kind === "restart" && !plCamHome()){ Object.assign(PCAM, {z: 1, u: 0, v: 0}); plCamDraw(true); }
  const src = [], ids = kind === "mull" ? PL.z.hand : [...PLE.keys()];
  for (const id of ids){
    const el = PLE.get(id), k = plC(id); if (!el || !el._t || el._gone || !k || (kind === "restart" && k.cmd && plZoneOf(id) === "cz")) continue;
    const t = el._t; if (!k.tok && !(k.cmd && kind === "restart")) src.push({x: PG.ox + t.x, y: PG.oy + t.y, w: PG.W0, s: t.s, rz: t.r, ry: el._down ? 180 : 0, front: plImg(k) || null});
  }
  const lib = {x: PG.ox + PG.pile.lib.x, y: PG.oy + PG.pile.lib.y, w: PG.pw}, had = PL.z.lib.length, quick = REDUCED.matches;
  plHold = !quick;
  if (!quick) for (const [id, el] of [...PLE]){ const k = plC(id); if (ids.includes(id) && !(k && (k.cmd || k.tok))){ clearTimeout(el._gone); el.remove(); PLE.delete(id); } }
  plAct(change, null, quick ? {deal: 7} : {}); if (quick) return;
  // hand and table are empty now; the library joins in with some of its own cards
  const at = kind === "mull" ? lib : {x: PG.ox + PG.W / 2, y: PG.oy + PG.bf.y + PG.bf.h * .52}, pileW = kind === "mull" ? PG.pw : Math.min(Math.max(PG.bw * 1.2, PG.hw), PG.bf.h * .5);
  const add = Math.max(0, Math.min(had, (kind === "mull" ? 16 : 24) - src.length));
  for (let i = 0; i < add; i++) src.push({x: lib.x, y: lib.y, w: PG.W0, s: PG.pw / PG.W0, ry: 180, front: null});
  if (src.length > plCap()) src.length = plCap();
  if (kind === "restart") $("#play").classList.add("nolib");
  for (const id of PL.z.hand.concat(PL.z.lib)) PLAT.set(id, "lib");
  plGather(src, {at, lib, pileW, f: kind === "mull" ? .62 : .74, tumble: kind === "mull" ? 0 : 1}).then(plDeal);
}
/* Deals the opening hand out of the library. */
function plDeal(){
  if (!PL || PL.closing) return;
  plHold = false; $("#play").classList.remove("nolib", "opening"); for (const id of PL.z.hand) PLAT.set(id, "lib");
  plDraw({deal: PL.z.hand.length});
}
