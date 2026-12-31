"use strict";
/* Card size and interface size (the Size window: beside Pool / Both / Deck, on phones in the commander panel), pinch to resize cards. */
/* Resizing cards or the interface: keep the card at the top of each list where it was, so the view doesn't jump. */
function keepAnchors(fn){
  const anchors = [...document.querySelectorAll(".panel-scroll")].map(sc => {
    const r = sc.getBoundingClientRect(); if (!r.height || !sc.scrollTop) return null;
    const el = [...sc.querySelectorAll(".cw[data-uid], .cw[data-tok]")].find(e => e.getBoundingClientRect().bottom > r.top + 8);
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
  $("#addModal").style.setProperty("--tile", Math.round(base * z) + "px");   // Add cards shows cards at the same size as the board
  const sz = `(max-width:820px) 46vw, ${Math.round(base * z)}px`;
  document.querySelectorAll("img[sizes]").forEach(im => im.sizes = sz);
  $("#zoomVal").textContent = Math.round(z * 100) + "%";
  const zr = $("#zoom"); if (zr){ zr.max = CARD_ZMAX; zr.value = UI.zoom; }
  updateZoomMax();
}
let zoomRaf = 0;
$("#zoomVal").addEventListener("dblclick", () => { UI.zoom = 100; keepAnchors(applyZoom); saveUI(); });
(() => {
  const board = $("#board"); let pinch = null, raf = 0, saveT = 0;
  const setZoom = z => { UI.zoom = Math.max(20, Math.min(CARD_ZMAX, Math.round(z))); if (!raf) raf = requestAnimationFrame(() => { raf = 0; keepAnchors(applyZoom); }); clearTimeout(saveT); saveT = setTimeout(saveUI, 400); };
  const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  board.addEventListener("touchstart", e => { if (e.touches.length === 2){ pinch = {d: dist(e.touches), z: +UI.zoom || 100}; cancelTouch(); } }, {passive: true});
  board.addEventListener("touchmove", e => { if (pinch && e.touches.length === 2){ e.preventDefault(); setZoom(pinch.z * dist(e.touches) / pinch.d); } }, {passive: false});
  board.addEventListener("touchend", e => { if (e.touches.length < 2 && pinch){ pinch = null; UI.zoom = Math.round(UI.zoom / 5) * 5; keepAnchors(applyZoom); saveUI(); } });
  board.addEventListener("wheel", e => { if (!e.ctrlKey) return; e.preventDefault(); setZoom((+UI.zoom || 100) * Math.exp(-e.deltaY * .004)); }, {passive: false});
})();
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
  if (V) layoutFlow();
  placeSizeMenu();
}
$("#uiZoomVal").addEventListener("dblclick", () => { UI.uiz = 100; keepAnchors(applyUiZoom); saveUI(); });
/* The Size window opens at the Size button that was pressed and stays open while sizes change. */
let sizeAnchor = null;
function placeSizeMenu(){
  const m = $("#sizeMenu"); if (m.hidden) return;
  if (!sizeAnchor || !sizeAnchor.isConnected || !sizeAnchor.offsetWidth) sizeAnchor = [...document.querySelectorAll("[data-size]")].find(b => b.offsetWidth) || null;          // (redrawn meanwhile)
  const r = sizeAnchor ? sizeAnchor.getBoundingClientRect() : {width: 0};
  const mw = m.offsetWidth, mh = m.offsetHeight;
  if (!r.width){ m.style.left = Math.max(8, (innerWidth - mw) / 2) + "px"; m.style.top = "8px"; return; }
  m.style.left = Math.max(8, Math.min(innerWidth - mw - 8, r.right - mw)) + "px";
  m.style.top = (r.bottom + 6 + mh > innerHeight - 8 ? Math.max(8, r.top - mh - 6) : r.bottom + 6) + "px";
}
function openSizeMenu(anchor){
  sizeAnchor = anchor || null;
  $("#sizeMenu").hidden = false;
  updateZoomMax(); placeSizeMenu();
}
function closeSizeMenu(){ $("#sizeMenu").hidden = true; sizeAnchor = null; }
document.addEventListener("click", e => { const b = e.target.closest("[data-size]"); if (!b) return; if (!$("#sizeMenu").hidden) closeSizeMenu(); else openSizeMenu(b); });
document.addEventListener("pointerdown", e => { if ($("#sizeMenu").hidden || e.composedPath().some(n => n.id === "sizeMenu" || (n.dataset && "size" in n.dataset))) return; closeSizeMenu(); });
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("#sizeMenu").hidden) closeSizeMenu(); });
addEventListener("resize", () => placeSizeMenu());
new ResizeObserver(() => placeSizeMenu()).observe($("#board"));
