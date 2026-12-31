"use strict";
/* Resizing: divider between card pool and deck, and the width of the commander panel. */
/* When the divider moves and a row gains or loses a column, the visible cards glide to their new spots instead of jumping. */
function splitFlip(apply){
  if (REDUCED.matches){ apply(); return; }
  const vis = [];
  for (const el of document.querySelectorAll("#board .cw")){
    const r = el.getBoundingClientRect();
    if (r.bottom > 0 && r.top < innerHeight && r.width) vis.push([el, r, el.offsetLeft, el.offsetTop]);
  }
  apply();
  for (const [el, r, ox, oy] of vis){
    // offsetLeft/Top ignore animations: a real jump means the card changed row or column inside its panel
    if (Math.abs(el.offsetLeft - ox) < 20 && Math.abs(el.offsetTop - oy) < 20) continue;
    if (el._sa){ el._sa.cancel(); el._sa = null; }
    const n = el.getBoundingClientRect(); if (!n.width) continue;      // its side was hidden
    const dx = r.left - n.left, dy = r.top - n.top;
    el._sa = el.animate([{transform: `translate(${dx}px,${dy}px)`}, {transform: "none"}], {duration: 340, easing: "cubic-bezier(.22,1,.36,1)"});
    el._sa.onfinish = () => { el._sa = null; };
  }
}
/* Resizable commander panel: its width is a personal screen setting */
const PANE = {min: 250, wide: 556, def: 360};
/* the widest it may get on this screen (same as the max-width in header.css) */
const paneCap = () => Math.max(innerWidth * .65, Math.min(560, innerWidth - 150));
/* One layout on every screen, decided only by the panel's own width (the owner's wish): the commander card always has the same size at most, and from PANE.wide on
   commander and count stand on the left with the stats beside them, in columns (commander-panel.css) */
new ResizeObserver(() => { const t = $("#top"); t.classList.toggle("wide", !t.classList.contains("mini") && t.clientWidth >= PANE.wide); }).observe($("#top"));
/* On phones the panel lies over the cards and has a width of its own (UI.drawW, in screen pixels), nearly up to the whole screen: a strip of the cards stays, to tap it away */
const DRAW = {min: 240, left: 18};
function applyPanes(){ const r = document.documentElement.style; if (UI.drawW){ r.setProperty("--drawW", Math.max(DRAW.min, UI.drawW) + "px"); r.setProperty("--drawM", DRAW.left + "px"); } else { r.removeProperty("--drawW"); r.removeProperty("--drawM"); } document.documentElement.style.setProperty("--topW", Math.max(PANE.min, UI.topW || PANE.def) + "px"); }
(() => {
  const g = $("#topGrip"); let on = false, want = 0, raf = 0, grab = null;
  g.addEventListener("pointerdown", e => {
    // start from the width you see (the screen may cap the saved one), in the panel's own units (the interface scale zooms it)
    const z = parseFloat(document.documentElement.style.getPropertyValue("--uiz")) || 1;
    grab = {x: e.clientX, w: $("#top").getBoundingClientRect().width / z, scale: z, max: paneCap() / z};
    on = true; g.setPointerCapture(e.pointerId); g.classList.add("on"); document.body.classList.add("pane-resizing"); e.preventDefault();
  });
  g.addEventListener("pointermove", e => {
    if (!on || !grab) return;
    if (isPhone()){ want = Math.round(Math.max(DRAW.min, Math.min(innerWidth - DRAW.left, grab.w * grab.scale + e.clientX - grab.x))); if (!raf) raf = requestAnimationFrame(() => { raf = 0; UI.drawW = want; applyPanes(); }); return; }
    want = Math.round(Math.max(PANE.min, Math.min(grab.max, grab.w + (e.clientX - grab.x) / grab.scale)));
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; splitFlip(() => { UI.topW = want; applyPanes(); }); });
  });
  const end = () => { if (!on) return; on = false; g.classList.remove("on"); document.body.classList.remove("pane-resizing"); saveUI(); updateZoomMax(); const d = cur(); if (d && d.commander) renderRail(d); };
  g.addEventListener("pointerup", end); g.addEventListener("pointercancel", end);
  g.addEventListener("dblclick", () => { splitFlip(() => { delete UI[isPhone() ? "drawW" : "topW"]; applyPanes(); }); saveUI(); });
})();
applyPanes();
function applySplit(){ $("#board").style.setProperty("--sp", (UI.split * 100).toFixed(2) + "%"); }
(() => {
  const sp = $("#splitter"); let on = false;
  sp.addEventListener("pointerdown", e => { on = true; sp.setPointerCapture(e.pointerId); sp.classList.add("on"); document.body.classList.add("splitting"); e.preventDefault(); });
  let want = null, raf = 0, fold = "";     // fold: pulled all the way to a side, which hides it when you let go
  const markFold = z => { if (z === fold) return; fold = z; for (const s of ZONES) panelOf(s).classList.toggle("will-fold", s === z); };
  sp.addEventListener("pointermove", e => {
    if (!on) return;
    const r = $("#board").getBoundingClientRect();
    const at = (e.clientX - r.left) / r.width;
    want = Math.max(.15, Math.min(.85, at)); markFold(at < .07 ? "options" : at > .93 ? "deck" : "");
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; const v = want; splitFlip(() => { UI.split = v; applySplit(); }); });
  });
  const end = () => { if (!on) return; on = false; sp.classList.remove("on"); document.body.classList.remove("splitting");
    if (fold){ const z = fold; markFold(""); UI.split = .5; applySplit(); setView(z === "deck" ? "pool" : "deck"); return; }
    saveUI(); updateZoomMax(); };
  sp.addEventListener("pointerup", end); sp.addEventListener("pointercancel", end);
  sp.addEventListener("dblclick", () => { UI.split = .5; applySplit(); saveUI(); });
})();
