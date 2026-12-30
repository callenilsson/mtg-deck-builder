"use strict";
/* Board animation: cards glide to their new places (FLIP). One motion for everything: reordering by drag,
   moving to the other side by drag, arrow button or double-click, locking, sorting, filtering. */
const MOVE_EASE = "cubic-bezier(.22,1.12,.36,1)", MOVE_MS = 320;
const TILE_SEL = "#board .cw[data-uid], #board .cw[data-tok]";
const tileKey = el => el.dataset.uid || "tok:" + el.dataset.tok;
function snapshot(){
  const m = new Map(), vh = innerHeight;
  document.querySelectorAll(TILE_SEL).forEach(el => {
    const r = el.getBoundingClientRect();
    if (r.width && r.bottom > -40 && r.top < vh + 40) m.set(tileKey(el), {r, zone: el.closest(".panel").dataset.zone, src: el.querySelector(".ct img")?.src});
  });
  return m;
}
/* Where a side should scroll so a card is fully in view (below the sticky headings); null if it already is. */
function scrollGoal(el){
  const sc = el && el.closest(".panel-scroll"); if (!sc || !sc.clientHeight) return null;      // (or its side is hidden)
  const box = el.closest(".box"); if (box && box.classList.contains("collapsed")) return null;
  const s = sc.getBoundingClientRect(), r = el.getBoundingClientRect();
  const head = (sc.querySelector(".panel-head")?.offsetHeight || 0) * (parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--uiz")) || 1);
  const top = s.top + head + 56, bottom = s.bottom - 16;
  if (r.top < top) return {sc, to: sc.scrollTop - (top - r.top)};
  if (r.bottom > bottom) return {sc, to: sc.scrollTop + Math.min(r.bottom - bottom, r.top - top)};
  return null;
}
/* Smooth scroll of one side to a card, eased, over a time that grows a little with the distance. It re-aims every
   frame: cards far off-screen are only estimated in size until drawn, so the spot can shift while scrolling. */
function glideScroll(g, el){
  if (!g) return 0;
  const {sc} = g, from = sc.scrollTop, ms = Math.round(Math.max(380, Math.min(950, 300 + Math.abs(g.to - from) * .14)));
  if (REDUCED.matches || Math.abs(g.to - from) < 2){ sc.scrollTop = g.to; return 0; }
  const t0 = performance.now();
  let to = g.to;
  const step = now => {
    const p = Math.min(1, (now - t0) / ms), e = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
    const ng = el && scrollGoal(el); if (ng) to = ng.to; else if (el) to = sc.scrollTop;    // in view now: aim here
    sc.scrollTop = from + (to - from) * e;
    if (p < 1) requestAnimationFrame(step);
    else { const fin = el && scrollGoal(el); if (fin) sc.scrollTop = fin.to; }
  };
  requestAnimationFrame(step);
  return ms;
}
/* A short gold glow around a card where it landed, so you can see it arrived. */
function landPulse(el){
  const ct = el && el.querySelector(".ct"); if (!ct || REDUCED.matches) return;
  ct.animate([{boxShadow: "0 0 0 0 rgba(217,171,79,.95)"}, {boxShadow: "0 0 0 10px rgba(217,171,79,0)"}], {duration: 650, easing: "ease-out", iterations: 2});
}
/* The moved card flies from where it was to its new place while that side scrolls there: the flight follows the
   moving destination every frame, so it lands exactly on the card however the page moves meanwhile. */
function flyFollow(el, from, src, ms){
  const ct = el.querySelector(".ct");
  const fly = document.createElement("img"); fly.src = src; fly.className = "fly";
  Object.assign(fly.style, {left: "0px", top: "0px", width: from.width + "px", height: from.height + "px", transformOrigin: "0 0", borderRadius: "4.6%/3.3%"});
  document.body.appendChild(fly); el.style.visibility = "hidden";
  const t0 = performance.now(), ease = p => 1 - Math.pow(1 - p, 3);
  const step = now => {
    const p = Math.min(1, (now - t0) / ms), e = ease(p), to = ct.getBoundingClientRect();
    const x = from.left + (to.left - from.left) * e, y = from.top + (to.top - from.top) * e - Math.sin(Math.PI * p) * 22;
    const w = from.width + (to.width - from.width) * e, sc = 1 + Math.sin(Math.PI * p) * .06;
    fly.style.width = w + "px"; fly.style.height = w * 88 / 63 + "px";
    fly.style.transform = `translate(${x}px,${y}px) scale(${sc})`;
    fly.style.boxShadow = `0 ${Math.round(18 * Math.sin(Math.PI * p))}px ${Math.round(40 * Math.sin(Math.PI * p))}px rgba(0,0,0,.55)`;
    if (p < 1) requestAnimationFrame(step); else { fly.remove(); el.style.visibility = ""; landPulse(el); }
  };
  requestAnimationFrame(step);
}
function animateBoard(fn, opts = {}){
  if (REDUCED.matches || $("#board").hidden){ fn(); if (opts.reveal){ const g = scrollGoal(document.querySelector(revealSel(opts.reveal))); if (g) g.sc.scrollTop = g.to; } return; }
  const before = snapshot();
  fn();
  // the card that moved to the other side: that side glides there and the card flies along to its spot
  const rev = opts.reveal && document.querySelector(revealSel(opts.reveal)), rb = rev && before.get(opts.reveal);
  if (rev && !rev.offsetWidth){ flyAway(rev.closest(".panel").dataset.zone, rb); }        // that side is hidden: the card flies to its button
  else if (rev){
    const ms = glideScroll(scrollGoal(rev), rev);
    if (rb && rb.src && rb.zone !== rev.closest(".panel").dataset.zone) flyFollow(rev, rb.r, rb.src, Math.max(ms, MOVE_MS + 160));
    else setTimeout(() => landPulse(rev), ms);
  }
  const vh = innerHeight; let n = 0;
  document.querySelectorAll(TILE_SEL).forEach(el => {
    if (n > 140) return;
    const r = el.getBoundingClientRect();
    if (!r.width || r.bottom < -40 || r.top > vh + 40) return;
    const u = tileKey(el), b = before.get(u);
    if (el === rev) return;          // handled above
    if (b){
      const dx = b.r.left - r.left, dy = b.r.top - r.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      n++;
      if (b.zone !== el.closest(".panel").dataset.zone && b.src){
        // across the divider: a copy flies above both sides (so neither clips it) and lands in the new spot
        const ct = el.querySelector(".ct"), cr = ct.getBoundingClientRect();
        const fly = document.createElement("img"); fly.src = b.src; fly.className = "fly";
        Object.assign(fly.style, {left: cr.left + "px", top: cr.top + "px", width: cr.width + "px", height: cr.height + "px", transformOrigin: "0 0", borderRadius: "4.6%/3.3%"});
        document.body.appendChild(fly); el.style.visibility = "hidden";
        const sx = b.r.width / r.width;
        const a = fly.animate([{transform: `translate(${b.r.left - cr.left}px,${b.r.top - cr.top}px) scale(${sx})`, boxShadow: "0 0 0 rgba(0,0,0,0)"},
                               {transform: `translate(${(b.r.left - cr.left) / 2}px,${(b.r.top - cr.top) / 2 - 18}px) scale(${(sx + 1) / 2 * 1.06})`, boxShadow: "0 18px 40px rgba(0,0,0,.55)", offset: .5},
                               {transform: "none", boxShadow: "0 0 0 rgba(0,0,0,0)"}], {duration: MOVE_MS + 120, easing: "cubic-bezier(.3,.7,.2,1)"});
        a.onfinish = a.oncancel = () => { fly.remove(); el.style.visibility = ""; };
      } else el.animate([{transform: `translate(${dx}px,${dy}px)`}, {transform: "none"}], {duration: MOVE_MS, easing: MOVE_EASE});
    } else if (opts.added && opts.added.includes(u)){
      n++; el.animate([{opacity: 0, transform: "scale(.9) translateY(8px)"}, {opacity: 1, transform: "none"}], {duration: 260, easing: EASE});
    }
  });
}
const revealSel = key => String(key).startsWith("tok:") ? `#board .cw[data-tok="${String(key).slice(4)}"]` : `#board .cw[data-uid="${key}"]`;
