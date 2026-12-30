"use strict";
/* Play: the table on screen. Measures the places (battlefield, hand, piles), draws every card at its place, and the bar at the top.
   One element per visible card, whatever zone it is in: moving a card is only a new transform, so everything glides by itself. */
const PL_ICO = {
  play: '<svg class="i" viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2.4"/><path d="M10 8.6v6.8l5.4-3.4z" fill="currentColor"/></svg>',
  restart: '<svg class="i" viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.5-5.8"/><path d="M20.4 3.4v4.4H16"/></svg>',
  untap: '<svg class="i" viewBox="0 0 24 24"><rect x="4" y="8" width="8.5" height="12.5" rx="1.6"/><path d="M12 3.6a8.6 8.6 0 0 1 8.3 8.8"/><path d="M17.6 10.2l2.7 2.6 2.4-2.9"/></svg>',
  tap: '<svg class="i" viewBox="0 0 24 24"><rect x="3.2" y="9.5" width="13" height="8.8" rx="1.6"/><path d="M12.5 4a8 8 0 0 1 8 7.8"/><path d="M17.8 9.6l2.7 2.6 2.3-2.9"/></svg>',
  mull: '<svg class="i" viewBox="0 0 24 24"><rect x="8" y="3.5" width="11" height="15" rx="2" transform="rotate(8 13.5 11)"/><path d="M4 9.5v9A2.5 2.5 0 0 0 6.5 21H14"/></svg>',
  token: '<svg class="i" viewBox="0 0 24 24"><rect x="4.5" y="3" width="15" height="18" rx="2.4"/><path d="M12 8.5v7M8.5 12h7"/></svg>',
  dots: '<svg class="i" viewBox="0 0 24 24" style="stroke-width:3"><path d="M5 12h.01M12 12h.01M19 12h.01"/></svg>',
  look: '<svg class="i" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4M11 8v6M8 11h6"/></svg>',
  count: '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 8.2v7.6M8.2 12h7.6"/></svg>',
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
    <button class="pl-lbl" data-pa="pile:${z}" title="${z === "lib" ? "Library: draw, look at the top, search, shuffle" : z === "cz" ? "Command zone" : `Look through the ${PLZ_NAME[z].toLowerCase()}`}"><b></b><span>${PLZ_SHORT[z]}</span>${z === "lib" ? PL_ICO.dots : ""}</button></div>`;
  $("#play").innerHTML = `<div class="pl-in"><div class="pl-stage" id="plStage"><div class="pl-line"></div><div class="pl-handzone"></div>${["cz", "ex", "gy", "lib"].map(pile).join("")}</div>
    <div class="pl-bar" id="plBar">
      <button class="pl-b" data-pa="close" title="Leave the table (Esc)" aria-label="Leave the table">${I.close}</button>
      <button class="pl-b pl-next" data-pa="next" title="Next turn: untap everything and draw a card (N)"><span class="pl-turn"></span><span class="w1">Next</span>${I.right}</button>
      <div class="pl-life" title="Life. Press the number for more counters"><button data-pa="life:-1" aria-label="Lose 1 life">−</button><button class="pl-num" data-pa="player" aria-label="Life and your counters"></button><button data-pa="life:1" aria-label="Gain 1 life">+</button></div>
      <button class="pl-b o1" data-pa="untap" title="Untap everything (U)">${PL_ICO.untap}<span class="w3">Untap all</span></button>
      <button class="pl-b o1" data-pa="tokens" title="Put a token or a copy of any card on the table">${PL_ICO.token}<span class="w3">Tokens</span></button>
      <span class="pl-gap"></span>
      <button class="pl-b" data-pa="undo" title="Undo (Z)" aria-label="Undo">${I.undo}<span class="w3">Undo</span></button>
      <button class="pl-b o1 pl-mull" data-pa="mull" title="Mulligan: shuffle your hand back and draw 7 new cards">${PL_ICO.mull}<span class="w3">Mulligan</span></button>
      <button class="pl-b" data-pa="restart" title="Restart: gather every card, shuffle and deal a new hand" aria-label="Restart">${PL_ICO.restart}<span class="w2">Restart</span></button>
      <button class="pl-b" data-pa="more" title="More: dice, card size, new hand…" aria-label="More">${PL_ICO.dots}</button>
    </div>
    <div class="pl-pc" id="plPc"></div><div class="pl-keep" id="plKeep" hidden></div><div class="pl-snack" id="plSnack" hidden></div></div>
    <div class="pl-tools" id="plTools" role="toolbar" hidden></div><img class="pl-peek" id="plPeek" alt="" hidden>
    <div class="pl-shade" id="plShade" hidden></div><div class="pl-panel" id="plPanel" role="dialog" hidden></div><div class="pl-look" id="plLook" hidden></div>`;
}
/* ---------------- Places ---------------- */
function plMeasure(){
  plFitBar();
  const st = $("#plStage").getBoundingClientRect(), W = st.width, H = st.height, z = plUiz(), top = $("#plBar").getBoundingClientRect().height, S = (+UI.playSize || 100) / 100;
  const land = W > H && H < 500, wide = !land && W >= 760 && H >= 560, g = {W, H, ox: st.left, oy: st.top, mode: land ? "land" : wide ? "wide" : "port", pile: {}}, R = 88 / 63;
  if (land){                                       // phones held sideways: piles in a slim column on the right
    g.hw = plClamp(52, H * .28 / R, 100); const hh = g.hw * R, lbl = 15 * z, cell = (H - top - 6) / 4;
    g.pw = plClamp(30, (cell - lbl - 8) / R, 62); const col = Math.max(g.pw, 54 * z) + 14;
    ["cz", "ex", "gy", "lib"].forEach((k, i) => { g.pile[k] = {x: W - col / 2, y: top + 4 + i * cell + g.pw * R / 2}; });
    g.hand = {x: 0, y: H - hh - 10, w: W - col, h: hh + 10};
    g.bf = {x: 4, y: top + 3, w: W - col - 6, h: H - hh - 16 - top};
  } else if (wide){                                // piles on both sides of the hand
    g.hw = plClamp(84, H * .2 / R, 180); const hh = g.hw * R, bw = Math.min(W, 1900), x0 = (W - bw) / 2, gap = 14;
    g.pw = g.hw * (W < 1100 ? .6 : .8); const ph = g.pw * R, lbl = 24 * z, py = H - lbl - 8 - ph / 2, cw = Math.max(g.pw, 66 * z) + gap;
    g.pile.cz = {x: x0 + cw / 2 + 8, y: py}; ["lib", "gy", "ex"].forEach((k, i) => { g.pile[k] = {x: x0 + bw - cw * (i + .5) - 8, y: py}; });
    g.hand = {x: x0 + cw + 16, y: H - hh - 22, w: bw - cw * 4 - 32, h: hh + 22};
    g.bf = {x: 8, y: top + 6, w: W - 16, h: H - hh - 32 - top};
  } else {                                         // phones upright: a slim row of piles above the hand
    g.hw = plClamp(54, Math.min(W * .235, H * .16 / R), 150); const hh = g.hw * R;
    g.pw = plClamp(32, Math.min(W * .108, H * .075), 64); const ph = g.pw * R, cell = W / 4, y = H - hh - 20 - ph / 2 - 6;
    ["cz", "ex", "gy", "lib"].forEach((k, i) => { g.pile[k] = {x: i * cell + g.pw / 2 + 7, y}; });
    g.lblW = cell - g.pw - 14;
    g.hand = {x: 0, y: H - hh - 20, w: W, h: hh + 20};
    g.bf = {x: 4, y: top + 3, w: W - 8, h: y - ph / 2 - 8 - top};
  }
  const area = Math.sqrt(g.bf.w * g.bf.h);
  g.bw = Math.min(plClamp(58, 40 + area * .072, 160) * S, g.bf.w * .9, g.bf.h * .9 / R); g.bh = g.bw * R;
  g.W0 = Math.ceil(Math.max(g.hw, g.bw, g.pw)); g.H0 = g.W0 * R;           // elements are made at the biggest size used and scaled down: always sharp
  PG = g;
  const s = $("#play").style;
  s.setProperty("--w0", g.W0 + "px"); s.setProperty("--h0", g.H0 + "px"); s.setProperty("--ks", (g.W0 / g.bw).toFixed(4)); s.setProperty("--cf", plClamp(9.5, g.bw * .128, 16).toFixed(1) + "px"); s.setProperty("--plz", z);
  $("#play").dataset.mode = g.mode;
  for (const k in g.pile){
    const el = $(`#plStage [data-pz="${k}"]`), p = g.pile[k];
    Object.assign(el.style, {left: p.x - g.pw / 2 + "px", top: p.y - g.pw * R / 2 + "px", width: g.pw + "px", height: g.pw * R + "px"});
    el.style.setProperty("--lw", g.mode === "port" ? g.lblW + "px" : "");
  }
  const put = (el, r) => Object.assign(el.style, {left: r.x + "px", top: r.y + "px", width: r.w + "px", height: r.h + "px"});
  put($("#play .pl-line"), g.bf); put($("#play .pl-handzone"), g.hand);
  Object.assign($("#plPc").style, {left: g.bf.x + 6 + "px", top: g.bf.y + 6 + "px", maxWidth: g.bf.w - 12 + "px"});
  const low = g.mode === "port" ? g.pile.lib.y - g.pw * R / 2 - 10 : g.hand.y - 4;      // the bottom edge of the free space above the hand and piles
  for (const el of [$("#plKeep"), $("#plSnack")]) Object.assign(el.style, {left: (g.mode === "port" ? W / 2 : g.hand.x + g.hand.w / 2) + "px", bottom: H - low + "px", maxWidth: Math.min(W, g.hand.w) - 12 + "px"});
}
/* The bar: what doesn't fit steps aside (words first, then buttons that are also under "…"); as a last resort it shrinks a little. */
function plFitBar(){
  const b = $("#plBar"), steps = ["s1", "s2", "s3", "s4", "s5", "s6"];
  b.classList.remove(...steps); b.style.zoom = plUiz(); const over = () => b.scrollWidth > b.clientWidth + 1;
  for (const c of steps){ if (!over()) break; b.classList.add(c); }
  if (over()) b.style.zoom = plUiz() * b.clientWidth / b.scrollWidth * .99;
}
const plBfPos = k => {                             // where it was put, but always fully on the battlefield
  const g = PG, hw = (k.tap ? g.bh : g.bw) / 2, hh = (k.tap ? g.bw : g.bh) / 2;
  return {x: g.bf.x + plClamp(Math.min(hw, g.bf.w / 2), k.x * g.bf.w, Math.max(g.bf.w - hw, g.bf.w / 2)), y: g.bf.y + plClamp(Math.min(hh, g.bf.h / 2), k.y * g.bf.h, Math.max(g.bf.h - hh, g.bf.h / 2))};
};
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
    list.forEach((id, i) => { const p = pos[gap >= 0 && i >= gap ? i + 1 : i], up = id === plSel; w.set(id, {x: p.x, y: p.y - (up ? g.hw * .22 : 0), r: up ? 0 : p.r, s: g.hw / g.W0, z: up ? 690 : 600 + i, down: false, zone: "hand"}); });
  }
  for (const q of ["gy", "ex"]) z[q].filter(id => id !== dragging).slice(-2).forEach((id, i) => w.set(id, {...g.pile[q], r: plTilt(id), s: g.pw / g.W0, z: 2 + i, down: plC(id).down, zone: q}));
  const cz = z.cz.filter(id => id !== dragging);
  cz.slice(-3).forEach((id, i, a) => w.set(id, {x: g.pile.cz.x + (a.length > 1 ? (i - (a.length - 1) / 2) * g.pw * .3 : 0), y: g.pile.cz.y, r: 0, s: g.pw / g.W0, z: 2 + i, down: false, zone: "cz"}));
  return w;
}
/* ---------------- Card elements ---------------- */
function plFaceHTML(k){
  const c = k.card, pt = k.alt ? "" : c.pt;
  return `<span class="pc-txt"><b>${esc(plName(k))}</b><small>${esc(String(c.type || "").slice(0, 60))}</small>${pt ? `<i>${esc(pt)}</i>` : ""}</span>${plImg(k) ? `<img src="${esc(plImg(k))}" alt="" draggable="false" decoding="sync" onerror="this.remove()">` : ""}`;
}
function plNewEl(k){
  const el = document.createElement("div"); el.className = "pc"; el.dataset.pc = k.id;
  el.innerHTML = `<div class="pc-in"><div class="pc-f"><div class="pc-face">${plFaceHTML(k)}</div><div class="pc-back"></div></div><div class="pc-cnt"></div></div>`;
  el._in = el.firstChild; el._f = el._in.firstChild; el._back = el._f.lastChild; el._cnt = el._in.lastChild; el._src = plImg(k); el._cn = "";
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
const PL_KW = {"First strike": "1st strike", "Double strike": "2× strike", "Indestructible": "Indestr.", "Can’t be blocked": "Unblock."};
function plChip(c){
  if (c.kw) return `<i class="kw">${esc(PL_KW[c.n] || c.n)}</i>`;
  if (c.n === "+1/+1") return `<i class="plus">+${c.v}/+${c.v}</i>`;
  if (c.n === "−1/−1") return `<i class="minus">−${c.v}/−${c.v}</i>`;
  return `<i><b>${c.v}</b> ${esc(c.n)}</i>`;
}
function plChips(el, k, zone){
  const show = zone === "bf" || zone === "ex" ? k.cnt : [], sig = zone === "bf" ? JSON.stringify(show) : ""; if (sig === el._cn) return;
  el._cn = sig; const list = [...show].sort((a, b) => !!a.kw - !!b.kw), room = 7;
  el._cnt.innerHTML = sig ? list.slice(0, list.length > room ? room - 1 : room).map(plChip).join("") + (list.length > room ? `<i class="kw">+${list.length - room + 1}</i>` : "") : "";
}
/* Draws the cards: every card glides from where it is to where it belongs. o.deal: the last n cards in the hand come one after another. */
function plLayout(o = {}){
  if (!PL || !PG) return;
  const want = plWant(), fresh = [], drag = PD && PD.moved ? PD.id : 0, still = o.still;
  for (const [id, t] of want){
    if (id === drag || PLE.has(id)) continue;
    const k = plC(id), el = plNewEl(k), was = PLAT.get(id), p = was && PG.pile[was];
    el.classList.add("still"); el._zone = was;
    if (p && !still){ plPut(el, {x: p.x, y: p.y, r: 0, s: PG.pw / PG.W0}); el._down = was === "lib" || (was === "ex" && t.down); el.style.zIndex = 900; }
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
      const zn = k ? plZoneOf(id) : null, p = zn && PG.pile[zn];
      el._gone = setTimeout(() => { el.remove(); if (PLE.get(id) === el) PLE.delete(id); }, REDUCED.matches || still ? 0 : 300);
      if (p && el._zone !== zn){ el.style.zIndex = 900; plPut(el, {x: p.x, y: p.y, r: 0, s: PG.pw / PG.W0}); if (zn === "lib" && !el._down) plFlip(el, true, k); }
      else if (!p && !REDUCED.matches && !still) el._f.animate([{opacity: 1}, {opacity: 0, transform: "scale(.7)"}], {duration: 200, fill: "forwards"});
      el._zone = zn; plChips(el, k || {cnt: []}, zn); continue;
    }
    if (el._gone){ clearTimeout(el._gone); el._gone = 0; }
    const i = t.zone === "hand" ? PL.z.hand.indexOf(id) - dealFrom : -1, delay = i > 0 ? Math.min(i, 9) * 42 : 0;
    el.style.transitionDelay = el._in.style.transitionDelay = delay ? delay + "ms" : "";
    if (el._zone !== t.zone && !still){ el.style.zIndex = 900 + (t.z % 100); clearTimeout(el._zT); el._zT = setTimeout(() => { el.style.zIndex = el._t.z; }, 300 + delay); }
    else if (!el._zT || el._zone === t.zone){ clearTimeout(el._zT); el.style.zIndex = t.z; }
    el._zone = t.zone; el.className = `pc in-${t.zone}${still ? " still" : ""}${el._down ? " down" : ""}${id === plSel ? " sel" : ""}${k.tap && t.zone === "bf" ? " tapped" : ""}`;
    plPut(el, t);
    if (el._down !== t.down || el._src !== plImg(k)) plFlip(el, t.down, k, delay);
    plChips(el, k, t.zone);
  }
  PLAT.clear(); for (const zn in PL.z) for (const id of PL.z[zn]) PLAT.set(id, zn);
  if (still) requestAnimationFrame(() => PLE.forEach(el => el.classList.remove("still")));
}
/* Everything after a change: cards, counts, the bar, the open panel. */
function plDraw(o){
  if (!PL) return;
  if (plSel && !(PL.cards.has(plSel) && ["bf", "hand", "cz"].includes(plZoneOf(plSel)))) plSelect(0);
  plLayout(o); plMarks(); plPlaceTools(); plPanelRefresh();
}
function plMarks(){
  const z = PL.z, n = {lib: z.lib.length + (plHold ? z.hand.length : 0), gy: z.gy.length, ex: z.ex.length, cz: z.cz.length};
  for (const k in n){ const p = $(`#plStage [data-pz="${k}"]`); p.querySelector(".pl-lbl b").textContent = n[k]; p.classList.toggle("has", n[k] > 0); }
  const d = Math.min(7, Math.ceil(n.lib / 14)); $("#play .pl-stack").style.boxShadow = Array.from({length: d}, (_, i) => `${(i + 1) * .7}px ${(i + 1) * .9}px 0 ${i % 2 ? "#0a0d18" : "#2b3557"}`).join(",") || "none";
  const t = $("#play .pl-turn"), txt = `Turn ${PL.turn}`, num = String(PL.life), nEl = $("#play .pl-num"), first = PL.turn === 1, m = $("#play .pl-mull");
  const refit = t.textContent.length !== txt.length || (nEl.textContent || "").trim().length !== num.length || m.hidden === first;
  t.innerHTML = `<span>Turn </span><b>${PL.turn}</b>`; nEl.innerHTML = PL_ICO.heart + num; m.hidden = !first; nEl.classList.toggle("low", PL.life <= 0);
  if (refit) plFitBar();
  $('#play [data-pa="undo"]').disabled = !PL.undo.length;
  $("#plPc").innerHTML = PL.pc.map(c => `<button data-pa="player">${esc(c.n)} <b>${c.v}</b></button>`).join("");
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
