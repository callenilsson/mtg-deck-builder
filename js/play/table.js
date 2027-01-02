"use strict";
/* Play: the table on screen. Measures the places (battlefield, hand, piles), draws every card at its place, the bar at the top (leave, undo, zoom, restart) and the turn / life / dice row by the piles.
   One element per visible card, whatever zone it is in: moving a card is only a new transform, so everything glides by itself. */
const PL_ICO = {
  restart: '<svg class="i" viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.5-5.8"/><path d="M20.4 3.4v4.4H16"/></svg>',
  untap: '<svg class="i" viewBox="0 0 24 24"><rect x="4" y="8" width="8.5" height="12.5" rx="1.6"/><path d="M12 3.6a8.6 8.6 0 0 1 8.3 8.8"/><path d="M17.6 10.2l2.7 2.6 2.4-2.9"/></svg>',
  tap: '<svg class="i" viewBox="0 0 24 24"><rect x="3.2" y="9.5" width="13" height="8.8" rx="1.6"/><path d="M12.5 4a8 8 0 0 1 8 7.8"/><path d="M17.8 9.6l2.7 2.6 2.3-2.9"/></svg>',
  mull: '<svg class="i" viewBox="0 0 24 24"><rect x="8" y="3.5" width="11" height="15" rx="2" transform="rotate(8 13.5 11)"/><path d="M4 9.5v9A2.5 2.5 0 0 0 6.5 21H14"/></svg>',
  tk: '<svg class="i" viewBox="0 0 24 24"><rect x="4.500" y="3" width="15" height="18" rx="2.400"/><path d="M12 8.500v7M8.500 12h7"/></svg>',
  foe: '<svg class="i" viewBox="0 0 24 24"><path d="M4 3.500L17 17M20 3.500L7 17M4 14l6 6M20 14l-6 6M7 17l-3.500 3.500M17 17l3.500 3.500"/></svg>',
  vme: VIEW_ICO(0, 1, true), vboth: VIEW_ICO(1, 1, true), vop: VIEW_ICO(1, 0, true),
  fit: '<svg class="i" viewBox="0 0 24 24"><path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/></svg>',
  help: '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9.300 9.300a2.800 2.800 0 1 1 4 2.700c-.900.450-1.300 1-1.300 1.900M12 17h.01"/></svg>',
  dots: '<svg class="i" viewBox="0 0 24 24" style="stroke-width:3"><path d="M5 12h.01M12 12h.01M19 12h.01"/></svg>',
  look: '<svg class="i" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4M11 8v6M8 11h6"/></svg>',
  dice: '<svg class="i" viewBox="0 0 24 24"><path d="M12 2.8l8 4.6v9.2l-8 4.6-8-4.6V7.400z"/><path d="M12 7.300l4.600 7.900H7.400zM12 2.800v4.500M20 16.600l-3.400-1.400M4 16.600l3.400-1.400"/></svg>',
  roll: '<svg class="i" viewBox="0 0 24 24"><rect x="4.500" y="8.500" width="11" height="11" rx="2.400" transform="rotate(-14 10 14)"/><path d="M8.300 12.200h.01M11.700 15.800h.01" style="stroke-width:2.600"/><path d="M14 4.300a7 7 0 0 1 6.300 6.400"/><path d="M18 8.700l2.300 2.200 2-2.400"/></svg>',
  sort: '<svg class="i" viewBox="0 0 24 24"><path d="M4 7h16M4 12h11M4 17h6"/></svg>',
  shuf: '<svg class="i" viewBox="0 0 24 24"><path d="M3 7h3.500c2 0 3.200 1 4.300 2.700l2.400 4.600C14.300 16 15.500 17 17.500 17H21M3 17h3.500c1.700 0 2.800-.700 3.700-2M13.800 9c.900-1.300 2-2 3.700-2H21M18 4l3 3-3 3M18 14l3 3-3 3"/></svg>',
  link: '<svg class="i" viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.700 0l3.200-3.200a4 4 0 0 0-5.700-5.700L12 6.300M14 10a4 4 0 0 0-5.700 0l-3.200 3.200a4 4 0 0 0 5.700 5.700L12 17.700"/></svg>',
  unlink: '<svg class="i" viewBox="0 0 24 24"><path d="M15.500 14.200l3.400-3.400a4 4 0 0 0-5.700-5.700L11 7.300M8.500 9.800l-3.400 3.400a4 4 0 0 0 5.700 5.700L13 16.700M4 4l16 16"/></svg>',
  heart: '<svg class="i" viewBox="0 0 24 24"><path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" fill="currentColor"/></svg>',
  top: '<svg class="i" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M12 8V2.500M9 5l3-3 3 3"/></svg>',
  bottom: '<svg class="i" viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="10" rx="2"/><path d="M12 16v5.500M9 19l3 3 3-3"/></svg>',
  lib: '<svg class="i" viewBox="0 0 24 24"><rect x="6" y="3" width="13" height="16" rx="2"/><path d="M4 7v12.5A1.5 1.5 0 0 0 5.5 21H16"/></svg>',
  gy: '<svg class="i" viewBox="0 0 24 24"><path d="M6 21V10a6 6 0 0 1 12 0v11M3.5 21h17M12 8.5v6M9.8 10.7h4.4"/></svg>',
  ex: '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M6 18L18 6"/></svg>',
  cz: '<svg class="i" viewBox="0 0 24 24"><path d="M4 18h16M4.5 15L3 7.5l5 3.5 4-6 4 6 5-3.5L19.5 15z"/></svg>',
  hand: '<svg class="i" viewBox="0 0 24 24"><rect x="3" y="7" width="8.5" height="13" rx="1.5" transform="rotate(-12 7.2 13.5)"/><rect x="11" y="5.5" width="8.5" height="13" rx="1.5" transform="rotate(8 15.2 12)"/></svg>',
  up: '<svg class="i" viewBox="0 0 24 24"><rect x="9" y="3.5" width="11" height="11" rx="2" fill="currentColor" fill-opacity=".3"/><path d="M6 9.5A2 2 0 0 0 4 11.5V18a2 2 0 0 0 2 2h6.5a2 2 0 0 0 2-2"/></svg>',
  behind: '<svg class="i" viewBox="0 0 24 24"><rect x="4" y="9.5" width="11" height="11" rx="2"/><path d="M9 6.5V5.5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-.5" fill="currentColor" fill-opacity=".3"/></svg>'
};
const PL_PILES = ["ex", "gy", "tk", "cz", "lib"];       // the ones you use most furthest right
let PG = null;            // the measured places (all in px inside #plStage)
let plHold = false;       // the hand isn't dealt yet (gathering and shuffling are on screen)
let plSel = 0;            // the card you tapped
const PLE = new Map();    // card id -> its element
const PLAT = new Map();   // card id -> the zone it was last drawn in (so a new element starts from there)
/* Hides something with a short fade (and a move) instead of in one blink. It counts as hidden at once. */
function plHide(el, move = "translateY(6px)", ms = 120){
  if (!el || el.hidden) return; const show = getComputedStyle(el).display; el.hidden = true; if (REDUCED.matches || !PL || PL.closing || document.visibilityState === "hidden") return;
  el._bye?.(); el.style.setProperty("display", show, "important"); el.style.pointerEvents = "none"; const base = getComputedStyle(el).transform, t = base === "none" ? "" : base;
  const a = el.animate([{opacity: 1}, {opacity: 0, transform: `${t} ${move}`}], {duration: ms, easing: "ease-in", fill: "forwards"});
  el._bye = () => { el._bye = null; a.cancel(); el.style.removeProperty("display"); el.style.pointerEvents = ""; }; a.onfinish = () => el._bye?.();
}
/* Shows it again, also while it is still fading. */
function plShow(el){ el._bye?.(); el.hidden = false; }
const plUiz = () => Math.max(.7, Math.min(1.4, (+UI.uiz || 100) / 100));
/* Tapped cards get a little smaller, so a turned card fits its own place in the row and covers no other. */
const PL_TAP = .78, plTapS = k => k && k.tap ? PL_TAP : 1;
const plClamp = (a, v, b) => Math.max(a, Math.min(b, v));

function plBuild(){
  const pile = z => `<div class="pl-pile" data-pz="${z}"><div class="pl-slot">${PL_ICO[z]}${z === "lib" ? '<i class="pl-stack"></i>' : ""}</div>${z === "lib" ? `<button class="lib-more" data-pa="libmenu" title="Look at the top, mill, exile, search, shuffle (or hold the library)" aria-label="More with the library">${PL_ICO.dots}</button>` : ""}
    <button class="pl-lbl" data-pa="pile:${z}" title="${z === "lib" ? "Look at the top, mill, exile, search, shuffle. Tap the pile itself to draw a card" : z === "cz" ? "Command zone" : z === "tk" ? "Spread the tokens out. Drop a token here to put it away" : `Look through the ${PLZ_NAME[z].toLowerCase()}`}"><b></b><span>${PLZ_SHORT[z]}</span></button></div>`;
  $("#play").innerHTML = `<div class="pl-ground"></div><div class="pl-in"><div class="pl-stage" id="plStage"><div class="pl-line"></div><div class="pl-divide"><b></b></div><div class="pl-dim"></div><div class="pl-floor"></div><div class="pl-side"></div><div class="pl-handzone"></div>${PL_PILES.map(pile).join("")}
      <div class="pl-game" id="plGame"><div class="pg-in">
        ${[0, 1].map(p => `<div class="pg-life l${p}"><button class="pg-who" data-pa="seat:${p}"><b></b><span></span></button><button data-pa="vlife:${p}:-1" aria-label="Lose 1 life">−</button><button class="pl-num" data-pa="vnum:${p}" title="Life. Press it for bigger steps" aria-label="Life"></button><button data-pa="vlife:${p}:1" aria-label="Gain 1 life">+</button></div>`).join("")}
        <button class="pg-dice" id="plDiceBtn" title="Drag a die onto the table or a card, to count anything you like. Or tap for one" aria-label="Add a die"><span><canvas></canvas><canvas></canvas><canvas></canvas></span><small>Drag a die</small></button>
        <button class="pg-next" data-pa="next" title="Next turn: untap everything and draw a card (N)"><span><small class="pl-turn"></small><b>Next turn</b></span></button></div></div>
      <button class="lib-more hand-more" id="plHandBtn" data-pa="handmenu" title="The whole hand: sort, discard, shuffle in" aria-label="The whole hand" hidden>${PL_ICO.dots}</button><button class="pl-fit" id="plFitBtn" data-pa="seeall" title="Show everything on the table (or double tap the empty table)" aria-label="Show everything on the table" hidden>${PL_ICO.fit}</button>
      <div class="pl-tokbar" id="plTokBar" hidden></div></div>
    <div class="pl-bar" id="plBar">
      <button class="pl-b" data-pa="close" title="Leave the table (Esc)" aria-label="Leave the table">${I.close}<span class="w1">Leave</span></button>
      <div class="pl-group"><button class="pl-b" data-pa="undo" title="Undo (Z)" aria-label="Undo">${I.undo}<span class="w1">Undo</span></button><button class="pl-b" data-pa="redo" title="Redo (Shift + Z)" aria-label="Redo">${I.undo}<span class="w1">Redo</span></button></div>
      <button class="pl-b" data-pa="untap" title="Untap everything (U)" aria-label="Untap everything">${PL_ICO.untap}<span class="w2">Untap all</span></button>
      <button class="pl-b" data-pa="restart" title="Restart: gather every card, shuffle and deal a new hand" aria-label="Restart">${PL_ICO.restart}<span class="w3">Restart</span></button>
      <span class="pl-gap"></span>
      <div class="pl-group pl-view" role="group" aria-label="What you see"><button class="pl-b" data-pa="view:me" title="Your side of the table, your hand" aria-label="Mine">${PL_ICO.vme}<span class="w5">Mine</span></button><button class="pl-b" data-pa="view:both" title="Both sides, the hand of whose turn it is" aria-label="Both">${PL_ICO.vboth}<span class="w5">Both</span></button><button class="pl-b" data-pa="view:op" title="The other side of the table, their hand" aria-label="Theirs">${PL_ICO.vop}<span class="w5">Theirs</span></button></div>
      <button class="pl-b" data-pa="foes" title="Play against another deck" aria-label="Play against another deck">${PL_ICO.foe}<span class="w4">Versus</span></button>
      <button class="pl-b" data-pa="help" title="How it works" aria-label="How it works">${PL_ICO.help}</button>
    </div>
    <div class="pl-keep" id="plKeep" hidden></div><div class="pl-snack" id="plSnack" hidden></div><div class="pl-keep pl-pickbar" id="plPickBar" role="toolbar" hidden></div></div>
    <div class="pl-tools" id="plTools" role="toolbar" hidden></div><div class="pl-tools" id="plLibTools" role="toolbar" aria-label="Library" hidden></div><div class="pl-tools pl-dietools" id="plDieTools" role="toolbar" hidden></div><div class="pl-peek" id="plPeek" hidden></div>
    <div class="pl-shade" id="plShade" hidden></div><div class="pl-panel" id="plPanel" role="dialog" hidden></div><div class="pl-look" id="plLook" hidden></div>`;
  plDiceBtnDraw();
}
/* ---------------- Places ---------------- */
function plMeasure(){
  const st = $("#plStage").getBoundingClientRect(), W = st.width, H = st.height, z = plUiz(), R = 88 / 63;
  const land = W > H && H < 500, wide = !land && W >= 760 && H >= 560, g = PG = {W, H, ox: st.left, oy: st.top, mode: land ? "land" : wide ? "wide" : "port", pile: {}, bf: PG && PG.bf, hand: PG && PG.hand}, gh = 58 * z;
  $("#play").dataset.mode = g.mode; $("#play").classList.toggle("vs", !!(PL && PL.o)); plFitTop(); const top = $("#plBar").getBoundingClientRect().height, box = $("#plGame").style;
  if (land){                                       // phones held sideways: like on a computer, everything at the bottom right, only lower
    g.hw = plClamp(52, H * .28 / R, 100); const hh = g.hw * R, lbl = 13 * z, gh = 42 * z, w = plClamp(290, W * .42, 400), cell = w / 5, tall = Math.max(hh + 14, gh + 30 * R + lbl + 13);
    g.pw = plClamp(30, (tall - gh - lbl - 13) / R, cell - 12); const ph = g.pw * R, x1 = W - w - 6, y = H - lbl - 4 - ph / 2;
    PL_PILES.forEach((k, i) => { g.pile[k] = {x: x1 + cell * (i + .5), y}; });
    g.hand = {x: 0, y: H - tall, w: x1 - 8, h: tall}; g.game = {x: x1 + 2, y: y - ph / 2 - 6 - gh, w: w - 2};
    g.bf = {x: 4, y: top + 3, w: W - 8, h: H - tall - 8 - top - 3};
  } else if (wide){                                // everything on the right of the hand: turn, life and dice, the piles under them
    g.hw = plClamp(84, H * .2 / R, 180); const hh = g.hw * R, bw = Math.min(W, 1900), x0 = (W - bw) / 2, gap = 14, lbl = 24 * z;
    g.pw = plClamp(30, (hh + 14 - lbl - 18 - gh) / R, g.hw * (W < 1100 ? .5 : .78)); const ph = g.pw * R, py = H - lbl - 8 - ph / 2, cw = Math.max(g.pw, 66 * z) + gap, x1 = x0 + bw - 8 - cw * 5;
    PL_PILES.forEach((k, i) => { g.pile[k] = {x: x1 + cw * (i + .5), y: py}; });
    g.hand = {x: x0 + 8, y: H - hh - 22, w: x1 - x0 - 20, h: hh + 22};
    g.bf = {x: 8, y: top + 6, w: W - 16, h: H - hh - 32 - top};
    g.game = {x: x1 + gap / 2, y: py - ph / 2 - 10 - gh, w: cw * 5 - gap};
  } else {                                         // phones upright: a slim row of piles above the hand, turn, life and dice above that
    g.hw = plClamp(54, Math.min(W * .235, H * .16 / R), 150); const hh = g.hw * R, lbl = 15 * z;
    g.pw = plClamp(30, Math.min(W * .115, H * .07), 64); const ph = g.pw * R, cell = W / 5, y = H - hh - 18 - lbl - ph / 2 - 3;
    PL_PILES.forEach((k, i) => { g.pile[k] = {x: (i + .5) * cell, y}; });
    g.hand = {x: 0, y: H - hh - 18, w: W, h: hh + 18}; g.game = {x: 8, y: y - ph / 2 - 9 - gh, w: W - 16};
    g.bf = {x: 4, y: top + 3, w: W - 8, h: g.game.y - 7 - top - 3};
  }
  Object.assign(box, {left: g.game.x + "px", top: g.game.y + "px"}); plFitGame();
  const area = Math.sqrt(g.bf.w * g.bf.h);
  g.bw1 = Math.min(plClamp(62, 42 + area * .084, 175), g.bf.w * .9, g.bf.h * .9 / R);
  // one size to read a card at, everywhere: picked on the table or in the hand, and under the mouse
  g.up = Math.max(g.hw * 1.12, Math.min(W * (wide ? .4 : .64), (H - top) * (land ? .74 : wide ? .48 : .46) / R, 320));
  plCamSet(); g.W0 = Math.ceil(Math.max(g.hw, g.bw, g.pw, g.up * .8)); g.H0 = g.W0 * R;           // elements are made at the biggest size used and scaled down: always sharp
  const s = $("#play").style;
  s.setProperty("--w0", g.W0 + "px"); s.setProperty("--h0", g.H0 + "px"); s.setProperty("--ks", (g.W0 / g.bw).toFixed(4)); s.setProperty("--ks3", (g.W0 / g.pw).toFixed(3)); s.setProperty("--ku", (g.W0 / g.up).toFixed(4)); s.setProperty("--dr", g.dr + "px"); s.setProperty("--plz", z);
  for (const k in g.pile){
    const el = $(`#plStage [data-pz="${k}"]`), p = g.pile[k];
    Object.assign(el.style, {left: p.x - g.pw / 2 + "px", top: p.y - g.pw * R / 2 + "px", width: g.pw + "px", height: g.pw * R + "px"});
  }
  s.setProperty("--lw", W / 5 + "px");
  const put = (el, r) => Object.assign(el.style, {left: r.x + "px", top: r.y + "px", width: r.w + "px", height: r.h + "px"});
  Object.assign($("#plTokBar").style, {left: g.hand.x + g.hand.w / 2 + "px", top: Math.min(H - 6, g.hand.y + g.hand.h - 6) + "px"});
  Object.assign($("#plFitBtn").style, {left: g.bf.x + g.bf.w - 46 * z + "px", top: g.bf.y + 6 + "px"});
  put($("#play .pl-line"), g.bf); put($("#play .pl-handzone"), g.hand);
  const fy = g.bf.y + g.bf.h + 3; put($("#play .pl-side"), g.mode === "port" ? {x: 0, y: 0, w: 0, h: 0} : {x: g.game.x - 6, y: fy, w: W, h: H - fy + 2}); put($("#play .pl-floor"), {x: 0, y: fy, w: W, h: H - fy + 2}); 
  Object.assign($("#plPickBar").style, {left: g.hand.x + g.hand.w / 2 + "px", bottom: "6px", maxWidth: g.hand.w - 12 + "px"});
  const low = g.mode === "port" ? g.game.y - 8 : g.hand.y - 4;      // the bottom edge of the free space above the hand and piles
  for (const el of [$("#plKeep"), $("#plSnack")]) Object.assign(el.style, {left: (g.mode === "port" ? W / 2 : g.hand.x + g.hand.w / 2) + "px", bottom: H - low + "px", maxWidth: Math.min(W, g.hand.w) - 12 + "px"});
}
/* ---------------- The camera ----------------
   The table has no edges: move around and zoom like on a map. Places and cards grow together, so nothing starts to overlap.
   A place is 0–1 on the part you see when the game starts, and may lie anywhere outside it. PCAM: z = how close, u, v = the place at the
   left and top edge of the view. PG.vf: where 0–1 lies on the screen now; PG.bf: the part of the screen the table shows in. */
const PCAM = {z: 1, u: 0, v: 0}, PL_ZMIN = .15, PL_ZMAX = 6;
const plCamHome = () => PL && PL.o ? plAtView() : Math.abs(PCAM.z - 1) < .01 && Math.abs(PCAM.u) < .004 && Math.abs(PCAM.v) < .004;
const plAtView = () => { const c = plVsCam(PL.view); return Math.abs(PCAM.z - c.z) < .01 && Math.abs(PCAM.u - c.u) < .01 && Math.abs(PCAM.v - c.v) < .01; };
/* Everything on the table, with the starting part: {x0, y0, x1, y1} in places. */
function plCamAll(){
  const g = PG, b = {x0: 0, y0: PL.o ? -1 : 0, x1: 1, y1: 1}, w = g.bw1 / g.bf.w / 2, h = g.bw1 * 88 / 63 / g.bf.h / 2, m = Math.max(w, h);
  const add = (x, y, dx, dy) => { b.x0 = Math.min(b.x0, x - dx); b.y0 = Math.min(b.y0, y - dy); b.x1 = Math.max(b.x1, x + dx); b.y1 = Math.max(b.y1, y + dy); };
  for (const id of PL.z.bf){ const k = plC(id), p = plXY(k); add(p.x, p.y, k.tap ? w * 1.1 : w, k.tap ? h * .56 : h); } for (const d of PL.dice) if (!d.on) add(d.x, d.y, w * .5, h * .4);
  return b;
}
function plCamSet(){
  const g = PG, c = PCAM, b = PL ? plCamAll() : {x0: 0, y0: 0, x1: 1, y1: 1}; c.z = plClamp(PL_ZMIN, c.z, PL_ZMAX);
  // you can go past everything, but never so far that you lose it
  const s = 1 / c.z; c.u = plClamp(b.x0 - s * .8, c.u, b.x1 - s * .2); c.v = plClamp(b.y0 - s * .8, c.v, b.y1 - s * .2);
  g.vf = {x: g.bf.x - c.u * g.bf.w * c.z, y: g.bf.y - c.v * g.bf.h * c.z, w: g.bf.w * c.z, h: g.bf.h * c.z};
  g.bw = g.bw1 * c.z; g.bh = g.bw * 88 / 63; g.dr = plClamp(20, g.bw1 * .28, 35) * c.z;
  const l = $("#play .pl-line"); if (l){ const st = 46 * c.z * 2 ** Math.round(-Math.log2(c.z)); l.style.setProperty("--gs", st.toFixed(2) + "px"); l.style.setProperty("--gx", ((g.vf.x - g.bf.x) % st).toFixed(1) + "px"); l.style.setProperty("--gy", ((g.vf.y - g.bf.y) % st).toFixed(1) + "px"); }
}
/* The whole table: everything that lies on it. */
function plCamFit(){ if (PL.o){ Object.assign(PCAM, plVsCam(PL.view)); return; } const b = plCamAll(); if (plCamOut()){ b.x0 -= .02; b.x1 += .02; b.y0 -= .02; b.y1 += .02; } const z = Math.min(1, 1 / (b.x1 - b.x0), 1 / (b.y1 - b.y0)); PCAM.z = z; PCAM.u = (b.x0 + b.x1 - 1 / z) / 2; PCAM.v = (b.y0 + b.y1 - 1 / z) / 2; }
/* Zoom so that the point under the fingers (or mouse) stays under them. */
function plCamAt(z, p, from = PCAM, q = p){
  const g = PG, u = from.u + (p.x - g.bf.x) / (g.bf.w * from.z), v = from.v + (p.y - g.bf.y) / (g.bf.h * from.z); z = plClamp(PL_ZMIN, z, PL_ZMAX);
  PCAM.z = z; PCAM.u = u - (q.x - g.bf.x) / (g.bf.w * z); PCAM.v = v - (q.y - g.bf.y) / (g.bf.h * z);
}
/* done: the gesture is over, so the cards are made sharp at their new size. */
let plCamT = 0;
function plCamDraw(done, glide){
  if (done) plGameLater();
  plCamSet(); $("#play").style.setProperty("--dr", PG.dr + "px"); plToolsHide(); $("#plDieTools").hidden = true;
  clearTimeout(plCamT); if (glide && !REDUCED.matches) plCamT = setTimeout(() => { if (PL && !PL.closing && !PZ && !(PD && PD.moved) && !(DD && DD.moved)) plCamDraw(true); }, 330); else if (done) plMeasure();
  plLayout(glide ? {} : {still: true}); plFitMark(); if (done) plSharpView();
}
const plCamOut = () => { if (PL.o) return false; const b = plCamAll(); return b.x0 < -.02 || b.y0 < -.02 || b.x1 > 1.02 || b.y1 > 1.02; };
/* Are there cards you can't see now? Then a small button shows them all. */
function plFitMark(){ const f = PG.bf, lost = !plHold && PL.z.bf.some(id => { const p = plBfPos(plC(id)); if (PL.o && PL.view !== "both" && plHalf(plC(id)) !== (PL.view === "op" ? 1 : 0)) return false; return p.x < f.x || p.x > f.x + f.w || p.y < f.y || p.y > f.y + f.h; }), b = $("#plFitBtn"); if (lost === !b.hidden) return; if (lost) plShow(b); else plHide(b, "scale(.8)", 120); }
const plSeeAll = () => { plCamFit(); plCamDraw(true, true); };
/* A card that lands outside the part you see: show the whole table. */
function plShowCard(id){ if (plZoneOf(id) !== "bf") return; const p = plBfPos(plC(id)), f = PG.bf; if (p.x < f.x || p.x > f.x + f.w || p.y < f.y || p.y > f.y + f.h){ plCamFit(); plCamDraw(true, true); } }
/* The bar, and the turn / life / dice row: what doesn't fit steps aside (words first, then the space around them); as a last resort they shrink a little. */
function plFit(el, steps, room){
  const set = z => { el.style.zoom = z; el.style.width = room / z + "px"; }; el.classList.remove(...steps); set(plUiz()); const over = () => el.scrollWidth > el.clientWidth + 1;
  for (const c of steps){ if (!over()) break; el.classList.add(c); }
  if (over()) set(plUiz() * el.clientWidth / el.scrollWidth * .99);
}
const plFitGame = () => plFit($("#plGame .pg-in"), ["g1", "g2"], PG.game.w);
/* The buttons at the top never move: the usual ones on the left, what you look at (its place stays empty when you play alone) and Versus on the right. */
function plFitTop(){ if (PG.game) plFitGame(); plFit($("#plBar"), ["s1", "s6", "s5", "s3", "s2", "s4"], PG.W); }
/* A place on the table, on the screen. What hangs on a card you drag goes with it. */
function plBfPos(k){
  const h = plHost(k); if (h && PD && PD.moved && PD.id === h.id && PD.c) return {x: PD.c.x, y: PD.c.y - plHangUp(k) * PG.bh};
  const p = plXY(k); return {x: PG.vf.x + p.x * PG.vf.w, y: PG.vf.y + p.y * PG.vf.h};
}
/* The hand: a gentle fan that squeezes together as it grows. */
function plHandPos(n){
  const g = PG, h = g.hand, hh = g.hw * 88 / 63, step = n > 1 ? Math.min(g.hw * (HOVER.matches ? 1.03 : .9), (h.w - g.hw - 20) / (n - 1)) : 0, mid = (n - 1) / 2, fan = Math.min(5, n * .7);
  return Array.from({length: n}, (_, i) => { const t = mid ? (i - mid) / mid : 0; return {x: h.x + h.w / 2 + (i - mid) * step, y: h.y + h.h - hh / 2 - g.hw * .06 - 6 + t * t * g.hw * .05, r: t * fan}; });
}
const plTilt = id => ((id * 37) % 7 - 3) * .9;      // piles look put down by hand
/* Where every visible card belongs right now. */
let plGrownWas = 0, plGrown = 0;          // the picked card that is shown big, at its place
/* Where it lies then: as close to its own place as the screen allows, upright, with room for its buttons. */
function plGrownAt(id){
  const g = PG, hh = g.up * 44 / 63, z = plZoneOf(id), k = plC(id), p = z === "bf" ? plBfPos(k) : g.pile.cz, hi = g.H - hh - 6, lo = Math.min(g.bf.y + hh + (z === "bf" ? 66 * plUiz() : 4), hi);
  return {x: plClamp(g.up / 2 + 6, p.x, g.W - g.up / 2 - 6), y: plClamp(lo, z === "bf" ? p.y : p.y + g.pw * 44 / 63 - hh, hi), r: 0, s: g.up / g.W0, z: 712, up: .55, down: false, zone: z};
}
/* Big and still small print: the large picture takes the place of the normal one. */
function plSharp(id, w = PG.up){
  const el = PLE.get(id), im = el && el._f.firstChild.querySelector("img"), src = plLarge(plC(id)); if (!im || !src || im.src === src || el._big === src || w * (devicePixelRatio || 1) < 500) return; el._big = src;
  const q = new Image(); q.onload = () => { if (im.isConnected && el._src === plImg(plC(id) || {card: {}})) im.src = src; }; q.onerror = () => { el._big = null; }; q.src = src;
}
/* Zoomed in far: the same for every card on the table in view. */
function plSharpView(){ const f = PG.bf; if (PG.bw * (devicePixelRatio || 1) < 500) return; for (const id of PL.z.bf){ const k = plC(id), p = plBfPos(k); if (!k.down && p.x > f.x - PG.bh / 2 && p.x < f.x + f.w + PG.bh / 2 && p.y > f.y - PG.bh / 2 && p.y < f.y + f.h + PG.bh / 2) plSharp(id, PG.bw); } }
function plGrow(id){ if (plGrown === id) return; plGrownWas = plGrown || plGrownWas; plGrown = id; $("#play").classList.toggle("reading", !!id); if (id) plSharp(id); if (PL && PG){ plLayout(); plPlaceTools(); } }
function plWant(){
  const g = PG, w = new Map(), z = PL.z, dragging = PD && PD.moved ? PD.id : 0;
  const seen = [], under = new Set(); for (const id of [...z.bf].reverse()){ const p = plBfPos(plC(id)); if (seen.some(q => Math.abs(q.x - p.x) + Math.abs(q.y - p.y) < g.bw * .08)) under.add(id); else seen.push(p); }          // (right under another card: together they throw one shadow, not a black one)
  z.bf.forEach((id, i) => { const k = plC(id); if (id === plGrown){ w.set(id, plGrownAt(id)); return; } const p = plBfPos(k); w.set(id, {...p, r: k.tap ? 90 : 0, s: g.bw * plTapS(k) / g.W0, z: 20 + i, low: under.has(id), down: k.down, zone: "bf"}); });
  if (!plHold){
    // the row at the bottom (row.js): the hand, or what is spread out; where a card would go is a free place (0)
    const row = (ids, over) => { const l = ids.filter(id => id !== dragging); if (PD && PD.moved && PD.over === over && PD.slot >= 0) l.splice(PD.slot, 0, 0); return l; };
    if (PLT){ z.hand.forEach((id, i) => { const p = plHandPos(z.hand.length)[i]; if (id !== dragging) w.set(id, {...p, y: p.y + g.hand.h + g.hw * .5, s: g.hw / g.W0, up: 0, z: 690 - Math.min(i, 80), down: false, zone: "hand"}); }); }          // (the hand: out of sight meanwhile)
    const ids = PLT ? plFanIds() : z.hand, l = row(ids, PLT ? PLT.set ? "fan" : "" : "hand"), zone = plRowZone(); plFanAt(l).forEach((t, i) => { const id = l[i]; if (!id) return; if (!PLT || PLE.has(id) || plFanNear(t)) w.set(id, {...t, down: false, zone}); else if (!plFillRaf) plFanFill(); });          // (those far out of sight are made later: plFanFill)
  }
  for (const q of ["gy", "ex"]) if (!PLT || PLT.z !== q) z[q].filter(id => id !== dragging).slice(-2).forEach((id, i, a) => w.set(id, {...g.pile[q], low: i < a.length - 1, r: plTilt(id), s: g.pw / g.W0, z: 480 + i, down: plC(id).down, zone: q}));
  const cz = z.cz.filter(id => id !== dragging);
  cz.slice(-3).forEach((id, i, a) => { if (id === plGrown){ w.set(id, plGrownAt(id)); return; } w.set(id, {x: g.pile.cz.x + (a.length > 1 ? (i - (a.length - 1) / 2) * g.pw * .3 : 0), y: g.pile.cz.y, r: 0, s: g.pw / g.W0, z: 480 + i, down: false, zone: "cz"}); });
  return w;
}
/* Where cards come from and go to that aren't shown one by one: a pile. */
function plPileAt(z){ const p = z && PG.pile[z]; return p ? {...p, s: PG.pw / PG.W0} : null; }
/* ---------------- Card elements ---------------- */
function plFaceHTML(k){
  const c = k.card, pt = k.alt ? "" : c.pt;
  return `<span class="pc-txt"><b>${esc(plName(k))}</b><small>${esc(String(c.type || "").slice(0, 60))}</small>${pt ? `<i>${esc(pt)}</i>` : ""}</span>${plImg(k) ? `<img src="${esc(plImg(k))}" alt="" draggable="false" decoding="sync" onerror="this.remove()">` : ""}`;
}
/* The backs: each deck's own, or Magic's. Against another deck the other one's cards carry theirs. */
function plBacks(){
  if (!PL) return; const again = () => plBacks(), of = g => { const u = g && g.d ? backUrl(g.d, again) : ""; return u ? `url("${u}")` : ""; }, set = (el, v) => { if (el._bk !== v){ el._bk = v; if (v) el.style.setProperty("--card-back", v); else el.style.removeProperty("--card-back"); } };
  const all = [PL, PL.o].map(of), mine = all[0], any = all.some(Boolean); set($("#play"), mine);
  for (const [id, el] of PLE){ const k = PL.cards.get(id); if (k) set(el, any && PL.o && (k.p || 0) !== PL.p ? all[1] || `url("${PL_BACK_PIC}")` : ""); }
}
function plNewEl(k){
  const el = document.createElement("div"); el.className = "pc"; el.dataset.pc = k.id;
  el.innerHTML = `<i class="pc-sh"></i><div class="pc-in"><div class="pc-f"><div class="pc-face">${plFaceHTML(k)}</div><div class="pc-back"></div></div></div>`;
  el._tok = k.tok; el._sh = el.firstChild; el._in = el.children[1]; el._f = el._in.firstChild; el._back = el._f.children[1]; el._src = plImg(k);
  PLE.set(k.id, el); $("#plStage").appendChild(el); return el;
}
/* The shadow is its own flat shape under the card: it turns and grows with it, but always falls the same way (down and a little to the right, like under the dice). up: how far the card is off the table, 0–1. */
function plShade(el, r, s, up = 0){ const w = s * PG.W0; el._sh.style.transform = `translate(${(w * (.02 + .06 * up)).toFixed(2)}px,${(w * (.05 + .13 * up)).toFixed(2)}px) rotate(${r}deg) scale(${s.toFixed(4)})`; }
/* When it starts to move (cards that follow each other wait their turn). */
function plWait(el, ms){ el.style.transitionDelay = el._in.style.transitionDelay = el._sh.style.transitionDelay = ms ? ms + "ms" : ""; }
/* A card that appears or goes without a place to come from: the card shrinks or grows a little, its shadow only fades. */
function plPop(el, show){ const o = show ? {duration: 220, easing: EASE} : {duration: 200, fill: "forwards"}, k = [{opacity: 0, transform: "scale(.7)"}, {opacity: 1, transform: "none"}], q = [{opacity: 0}, {opacity: 1}]; if (!show){ k.reverse(); q.reverse(); } el._f.animate(k, o); el._sh.animate(q, o); }
const plAtXY = t => `translate(${(t.x - PG.W0 / 2).toFixed(2)}px,${(t.y - PG.H0 / 2).toFixed(2)}px)`;
function plPut(el, t){
  el._t = t; el._ir = t.r; el._is = t.s; plShade(el, t.r, t.s, t.up || 0);
  el.style.transform = plAtXY(t);
  el._in.style.transform = `rotate(${t.r}deg) scale(${t.s.toFixed(4)})`;
}
/* Turning a card over: a quick 3D flip; the picture (or the back) changes when the card stands on its edge. */
function plFlip(el, down, k, delay = 0){
  const face = el._f.firstChild, src = plImg(k), other = src !== el._src;
  el._down = down; el._src = src; if (other) el._big = null;
  if (REDUCED.matches){ el.classList.toggle("down", down); if (other) face.innerHTML = plFaceHTML(k); return; }
  const o = {duration: 300, delay, easing: "ease-in-out", fill: "backwards"}, P = "perspective(900px) ";
  el._sh.animate([{opacity: 1}, {opacity: 0, offset: .4}, {opacity: 0, offset: .55}, {opacity: 1}], {duration: 320, delay});          // (standing on its edge it hardly throws one)
  if (other && !down && !el.classList.contains("down")){           // to its other face
    el._f.animate([{transform: P + "rotateY(0deg)"}, {transform: P + "rotateY(90deg)"}], {duration: 150, easing: "ease-in"}).onfinish = () => { face.innerHTML = plFaceHTML(k); el._f.animate([{transform: P + "rotateY(-90deg)"}, {transform: P + "rotateY(0deg)"}], {duration: 170, easing: "ease-out"}); };
    return;
  }
  if (other) face.innerHTML = plFaceHTML(k);
  el.classList.toggle("down", down);
  el._f.animate([{transform: P + "rotateY(180deg)"}, {transform: P + "rotateY(0deg)"}], o);
  el._back.animate(down ? [{opacity: 0}, {opacity: 0, offset: .5}, {opacity: 1, offset: .5}, {opacity: 1}] : [{opacity: 1}, {opacity: 1, offset: .5}, {opacity: 0, offset: .5}, {opacity: 0}], o);
}
let plFrom = null;        // {id, x, y, s}: a new card starts here instead of at its pile
/* Draws the cards: every card glides from where it is to where it belongs. o.deal: the last n cards in the hand come one after another. */
function plLayout(o = {}){
  if (!PL || !PG) return;
  const want = plWant(), fresh = [], drag = PD && PD.moved ? PD.id : 0, still = o.still || o.drag;
  for (const [id, t] of want){
    if (id === drag || PLE.has(id)) continue;
    const k = plC(id), el = plNewEl(k), was = PLAT.get(id), p = plFrom && plFrom.id === id ? plFrom : plPileAt(was);
    el.classList.add("still"); el._zone = was;
    if (plSeatFx && !p && !still && t.zone === "hand"){ plPut(el, {...t, y: t.y + PG.hand.h * 1.1}); el._down = false; el.style.zIndex = t.z; }        // the other player's hand comes up
    else if (t.zone === "fan" && !still && !plFanSeen(t)) plPut(el, t);          // (further along the row than you can see: it just lies there)
    else if (p && !still){ plPut(el, {x: p.x, y: p.y, r: t.zone === "fan" && PLT.z !== "tk" ? plTilt(PLT.ids[0]) : 0, s: p.s}); el._down = was === "lib" || (was === "ex" && t.down); el.style.zIndex = 900; }
    else { plPut(el, t); el._down = t.down; if (!still && !REDUCED.matches) plPop(el, true); }
    el.classList.toggle("down", el._down); fresh.push(el);
  }
  plFrom = null; if (fresh.length){ $("#plStage").offsetWidth; fresh.forEach(el => el.classList.remove("still")); }       // one single measure for all of them
  const dealFrom = o.deal ? PL.z.hand.length - o.deal : 1e9;
  // many cards that turn or move at once follow each other quickly, like a wave
  const go = still ? [] : [...PLE].filter(([id, el]) => { if (id === drag || el._gone || !el._t) return false; const t = want.get(id); return t ? (el._zone === "bf" || t.zone === "bf") && (el._zone !== t.zone || el._t.r !== t.r) : el._zone === "bf"; }).map(([, el]) => el).sort((a, b) => a._t.x - b._t.x);
  const late = el => { const i = go.length > 2 ? go.indexOf(el) : -1; return i > 0 ? Math.round(i * Math.min(26, 240 / go.length)) : 0; };
  const sees = PLT ? [...want.values()].filter(t => t.zone === "fan" && plFanSeen(t)).length : 0, gapLate = Math.min(26, 270 / Math.max(1, sees)), plFanLate = i => Math.min(i, sees) * gapLate;          // (a pile that opens: one after the other, evenly to the last one you see)
  const lands = []; if (want.size) setTimeout(() => { for (const [el, down] of lands) if (el._zT === -1) down(); }, 600);          // (a row that opens: all its cards at the same moment, or on a slow phone some would change places for an instant)
  for (const [id, el] of [...PLE]){
    if (id === drag) continue;
    const k = plC(id), t = want.get(id);
    el.classList.toggle("still", !!still);
    if (!t){                                        // deeper in a pile, back in the library, or gone
      if (el._gone) continue;
      const zn = k ? plZoneOf(id) : el._tok ? "tk" : null, p = plPileAt(zn), wait_ = still ? 0 : late(el);
      plWait(el, wait_);
      el._gone = setTimeout(() => { el.remove(); if (PLE.get(id) === el) PLE.delete(id); }, REDUCED.matches || still ? 0 : 300 + wait_);
      if (el._zone === "fan" && p && !still){          // back into its pile, in the order it lay in
        if (!plFanSeen(el._t)){ clearTimeout(el._gone); el.remove(); PLE.delete(id); continue; }
        el.style.zIndex = el._under ? 474 : plFanSeen(el._t) < 2 ? el._t.z : 290 + el._t.z; plPut(el, {x: p.x, y: p.y, r: 0, s: p.s}); if (zn === "lib" && !el._down) plFlip(el, true, k);          // (to the bottom: in under the pile)
      }
      else if (p && el._zone !== zn){ el.style.zIndex = 900; plPut(el, {x: p.x, y: p.y, r: 0, s: p.s}); if (zn === "lib" && !el._down) plFlip(el, true, k); }
      else if (k && !zn && PL.o && !still && el._zone === "hand" && plSeatFx) plPut(el, {...el._t, y: el._t.y + PG.hand.h * 1.1});          // the other player's hand goes down
      else if (k && !zn && PL.o && !still && !plSeatFx){ const q = plScoreAt(k.p || 0); el.style.zIndex = 900; plPut(el, {...q, r: 0, s: .12}); }                        // to a pile of its owner that isn't on the screen
      else if (!p && !REDUCED.matches && !still) plPop(el, false);
      el._zone = zn; continue;
    }
    if (el._gone){ clearTimeout(el._gone); el._gone = 0; }
    const i = t.zone === "hand" ? PL.z.hand.indexOf(id) - dealFrom : -1, delay = i > 0 ? Math.min(i, 9) * 42 : i === 0 ? 0 : t.zone === "fan" && el._zone !== "fan" ? plFanLate(PLT.ids.indexOf(id)) : late(el);
    plWait(el, delay);
    if (el._zone !== t.zone && !still){ el._busy = performance.now() + 300 + delay; el.style.zIndex = t.zone === "hand" || (t.zone === "fan" && plFanSeen(t) < 2) ? t.z : 900 + (t.z % 100); clearTimeout(el._zT); const down = () => { el.style.zIndex = el._t.z; el.classList.remove("fly"); }; if (t.zone === "fan"){ el._zT = -1; lands.push([el, down]); } else el._zT = setTimeout(down, 300 + delay); }          // (a row keeps its order from the start: each card lies over the next one)
    else if (!el._zT || el._zone === t.zone){ clearTimeout(el._zT); el.style.zIndex = t.z; }
    el._zone = t.zone; el.className = `pc in-${t.zone}${still ? " still" : ""}${el._down ? " down" : ""}${id === plSel ? " sel" : ""}${id === plGrown ? " grown quick" : id === plGrownWas ? " quick" : ""}${k.tap && t.zone === "bf" ? " tapped" : ""}${t.low ? " low" : ""}${el._busy > performance.now() ? " fly" : ""}`;
    plPut(el, t); if (PLS && PLS.has(id)) el.classList.add("picked");
    const tax = k.cast && t.zone === "cz" ? "+" + 2 * k.cast : ""; if ((el._f.dataset.tax || "") !== tax) el._f.dataset.tax = tax;
    if (el._down !== t.down || el._src !== plImg(k)) plFlip(el, t.down, k, delay);
  }
  plDiceLayout(still || o.drag); plVsLine(still);
  { const b = $("#plHandBtn"), n = PL.z.hand.length, on = n && !PLT && !plHold; if (on){ const g = PG, z = plUiz(), p = plTokPos(n)[0]; b.style.left = plClamp(g.hand.x + 17 * z, p.x - g.hw * .5 + 5, g.hand.x + g.hand.w) + "px"; b.style.top = g.H - 17 * z + "px"; } if (!!on === b.hidden){ if (on){ plShow(b); if (!still && !REDUCED.matches) b.animate([{opacity: 0}, {opacity: 1}], {duration: 200, delay: o.deal > 1 ? 320 : 120, fill: "backwards"}); } else plHide(b, "", 90); } }
  PLAT.clear(); for (const zn in PL.z) for (const id of PL.z[zn]) PLAT.set(id, zn);
  if (still){ $("#plStage").offsetWidth; PLE.forEach(el => el.classList.remove("still")); PLD.forEach((el, id) => { if (!(DD && DD.id === id)) el.classList.remove("still"); }); }       // (measured first: nothing glides)
  else PLD.forEach((el, id) => { if (el.classList.contains("still") && !(DD && DD.id === id) && !(PD && PD.moved)) requestAnimationFrame(() => el.classList.remove("still")); });
}
/* Everything after a change: cards, counts, the bar, the open panel. */
function plDraw(o){
  if (!PL) return; plGameLater(); plVsSync();
  if (plSel && !(plC(plSel) && (plInFan(plSel) || ["bf", "hand", "cz", "tk"].includes(plZoneOf(plSel))))) plSelect(0); if (PLT && PLT.z !== "tk" && !PL.z[PLT.z].length) plTokClose();
  if (plDieSel && !plDie(plDieSel)) plDieSelect(0);
  plLayout(o); plMarks(); plBacks(); if (PLS) plPickDraw(); plPlaceTools(); if (!$("#plDieTools").hidden) plDieTools(); plPanelRefresh(); plSharpView();
}
function plMarks(){
  const z = PL.z, n = {lib: z.lib.length + (plHold ? z.hand.length : 0), gy: z.gy.length, ex: z.ex.length, cz: z.cz.length, tk: plTokPile().length};
  for (const k in n){ const p = $(`#plStage [data-pz="${k}"]`); { const b = p.querySelector(".pl-lbl b"), t = String(n[k]); if (b.textContent !== t){ const first = b.textContent === ""; b.textContent = t; if (!first && !plHold && !plSeatFx && !REDUCED.matches) b.animate([{transform: "scale(1.45)", color: "var(--gold)"}, {transform: "none"}], {duration: 260, easing: "ease-out"}); } } p.classList.toggle("has", n[k] > 0); }
  const tp = plTokPile().slice(0, 3).reverse(), sig = tp.map(c => c.name + c.id).join("|"), slot = $('#plStage [data-pz="tk"] .pl-slot');
  if (slot._sig !== sig){ slot._sig = sig; slot.innerHTML = PL_ICO.tk + tp.map((c, i) => `<span class="tk-c" style="--r:${(i - tp.length + 1) * 7}deg"><b>${esc(c.name)}</b>${imgOf(c) ? `<img src="${esc(imgOf(c))}" alt="" draggable="false" onerror="this.remove()">` : ""}</span>`).join(""); }
  const d = Math.min(7, Math.ceil(n.lib / 14)); $("#play .pl-stack").style.boxShadow = Array.from({length: d}, (_, i) => `${(i + 1) * .7}px ${(i + 1) * .9}px 0 ${i % 2 ? "#0a0d18" : "#2b3557"}`).join(",") || "none";
  const t = $("#play .pl-turn"), txt = `Turn ${PL.turn}`;
  const refit = t.textContent.length !== txt.length | plLives();
  t.textContent = txt;
  if (refit) plFitTop();
  for (const q of ["tk", "gy", "ex", "lib"]) $(`#plStage [data-pz="${q}"]`).classList.toggle("open", !!PLT && PLT.z === q); $("#play").classList.toggle("lib-out", !!PLT && PLT.z === "lib" && PLT.ids.length === z.lib.length);
  $('#play [data-pa="undo"]').disabled = !PL.undo.length; $('#play [data-pa="redo"]').disabled = !PL.redo.length; plFitMark();
  plVsMarks(); plKeepBar(); plSeatFx = false;
}
/* Everyone's life (one box alone, two against another deck: with the names and how many cards they hold). True when the row has to be measured again. */
function plLives(){
  let refit = false; for (const p of PL.o ? [0, 1] : [0]){
    const q = plSide(p), box = $(`#play .pg-life.l${p}`), n = box.querySelector(".pl-num"), num = String(q.life); refit = refit || n.textContent.trim().length !== num.length;
    if (n.textContent.trim() !== num) n.innerHTML = `${PL_ICO.heart}<b>${num}</b>`; n.classList.toggle("low", q.life <= 5); if (!PL.o) continue;
    const w = box.querySelector(".pg-who"), h = `<b>${esc(plWho(p))}</b><span>${PL_ICO.hand}${q.z.hand.length}</span>`; if (w._h !== h){ w._h = h; w.innerHTML = h; w.title = `Show ${plWhose(p)} hand and piles`; } box.classList.toggle("on", PL.who === p); box.classList.toggle("seat", PL.p === p);
  }
  if (!PL.o) $("#play .pg-life.l0").classList.remove("on", "seat"); return refit;
}
/* Right after an opening hand is dealt: keep it, or shuffle it back for seven new cards. */
function plKeepBar(){
  const k = $("#plKeep"), on = !PLS && !PL.kept && PL.turn === 1 && !plHold && PL.z.hand.length > 0;
  if (!on){ if (PLS || PL.closing || plHold) k.hidden = true; else plHide(k, "translateY(8px)", 130); return; }
  const lands = PL.z.hand.filter(id => plLand(plC(id))).length;
  k.innerHTML = `<span><b>${lands} land${lands === 1 ? "" : "s"}</b>${PL.mull ? `<small>Mulligan ${PL.mull}</small>` : "<small>Opening hand</small>"}</span><button class="btn" data-pa="mull" title="Shuffle this hand back and draw 7 new cards">Mulligan</button><button class="btn primary" data-pa="keep">Keep</button>`;
  if (k.hidden){ plShow(k); if (!REDUCED.matches) k.animate([{opacity: 0, transform: "translate(-50%,10px)"}, {opacity: 1, transform: "translate(-50%,0)"}], {duration: 220, easing: EASE}); }
}
/* A short line above the hand with something to press (it goes away by itself). */
let plSnackT = 0;
function plSnack(text, acts, stay){
  const s = $("#plSnack"); s.innerHTML = `<span>${esc(text)}</span>${acts.map(([l, a]) => `<button class="btn sm" data-pa="${a}">${l}</button>`).join("")}`;
  plShow(s); $("#plKeep").classList.add("away"); clearTimeout(plSnackT); if (!stay) plSnackT = setTimeout(plHideSnack, 5500);
}
function plHideSnack(){ clearTimeout(plSnackT); const s = $("#plSnack"); if (s){ plHide(s, "translateY(8px)", 130); $("#plKeep").classList.remove("away"); } }
/* A new turn: its number passes over the table for a moment. */
const plTurnFx = n => plBanner(`Turn ${n}`);
function plBanner(text, sub){
  $("#play .pl-turnfx")?.remove(); if (REDUCED.matches) return; const f = PG.bf, el = document.createElement("div"); el.className = "pl-turnfx"; el.innerHTML = `<i></i><b>${text}${sub ? `<small>${sub}</small>` : ""}</b><i></i>`;
  Object.assign(el.style, {left: f.x + f.w / 2 + "px", top: f.y + f.h * (!PL.o ? .42 : PL.view !== "both" ? .4 : PL.who ? .25 : .74) + "px"}); $("#play .pl-in").appendChild(el); const wide = el.offsetWidth; if (wide > PG.W - 24) el.style.zoom = (PG.W - 24) / wide; const T = "translate(-50%,-50%)";
  el.animate([{opacity: 0, transform: T + " scale(.86)"}, {opacity: 1, transform: T, offset: .2, easing: "linear"}, {opacity: 1, transform: T + " scale(1.02)", offset: .68, easing: "ease-in"}, {opacity: 0, transform: T + " scale(1.06)"}], {duration: 1000, easing: "ease-out"}).onfinish = () => el.remove();
}
/* Life going up or down: how much, added up while you keep pressing. */
let plLifeN = 0, plLifeT = 0;
function plLifeFx(n, box){
  let el = box.querySelector(".pg-delta"); plLifeN = el ? plLifeN + n : n; clearTimeout(plLifeT); if (!el){ el = document.createElement("span"); el.className = "pg-delta"; box.appendChild(el); }
  el.textContent = plLifeN > 0 ? `+${plLifeN}` : plLifeN < 0 ? `−${-plLifeN}` : "0"; el.classList.toggle("up", plLifeN > 0);
  if (!REDUCED.matches) box.querySelector(".pl-num").animate([{transform: "scale(1.14)"}, {transform: "none"}], {duration: 200, easing: "ease-out"});
  plLifeT = setTimeout(() => el.remove(), 1200);
}
/* Once, for newcomers: what the dice are for. */
function plDiceHint(){
  if (UI.playDice) return; UI.playDice = true; saveUI(); const b = $("#plDiceBtn").getBoundingClientRect(), el = document.createElement("div"); el.className = "pl-hint"; el.innerHTML = "<b>Count anything with dice</b>Drag one onto the table or a card";
  $("#play").appendChild(el); const r = el.getBoundingClientRect(), x = plClamp(8, b.left + b.width / 2 - r.width / 2, innerWidth - r.width - 8), down = b.top < innerHeight / 2; Object.assign(el.style, {left: x + "px", top: (down ? b.bottom + 10 : b.top - r.height - 10) + "px"}); el.classList.toggle("down", down); el.style.setProperty("--ax", b.left + b.width / 2 - x + "px");
  if (!REDUCED.matches) el.animate([{opacity: 0, transform: `translateY(${down ? -8 : 8}px)`}, {opacity: 1, transform: "none"}], {duration: 220, easing: EASE});
  const off = () => { el.remove(); removeEventListener("pointerdown", off, true); }; setTimeout(() => addEventListener("pointerdown", off, true), 50); setTimeout(off, 9000);
}
