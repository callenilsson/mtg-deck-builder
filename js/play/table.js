"use strict";
/* Play: the table on screen. Measures the places (battlefield, hand, piles), draws every card at its place, and the bar at the top.
   One element per visible card, whatever zone it is in: moving a card is only a new transform, so everything glides by itself. */
const PL_ICO = {
  play: '<svg class="i" viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2.4"/><path d="M10 8.6v6.8l5.4-3.4z" fill="currentColor"/></svg>',
  restart: '<svg class="i" viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.5-5.8"/><path d="M20.4 3.4v4.4H16"/></svg>',
  untap: '<svg class="i" viewBox="0 0 24 24"><rect x="4" y="8" width="8.5" height="12.5" rx="1.6"/><path d="M12 3.6a8.6 8.6 0 0 1 8.3 8.8"/><path d="M17.6 10.2l2.7 2.6 2.4-2.9"/></svg>',
  tap: '<svg class="i" viewBox="0 0 24 24"><rect x="3.2" y="9.5" width="13" height="8.8" rx="1.6"/><path d="M12.5 4a8 8 0 0 1 8 7.8"/><path d="M17.8 9.6l2.7 2.6 2.3-2.9"/></svg>',
  mull: '<svg class="i" viewBox="0 0 24 24"><rect x="8" y="3.5" width="11" height="15" rx="2" transform="rotate(8 13.5 11)"/><path d="M4 9.5v9A2.5 2.5 0 0 0 6.5 21H14"/></svg>',
  tk: '<svg class="i" viewBox="0 0 24 24"><rect x="4.500" y="3" width="15" height="18" rx="2.400"/><path d="M12 8.500v7M8.500 12h7"/></svg>',
  fit: '<svg class="i" viewBox="0 0 24 24"><path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/></svg>',
  dots: '<svg class="i" viewBox="0 0 24 24" style="stroke-width:3"><path d="M5 12h.01M12 12h.01M19 12h.01"/></svg>',
  look: '<svg class="i" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4M11 8v6M8 11h6"/></svg>',
  dice: '<svg class="i" viewBox="0 0 24 24"><path d="M12 2.8l8 4.6v9.2l-8 4.6-8-4.6V7.400z"/><path d="M12 7.300l4.600 7.900H7.400zM12 2.800v4.500M20 16.600l-3.400-1.400M4 16.600l3.400-1.400"/></svg>',
  roll: '<svg class="i" viewBox="0 0 24 24"><rect x="4.500" y="8.500" width="11" height="11" rx="2.400" transform="rotate(-14 10 14)"/><path d="M8.300 12.200h.01M11.700 15.800h.01" style="stroke-width:2.600"/><path d="M14 4.300a7 7 0 0 1 6.300 6.400"/><path d="M18 8.700l2.300 2.200 2-2.400"/></svg>',
  ld: '<svg class="i" viewBox="0 0 24 24"><path d="M3 19l6-10 4 6.500 2.500-3.500L21 19z"/><circle cx="16.500" cy="6.500" r="2"/></svg>',
  heart: '<svg class="i" viewBox="0 0 24 24"><path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" fill="currentColor" fill-opacity=".3"/></svg>',
  lib: '<svg class="i" viewBox="0 0 24 24"><rect x="6" y="3" width="13" height="16" rx="2"/><path d="M4 7v12.5A1.5 1.5 0 0 0 5.5 21H16"/></svg>',
  gy: '<svg class="i" viewBox="0 0 24 24"><path d="M6 21V10a6 6 0 0 1 12 0v11M3.5 21h17M12 8.5v6M9.8 10.7h4.4"/></svg>',
  ex: '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M6 18L18 6"/></svg>',
  cz: '<svg class="i" viewBox="0 0 24 24"><path d="M4 18h16M4.5 15L3 7.5l5 3.5 4-6 4 6 5-3.5L19.5 15z"/></svg>',
  hand: '<svg class="i" viewBox="0 0 24 24"><rect x="3" y="7" width="8.5" height="13" rx="1.5" transform="rotate(-12 7.2 13.5)"/><rect x="11" y="5.5" width="8.5" height="13" rx="1.5" transform="rotate(8 15.2 12)"/></svg>',
  up: '<svg class="i" viewBox="0 0 24 24"><rect x="9" y="3.5" width="11" height="11" rx="2" fill="currentColor" fill-opacity=".3"/><path d="M6 9.5A2 2 0 0 0 4 11.5V18a2 2 0 0 0 2 2h6.5a2 2 0 0 0 2-2"/></svg>',
  behind: '<svg class="i" viewBox="0 0 24 24"><rect x="4" y="9.5" width="11" height="11" rx="2"/><path d="M9 6.5V5.5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-.5" fill="currentColor" fill-opacity=".3"/></svg>'
};
let PG = null;            // the measured places (all in px inside #plStage)
let plHold = false;       // the hand isn't dealt yet (gathering and shuffling are on screen)
let plSel = 0;            // the card you tapped
const PLE = new Map();    // card id -> its element
const PLAT = new Map();   // card id -> the zone it was last drawn in (so a new element starts from there)
const plUiz = () => Math.max(.7, Math.min(1.4, (+UI.uiz || 100) / 100));
const plClamp = (a, v, b) => Math.max(a, Math.min(b, v));

function plBuild(){
  const pile = z => `<div class="pl-pile" data-pz="${z}"><div class="pl-slot">${PL_ICO[z]}${z === "lib" ? '<i class="pl-stack"></i>' : ""}</div>
    <button class="pl-lbl" data-pa="pile:${z}" title="${z === "lib" ? "Library: draw, look at the top, search, shuffle" : z === "cz" ? "Command zone" : z === "tk" ? "Tokens: drag one onto the table, or tap to see them all. Drop a token here to put it away" : `Look through the ${PLZ_NAME[z].toLowerCase()}`}"><b></b><span>${PLZ_SHORT[z]}</span></button></div>`;
  $("#play").innerHTML = `<div class="pl-in"><div class="pl-stage" id="plStage"><div class="pl-line"></div><div class="pl-floor"></div><div class="pl-floor"></div><div class="pl-handzone"></div>${["cz", "ex", "gy", "tk", "lib"].map(pile).join("")}
      <div class="pl-lands" id="plLands" data-pz="ld" hidden><div class="pl-slot">${PL_ICO.ld}</div><button class="ld-chip" title="Your lands: choose which ones to tap. Drag this label to move the pile"></button></div>
      <button class="pl-dicebtn" id="plDiceBtn" title="Adds a die, for anything you want to count. Or drag one onto the table or a card" aria-label="Dice">${PL_ICO.dice}<small>Dice</small></button>
      <div class="pl-zoom" id="plZoom" title="Pinch with two fingers or use the mouse wheel to zoom. Drag the empty table to move around"><button data-pa="zoom:-1" aria-label="Zoom out">−</button><span class="zv"></span><button data-pa="zoom:1" aria-label="Zoom in">+</button><button data-pa="zoom:0" class="zf" title="Show everything on the table" aria-label="Show everything on the table">${PL_ICO.fit}</button></div></div>
    <div class="pl-bar" id="plBar">
      <button class="pl-b" data-pa="close" title="Leave the table (Esc)" aria-label="Leave the table">${I.close}</button>
      <button class="pl-b pl-next" data-pa="next" title="Next turn: untap everything and draw a card (N)"><span class="pl-turn"></span><span class="w1">Next</span>${I.right}</button>
      <div class="pl-life" title="Life. Press the number for bigger steps"><button data-pa="life:-1" aria-label="Lose 1 life">−</button><button class="pl-num" data-pa="player" aria-label="Life"></button><button data-pa="life:1" aria-label="Gain 1 life">+</button></div>
      <button class="pl-b o1" data-pa="untap" title="Untap everything (U)">${PL_ICO.untap}<span class="w3">Untap all</span></button>
      <span class="pl-gap"></span>
      <button class="pl-b" data-pa="undo" title="Undo (Z)" aria-label="Undo">${I.undo}<span class="w3">Undo</span></button>
      <button class="pl-b o1 pl-mull" data-pa="mull" title="Mulligan: shuffle your hand back and draw 7 new cards">${PL_ICO.mull}<span class="w3">Mulligan</span></button>
      <button class="pl-b" data-pa="restart" title="Restart: gather every card, shuffle and deal a new hand" aria-label="Restart">${PL_ICO.restart}<span class="w2">Restart</span></button>
      <button class="pl-b" data-pa="more" title="More: card size, tokens, new hand…" aria-label="More">${PL_ICO.dots}</button>
    </div>
    <div class="pl-keep" id="plKeep" hidden></div><div class="pl-snack" id="plSnack" hidden></div></div>
    <div class="pl-tools" id="plTools" role="toolbar" hidden></div><div class="pl-tools pl-dietools" id="plDieTools" role="toolbar" hidden></div><div class="pl-peek" id="plPeek" hidden></div>
    <div class="pl-shade" id="plShade" hidden></div><div class="pl-panel" id="plPanel" role="dialog" hidden></div><div class="pl-look" id="plLook" hidden></div>`;
}
/* ---------------- Places ---------------- */
function plMeasure(){
  plFitBar();
  const st = $("#plStage").getBoundingClientRect(), W = st.width, H = st.height, z = plUiz(), top = $("#plBar").getBoundingClientRect().height, S = (+UI.playSize || 100) / 100;
  const land = W > H && H < 500, wide = !land && W >= 760 && H >= 560, g = {W, H, ox: st.left, oy: st.top, mode: land ? "land" : wide ? "wide" : "port", pile: {}}, R = 88 / 63;
  const five = ["cz", "ex", "gy", "tk", "lib"];
  if (land){                                       // phones held sideways: piles in a slim column on the right
    g.hw = plClamp(52, H * .28 / R, 100); const hh = g.hw * R, lbl = 13 * z, cell = (H - top - 4) / 5;
    g.pw = plClamp(26, (cell - lbl - 5) / R, 62); const col = Math.max(g.pw, 54 * z) + 12;
    five.forEach((k, i) => { g.pile[k] = {x: W - col / 2, y: top + 3 + i * cell + g.pw * R / 2}; });
    g.hand = {x: 0, y: H - hh - 10, w: W - col, h: hh + 10};
    g.bf = {x: 4, y: top + 3, w: W - col - 6, h: H - hh - 16 - top};
  } else if (wide){                                // piles on both sides of the hand
    g.hw = plClamp(84, H * .2 / R, 180); const hh = g.hw * R, bw = Math.min(W, 1900), x0 = (W - bw) / 2, gap = 14;
    g.pw = g.hw * (W < 1100 ? .5 : .78); const ph = g.pw * R, lbl = 24 * z, py = H - lbl - 8 - ph / 2, cw = Math.max(g.pw, 66 * z) + gap;
    g.pile.cz = {x: x0 + cw / 2 + 8, y: py}; ["lib", "tk", "gy", "ex"].forEach((k, i) => { g.pile[k] = {x: x0 + bw - cw * (i + .5) - 8, y: py}; });
    g.hand = {x: x0 + cw + 16, y: H - hh - 22, w: bw - cw * 5 - 32, h: hh + 22};
    g.bf = {x: 8, y: top + 6, w: W - 16, h: H - hh - 32 - top};
  } else {                                         // phones upright: a slim row of piles above the hand
    g.hw = plClamp(54, Math.min(W * .235, H * .16 / R), 150); const hh = g.hw * R, lbl = 15 * z;
    g.pw = plClamp(30, Math.min(W * .115, H * .07), 64); const ph = g.pw * R, cell = W / 5, y = H - hh - 18 - lbl - ph / 2 - 3;
    five.forEach((k, i) => { g.pile[k] = {x: (i + .5) * cell, y}; });
    g.hand = {x: 0, y: H - hh - 18, w: W, h: hh + 18};
    g.bf = {x: 4, y: top + 3, w: W - 8, h: y - ph / 2 - 7 - top};
  }
  const area = Math.sqrt(g.bf.w * g.bf.h);
  g.bw1 = Math.min(plClamp(62, 42 + area * .084, 175) * S, g.bf.w * .9, g.bf.h * .9 / R); g.lc = 24 * z;
  // the card you pick from your hand grows until you can read it
  g.up = Math.max(g.hw * 1.12, Math.min(W * .56, (H - top) * (land ? .74 : .4) / R, 270));
  PG = g; plCamSet(); g.W0 = Math.ceil(Math.max(g.hw, g.bw, g.pw, wide ? 0 : g.up * .8)); g.H0 = g.W0 * R;           // elements are made at the biggest size used and scaled down: always sharp
  const s = $("#play").style;
  s.setProperty("--w0", g.W0 + "px"); s.setProperty("--h0", g.H0 + "px"); s.setProperty("--ks", (g.W0 / g.bw).toFixed(4)); s.setProperty("--dr", g.dr + "px"); s.setProperty("--plz", z);
  $("#play").dataset.mode = g.mode;
  for (const k in g.pile){
    const el = $(`#plStage [data-pz="${k}"]`), p = g.pile[k];
    Object.assign(el.style, {left: p.x - g.pw / 2 + "px", top: p.y - g.pw * R / 2 + "px", width: g.pw + "px", height: g.pw * R + "px"});
  }
  s.setProperty("--lw", W / 5 + "px");
  const put = (el, r) => Object.assign(el.style, {left: r.x + "px", top: r.y + "px", width: r.w + "px", height: r.h + "px"});
  put($("#play .pl-line"), g.bf); put($("#play .pl-handzone"), g.hand);
  const fl = document.querySelectorAll("#play .pl-floor"), fy = g.bf.y + g.bf.h + 3; put(fl[0], {x: 0, y: fy, w: W, h: H - fy + 2}); put(fl[1], land ? {x: g.bf.x + g.bf.w + 2, y: 0, w: W, h: H} : {x: 0, y: 0, w: 0, h: 0});
  Object.assign($("#plDiceBtn").style, {left: g.bf.x + g.bf.w - 6 + "px", top: g.bf.y + g.bf.h - 6 + "px"});
  Object.assign($("#plZoom").style, {left: g.bf.x + g.bf.w - 6 + "px", top: g.bf.y + 6 + "px"});
  const low = g.mode === "port" ? g.pile.lib.y - g.pw * R / 2 - 10 : g.hand.y - 4;      // the bottom edge of the free space above the hand and piles
  for (const el of [$("#plKeep"), $("#plSnack")]) Object.assign(el.style, {left: (g.mode === "port" ? W / 2 : g.hand.x + g.hand.w / 2) + "px", bottom: H - low + "px", maxWidth: Math.min(W, g.hand.w) - 12 + "px"});
}
/* ---------------- The camera ----------------
   The table has no edges: move around and zoom like on a map. Places and cards grow together, so nothing starts to overlap.
   A place is 0–1 on the part you see when the game starts, and may lie anywhere outside it. PCAM: z = how close, u, v = the place at the
   left and top edge of the view. PG.vf: where 0–1 lies on the screen now; PG.bf: the part of the screen the table shows in. */
const PCAM = {z: 1, u: 0, v: 0}, PL_ZMIN = .3, PL_ZMAX = 4;
const plCamHome = () => Math.abs(PCAM.z - 1) < .01 && Math.abs(PCAM.u) < .004 && Math.abs(PCAM.v) < .004;
/* Everything on the table, with the starting part: {x0, y0, x1, y1} in places. */
function plCamAll(){
  const g = PG, b = {x0: 0, y0: 0, x1: 1, y1: 1}, w = g.bw1 / g.bf.w / 2, h = g.bw1 * 88 / 63 / g.bf.h / 2, m = Math.max(w, h);
  const add = (x, y, dx, dy) => { b.x0 = Math.min(b.x0, x - dx); b.y0 = Math.min(b.y0, y - dy); b.x1 = Math.max(b.x1, x + dx); b.y1 = Math.max(b.y1, y + dy); };
  for (const id of PL.z.bf){ const k = plC(id); add(k.x, k.y, k.tap ? w * 1.4 : w, k.tap ? h / 1.4 : h); } for (const d of PL.dice) if (!d.on) add(d.x, d.y, w * .5, h * .4);
  const l = UI.playLands; if (l && PL.z.ld.length){ add(l.x * (1 - 5 * w), l.y * (1 - 2.4 * h), 0, 0); add(l.x * (1 - 5 * w) + 5 * w, l.y * (1 - 2.4 * h) + 2.4 * h, 0, 0); } return b;
}
function plCamSet(){
  const g = PG, c = PCAM, b = PL ? plCamAll() : {x0: 0, y0: 0, x1: 1, y1: 1}; c.z = plClamp(PL_ZMIN, c.z, PL_ZMAX);
  // you can go past everything, but never so far that you lose it
  const s = 1 / c.z; c.u = plClamp(b.x0 - s * .8, c.u, b.x1 - s * .2); c.v = plClamp(b.y0 - s * .8, c.v, b.y1 - s * .2);
  g.vf = {x: g.bf.x - c.u * g.bf.w * c.z, y: g.bf.y - c.v * g.bf.h * c.z, w: g.bf.w * c.z, h: g.bf.h * c.z};
  g.bw = g.bw1 * c.z; g.bh = g.bw * 88 / 63; g.dr = plClamp(20, g.bw1 * .28, 35) * c.z; g.lw = g.bw * .92;
  const l = $("#play .pl-line"); if (l){ const st = 46 * c.z * (c.z < .6 ? 2 : c.z > 2 ? .5 : 1); l.style.setProperty("--gs", st.toFixed(2) + "px"); l.style.setProperty("--gx", ((g.vf.x - g.bf.x) % st).toFixed(1) + "px"); l.style.setProperty("--gy", ((g.vf.y - g.bf.y) % st).toFixed(1) + "px"); }
}
/* The whole table: everything that lies on it. */
function plCamFit(){          // top: what the zoom buttons cover stays free
  const b = plCamAll(), top = plCamOut() ? Math.min(.2, ($("#plZoom").offsetHeight + 12) / PG.bf.h) : 0, z = Math.min(1, 1 / (b.x1 - b.x0), (1 - top) / (b.y1 - b.y0));
  PCAM.z = z; PCAM.u = (b.x0 + b.x1 - 1 / z) / 2; PCAM.v = (b.y0 + b.y1 - (1 + top) / z) / 2;
}
/* Zoom so that the point under the fingers (or mouse) stays under them. */
function plCamAt(z, p, from = PCAM, q = p){
  const g = PG, u = from.u + (p.x - g.bf.x) / (g.bf.w * from.z), v = from.v + (p.y - g.bf.y) / (g.bf.h * from.z); z = plClamp(PL_ZMIN, z, PL_ZMAX);
  PCAM.z = z; PCAM.u = u - (q.x - g.bf.x) / (g.bf.w * z); PCAM.v = v - (q.y - g.bf.y) / (g.bf.h * z);
}
/* done: the gesture is over, so the cards are made sharp at their new size. */
let plCamT = 0;
function plCamDraw(done, glide){
  plCamSet(); $("#play").style.setProperty("--dr", PG.dr + "px"); plToolsHide(); $("#plDieTools").hidden = true;
  clearTimeout(plCamT); if (glide && !REDUCED.matches) plCamT = setTimeout(() => { if (PL && !PL.closing && !PZ && !(PD && PD.moved) && !(DD && DD.moved)) plCamDraw(true); }, 330); else if (done) plMeasure();
  plLayout(glide ? {} : {still: true}); plLandMarks(); plZoomMark();
}
function plZoomMark(){ const z = $("#plZoom"); z.classList.toggle("in", !plCamHome()); z.querySelector(".zv").textContent = Math.round(PCAM.z * 100) + "%"; z.querySelector(".zf").disabled = plCamHome() && !plCamOut(); z.querySelector('[data-pa="zoom:-1"]').disabled = PCAM.z <= PL_ZMIN + .01; z.querySelector('[data-pa="zoom:1"]').disabled = PCAM.z >= PL_ZMAX - .01; }
const plCamOut = () => { const b = plCamAll(); return b.x0 < -.02 || b.y0 < -.02 || b.x1 > 1.02 || b.y1 > 1.02; };
function plZoomStep(d){ const g = PG; if (!d) plCamFit(); else plCamAt(PCAM.z * (d > 0 ? 1.4 : 1 / 1.4), {x: g.bf.x + g.bf.w / 2, y: g.bf.y + g.bf.h / 2}); plCamDraw(true, true); }
/* A card that lands outside the part you see: show the whole table. */
function plShowCard(id){ if (plZoneOf(id) !== "bf") return; const p = plBfPos(plC(id)), f = PG.bf; if (p.x < f.x || p.x > f.x + f.w || p.y < f.y || p.y > f.y + f.h){ plCamFit(); plCamDraw(true, true); } }
/* The bar: what doesn't fit steps aside (words first, then buttons that are also under "…"); as a last resort it shrinks a little. */
function plFitBar(){
  const b = $("#plBar"), steps = ["s1", "s2", "s3", "s4", "s5", "s6"];
  b.classList.remove(...steps); b.style.zoom = plUiz(); const over = () => b.scrollWidth > b.clientWidth + 1;
  for (const c of steps){ if (!over()) break; b.classList.add(c); }
  if (over()) b.style.zoom = plUiz() * b.clientWidth / b.scrollWidth * .99;
}
const plBfPos = k => ({x: PG.vf.x + k.x * PG.vf.w, y: PG.vf.y + k.y * PG.vf.h});
/* The hand: a gentle fan that squeezes together as it grows. */
function plHandPos(n){
  const g = PG, h = g.hand, hh = g.hw * 88 / 63, step = n > 1 ? Math.min(g.hw * (HOVER.matches ? 1.03 : .9), (h.w - g.hw - 20) / (n - 1)) : 0, mid = (n - 1) / 2, fan = Math.min(5, n * .7);
  return Array.from({length: n}, (_, i) => { const t = mid ? (i - mid) / mid : 0; return {x: h.x + h.w / 2 + (i - mid) * step, y: h.y + h.h - hh / 2 - g.hw * .06 - 6 + t * t * g.hw * .05, r: t * fan}; });
}
const plTilt = id => ((id * 37) % 7 - 3) * .9;      // piles look put down by hand
/* Where every visible card belongs right now. */
function plWant(){
  const g = PG, w = new Map(), z = PL.z, dragging = PD && PD.moved ? PD.id : 0;
  z.bf.forEach((id, i) => { const k = plC(id), p = plBfPos(k); w.set(id, {...p, r: k.tap ? 90 : 0, s: g.bw / g.W0, z: 20 + i, down: k.down, zone: "bf"}); });
  if (!plHold){
    const list = z.hand.filter(id => id !== dragging), gap = PD && PD.moved && PD.over === "hand" ? PD.slot : -1, pos = plHandPos(list.length + (gap >= 0 ? 1 : 0));
    list.forEach((id, i) => { const p = pos[gap >= 0 && i >= gap ? i + 1 : i], up = id === plSel; w.set(id, {x: up ? plClamp(g.hand.x + g.up / 2 + 4, p.x, g.hand.x + g.hand.w - g.up / 2 - 4) : p.x, y: up ? g.hand.y + g.hand.h * .42 - g.up * 44 / 63 : p.y, r: up ? 0 : p.r, s: (up ? g.up : g.hw) / g.W0, z: up ? 690 : 600 + i, down: false, zone: "hand"}); });
  }
  for (const q of ["gy", "ex"]) z[q].filter(id => id !== dragging).slice(-2).forEach((id, i) => w.set(id, {...g.pile[q], r: plTilt(id), s: g.pw / g.W0, z: 480 + i, down: plC(id).down, zone: q}));
  plLandWant(w, dragging);
  const cz = z.cz.filter(id => id !== dragging);
  cz.slice(-3).forEach((id, i, a) => w.set(id, {x: g.pile.cz.x + (a.length > 1 ? (i - (a.length - 1) / 2) * g.pw * .3 : 0), y: g.pile.cz.y, r: 0, s: g.pw / g.W0, z: 480 + i, down: false, zone: "cz"}));
  return w;
}
/* Where cards come from and go to that aren't shown one by one: a pile, or the lands. */
function plPileAt(z){ if (z === "ld"){ const b = plLandAt(); return {x: b.x + PG.lw / 2, y: b.y + PG.lw * 44 / 63, s: PG.lw / PG.W0}; } const p = z && PG.pile[z]; return p ? {...p, s: PG.pw / PG.W0} : null; }
/* ---------------- Card elements ---------------- */
function plFaceHTML(k){
  const c = k.card, pt = k.alt ? "" : c.pt;
  return `<span class="pc-txt"><b>${esc(plName(k))}</b><small>${esc(String(c.type || "").slice(0, 60))}</small>${pt ? `<i>${esc(pt)}</i>` : ""}</span>${plImg(k) ? `<img src="${esc(plImg(k))}" alt="" draggable="false" decoding="sync" onerror="this.remove()">` : ""}`;
}
function plNewEl(k){
  const el = document.createElement("div"); el.className = "pc"; el.dataset.pc = k.id;
  el.innerHTML = `<div class="pc-in"><div class="pc-f"><div class="pc-face">${plFaceHTML(k)}</div><div class="pc-back"></div></div></div>`;
  el._in = el.firstChild; el._f = el._in.firstChild; el._back = el._f.lastChild; el._src = plImg(k);
  PLE.set(k.id, el); $("#plStage").appendChild(el); return el;
}
function plPut(el, t){
  el._t = t;
  el.style.transform = `translate(${(t.x - PG.W0 / 2).toFixed(2)}px,${(t.y - PG.H0 / 2).toFixed(2)}px)`;
  el._in.style.transform = `rotate(${t.r}deg) scale(${t.s.toFixed(4)})`;
}
/* Turning a card over: a quick 3D flip; the picture (or the back) changes when the card stands on its edge. */
function plFlip(el, down, k, delay = 0){
  const face = el._f.firstChild, src = plImg(k), other = src !== el._src;
  el._down = down; el._src = src;
  if (REDUCED.matches){ el.classList.toggle("down", down); if (other) face.innerHTML = plFaceHTML(k); return; }
  const o = {duration: 300, delay, easing: "ease-in-out", fill: "backwards"}, P = "perspective(900px) ";
  if (other && !down && !el.classList.contains("down")){           // to its other face
    el._f.animate([{transform: P + "rotateY(0deg)"}, {transform: P + "rotateY(90deg)"}], {duration: 150, easing: "ease-in"}).onfinish = () => { face.innerHTML = plFaceHTML(k); el._f.animate([{transform: P + "rotateY(-90deg)"}, {transform: P + "rotateY(0deg)"}], {duration: 170, easing: "ease-out"}); };
    return;
  }
  if (other) face.innerHTML = plFaceHTML(k);
  el.classList.toggle("down", down);
  el._f.animate([{transform: P + "rotateY(180deg)"}, {transform: P + "rotateY(0deg)"}], o);
  el._back.animate(down ? [{opacity: 0}, {opacity: 0, offset: .5}, {opacity: 1, offset: .5}, {opacity: 1}] : [{opacity: 1}, {opacity: 1, offset: .5}, {opacity: 0, offset: .5}, {opacity: 0}], o);
}
/* Draws the cards: every card glides from where it is to where it belongs. o.deal: the last n cards in the hand come one after another. */
function plLayout(o = {}){
  if (!PL || !PG) return;
  const want = plWant(), fresh = [], drag = PD && PD.moved ? PD.id : 0, still = o.still || o.drag;
  for (const [id, t] of want){
    if (id === drag || PLE.has(id)) continue;
    const k = plC(id), el = plNewEl(k), was = PLAT.get(id), p = plPileAt(was);
    el.classList.add("still"); el._zone = was;
    if (p && !still){ plPut(el, {x: p.x, y: p.y, r: 0, s: p.s}); el._down = was === "lib" || (was === "ex" && t.down); el.style.zIndex = 900; }
    else { plPut(el, t); el._down = t.down; if (!still && !REDUCED.matches) el._f.animate([{opacity: 0, transform: "scale(.7)"}, {opacity: 1, transform: "none"}], {duration: 220, easing: EASE}); }
    el.classList.toggle("down", el._down); fresh.push(el);
  }
  if (fresh.length){ $("#plStage").offsetWidth; fresh.forEach(el => el.classList.remove("still")); }       // one single measure for all of them
  const dealFrom = o.deal ? PL.z.hand.length - o.deal : 1e9;
  for (const [id, el] of [...PLE]){
    if (id === drag) continue;
    const k = plC(id), t = want.get(id);
    el.classList.toggle("still", !!still);
    if (!t){                                        // deeper in a pile, back in the library, or gone
      if (el._gone) continue;
      const zn = k ? plZoneOf(id) : null, p = plPileAt(zn);
      el._gone = setTimeout(() => { el.remove(); if (PLE.get(id) === el) PLE.delete(id); }, REDUCED.matches || still ? 0 : 300);
      if (p && el._zone !== zn){ el.style.zIndex = 900; plPut(el, {x: p.x, y: p.y, r: 0, s: p.s}); if (zn === "lib" && !el._down) plFlip(el, true, k); }
      else if (!p && !REDUCED.matches && !still) el._f.animate([{opacity: 1}, {opacity: 0, transform: "scale(.7)"}], {duration: 200, fill: "forwards"});
      el._zone = zn; continue;
    }
    if (el._gone){ clearTimeout(el._gone); el._gone = 0; }
    const i = t.zone === "hand" ? PL.z.hand.indexOf(id) - dealFrom : -1, delay = i > 0 ? Math.min(i, 9) * 42 : 0;
    el.style.transitionDelay = el._in.style.transitionDelay = delay ? delay + "ms" : "";
    if (el._zone !== t.zone && !still){ el.style.zIndex = 900 + (t.z % 100); clearTimeout(el._zT); el._zT = setTimeout(() => { el.style.zIndex = el._t.z; }, 300 + delay); }
    else if (!el._zT || el._zone === t.zone){ clearTimeout(el._zT); el.style.zIndex = t.z; }
    el._zone = t.zone; el.className = `pc in-${t.zone}${still ? " still" : ""}${el._down ? " down" : ""}${id === plSel ? " sel" : ""}${k.tap && plUsed(t.zone) ? " tapped" : ""}`;
    plPut(el, t);
    if (el._down !== t.down || el._src !== plImg(k)) plFlip(el, t.down, k, delay);
  }
  plDiceLayout(still || o.drag);
  PLAT.clear(); for (const zn in PL.z) for (const id of PL.z[zn]) PLAT.set(id, zn);
  if (still){ $("#plStage").offsetWidth; PLE.forEach(el => el.classList.remove("still")); PLD.forEach((el, id) => { if (!(DD && DD.id === id)) el.classList.remove("still"); }); }       // (measured first: nothing glides)
  else PLD.forEach((el, id) => { if (el.classList.contains("still") && !(DD && DD.id === id) && !(PD && PD.moved)) requestAnimationFrame(() => el.classList.remove("still")); });
}
/* Everything after a change: cards, counts, the bar, the open panel. */
function plDraw(o){
  if (!PL) return;
  if (plSel && !(PL.cards.has(plSel) && ["bf", "hand", "cz"].includes(plZoneOf(plSel)))) plSelect(0);
  if (plDieSel && !plDie(plDieSel)) plDieSelect(0);
  plLayout(o); plMarks(); plPlaceTools(); if (!$("#plDieTools").hidden) plDieTools(); plPanelRefresh();
}
function plMarks(){
  const z = PL.z, n = {lib: z.lib.length + (plHold ? z.hand.length : 0), gy: z.gy.length, ex: z.ex.length, cz: z.cz.length, tk: plTokPile().length};
  for (const k in n){ const p = $(`#plStage [data-pz="${k}"]`); p.querySelector(".pl-lbl b").textContent = n[k]; p.classList.toggle("has", n[k] > 0); }
  const tp = plTokPile().slice(0, 3).reverse(), sig = tp.map(c => c.name + c.id).join("|"), slot = $('#plStage [data-pz="tk"] .pl-slot');
  if (slot._sig !== sig){ slot._sig = sig; slot.innerHTML = PL_ICO.tk + tp.map((c, i) => `<span class="tk-c" style="--r:${(i - tp.length + 1) * 7}deg"><b>${esc(c.name)}</b>${imgOf(c) ? `<img src="${esc(imgOf(c))}" alt="" draggable="false" onerror="this.remove()">` : ""}</span>`).join(""); }
  const d = Math.min(7, Math.ceil(n.lib / 14)); $("#play .pl-stack").style.boxShadow = Array.from({length: d}, (_, i) => `${(i + 1) * .7}px ${(i + 1) * .9}px 0 ${i % 2 ? "#0a0d18" : "#2b3557"}`).join(",") || "none";
  const t = $("#play .pl-turn"), txt = `Turn ${PL.turn}`, num = String(PL.life), nEl = $("#play .pl-num"), first = PL.turn === 1, m = $("#play .pl-mull");
  const refit = t.textContent.length !== txt.length || (nEl.textContent || "").trim().length !== num.length || m.hidden === first;
  t.innerHTML = `<span>Turn </span><b>${PL.turn}</b>`; nEl.innerHTML = PL_ICO.heart + num; m.hidden = !first; nEl.classList.toggle("low", PL.life <= 0);
  if (refit) plFitBar();
  $('#play [data-pa="undo"]').disabled = !PL.undo.length;
  plLandMarks();
  plKeepBar();
}
/* Right after an opening hand is dealt: keep it, or shuffle it back for seven new cards. */
function plKeepBar(){
  const k = $("#plKeep"), on = !PL.kept && PL.turn === 1 && !plHold && PL.z.hand.length > 0;
  if (!on){ k.hidden = true; return; }
  const lands = PL.z.hand.filter(id => plLand(plC(id))).length;
  k.innerHTML = `<span><b>${lands} land${lands === 1 ? "" : "s"}</b>${PL.mull ? `<small>Mulligan ${PL.mull}</small>` : "<small>Opening hand</small>"}</span><button class="btn" data-pa="mull" title="Shuffle this hand back and draw 7 new cards">Mulligan</button><button class="btn primary" data-pa="keep">Keep</button>`;
  if (k.hidden){ k.hidden = false; if (!REDUCED.matches) k.animate([{opacity: 0, transform: "translate(-50%,10px)"}, {opacity: 1, transform: "translate(-50%,0)"}], {duration: 220, easing: EASE}); }
}
/* A short line above the hand with something to press (it goes away by itself). */
let plSnackT = 0;
function plSnack(text, acts){
  const s = $("#plSnack"); s.innerHTML = `<span>${esc(text)}</span>${acts.map(([l, a]) => `<button class="btn sm" data-pa="${a}">${l}</button>`).join("")}`;
  s.hidden = false; $("#plKeep").classList.add("away"); clearTimeout(plSnackT); plSnackT = setTimeout(plHideSnack, 5500);
}
function plHideSnack(){ clearTimeout(plSnackT); const s = $("#plSnack"); if (s){ s.hidden = true; $("#plKeep").classList.remove("away"); } }
