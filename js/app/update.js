"use strict";
/* Always the newest version: compare build numbers, reload into the new one. */
/* Always run the newest version: GitHub Pages lets browsers cache the page for ~10 minutes,
   so ask for the current build number directly and switch when it's newer. */
async function latestBuild(){
  const r = await fetch(location.pathname + "?build-check=" + Date.now(), {cache: "no-store"});
  const m = (await r.text()).match(/<meta name="build" content="([^"]+)">/);
  return m ? m[1] : null;
}
const freshUrl = b => location.pathname + "?v=" + encodeURIComponent(b) + location.hash;
async function checkForUpdate(onStart){
  if (location.protocol !== "https:" || BUILD === "dev") return;
  try {
    const b = await latestBuild();
    if (!b || b === BUILD) return;
    if (onStart && !orBack && !sessionStorage.getItem("mtg-updated-to-" + b)){ sessionStorage.setItem("mtg-updated-to-" + b, "1"); location.replace(freshUrl(b)); return; }
    $("#updateBar").hidden = false; $("#updateBar").onclick = () => location.replace(freshUrl(b));
  } catch {}
}
checkForUpdate(true);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") checkForUpdate(false); });
setInterval(() => checkForUpdate(false), 10 * 60 * 1000);
