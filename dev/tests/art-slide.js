// Your picture in the art window: a finger on it moves the picture, a finger on the rest of the card slides the row; a picture that covers the card moves wherever you touch it. Real touches and a real mouse (art-slide.json); this file sets up and gives the places.
(() => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  window.SL = {out: [], was: null,
    async open(){
      const d = cur(), c = d.cards.find(c => c.zone === "deck" && c.card.pt && !hasCustoms(c.card)); openDetail({kind: "item", uid: c.uid}, null); await wait(700); V.prints = [...V.prints, ...[1, 2, 3, 4, 5, 6].map(i => ({...V.prints[0], id: "sl" + i, set: "Set " + i}))]; V.printsDone = true; renderFlow();
      $("#artNew").click(); await wait(400); const cv = document.createElement("canvas"); cv.width = 800; cv.height = 600; const x = cv.getContext("2d"); x.fillStyle = "#27c"; x.fillRect(0, 0, 800, 600); await useUserPicture(cv.toDataURL(), "frame"); await wait(500); V.zoom = 2; drawArt(); await wait(200); (SIDE_Q.matches ? $(".dv-box") : $(".dv-scroll")).scrollTop = 0; await wait(100); return "open"; },
    at(x, y, more){ const r = $("#artCanvas").getBoundingClientRect(); SL.was = {cid: V.cid, pan: JSON.stringify(V.pan), zoom: V.zoom, fi: V.fi, top: $("#detailModal .dv-scroll").scrollTop}; return {x: r.left + r.width * x, y: r.top + r.height * y, ...more}; },
    async same(what, want){ await wait(700); const w = SL.was, moved = !!V && V.cid === w.cid && JSON.stringify(V.pan) !== w.pan, slid = !!V && V.fi !== w.fi, zoomed = !!V && V.zoom !== w.zoom, is = !V ? "closed" : slid ? "slid" : zoomed ? "zoomed" : moved ? "moved" : "nothing"; const s = `${is === want ? "ok" : "FAIL"}: ${what}${is === want ? "" : ` → ${is}, not ${want}`}`; if (V && V.cid !== w.cid) { goTo(w.cid); await wait(700); } return s; },
  }; return "ready";
})()
