"use strict";
/* Board animation: cards glide to their new places (FLIP). One motion for everything: reordering by drag,
   moving to the other side by drag, arrow button or double-click, locking, sorting, filtering. */
const MOVE_EASE = "cubic-bezier(.22,1.12,.36,1)", MOVE_MS = 320;
const TILE_SEL = "#board .cw[data-uid], #board .cw[data-tok]";
const tileKey = el => el.dataset.uid || "tok:" + el.dataset.tok;
const tileOf = key => document.querySelector(String(key).startsWith("tok:") ? `#board .cw[data-tok="${key.slice(4)}"]` : `#board .cw[data-uid="${key}"]`);
/* Cards in the air: tile key → the flying picture (or the card you just dropped). Their tiles stay empty until they land, also when the
   board is redrawn meanwhile. */
const LANDING = new Map();
function liftTile(u, node){ LANDING.set(u, node); tileOf(u)?.classList.add("landing"); }
function landTile(u){ const node = LANDING.get(u); if (!node) return; node.remove(); LANDING.delete(u); tileOf(u)?.classList.remove("landing"); }
function snapshot(){
  const m = new Map(), vh = innerHeight;
  document.querySelectorAll(TILE_SEL).forEach(el => {
    const u = tileKey(el), r = (LANDING.get(u) || el).getBoundingClientRect();
    if (r.width && r.bottom > -40 && r.top < vh + 40) m.set(u, {r, zone: el.closest(".panel").dataset.zone, src: el.querySelector(".ct img")?.src});
  });
  return m;
}
/* A tile glides to its place. One glide at a time per tile; stopGlides takes them off, so its real place can be measured.
   (Everywhere: first measure all tiles, then start all glides. One by one, the browser would lay the whole page out again for each.) */
function glideTile(el, frames, opts){ const a = el._sa = el.animate(frames, opts); a.onfinish = () => { if (el._sa === a) el._sa = null; }; }
function stopGlides(els){ for (const el of els) if (el._sa){ el._sa.cancel(); el._sa = null; } }
/* A short gold glow around a card where it landed, so you can see it arrived. */
function landPulse(el){
  const ct = el && el.querySelector(".ct"); if (!ct || REDUCED.matches) return;
  ct.animate([{boxShadow: "0 0 0 0 rgba(217,171,79,.95)"}, {boxShadow: "0 0 0 10px rgba(217,171,79,0)"}], {duration: 650, easing: "ease-out", iterations: 2});
}
/* It landed out of view: that type's name in the side's heading lights up for a moment (when it shows). */
function pulseType(box){
  const nav = box.closest(".panel").querySelector(".jump"), i = nav.querySelector(`[data-jump="${box.dataset.type}"]`); if (!i) return;
  const n = nav.getBoundingClientRect(), r = i.getBoundingClientRect(); if (r.left < n.left || r.right > n.right) return;
  i.animate([{color: "#d9ab4f", transform: "scale(1.12)"}, {color: "#d9ab4f", transform: "none", offset: .7}, {}], {duration: 900, easing: "ease-out"});
}
/* Where a card in the air is heading: its spot on the board. Out of view (nothing scrolls to it): the edge of its side in that direction,
   or the heading of its folded section; there it fades out. */
function landingSpot(u){
  const el = tileOf(u), box = el && el.closest(".box"), sc = box && box.closest(".panel-scroll"); if (!sc || !sc.clientHeight) return null;
  const head = box.querySelector(".box-head").getBoundingClientRect(), top0 = sc.querySelector(".panel-head").getBoundingClientRect().bottom;
  const top = top0 + head.height, bottom = sc.getBoundingClientRect().bottom, folded = !el.offsetHeight;
  const r = folded ? head : el.querySelector(".ct").getBoundingClientRect();
  if (!folded && Math.min(r.bottom, bottom) - Math.max(r.top, top) > r.height * .25) return {x: r.left, y: r.top, w: r.width, top, bottom};
  if (folded && r.top > top0 - 2 && r.bottom < bottom + 2) return {x: r.left + r.width / 2 - r.height / 2, y: r.top, w: r.height * .7, fade: box};
  const w = folded ? 60 : r.width * .6, h = w * 88 / 63;
  return {x: r.left + (r.width - w) / 2, y: r.top < top ? top0 - h * .3 : bottom - h * .7, w, fade: box};
}
/* A picture flies from where it is to the card's spot, following it every frame, so it lands exactly on it whatever happens meanwhile. */
function flyTo(u, node, from, ms, arc, done){
  let to = landingSpot(u); if (!to){ node.remove(); landTile(u); return; }
  const fade = to.fade, t0 = performance.now();
  liftTile(u, node); Object.assign(node.style, {left: "0px", top: "0px", transformOrigin: "0 0"});
  const step = now => {
    if (LANDING.get(u) !== node) return;       // moved again meanwhile: that flight took over
    if (!fade){ const t = landingSpot(u); if (t && !t.fade) to = t; }
    const p = Math.max(0, Math.min(1, (now - t0) / ms)), e = 1 - Math.pow(1 - p, 3), up = Math.sin(Math.PI * p), end = Math.max(0, (p - .6) / .4);
    const x = from.left + (to.x - from.left) * e, y = from.top + (to.y - from.top) * e - up * arc;
    const s = (from.width + (to.w - from.width) * e) / from.width * (1 + (arc ? up * .06 : 0)), h = from.width * 88 / 63 * s;
    node.style.transform = `translate3d(${x}px,${y}px,0) scale(${s})`;
    if (arc) node.style.boxShadow = `0 ${Math.round(18 * up)}px ${Math.round(40 * up)}px rgba(0,0,0,.55)`;
    if (fade) node.style.opacity = 1 - end;
    // partly under the headings or the bottom edge: it slides in under them
    else node.style.clipPath = `inset(${Math.max(-60, (to.top - y) * end / s || -60)}px -60px ${Math.max(-60, (y + h - to.bottom) * end / s || -60)}px)`;
    if (p < 1) return requestAnimationFrame(step);
    landTile(u); if (fade) pulseType(fade.isConnected ? fade : tileOf(u)?.closest(".box") || fade); else done && done(tileOf(u));
  };
  step(t0); requestAnimationFrame(step);
}
function flyImg(src, x, y, w){
  const fly = document.createElement("img"); fly.src = src; fly.className = "fly";
  Object.assign(fly.style, {left: x + "px", top: y + "px", width: w + "px", height: w * 88 / 63 + "px", transformOrigin: "0 0"});
  document.body.appendChild(fly); return fly;
}
/* fn redraws the board; the cards you see glide to their new places. opts.moved: the card that moves (to the other side, or by locking);
   opts.added: new cards, which fade in. Nothing scrolls. */
function animateBoard(fn, opts = {}){
  if (REDUCED.matches || $("#board").hidden){ fn(); return; }
  const before = snapshot(), u = opts.moved, from = before.get(u);
  if (u) landTile(u);
  fn();
  const el = u && tileOf(u), zone = el && el.closest(".panel").dataset.zone;
  if (el && zoneHidden(zone)) flyAway(zone, from);        // that side is hidden: the card flies to its button
  else if (el && from && from.src && (zone !== from.zone || landingSpot(u)?.fade)) flyTo(u, flyImg(from.src, from.r.left, from.r.top, from.r.width), from.r, MOVE_MS + 160, 22, landPulse);
  const vh = innerHeight, tiles = [...document.querySelectorAll(TILE_SEL)], todo = []; stopGlides(tiles);
  for (const el of tiles){
    if (todo.length > 140) break;
    const r = el.getBoundingClientRect(), u = tileKey(el), b = before.get(u);
    if (!r.width || r.bottom < -40 || r.top > vh + 40 || LANDING.has(u)) continue;
    if (b){
      const dx = b.r.left - r.left, dy = b.r.top - r.top; if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      todo.push({el, u, b, r, dx, dy, cr: b.src && b.zone !== el.closest(".panel").dataset.zone && el.querySelector(".ct").getBoundingClientRect()});
    } else if (opts.added && opts.added.includes(u)) todo.push({el});
  }
  for (const {el, u, b, r, dx, dy, cr} of todo){
    if (cr){
      // many cards at once across the divider: copies fly above both sides (so neither clips them) and land in the new spots
      const fly = flyImg(b.src, cr.left, cr.top, cr.width), sx = b.r.width / r.width;
      liftTile(u, fly);
      const a = fly.animate([{transform: `translate(${b.r.left - cr.left}px,${b.r.top - cr.top}px) scale(${sx})`, boxShadow: "0 0 0 rgba(0,0,0,0)"},
                             {transform: `translate(${(b.r.left - cr.left) / 2}px,${(b.r.top - cr.top) / 2 - 18}px) scale(${(sx + 1) / 2 * 1.06})`, boxShadow: "0 18px 40px rgba(0,0,0,.55)", offset: .5},
                             {transform: "none", boxShadow: "0 0 0 rgba(0,0,0,0)"}], {duration: MOVE_MS + 120, easing: "cubic-bezier(.3,.7,.2,1)"});
      a.onfinish = () => { if (LANDING.get(u) === fly) landTile(u); };
    } else if (b) glideTile(el, [{transform: `translate(${dx}px,${dy}px)`}, {transform: "none"}], {duration: MOVE_MS, easing: MOVE_EASE});
    else glideTile(el, [{opacity: 0, transform: "scale(.9) translateY(8px)"}, {opacity: 1, transform: "none"}], {duration: 260, easing: EASE});
  }
}
