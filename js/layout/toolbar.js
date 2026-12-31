"use strict";
/* Card size and interface size (at the foot of the commander panel, always in sight there: the owner's wish, no Size window), pinch to resize cards. */
/* Resizing cards or the interface: keep the card at the top of each list where it was, so the view doesn't jump. */
function keepAnchors(fn){
  const anchors = [...document.querySelectorAll(".panel-scroll, #addBody")].map(sc => {
    const r = sc.getBoundingClientRect(); if (!r.height || !sc.scrollTop) return null;
    const el = [...sc.querySelectorAll(".cw[data-uid], .cw[data-tok], .rt")].find(e => e.getBoundingClientRect().bottom > r.top + 8);
    return el && {sc, el, off: el.getBoundingClientRect().top - r.top};
  }).filter(Boolean);
  fn();
  for (const a of anchors){ if (!a.el.isConnected) continue; const r = a.sc.getBoundingClientRect(); a.sc.scrollTop += (a.el.getBoundingClientRect().top - r.top) - a.off; }
}
let CARD_ZMAX = 400;
/* The biggest useful card size: a card as wide as the widest column (bigger can't show). Runs after every board redraw. */
function updateZoomMax(){
  const board = $("#board"), base = parseFloat(board.style.getPropertyValue("--tile")) / ((+UI.zoom || 100) / 100);
  // the biggest useful size: a card as wide as its column (bigger can't show)
  // (the widest column counts: drag the divider to give one side more room, and its cards can grow to fill it)
  const gw = Math.max(0, ...[...document.querySelectorAll("#board .grid")].filter(x => x.clientWidth).map(g => g.clientWidth - (parseFloat(getComputedStyle(g).paddingLeft) || 0) - (parseFloat(getComputedStyle(g).paddingRight) || 0)));
  CARD_ZMAX = gw ? Math.max(100, Math.min(400, Math.floor(gw / base * 100 / 5) * 5)) : 400;
  if (UI.zoom > CARD_ZMAX && gw){ UI.zoom = CARD_ZMAX; applyZoom(); return; }
  if ($("#zoom")){ $("#zoom").max = CARD_ZMAX; $("#zoom").value = UI.zoom; }
  document.querySelectorAll("[data-zstep]").forEach(b => { b.disabled = +b.dataset.zstep < 0 ? UI.zoom <= 20 : UI.zoom >= CARD_ZMAX; b.title = b.disabled && +b.dataset.zstep > 0 ? "Cards already fill their column" : ""; });
}
function applyZoom(){
  const z = (+UI.zoom || 100) / 100, board = $("#board");
  board.style.removeProperty("--tile");
  // phones: 100% = a card about 70% as wide as its column when both sides show, so the slider can grow it
  // until it fills the column (further when that side has more room, or is alone); elsewhere the screen's normal size
  const base = isPhone() ? Math.max(64, Math.min(200, Math.floor(((innerWidth - 12) / 2 - 30) * .7))) : (parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--tile")) || 180);
  board.style.setProperty("--tile", Math.round(base * z) + "px");
  forgetTileHeights();
  $("#top").style.setProperty("--tile", Math.round(base * z) + "px");
  CARD_BASE = base; applyAddZoom();
  const sz = `(max-width:820px) 46vw, ${Math.round(base * z)}px`;
  document.querySelectorAll("img[sizes]").forEach(im => { if (!im.closest("#addModal")) im.sizes = sz; });
  $("#zoomVal").textContent = Math.round(z * 100) + "%";
  const zr = $("#zoom"); if (zr){ zr.max = CARD_ZMAX; zr.value = UI.zoom; }
  updateZoomMax();
}
let zoomRaf = 0;
$("#zoomVal").addEventListener("dblclick", () => { UI.zoom = 100; keepAnchors(applyZoom); saveUI(); });
/* Pinch, or ctrl + wheel (also a touchpad's pinch), to resize cards: the same way on the board and in Add cards.
   get() = the size now in %, set(z) = the new one, at most once per frame; when you let go it settles on a round number. */
function pinchCards(el, get, set){
  let pinch = null, raf = 0, want = 0, saveT = 0;
  const to = z => { want = z; if (!raf) raf = requestAnimationFrame(() => { raf = 0; keepAnchors(() => set(want)); }); };
  const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  const end = e => { if (e.touches.length > 1 || !pinch) return; pinch = null; if (raf){ cancelAnimationFrame(raf); raf = 0; set(want); } keepAnchors(() => set(Math.round(get() / 5) * 5)); saveUI(); };
  el.addEventListener("touchstart", e => { if (e.touches.length === 2){ pinch = {d: dist(e.touches), z: get()}; cancelTouch(); } }, {passive: true});
  el.addEventListener("touchmove", e => { if (pinch && e.touches.length === 2){ e.preventDefault(); to(pinch.z * dist(e.touches) / pinch.d); } }, {passive: false});
  el.addEventListener("touchend", end); el.addEventListener("touchcancel", end);
  el.addEventListener("wheel", e => { if (!e.ctrlKey) return; e.preventDefault(); to((raf ? want : get()) * Math.exp(-e.deltaY * .004)); clearTimeout(saveT); saveT = setTimeout(saveUI, 400); }, {passive: false});
}
pinchCards($("#board"), () => +UI.zoom || 100, z => { UI.zoom = Math.max(20, Math.min(CARD_ZMAX, Math.round(z))); applyZoom(); });
/* Add cards: the size of the board's cards until you pinch there, then a size of its own (it has the whole window). From small, about four beside each other on a phone, to one that fills it. */
let CARD_BASE = 180;
const addPx = () => Math.round(CARD_BASE * (UI.addZoom || +UI.zoom || 100) / 100);
function applyAddZoom(){ const px = addPx(); $("#addModal").style.setProperty("--tile", px + "px"); document.querySelectorAll("#addModal img[sizes]").forEach(im => { im.sizes = px + "px"; }); }
pinchCards($("#addModal"), () => UI.addZoom || +UI.zoom || 100, z => {
  const g = $("#addBody .results"), w = g ? g.clientWidth : innerWidth; UI.addZoom = Math.round(Math.max(76 / CARD_BASE * 100, Math.min(Math.min(w, 480) / CARD_BASE * 100, z))); applyAddZoom();
});
$("#zoom").addEventListener("input", e => {
  UI.zoom = +e.target.value; $("#zoomVal").textContent = UI.zoom + "%";
  if (!zoomRaf) zoomRaf = requestAnimationFrame(() => { zoomRaf = 0; keepAnchors(applyZoom); });
});
$("#zoom").addEventListener("change", () => saveUI());
document.addEventListener("click", e => {
  const z = e.target.closest("[data-zstep]");
  if (z){ UI.zoom = Math.max(20, Math.min(CARD_ZMAX, Math.round(((+UI.zoom || 100) + +z.dataset.zstep) / 5) * 5)); keepAnchors(applyZoom); saveUI(); return; }
  const u = e.target.closest("[data-ustep]");
  if (u){ UI.uiz = Math.max(40, Math.min(200, (+UI.uiz || 100) + +u.dataset.ustep)); keepAnchors(applyUiZoom); saveUI(); }
});
addEventListener("resize", applyZoom);
function applyUiZoom(){
  const z = Math.max(.4, Math.min(2, (+UI.uiz || 100) / 100));
  document.documentElement.style.setProperty("--uiz", z); forgetTileHeights();
  $("#uiZoomVal").textContent = Math.round(z * 100) + "%";
  document.querySelectorAll("[data-ustep]").forEach(b => b.disabled = +b.dataset.ustep < 0 ? z <= .4 : z >= 2);
  fitDock(); if (V) layoutFlow();
}
$("#uiZoomVal").addEventListener("dblclick", () => { UI.uiz = 100; keepAnchors(applyUiZoom); saveUI(); });
