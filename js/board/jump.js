"use strict";
/* Quick jump: the names of the card types under each side's heading; a tap scrolls that side to them, and the one you are at is gold. */
function renderJump(){
  for (const [zone, nav] of [["options", "#optJump"], ["deck", "#deckJump"]]){
    const boxes = [...document.querySelectorAll(`.panel[data-zone="${zone}"] .box`)];
    $(nav).innerHTML = boxes.map(b => {
      const t = b.dataset.type, n = b.querySelectorAll(".cw").length;
      return n ? `<button data-jump="${t}" class="${b.classList.contains("collapsed") ? "folded" : ""}" title="Go to ${PLURAL[t]}${b.classList.contains("collapsed") ? " (folded)" : ""}">${PLURAL[t]}</button>` : "";
    }).join(""); const many = $(nav).childElementCount > 1; $(nav).hidden = !many; $(nav).closest(".panel").classList.toggle("nojump", !many);          // one type: nowhere to jump to
  }
  markJump();
}
function markJump(){
  document.querySelectorAll(".panel").forEach(panel => {
    const sc = panel.querySelector(".panel-scroll"), head = panel.querySelector(".panel-head");
    const line = head.getBoundingClientRect().bottom + 50;
    const nav = panel.querySelector(".jump"), boxes = [...panel.querySelectorAll(".box")].filter(b => nav.querySelector(`[data-jump="${b.dataset.type}"]`));
    let curT = boxes.length ? boxes[0].dataset.type : null;
    if (sc.scrollTop >= 4) boxes.forEach(b => { if (b.getBoundingClientRect().top <= line) curT = b.dataset.type; });
    const had = nav.querySelector(".on")?.dataset.jump;
    panel.querySelectorAll(".jump button").forEach(btn => { btn.classList.toggle("on", btn.dataset.jump === curT); const bx = panel.querySelector(`.box[data-type="${btn.dataset.jump}"]`); btn.classList.toggle("folded", !!(bx && bx.classList.contains("collapsed"))); });
    // the names that don't fit slide along with where you are
    const on = nav.querySelector(".on"); if (on && had !== curT && nav.scrollWidth > nav.clientWidth + 1){ const x = on.offsetLeft - (nav.clientWidth - on.offsetWidth) / 2; nav.scrollTo({left: x, behavior: had && !REDUCED.matches ? "smooth" : "auto"}); }
  });
}
document.querySelectorAll(".panel").forEach(panel => {
  const sc = panel.querySelector(".panel-scroll");
  let raf = 0;
  sc.addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; markJump(); }); }, {passive: true});
  // a mouse wheel over the names slides them
  panel.querySelector(".jump").addEventListener("wheel", e => { const n = e.currentTarget; if (e.ctrlKey || n.scrollWidth <= n.clientWidth + 1 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; e.preventDefault(); n.scrollLeft += e.deltaY; }, {passive: false});
  panel.querySelector(".jump").addEventListener("click", e => {
    const b = e.target.closest("[data-jump]"); if (!b) return;
    const box = panel.querySelector(`.box[data-type="${b.dataset.jump}"]`); if (!box) return;
    if (box.classList.contains("collapsed")) setFolded(`${panel.dataset.zone}:${b.dataset.jump}`, false);
    jumpTo(sc, box);
  });
});
/* Scrolls a section up to just under the heading. Sections further down only get their real height when they come near, so it is measured again on arrival;
   touching the list yourself ends it. */
let jumpRun = 0;
function jumpTo(sc, box){
  const run = ++jumpRun, off = () => box.getBoundingClientRect().top - sc.querySelector(".panel-head").getBoundingClientRect().bottom - 8, stop = () => { if (run === jumpRun) jumpRun++; };
  const go = smooth => sc.scrollTo({top: Math.max(0, sc.scrollTop + off()), behavior: smooth && !REDUCED.matches ? "smooth" : "auto"});
  ["wheel", "touchstart", "pointerdown"].forEach(ev => sc.addEventListener(ev, stop, {passive: true, once: true})); go(true);
  let y = -1, still = 0, tries = 0;
  const look = () => {
    if (run !== jumpRun || !box.isConnected) return; still = sc.scrollTop === y ? still + 1 : 0; y = sc.scrollTop;
    if (still >= 6){ const end = y >= sc.scrollHeight - sc.clientHeight - 2; if (Math.abs(off()) < 2 || (end && off() > 0) || ++tries > 5) return; still = 0; go(false); }
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
}
