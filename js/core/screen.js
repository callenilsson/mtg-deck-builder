"use strict";
/* Screen modes: phone, compact (touch sideways / foldables / small tablets), short landscape. */
// compact: phones (any way up), unfolded foldables and small touch tablets: the commander panel starts folded away
const COMPACT_Q = matchMedia("(max-width: 820px), (pointer: coarse) and (orientation: landscape) and (max-height: 500px), (pointer: coarse) and (min-width: 821px) and (max-width: 1100px)");
const LAND_Q = matchMedia("(orientation: landscape) and (max-height: 500px)");
const isCompact = () => COMPACT_Q.matches;
const isPhone = () => innerWidth <= 820 && !LAND_Q.matches;
// dock: compact screens with room below the cards get a bar at the bottom instead of a rail, so nothing takes width from the cards
// (phones held sideways are too low for that: they keep a slim rail)
const isDock = () => isCompact() && !LAND_Q.matches;
let CMP_OPEN = false;      // compact mode: is the full commander panel open (it starts folded into the dock or rail)
function applyCompact(){
  const c = document.body.classList;
  c.toggle("compact", isCompact()); c.toggle("dock", isDock()); c.toggle("drawer", isPhone());   // drawer: the panel opens over the cards
}
applyCompact();
for (const q of [COMPACT_Q, LAND_Q]) q.addEventListener("change", () => { applyCompact(); CMP_OPEN = false; render(); applyZoom(); });
let wasPhone = isPhone(); addEventListener("resize", () => { if (isPhone() !== wasPhone){ wasPhone = isPhone(); applyCompact(); } });
