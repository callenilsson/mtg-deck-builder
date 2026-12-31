// At every interface size: nothing in the side menus or panel headings sticks out, and the page never scrolls sideways.
(async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms)), out = [], keep = UI.uiz;
  for (const u of [40, 70, 100, 150, 200]){
    UI.uiz = u; applyUiZoom(); applyZoom(); await wait(350);
    const probs = [];
    const check = (root, name) => {
      if (!root) return; const R = root.getBoundingClientRect(); if (!R.width) return;
      for (const e of root.querySelectorAll("button,select,input,output,label")){
        if (!e.offsetWidth || e.closest("[hidden]") || e.closest(".top-actions .fold-btn") || getComputedStyle(e).opacity === "0") continue;
        const r = e.getBoundingClientRect();
        if (r.right > Math.min(R.right, innerWidth) + 1.5 || r.left < Math.max(R.left, 0) - 1.5) probs.push(`${name}:${e.id || e.className || e.tagName} sticks out`);
      }
    };
    document.querySelectorAll(".ph-tools").forEach((t, i) => check(t, i ? "deck tools" : "pool tools"));
    check($("#rail"), "rail"); check($("#dock"), "bottom bar");
    if (document.scrollingElement.scrollWidth > innerWidth + 1) probs.push("page scrolls sideways");
    out.push(`ui ${u}%: ${probs.length ? [...new Set(probs)].slice(0, 4).join("; ") : "ok"}`);
  }
  UI.uiz = keep; applyUiZoom(); applyZoom();
  return out.map(l => (/: ok$/.test(l) ? "ok: " : "FAIL: ") + l.replace(/: ok$/, "")).join("\n");
})()
