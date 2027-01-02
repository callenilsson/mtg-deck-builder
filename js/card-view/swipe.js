"use strict";
/* Swiping the cover flow: drag, flick, wheel, keys, with gliding. */
let flowT;
/* Clicks and keys switch at once; drags and the wheel settle for a moment first. */
function setFlow(i, settle){
  if (!V) return;
  const list = entries();
  i = Math.max(0, Math.min(list.length - 1, i));
  if (i === V.fi) return;
  V.selKey = entryKey(list[i]); V.back = false;
  syncSel(); layoutFlow();
  if (V.editable){ const was = V.dirty; V.dirty = isDirty(); if (was !== V.dirty) renderDetailParts(); }
  clearTimeout(flowT);
  const apply = () => { if (!V) return; renderDetailParts(); upgradeCenter(); if (centerIsCustom()){ loadBase(); loadUserArt(); } };
  if (settle) flowT = setTimeout(apply, 120); else apply();
}
/* What a finger, a mouse, a trackpad and the arrow keys do in a slider: the same code for each of them (F: see CARD_ROW in coverflow.js). Only one is touched at a time. */
let flowDrag = null, flowWheel = 0, flowMoved = false, flowGlide = 0, flowGo = null;
/* one card per ~half a card width of finger or mouse movement; a quick flick glides on a little */
function flowStep(F){ const w = parseFloat(getComputedStyle($(F.flow)).getPropertyValue("--flw")) || 240; return Math.max(60, Math.min(120, w * .45)); }
function stopGlide(){ if (flowGlide){ cancelAnimationFrame(flowGlide); flowGlide = 0; } flowGo = null; }
function setPos(F, p){
  if (!F.on()) return;
  F.pos = p;
  const i = Math.max(0, Math.min(F.count() - 1, Math.round(p)));
  if (i !== F.fi) F.go(i, true); else if (F.place) F.place(); else placeRow(F, false);
}
/* glide to a whole card, easing out (a little longer for longer trips) */
function glideTo(F, to){
  stopGlide(); if (!F.on()) return;
  const from = rowPos(F), dist = to - from; if (Math.abs(dist) < .002){ endGlide(F, to); return; }
  const g = flowGo = {F, from, to}, dur = Math.min(F.far ? 1000 : 650, 260 + Math.abs(dist) * 70), t0 = performance.now();
  $(F.flow).classList.add("live");
  const step = now => {
    if (!F.on()){ stopGlide(); return; }
    const u = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - u, 3);   // ease-out cubic: quick start, soft landing
    setPos(F, g.from + (g.to - g.from) * e); if (flowGo !== g) return;
    if (u < 1) flowGlide = requestAnimationFrame(step); else endGlide(F, g.to);
  };
  flowGlide = requestAnimationFrame(step);
}
function endGlide(F, to){
  flowGlide = 0; flowGo = null; if (!F.on()) return;
  F.pos = null; $(F.flow).classList.remove("live");
  F.go(Math.max(0, Math.min(F.count() - 1, to)), true); F.layout();
}
window.addEventListener("pointermove", e => {
  const fd = flowDrag; if (!fd || !fd.F.on() || e.pointerId !== fd.id) return;
  const dx = e.clientX - fd.x;
  if (!flowMoved && Math.abs(dx) > 8){ flowMoved = true; fd.x += Math.sign(dx) * 8; $(fd.F.flow).classList.add("live"); }
  fd.pts.push([performance.now(), e.clientX]); if (fd.pts.length > 6) fd.pts.shift();
  if (!flowMoved) return;
  fd.cx = e.clientX;
  if (fd.raf) return;                               // at most one update per screen frame
  fd.raf = requestAnimationFrame(() => { if (flowDrag !== fd || !fd.F.on()) return; fd.raf = 0; dragTo(fd); });
});
function dragTo(fd){
  const n = fd.F.count();
  let p = fd.start - (fd.cx - fd.x) / fd.step;
  // past the first or last artwork it stretches like a rubber band
  if (p < 0) p = -(1 - 1 / (1 - p * .9)) * .55; else if (p > n - 1){ const over = p - (n - 1); p = n - 1 + (1 - 1 / (1 + over * .9)) * .55; }
  setPos(fd.F, p);
}
window.addEventListener("pointerup", e => {
  const fd = flowDrag; if (fd && e.pointerId !== fd.id) return; flowDrag = null;
  if (!fd || !fd.F.on()) return; const F = fd.F;
  if (fd.raf){ cancelAnimationFrame(fd.raf); fd.raf = 0; if (flowMoved && fd.cx != null) dragTo(fd); }
  if (!flowMoved){ if (F.pos != null) glideTo(F, Math.round(F.pos)); return; }
  throwRow(F, fd.pts, fd.step);
});
/* Let go: it keeps going with the finger's speed (pts: [time, x] of its last moves), then settles on the nearest card. */
function throwRow(F, all, step){
  const now = performance.now(), recent = all.filter(([t]) => now - t < 120);
  const pts = recent.length >= 2 ? recent : all.slice(-2);
  const [t0, x0] = pts[0], [t1, x1] = pts[pts.length - 1], v = pts.length >= 2 && now - t1 < 90 ? (x1 - x0) / Math.max(8, t1 - t0) : 0;   // px per ms (held still before letting go: none)
  const throwCards = -v * 260 / step;
  glideTo(F, Math.max(0, Math.min(F.count() - 1, Math.round(rowPos(F) + Math.max(-(F.far || 12), Math.min(F.far || 12, throwCards))))));
}
window.addEventListener("pointercancel", e => { const fd = flowDrag; if (fd && e.pointerId !== fd.id) return; flowDrag = null; if (fd && fd.F.on() && fd.F.pos != null) glideTo(fd.F, Math.round(fd.F.pos)); });
/* Makes the slider F in the window `win` work. */
function swipeRow(win, F){
  const here = e => F.on() && e.target.closest(F.flow);
  win.addEventListener("pointerdown", e => {
    if (!here(e) || F.skip(e) || (flowDrag && flowDrag.F === F && e.pointerType === "touch" && !e.isPrimary)) return;
    const start = rowPos(F), gliding = F.pos != null; stopGlide();
    flowDrag = {F, id: e.pointerId, x: e.clientX, y: e.clientY, start, step: flowStep(F), pts: [[performance.now(), e.clientX]]}; flowMoved = gliding;          // (caught a gliding flow: hold it right there)
  });
  win.addEventListener("wheel", e => {
    if (!here(e) || F.count() < 2 || F.skip(e)) return;     // (over your picture the wheel zooms it)
    // sideways wheel / trackpad swipe (or shift + wheel) flips artworks; normal wheel scrolls the view
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) && !e.shiftKey) return;
    e.preventDefault();
    flowWheel += e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX;
    while (Math.abs(flowWheel) >= 60){ F.go(F.fi + Math.sign(flowWheel), true); flowWheel -= 60 * Math.sign(flowWheel); }
  }, {passive: false});
  win.addEventListener("keydown", e => {
    if (!F.on() || !$(F.flow) || e.target !== $(F.flow)) return;
    if (e.key === "ArrowLeft"){ e.preventDefault(); F.go(F.fi - 1); }
    if (e.key === "ArrowRight"){ e.preventDefault(); F.go(F.fi + 1); }
  });
}
swipeRow($("#detailModal"), CARD_ROW);
window.addEventListener("resize", () => { if (V) layoutFlow(); });
