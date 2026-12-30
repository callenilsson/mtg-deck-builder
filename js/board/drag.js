"use strict";
/* ---------------- Drag & drop ----------------
   Mouse: press and move. Touch: press and hold a card ~0.2 s until it lifts, then drag.
   Box handles (⋮⋮) drag right away on both. Reordering stays inside the locked or the unlocked group. */
let press = null, drag = null, suppressClick = false;
document.addEventListener("pointerdown", e => {
  if (e.pointerType === "touch" || e.button > 0) return;
  const grip = e.target.closest(".box-grip");
  const tile = !grip && e.target.closest("#board .ct");
  if (!grip && !tile) return;
  if (tile && tile.closest("[data-tok]")) return;
  press = {x: e.clientX, y: e.clientY, kind: grip ? "box" : "card", el: grip ? grip.closest(".box") : tile.closest(".cw")};
  if (grip) e.preventDefault();
});
window.addEventListener("pointermove", e => {
  if (e.pointerType === "touch") return;
  if (drag){ e.preventDefault(); drag.x = e.clientX; drag.y = e.clientY; moveDrag(); return; }
  if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 5) startDrag(press.kind, press.el, e.clientX, e.clientY);
});
window.addEventListener("pointerup", e => { if (e.pointerType === "touch") return; press = null; if (drag) endDrag(true); });
let tp = null;
document.addEventListener("touchstart", e => {
  if (e.touches.length > 1){ cancelTouch(); return; }
  const t = e.touches[0];
  const grip = e.target.closest(".box-grip");
  if (grip){ e.preventDefault(); startDrag("box", grip.closest(".box"), t.clientX, t.clientY); return; }
  const tile = e.target.closest("#board .ct"); if (!tile || tile.closest("[data-tok]")) return;
  const cw = tile.closest(".cw");
  tp = {x: t.clientX, y: t.clientY, el: cw, timer: setTimeout(() => {
    if (!tp) return; navigator.vibrate?.(15); cw.classList.add("lifted");
    startDrag("card", cw, tp.x, tp.y); tp = null;
  }, 200)};
}, {passive: false});
document.addEventListener("touchmove", e => {
  if (drag){ e.preventDefault(); const t = e.touches[0]; drag.x = t.clientX; drag.y = t.clientY; moveDrag(); return; }
  if (tp){ const t = e.touches[0]; if (Math.hypot(t.clientX - tp.x, t.clientY - tp.y) > 10) cancelTouch(); }
}, {passive: false});
document.addEventListener("touchend", e => { cancelTouch(); if (drag){ e.preventDefault(); endDrag(true); } }, {passive: false});
document.addEventListener("touchcancel", () => { cancelTouch(); if (drag) endDrag(false); });
function cancelTouch(){ if (tp){ clearTimeout(tp.timer); tp = null; } }
document.addEventListener("contextmenu", e => { if (e.target.closest("#board .ct") || drag) e.preventDefault(); });
function startDrag(kind, el, x, y){
  press = null; if (!el) return;
  if (roDeck(cur())){ guard(); return; }
  if (kind === "card"){ const z = findCard(el.dataset.uid)?.zone; if (z && sortOf(z) !== "manual") adoptShownOrder(z); }
  const src = kind === "box" ? el.querySelector(".box-head") : el.querySelector(".ct");
  const r = src.getBoundingClientRect();
  let ghost;
  if (kind === "box"){
    ghost = src.cloneNode(true); ghost.classList.add("ghost");
    ghost.style.background = "var(--surface-2)"; ghost.style.borderRadius = "10px"; ghost.style.border = "1px solid var(--gold-line)";
    ghost.style.boxShadow = "0 18px 40px rgba(0,0,0,.6)";
  } else {
    // like moving apps on a phone: the card lifts a little under your finger, its spot stays open
    ghost = document.createElement("div"); ghost.className = "ghost"; ghost.style.borderRadius = "8px";
    const inner = document.createElement("div"); inner.className = "ghost-in";
    inner.style.setProperty("--gx", (x - r.left) + "px"); inner.style.setProperty("--gy", (y - r.top) + "px");
    inner.appendChild(src.cloneNode(true)); ghost.appendChild(inner);
    requestAnimationFrame(() => requestAnimationFrame(() => { inner.style.transform = "scale(1.08)"; }));
  }
  ghost.style.width = r.width + "px"; ghost.style.height = r.height + "px";
  document.body.appendChild(ghost);
  prev.hidden = true;
  drag = {kind, el, ghost, ox: x - r.left, oy: y - r.top, x, y, target: null, uid: el.dataset.uid, type: el.dataset.type};
  el.classList.remove("lifted"); el.classList.add("dragging");
  document.body.classList.add("is-dragging");
  moveDrag(); autoScroll();
}
/* Dragging a card while sorted by % or synergy: "Your order" takes over the order you are looking at, so nothing jumps. */
function adoptShownOrder(zone){
  const d = cur(); if (!d) return;
  const shown = [...document.querySelectorAll("#board .cw[data-uid]")].map(e => e.dataset.uid);
  const pos = new Map(shown.map((u, i) => [u, i]));
  const rest = d.cards.filter(c => !pos.has(c.uid));
  d.cards = [...d.cards.filter(c => pos.has(c.uid)).sort((a, b) => pos.get(a.uid) - pos.get(b.uid)), ...rest];
  setSort(zone, "manual"); renderPanelTools(d);
  toast(`The ${zone === "deck" ? "deck" : "card pool"} is in “Your order” now, so you can arrange the cards`);
}
function clearMarks(){
  document.querySelectorAll(".ins-before,.ins-after,.ins-top,.ins-bottom,.target,.drop-target,.drop-denied").forEach(el => el.classList.remove("ins-before","ins-after","ins-top","ins-bottom","target","drop-target","drop-denied"));
}
function moveDrag(){
  const {ghost, x, y} = drag;
  ghost.style.transform = `translate3d(${x - drag.ox}px, ${y - drag.oy}px, 0)`;
  if (!drag.raf) drag.raf = requestAnimationFrame(() => { if (drag){ drag.raf = 0; hitTest(); } });
}
function setMarks(list){
  const key = list.map(([el, c]) => (el.dataset.uid || el.dataset.type || el.dataset.zone) + c).join("|");
  if (key === drag.markKey) return;
  drag.markKey = key; clearMarks(); list.forEach(([el, c]) => el.classList.add(c));
}
function hitTest(){
  const {x, y} = drag;
  const marks = [];
  const under = document.elementFromPoint(x, y);
  // the Pool / Deck button: letting go on it sends the card there. While only one side shows, it also brings the other one back
  const btn = drag.kind === "card" && under && under.closest("#dock .seg button, .ph-chip");
  drag.btnZone = btn ? btn.dataset.showside || {pool: "options", deck: "deck"}[btn.dataset.setview] || null : null;
  if (btn){ drag.ghost.classList.remove("denied"); setMarks([]); if (viewNow() !== "both") setView("both"); return; }
  const panel = under && under.closest(".panel");
  if (!panel){ if (drag.kind !== "card") drag.target = null; return setMarks([]); }   // outside: a card keeps its last place
  drag.panel = panel; drag.target = null;
  if (drag.kind === "card"){
    const c = findCard(drag.uid); if (!c) return;
    const zone = panel.dataset.zone;
    const box = panel.querySelector(`.box[data-type="${c.bucket}"]`);
    if (box) marks.push([box, "target"]);
    marks.push([panel, "drop-target"]);
    drag.target = {zone, live: true};
    // "Your order" keeps cards exactly where you drop them, inside their group (locked / not locked). Locked cards can't leave the deck:
    // over the card pool the card stays put and the pool shows it can't go there.
    const lk = c.locked && zone === "deck", manual = sortOf(zone) === "manual";
    if (c.locked && zone !== "deck"){ drag.target = null; drag.ghost.classList.add("denied"); return setMarks([[panel, "drop-denied"]]); }
    drag.ghost.classList.remove("denied");
    if (box){
      const grid = box.querySelector(".grid"), el = drag.el;
      // locked cards come first: a card moves only inside its own group (locked or not), so its place is clamped to that group
      const others = [...grid.querySelectorAll(".cw[data-uid]")].filter(k => k !== el);
      const nL = others.filter(k => findCard(k.dataset.uid)?.locked).length;
      const tEl = slotUnder(grid, el, x, y);
      if (!tEl) drag.lastOver = null;
      let want = null;
      // reorder only in "Your order" (sorted sides keep their sort)
      if (manual && tEl && findCard(tEl.dataset.uid) && drag.lastOver !== tEl){
        const sib = [...grid.children], fwd = el.parentElement === grid && sib.indexOf(el) < sib.indexOf(tEl);
        want = others.indexOf(tEl) + (fwd ? 1 : 0); drag.lastOver = tEl;
      } else if (el.parentElement !== grid){
        // just arrived on the other side: make room right where you point (in "Your order"), else at the end of its group
        const near = manual ? nearestSlot(grid, x, y) : null;
        want = near ? others.indexOf(near.k) + (near.after ? 1 : 0) : lk ? nL : others.length;
        drag.lastOver = near ? near.k : null;
      }
      if (want != null){
        want = lk ? Math.min(want, nL) : Math.max(want, nL);
        const next = others[want] || null;
        let at = el.nextElementSibling; while (at && !(at.classList.contains("cw") && at.dataset.uid)) at = at.nextElementSibling;
        if (el.parentElement !== grid || at !== next) liveMove(grid, () => grid.insertBefore(el, next || grid.querySelector(".add-tile")));
      }
    }
  } else {
    const box = under.closest(".box");
    if (!box || box.dataset.type === drag.type) return setMarks([]);
    const r = box.getBoundingClientRect();
    const after = y > r.top + r.height / 2;
    marks.push([box, after ? "ins-bottom" : "ins-top"]);
    drag.target = {type: box.dataset.type, after};
  }
  setMarks(marks);
}
/* Which card's resting place is under the finger. Uses where the cards really sit (their slide animations removed)
   and the middle 70% of each card, so edges and moving cards don't cause flip-flopping. */
function slotUnder(grid, self, x, y){
  for (const k of grid.querySelectorAll(".cw[data-uid]")){
    if (k === self) continue;
    const r = k.getBoundingClientRect(), m = new DOMMatrixReadOnly(getComputedStyle(k).transform === "none" ? undefined : getComputedStyle(k).transform);
    const L = r.left - m.m41, T = r.top - m.m42, w = r.width, h = r.height;
    if (x > L + w * .15 && x < L + w * .85 && y > T + h * .15 && y < T + h * .85) return k;
  }
  return null;
}
/* The card nearest the finger, and whether to go after it. */
function nearestSlot(grid, x, y){
  let best = null, bd = Infinity;
  for (const k of grid.querySelectorAll(".cw[data-uid]")){
    if (k === drag.el) continue;
    const r = k.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, dd = Math.hypot(x - cx, (y - cy) * .7);
    if (dd < bd){ bd = dd; best = {k, after: y > r.bottom || (y > r.top && x > cx)}; }
  }
  return best;
}
/* Move the dragged card's place in the page; the cards around it glide to their new spots. */
function liveMove(grid, mutate){
  const old = drag.el.parentElement;
  const els = [...new Set([...grid.querySelectorAll(".cw"), ...(old ? old.querySelectorAll(".cw") : [])])].filter(e => e !== drag.el);
  const rects = new Map(els.map(e => [e, e.getBoundingClientRect()]));
  mutate();
  if (REDUCED.matches) return;
  for (const [e, r] of rects){
    const n = e.getBoundingClientRect(), dx = r.left - n.left, dy = r.top - n.top;
    if (Math.abs(dx) > .5 || Math.abs(dy) > .5) e.animate([{transform: `translate(${dx}px,${dy}px)`}, {transform: "none"}], {duration: MOVE_MS, easing: MOVE_EASE});
  }
}
/* After a drop the lifted card glides into its new spot and settles (the board has re-rendered by then). */
let LANDING = null;
function landGhost(dr){
  const g = dr.ghost, inner = g.querySelector(".ghost-in");
  const el = document.querySelector(`#board .cw[data-uid="${dr.uid}"]`), ct = el && el.querySelector(".ct");
  const unhide = () => { LANDING = null; document.querySelectorAll("#board .cw.landing").forEach(e => e.classList.remove("landing")); };
  if (!ct || REDUCED.matches){ g.remove(); unhide(); return; }
  el.classList.add("landing");
  // if the card's final place is out of view (e.g. a sorted side put it elsewhere), that side glides there and the
  // lifted card follows its spot every frame, then settles into it
  const ms = Math.max(240, glideScroll(scrollGoal(el), el));
  const from = g.getBoundingClientRect(), t0 = performance.now(), ease = p => 1 - Math.pow(1 - p, 3);
  if (inner){ inner.style.transform = "scale(1)"; inner.style.boxShadow = "0 0 0 0 rgba(0,0,0,0)"; }
  g.style.transformOrigin = "0 0";
  const step = now => {
    if (!g.isConnected) return;
    const p = Math.min(1, (now - t0) / ms), e = ease(p), to = ct.getBoundingClientRect();
    const x = from.left + (to.left - from.left) * e, y = from.top + (to.top - from.top) * e;
    const sx = (from.width + (to.width - from.width) * e) / from.width, sy = (from.height + (to.height - from.height) * e) / from.height;
    g.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${sx}, ${sy})`;
    if (p < 1) requestAnimationFrame(step);
    else { unhide(); g.remove(); if (dr.zoneChanged) landPulse(el); }
  };
  requestAnimationFrame(step);
}
function autoScroll(){
  if (!drag) return;
  const sc = drag.panel && drag.panel.querySelector(".panel-scroll");
  if (sc){
    const r = sc.getBoundingClientRect(), edge = 70;
    let v = 0;
    if (drag.y < r.top + edge) v = -Math.ceil((r.top + edge - drag.y) / 5);
    else if (drag.y > r.bottom - edge) v = Math.ceil((drag.y - (r.bottom - edge)) / 5);
    if (v){ sc.scrollTop += v; hitTest(); }
  }
  requestAnimationFrame(autoScroll);
}
function endDrag(commit){
  if (drag && commit) hitTest();
  const dr = drag; drag = null; if (dr.raf) cancelAnimationFrame(dr.raf);
  if (dr.kind === "card"){ LANDING = dr.uid; dr.el.classList.add("landing"); setTimeout(() => landGhost(dr), 0); } else dr.ghost.remove();
  dr.el.classList.remove("dragging", "lifted");
  if (!commit && dr.kind === "card") renderBoard();
  document.body.classList.remove("is-dragging");
  clearMarks();
  suppressClick = true; setTimeout(() => suppressClick = false, 80);
  if (DS.renderAfterDrag && !(commit && dr.target)){ DS.renderAfterDrag = false; render(); }
  if (commit && !dr.target && dr.ghost.classList.contains("denied")) toast("Locked cards stay in the deck. Unlock it first to move it.");
  if (commit && dr.btnZone && findCard(dr.uid) && findCard(dr.uid).zone !== dr.btnZone){       // dropped on the other side's button
    const d = cur(), c = findCard(dr.uid);
    if (c.locked){ toast("Locked cards stay in the deck. Unlock it first to move it."); renderBoard(); return; }
    c.zone = dr.btnZone; d.cards.splice(d.cards.indexOf(c), 1); d.cards.push(c); touch(d); renderAll(); limitWarn(c); return;
  }
  if (!commit || !dr.target) return;
  const d = cur();
  if (dr.kind === "card"){
    const c = findCard(dr.uid); if (!c){ renderBoard(); return; }
    const panel = dr.el.closest(".panel"), zone = panel ? panel.dataset.zone : c.zone;
    if (c.locked && zone !== "deck"){ toast("Locked cards stay in the deck. Unlock it first to move it."); renderBoard(); return; }
    // the card already sits where it was dropped: read its new neighbours from the page
    const near = (el, dir) => { let s = el[dir]; while (s && !(s.classList && s.classList.contains("cw") && s.dataset.uid)) s = s[dir]; return s && s.dataset.uid; };
    const prevU = near(dr.el, "previousElementSibling"), nextU = near(dr.el, "nextElementSibling");
    const was = c.zone, oldIdx = d.cards.indexOf(c);
    dr.zoneChanged = was !== zone;
    d.cards.splice(oldIdx, 1); c.zone = zone;
    let j = prevU ? d.cards.findIndex(k => k.uid === prevU) + 1 : nextU ? d.cards.findIndex(k => k.uid === nextU) : d.cards.length;
    if (j < 0) j = d.cards.length;
    d.cards.splice(j, 0, c);
    if (was === zone && d.cards.indexOf(c) === oldIdx){ renderBoard(); if (DS.renderAfterDrag){ DS.renderAfterDrag = false; render(); } return; }
    DS.renderAfterDrag = false;
    touch(d); renderAll();
    if (was !== zone) limitWarn(c);
  } else {
    const o = d.typeOrder.filter(t => t !== dr.type);
    let j = o.indexOf(dr.target.type); if (dr.target.after) j++;
    o.splice(j, 0, dr.type); d.typeOrder = o;
    touch(d); renderBoard(); renderStats();
  }
}
