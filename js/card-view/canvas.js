"use strict";
/* Drawing a customized card: your art in the frame, the painted name and power/toughness. */
/* ---------------- Card view ----------------
   One view for everything about a card: the cover flow of every artwork on top (the centered card IS the card),
   rules text, EDHREC numbers and price below, then actions and your own art. Rename by clicking the name on the card.
   Changes to art and name are kept when you close the view. */
/* pt: where power/toughness sits. cover = area painted over; fill "rows" rebuilds the P/T box from its own left edge
   (keeps its shading), "clone" copies the frame texture from just left of it (older frames print P/T on the frame);
   at = text center; fs = font size; shadow = light text with a dark shadow, like those older frames. */
const FRAMES = {
  "2015": {box: [56, 104, 616, 518], name: [52, 50, 92], pt: {cover: [529, 836, 619, 875], fill: "rows", from: 525, at: [575, 857], fs: 35}},
  "2003": {box: [57, 107, 616, 520], name: [54, 52, 96], pt: {cover: [511, 843, 609, 877], fill: "rows", from: 507, at: [560, 860], fs: 31}},
  "1997": {box: [80, 89, 600, 510], name: [62, 42, 84], pt: {cover: [554, 841, 620, 881], fill: "clone", from: 488, at: [587, 861], fs: 37, shadow: true}},
  "1993": {box: [80, 89, 600, 510], name: [62, 42, 84], pt: {cover: [562, 838, 624, 874], fill: "clone", from: 500, at: [593, 857], fs: 32, shadow: true, ink: "#cdd6de"}}
};
const frameOf = c => FRAMES[c.frame] || FRAMES["2015"];
/* canvas: your own art and the painted name */
const ART_SCALE = 2; // custom cards are built at 1344×1872 so uploaded art stays sharp
/* How large the picture is there; it never leaves an edge empty (that limits pan). */
function coverClamp(im, w, h, zoom, pan){
  const s = Math.max(w / im.width, h / im.height) * zoom, dw = im.width * s, dh = im.height * s, maxX = Math.max(0, (dw - w) / 2), maxY = Math.max(0, (dh - h) / 2);
  pan.x = Math.max(-maxX, Math.min(maxX, pan.x)); pan.y = Math.max(-maxY, Math.min(maxY, pan.y)); return [dw, dh];
}
function coverDraw(ctx, im, x, y, w, h, zoom, pan){
  const [dw, dh] = coverClamp(im, w, h, zoom, pan);
  ctx.drawImage(im, x + (w - dw) / 2 + pan.x, y + (h - dh) / 2 + pan.y, dw, dh);
}
function paintName(ctx){
  const nm = V.name.trim(), card = V.drawCard || V.card; if (!nm || !V.base) return;
  const f = frameOf(card), [nx, ny1, ny2] = f.name;
  const front = String(card.mana || "").split(" // ")[0];
  const pips = (front.match(/\{[^}]+\}/g) || []).length;
  const right = 616 - pips * 33 - 10;
  const S = ctx.getTransform().a || 1;
  const px = ctx.getImageData(Math.round((nx + 2) * S), Math.round((ny1 + 4) * S), Math.round(6 * S), Math.round((ny2 - ny1 - 8) * S)).data;
  let r = 0, g = 0, b = 0, n = px.length / 4;
  for (let i = 0; i < px.length; i += 4){ r += px[i]; g += px[i + 1]; b += px[i + 2]; }
  r /= n; g /= n; b /= n;
  // a picture that is a whole card: its name bar may lie a little differently, so the color most of the bar has (letters are the smaller part)
  if (V.mode === "whole" && V.user){ const d = ctx.getImageData(Math.round((nx + 8) * S), Math.round((ny1 + 6) * S), Math.round((right - nx - 16) * S), Math.round((ny2 - ny1 - 12) * S)).data, l = [[], [], []]; for (let i = 0; i < d.length; i += 28) for (let k = 0; k < 3; k++) l[k].push(d[i + k]); [r, g, b] = l.map(x => x.sort((a, b) => a - b)[x.length >> 1]); }
  ctx.fillStyle = `rgb(${r|0},${g|0},${b|0})`;
  if (V.mode === "whole" && V.user && ctx.roundRect){ ctx.beginPath(); ctx.roundRect(nx, ny1, right - nx, ny2 - ny1, 7); ctx.fill(); } else ctx.fillRect(nx, ny1, right - nx, ny2 - ny1);
  const light = r * .3 + g * .59 + b * .11 > 140;
  ctx.fillStyle = light ? "#111" : "#f4f1e6";
  let size = 31;
  ctx.font = `700 ${size}px Georgia, "Times New Roman", serif`;
  while (ctx.measureText(nm).width > right - nx - 12 && size > 14){ size--; ctx.font = `700 ${size}px Georgia, "Times New Roman", serif`; }
  ctx.textBaseline = "middle";
  ctx.fillText(nm, nx + 6, (ny1 + ny2) / 2 + 1);
  // keep the real name visible on the card (and on printed proxies): a small label at the top of the art
  const real = card.name.split(" // ")[0];
  if (nm.toLowerCase() !== real.toLowerCase()){
    const [bx, by] = frameOf(card).box;
    let fs = 21; ctx.font = `italic 600 ${fs}px Georgia, "Times New Roman", serif`;
    while (ctx.measureText(real).width > 500 && fs > 13){ fs--; ctx.font = `italic 600 ${fs}px Georgia, "Times New Roman", serif`; }
    const tw = ctx.measureText(real).width, x = bx + 8, y = by + 7, w = tw + 22, h = fs + 12;
    ctx.fillStyle = "rgba(10,10,14,.68)";
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, h / 2); else ctx.rect(x, y, w, h); ctx.fill();
    ctx.fillStyle = "#f4efe0"; ctx.textBaseline = "middle";
    ctx.fillText(real, x + 11, y + h / 2 + 1);
  }
}
/* Your power/toughness, painted over the printed one so it blends into the card's own background (like the name). */
function paintPT(ctx){
  const pt = String(V.pt || "").trim(), card = V.drawCard || V.card; if (!pt || !V.base || !card.pt) return;
  const P = frameOf(card).pt, [x1, y1, x2, y2] = P.cover, S = ctx.getTransform().a || 1;
  let r = 0, g = 0, b = 0, n = 0;
  if (P.fill === "rows"){
    // each row takes the color of the box's own left edge on that row, so its light-to-dark shading stays
    const w = Math.max(1, Math.round(5 * S)), hh = Math.round((y2 - y1) * S);
    const col = ctx.getImageData(Math.round(P.from * S), Math.round(y1 * S), w, hh).data;
    const rows = [];
    for (let y = y1; y < y2; y++){
      const row = Math.min(Math.round((y - y1) * S), hh - 1);
      let c = [0, 0, 0];
      for (let i = 0; i < w; i++){ const k = (row * w + i) * 4; c[0] += col[k]; c[1] += col[k + 1]; c[2] += col[k + 2]; }
      rows.push(c.map(v => v / w));
    }
    // smoothed over a few rows, so the frame's grain doesn't show up as stripes
    rows.forEach((_, i) => {
      const win = rows.slice(Math.max(0, i - 2), i + 3), c = [0, 1, 2].map(k => win.reduce((a, x) => a + x[k], 0) / win.length);
      r += c[0]; g += c[1]; b += c[2]; n++;
      ctx.fillStyle = `rgb(${c[0]|0},${c[1]|0},${c[2]|0})`; ctx.fillRect(x1, y1 + i, x2 - x1, 1.2);
    });
  } else {
    // older frames: the frame's own texture from just left of the numbers, with soft edges
    const w = x2 - x1, h = y2 - y1, tmp = document.createElement("canvas");
    tmp.width = Math.round(w * S); tmp.height = Math.round(h * S);
    const t = tmp.getContext("2d");
    t.drawImage(ctx.canvas, Math.round(P.from * S), Math.round(y1 * S), tmp.width, tmp.height, 0, 0, tmp.width, tmp.height);
    const px = t.getImageData(0, 0, tmp.width, tmp.height).data;
    for (let i = 0; i < px.length; i += 16){ r += px[i]; g += px[i + 1]; b += px[i + 2]; n++; }
    t.globalCompositeOperation = "destination-in";
    const fx = t.createLinearGradient(0, 0, tmp.width, 0); fx.addColorStop(0, "rgba(0,0,0,0)"); fx.addColorStop(.15, "#000"); fx.addColorStop(.85, "#000"); fx.addColorStop(1, "rgba(0,0,0,0)");
    t.fillStyle = fx; t.fillRect(0, 0, tmp.width, tmp.height);
    const fy = t.createLinearGradient(0, 0, 0, tmp.height); fy.addColorStop(0, "rgba(0,0,0,0)"); fy.addColorStop(.18, "#000"); fy.addColorStop(.82, "#000"); fy.addColorStop(1, "rgba(0,0,0,0)");
    t.fillStyle = fy; t.fillRect(0, 0, tmp.width, tmp.height);
    ctx.drawImage(tmp, x1, y1, w, h);
  }
  r /= n || 1; g /= n || 1; b /= n || 1;
  const light = r * .3 + g * .59 + b * .11 > 140;
  let size = P.fs;
  const font = s => `700 ${s}px Georgia, "Times New Roman", serif`;
  ctx.font = font(size);
  while (ctx.measureText(pt).width > (x2 - x1) - 10 && size > 16){ size--; ctx.font = font(size); }
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  if (P.shadow){ ctx.fillStyle = "rgba(0,0,0,.85)"; ctx.fillText(pt, P.at[0] + 2, P.at[1] + 3); ctx.fillStyle = P.ink || "#f4f1e6"; }
  else ctx.fillStyle = light ? "#111" : "#f4f1e6";
  ctx.fillText(pt, P.at[0], P.at[1] + 1);
  ctx.textAlign = "start";
}
function compose(ctx, overlay){
  const S = ctx.canvas.width / 672;
  ctx.setTransform(S, 0, 0, S, 0, 0);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  ctx.clearRect(0, 0, 672, 936);
  ctx.fillStyle = "#1c1f2d"; ctx.fillRect(0, 0, 672, 936);
  if (V.base) ctx.drawImage(V.base, 0, 0, 672, 936);
  if (V.user){
    if (V.mode !== "frame") coverDraw(ctx, V.user, 0, 0, 672, 936, V.zoom, V.pan);
    else {
      const [x1, y1, x2, y2] = V.box;
      ctx.save(); ctx.beginPath(); ctx.rect(x1, y1, x2 - x1, y2 - y1); ctx.clip();
      coverDraw(ctx, V.user, x1, y1, x2 - x1, y2 - y1, V.zoom, V.pan); ctx.restore();
    }
  }
  if (V.mode === "full" && V.user) paintFull(ctx);
  else {
    // on a picture that is a whole card too, when you typed a name or power/toughness (unless the AI already wrote exactly that into it)
    const [nm, pt] = V.mode === "whole" && V.user && V.baked ? V.baked : []; if (nm == null || nm !== V.name.trim()) paintName(ctx); if (pt == null || pt !== String(V.pt || "").trim()) paintPT(ctx);
  }
  if (overlay && V.user && V.mode === "frame"){
    const [x1, y1, x2, y2] = V.box;
    ctx.strokeStyle = "rgba(217,171,79,.9)"; ctx.lineWidth = 3; ctx.setLineDash([10, 8]); ctx.strokeRect(x1, y1, x2 - x1, y2 - y1); ctx.setLineDash([]);
    ctx.fillStyle = "#d9ab4f";
    for (const [hx, hy] of [[x1, y1], [x2, y2]]){ ctx.beginPath(); ctx.arc(hx, hy, 16, 0, Math.PI * 2); ctx.fill(); }
  }
}
/* The small card that stays in sight at the top of Customize: a copy of the big one, or the printing in the middle while nothing is changed. */
function drawMini(){
  const m = $("#edMini"); if (!m || !V) return; const x = m.getContext("2d"), put = im => { if (m.isConnected) x.drawImage(im, 0, 0, m.width, m.height); }; x.imageSmoothingQuality = "high";
  if (V.hasCust && V.base && $("#artCanvas")) put($("#artCanvas")); else { const src = V.hasCust && V.snap || V.card.img, im = new Image(); im.onload = () => put(im); im.src = src; }
}
let snapT, manaDone = false;
function drawArt(){
  const cv = $("#artCanvas"); if (!cv || !V || !V.base || !V.hasCust) return;
  if ((V.userKey || (slotOf(V.cid) || {}).draft) && !V.user) return;            // its picture isn't loaded yet: don't draw (or snapshot) an incomplete version
  if (V.mode === "full" && !manaDone) manaReady().then(() => { manaDone = true; drawArt(); });
  compose(cv.getContext("2d"), true); artHitPlace();
  drawMini();
  // a small picture of your version for its card in the flow (and its reflection)
  const cid = V.cid;
  clearTimeout(snapT); snapT = setTimeout(() => {
    if (!V || !V.base || V.cid !== cid || (V.userKey && !V.user)) return;
    const sm = document.createElement("canvas"); sm.width = 488; sm.height = 680;
    compose(sm.getContext("2d"), false);
    try { V.snap = sm.toDataURL("image/jpeg", .86); } catch { return; }
    const s = slotOf(V.cid); if (s) s.snap = V.snap;
    setFlImg($(`#flowStage .custom-entry[data-cid="${V.cid}"]`), V.snap); if (AS && $("#asRefs")) asGets(AS);
  }, 160);
}
