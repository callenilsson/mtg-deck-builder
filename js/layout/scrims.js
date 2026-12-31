"use strict";
/* Windows (scrims): show, close by background tap or Esc. */
function showScrim(sel){ if (sel === "#detailScrim"){ if (detailCloseA){ detailCloseA.cancel(); detailCloseA = null; } $(sel).classList.remove("closing"); } $(sel).hidden = false; }
function hideScrim(sel){
  if (sel === "#detailScrim"){ if (!$(sel).classList.contains("closing")) requestClose(); return; }
  if (sel === "#statsScrim"){ closeStats(); return; }
  if (sel === "#simScrim" && !$(sel).hidden){ $(sel).hidden = true; closeSim(); return; }
  if (sel === "#artScrim"){ closeArt(); return; }
  if (sel === "#chatScrim"){ closeChat(); return; }
  if (sel === "#picsScrim"){ closePics(); return; }
  $(sel).hidden = true;
  if (sel === "#addScrim"){ A.token++; if (revealAfterAdd){ const u = revealAfterAdd; revealAfterAdd = null; setTimeout(() => revealCard(u), 60); } }
}
/* A tap beside a window closes it, but only one that also began there: tapping a text box brings up the keyboard, the window moves away under the finger, and the browser
   then reports a click on what is behind it (the same when you drag over text and let go outside). While the keyboard is up, a tap beside the window only puts the keyboard away. */
let scrimDown = null, scrimTyping = false;
document.addEventListener("pointerdown", e => { scrimDown = e.target; const a = document.activeElement; scrimTyping = e.pointerType === "touch" && !!a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && !/^(range|checkbox|radio|button|file)$/.test(a.type) && !!a.closest(".scrim"); }, true);
document.querySelectorAll(".scrim").forEach(s => s.addEventListener("click", e => {
  if (e.target !== s || (e.detail && scrimDown !== s) || (s.id === "pdfScrim" && pdfBusy)) return;
  if (scrimTyping){ document.activeElement?.blur?.(); return; } hideScrim("#" + s.id);
}));
document.addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  if (document.activeElement && document.activeElement.id === "artName"){ document.activeElement.blur(); return; }
  if (!HOVER.matches && document.activeElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)){ document.activeElement.blur(); return; }          // a phone's keyboard being put away, not the window
  if (!$("#aiPeek").hidden){ $("#aiPeek").hidden = true; return; }
  for (const id of ["#confirmScrim", "#artScrim", "#chatScrim", "#picsScrim", "#detailScrim", "#statsScrim", "#simScrim", "#pdfScrim", "#addScrim", "#decksScrim"]) if (!$(id).hidden){ if (id !== "#pdfScrim" || !pdfBusy) hideScrim(id); return; }
});
