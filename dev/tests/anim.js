// Card view opening: no jumps, no frame with the card missing or shown twice; its board spot stays empty while open.
(async () => {
  const ct = document.querySelector("#deckBoxes .cw[data-uid] .ct"), uid = ct.closest(".cw").dataset.uid, t0 = performance.now(), last = new Map();
  let jumps = 0, blank = 0, both = 0, spotShown = 0;
  ct.click();
  for (let k = 0; k < 120; k++){
    await new Promise(r => requestAnimationFrame(r));
    const st = $("#flowStage"); if (!st) break;
    const fly = document.querySelector(".fly"), c = st.querySelector(".fl.center"), cv = c && getComputedStyle(c).visibility !== "hidden";
    if (!fly && !cv) blank++; if (fly && cv) both++;
    const spot = document.querySelector(`#board .cw[data-uid="${uid}"] .ct`); if (spot && getComputedStyle(spot).visibility !== "hidden") spotShown++;
    for (const e of st.children){ if (e.classList.contains("hold") || e.style.display === "none") continue; const r = e.getBoundingClientRect(), x = r.left + r.width / 2; if (last.has(e) && Math.abs(last.get(e) - x) > 90) jumps++; last.set(e, x); }
  }
  requestClose(); await new Promise(r => setTimeout(r, 1500));
  const back = getComputedStyle(document.querySelector(`#board .cw[data-uid="${uid}"] .ct`)).visibility;
  return {jumps, blankFrames: blank, doubleFrames: both, spotShownWhileOpen: spotShown, spotAfterClose: back, ms: Math.round(performance.now() - t0)};
})()
