"use strict";
/* Pressing a button with a finger (how it looks: css/feel.css). A phone shows :active only when you hold on for a moment, so a quick tap showed nothing at all.
   Here it gives the moment the finger lands, and stays so long enough to be seen (PRESS_MS), however short the tap was. In something that scrolls it waits for an instant first, so scrolling over buttons doesn't make them blink. */
const PRESSABLE = "button,summary,a.btn,label.btn,.deck-item,[role=button]", PRESS_MS = 190;
(() => {
  let on = null;          // {b, id, x, y, t: since when it is down (0 = not yet), wait}
  const down = p => { clearTimeout(p.wait); if (!p.t){ p.t = performance.now(); p.b.dataset.pressed = ""; } }, up = p => { delete p.b.dataset.pressed; };
  const scrolls = b => { for (let e = b.parentElement; e && e !== document.body; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1){ const s = getComputedStyle(e); if (/auto|scroll/.test(s.overflowY + s.overflowX)) return true; } return false; };
  const end = tapped => { const p = on; if (!p) return; on = null; clearTimeout(p.wait); if (tapped) down(p); if (p.t) setTimeout(up, tapped ? Math.max(0, PRESS_MS - (performance.now() - p.t)) : 0, p); };
  addEventListener("pointerdown", e => {
    if (e.pointerType === "mouse" || !e.isPrimary || !e.target.closest) return; end(false); const b = e.target.closest(PRESSABLE); if (!b || b.disabled || b.getAttribute("aria-disabled") === "true") return;
    on = {b, id: e.pointerId, x: e.clientX, y: e.clientY, t: 0}; if (scrolls(b)) on.wait = setTimeout(down, 70, on); else down(on);
  }, {capture: true, passive: true});
  addEventListener("pointermove", e => { if (on && e.pointerId === on.id && Math.hypot(e.clientX - on.x, e.clientY - on.y) > 8) end(false); }, {capture: true, passive: true});
  addEventListener("pointerup", e => { if (on && e.pointerId === on.id) end(true); }, {capture: true, passive: true});
  addEventListener("pointercancel", () => end(false), {capture: true, passive: true});
})();
/* For a button that starts something big: first you see the press, then the work begins (else the screen stands still, or changes, before you see that you hit it). */
const afterPress = fn => { const go = () => requestAnimationFrame(() => requestAnimationFrame(() => fn())); if (document.querySelector("[data-pressed]")) setTimeout(go, 70); else go(); };
