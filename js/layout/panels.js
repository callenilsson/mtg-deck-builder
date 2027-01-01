"use strict";
/* Resizing: divider between pool and deck, and the width of the commander panel. */
/* When the divider moves and a row gains or loses a column, the visible cards glide to their new spots instead of jumping. */
function splitFlip(apply){
  if (REDUCED.matches){ apply(); return; }
  const vis = [], jumped = [];
  for (const el of document.querySelectorAll("#board .cw")){
    const r = el.getBoundingClientRect();
    if (r.bottom > 0 && r.top < innerHeight && r.width) vis.push([el, r, el.offsetLeft, el.offsetTop]);
  }
  apply();
  // offsetLeft/Top ignore animations: a real jump means the card changed row or column inside its panel
  for (const v of vis) if (Math.abs(v[0].offsetLeft - v[2]) >= 20 || Math.abs(v[0].offsetTop - v[3]) >= 20) jumped.push(v);
  if (!jumped.length) return;
  stopGlides(jumped.map(v => v[0]));
  const now = jumped.map(([el]) => el.getBoundingClientRect());
  jumped.forEach(([el, r], i) => { const n = now[i]; if (n.width) glideTile(el, [{transform: `translate(${r.left - n.left}px,${r.top - n.top}px)`}, {transform: "none"}], {duration: 340, easing: "cubic-bezier(.22,1,.36,1)"}); });          // (no width: its side was hidden)
}
/* Resizable commander panel: its width is a personal screen setting */
const PANE = {min: 250, wide: 556, def: 360};
/* the widest it may get on this screen (the same as --paneMax in header.css and dock.css): on phones it lies over the cards and leaves a strip of them, to tap it away */
const DRAW_LEFT = 18, paneCap = () => isPhone() ? innerWidth - DRAW_LEFT : Math.max(innerWidth * .65, Math.min(560, innerWidth - 150));
/* phones remember a width of their own, or opening the Fold would change what you chose folded */
const paneKey = () => isPhone() ? "drawW" : "topW";
/* One layout on every screen, decided only by the panel's own width (the owner's wish): the commander card always has the same size at most, and from PANE.wide on
   commander and count stand on the left with the stats beside them, in columns (commander-panel.css) */
new ResizeObserver(() => { const t = $("#top"); t.classList.toggle("wide", !t.classList.contains("mini") && t.clientWidth >= PANE.wide); }).observe($("#top"));
function applyPanes(){
  for (const r of [$("#top").style, $("#topGrip").style]){          // (not on the whole page: everything on it would be styled again)
    for (const [k, v] of [["--topW", UI.topW], ["--drawW", UI.drawW]]) v ? r.setProperty(k, Math.max(PANE.min, v) + "px") : r.removeProperty(k);
    UI.drawW ? r.setProperty("--drawM", DRAW_LEFT + "px") : r.removeProperty("--drawM");
  }
}
/* The one way to drag an edge, for both edges and every screen: it follows from where you took it, once per frame, and is gold until you let go (.edge in header.css).
   grab() = what it starts from, move(from, dx) = the new size, done() = let go, reset() = double-click. */
function dragEdge(el, {grab, move, done, reset}){
  let from = null, x0 = 0, x = 0, raf = 0;
  const step = () => { raf = 0; if (from !== null) move(from, x - x0); };
  const mark = on => { el.classList.toggle("on", on); document.body.classList.toggle("edging", on); };
  el.addEventListener("pointerdown", e => { if (e.button) return; from = grab(); x0 = x = e.clientX; el.setPointerCapture(e.pointerId); mark(true); e.preventDefault(); });
  el.addEventListener("pointermove", e => { if (from === null) return; x = e.clientX; if (!raf) raf = requestAnimationFrame(step); });
  const end = () => { if (from === null) return; if (raf){ cancelAnimationFrame(raf); step(); } from = null; mark(false); done(); };
  el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
  el.addEventListener("dblclick", reset);
}
applyPanes();
const edgeSaved = () => { saveUI(); updateZoomMax(); };
dragEdge($("#topGrip"), {
  // from the width you see (the screen may cap the saved one), in the panel's own units (the interface size zooms it)
  grab: () => { const z = (+UI.uiz || 100) / 100; return {z, w: $("#top").getBoundingClientRect().width / z}; },
  move: ({z, w}, dx) => splitFlip(() => { UI[paneKey()] = Math.round(Math.min(paneCap() / z, Math.max(PANE.min, w + dx / z))); applyPanes(); }),
  done: () => { edgeSaved(); const d = cur(); if (d && d.commander) renderRail(d); },
  reset: () => { splitFlip(() => { delete UI[paneKey()]; applyPanes(); }); edgeSaved(); }
});
/* On whole pixels: the cards beside it then only slide, instead of being drawn again for every fraction. */
function applySplit(){ const w = $("#board").clientWidth; $("#board").style.setProperty("--sp", ((w ? Math.round(UI.split * w) / w : UI.split) * 100).toFixed(4) + "%"); }
{
  let fold = "";     // pulled all the way to a side, which hides it when you let go
  const markFold = z => { if (z === fold) return; fold = z; for (const s of ZONES) panelOf(s).classList.toggle("will-fold", s === z); };
  dragEdge($("#splitter"), {
    grab: () => ({at: UI.split, w: $("#board").getBoundingClientRect().width}),
    move: ({at, w}, dx) => { const p = at + dx / w; markFold(p < .07 ? "options" : p > .93 ? "deck" : ""); splitFlip(() => { UI.split = Math.max(.15, Math.min(.85, p)); applySplit(); }); },
    done: () => { if (!fold) return edgeSaved(); const z = fold; markFold(""); UI.split = .5; applySplit(); setView(z === "deck" ? "pool" : "deck"); },
    reset: () => { UI.split = .5; applySplit(); edgeSaved(); }
  });
}
