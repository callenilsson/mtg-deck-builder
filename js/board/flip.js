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
    if (r.bottom > -40 && r.top < vh + 40) m.set(tileKey(el), {r, zone: el.closest(".panel").dataset.zone, src: el.querySelector(".ct img")?.src});
  });
  return m;
}
/* Scroll a side just enough that a card is fully in view (below the sticky headings), so a moved card is seen landing. */
function revealTile(el){
  const sc = el && el.closest(".panel-scroll"); if (!sc) return;
  const box = el.closest(".box"); if (box && box.classList.contains("collapsed")) return;
  const s = sc.getBoundingClientRect(), r = el.getBoundingClientRect();
  const head = (sc.querySelector(".panel-head")?.offsetHeight || 0) * (parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--uiz")) || 1);
  const top = s.top + head + 56, bottom = s.bottom - 16;
  if (r.top < top) sc.scrollTop -= top - r.top;
  else if (r.bottom > bottom) sc.scrollTop += Math.min(r.bottom - bottom, r.top - top);
}
function animateBoard(fn, opts = {}){
  if (REDUCED.matches || $("#board").hidden){ fn(); if (opts.reveal) revealTile(document.querySelector(revealSel(opts.reveal))); return; }
  const before = snapshot();
  fn();
  if (opts.reveal) revealTile(document.querySelector(revealSel(opts.reveal)));
  const vh = innerHeight; let n = 0;
  document.querySelectorAll(TILE_SEL).forEach(el => {
    if (n > 140) return;
    const r = el.getBoundingClientRect();
    if (r.bottom < -40 || r.top > vh + 40) return;
    const u = tileKey(el), b = before.get(u);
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
