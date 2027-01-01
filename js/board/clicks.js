"use strict";
/* Board clicks: buttons act at once, a click opens the card view, a double click moves the card; folding type boxes. */
let clickT = null, clickU = null;
function setFolded(key, on){
  UI.collapsed = UI.collapsed || {};
  if (on) UI.collapsed[key] = true; else delete UI.collapsed[key];
  saveUI();
  const [zone, t] = key.split(":"); delete HOLD[zone];
  const box = document.querySelector(`.panel[data-zone="${zone}"] .box[data-type="${t}"]`);
  if (box){ box.classList.toggle("collapsed", on); box.querySelector(".box-head").title = `${on ? "Show" : "Hide"} ${PLURAL[t].toLowerCase()}`; }
  markJump();
}
$("#board").addEventListener("click", e => {
  if (suppressClick) return;
  const tf = e.target.closest("[data-tokfind]"); if (tf){ addAllTokens(tf.dataset.tokfind); return; }          // (before the heading it stands in, which folds)
  const fh = !e.target.closest(".box-grip") && e.target.closest("[data-fold]");
  if (fh){ const k = fh.dataset.fold; setFolded(k, !(UI.collapsed || {})[k]); return; }
  const add = e.target.closest("[data-add]");
  if (add){ openAdd(add.dataset.add, add.dataset.side); return; }
  const at = e.target.closest("[data-addtoken]");
  if (at){ openAddTokens(at.dataset.addtoken); return; }
  const tk = e.target.closest(".cw[data-tok]");
  if (tk){
    const tu = tk.dataset.tok, ta = e.target.closest("[data-tact],[data-act]");
    if (ta){ const a = ta.dataset.tact || ta.dataset.act;
      if (a === "inc" || a === "dec") changeQty(tu, a === "inc" ? 1 : -1);
      else if (a === "remove") removeToken(tu);
      return; }
    if (e.target.closest(".ct")){ openDetail({kind: "token", uid: tu}, tk.querySelector(".ct")); if (V) V.dbl = {uid: tu, tok: true, t: performance.now()}; }
    return;
  }
  const cw = e.target.closest(".cw[data-uid]"); if (!cw) return;
  const u = cw.dataset.uid;
  const act = e.target.closest("[data-act]");
  if (act){
    const a = act.dataset.act;
    if (a === "inc" || a === "dec"){ changeQty(u, a === "inc" ? 1 : -1); return; }
    if (a === "move") moveOther(u); else if (a === "lock") toggleLock(u); else if (a === "focus") toggleFocus(u);
    else if (a === "remove") removeCard(u);
    return;
  }
  const ct = e.target.closest(".ct"); if (!ct){ if (!V) spotsBack(); return; }          // (an empty place that should have a card: it comes back)
  openDetail({kind: "item", uid: u}, ct);
  if (V) V.dbl = {uid: u, t: performance.now()};
});
/* Double-click a card = move it. The first click already opened the card view, so a second press right after
   closes it again (no animation) and moves the card. */
let swallowClickUntil = 0;
document.addEventListener("pointerdown", e => {
  if (!V || !V.dbl || performance.now() - V.dbl.t > 350) return;
  e.preventDefault(); e.stopPropagation();
  const {uid: u, tok} = V.dbl;
  closeDetail(true, {anim: false, instant: true}); swallowClickUntil = performance.now() + 500;   // gone at once: the move plays in full view
  if (tok) moveToken(u); else moveOther(u);
}, true);
document.addEventListener("click", e => { if (performance.now() < swallowClickUntil){ swallowClickUntil = 0; e.preventDefault(); e.stopPropagation(); } }, true);
