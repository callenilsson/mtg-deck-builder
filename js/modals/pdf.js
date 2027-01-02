"use strict";
/* Print: choose the paper and the backs, see every sheet, then Print or Download PDF. One plan (printPlan, in millimeters) makes both the preview and the PDF. */
function loadScript(src){ return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => rej(new Error("Couldn’t load the PDF tools. Check your connection.")); document.head.appendChild(s); }); }
async function toDataURL(url){
  if (url.startsWith("data:")) return url;
  const b = await picJpeg(url);
  return await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); });
}
/* ---------- the plan: what lies where, in millimeters ---------- */
const CARD_W = 63, CARD_H = 88, BACK_SPILL = 2;     // (backs run a little over their edge: two-sided printers are often a millimeter off)
const PAPERS = {a4: {name: "A4", size: "210 × 297 mm"}, a3: {name: "A3", size: "297 × 420 mm"}};
const BACKS = {none: "No back", two: "Two-sided", fold: "Fold over"};
const printOpt = () => ({paper: PAPERS[UI.printPaper] ? UI.printPaper : "a4", back: BACKS[UI.printBack] ? UI.printBack : "none"});
/* The sheet. A3 always lies down (6 × 3 cards), A4 stands (3 × 3), only for folding it lies too (4 × 2: front and back beside each other). */
function printSheet(o){
  const g = o.paper === "a3" ? {W: 420, H: 297, cols: 6, rows: 3} : o.back === "fold" ? {W: 297, H: 210, cols: 4, rows: 2} : {W: 210, H: 297, cols: 3, rows: 3};
  g.mx = (g.W - g.cols * CARD_W) / 2; g.my = (g.H - g.rows * CARD_H) / 2; g.lies = g.W > g.H; g.per = g.cols * g.rows / (o.back === "fold" ? 2 : 1); return g;
}
/* Every card to print. The other side of a double-faced card is a card of its own, right after it: both go into the same sleeve (the owner's idea). So the back is the same on every card. */
function printFaces(d, back){
  const k = backOf(d), mine = back === "none" ? null : ownsBack(d) ? {name: "Your card back", url: largeOf(k), thumb: imgOf(k)} : {name: "Magic card back", magic: true};
  const list = [...cmdrs(d), ...cardsQ(d.cards.filter(c => c.zone === "deck")), ...cardsQ((d.tokens || []).filter(k => tokZone(k) === "deck"))];
  return list.flatMap(c => { const o = otherSide(c), n = c.name.split(" // "); return [{name: o ? n[0] : c.name, url: largeOf(c), thumb: imgOf(c)}, ...(o ? [{name: n[1], url: sfPic(o.large) || o.img, thumb: o.img, other: true}] : [])].map(f => mine ? {...f, back: mine} : f); });
}
/* Pages: {sheet, side: "front" | "back", cells: [{x, y, f, turn}]}. Two-sided is made for "flip on long edge" (what printers do by themselves):
   on standing paper left and right change places; on lying paper top and bottom do, and the backs stand on their head, so that a card you turn in your hand is right. */
function printPlan(d, o = printOpt()){
  const g = printSheet(o), faces = printFaces(d, o.back), pages = [];
  for (let i = 0; i < faces.length; i += g.per){
    const part = faces.slice(i, i + g.per), sheet = i / g.per + 1, at = k => ({x: g.mx + k % g.cols * CARD_W, y: g.my + Math.floor(k / g.cols) * CARD_H});
    pages.push({sheet, side: "front", cells: o.back === "fold" ? part.flatMap((f, k) => [{...at(k * 2), f}, {...at(k * 2 + 1), f: f.back}]) : part.map((f, k) => ({...at(k), f}))});
    if (o.back === "two") pages.push({sheet, side: "back", cells: part.map((f, k) => { const p = at(k); return g.lies ? {x: p.x, y: g.H - p.y - CARD_H, f: f.back, turn: true} : {x: g.W - p.x - CARD_W, y: p.y, f: f.back}; })});
  }
  // cut marks at the edges of the paper; where a card is folded, not cut, they are dashed
  const marks = []; for (let c = 0; c <= g.cols; c++){ const x = g.mx + c * CARD_W, fold = o.back === "fold" && c % 2 === 1; marks.push({x, y: 2, h: g.my - 3.5, fold}, {x, y: g.H - g.my + 1.5, h: g.my - 3.5, fold}); }
  for (let r = 0; r <= g.rows; r++){ const y = g.my + r * CARD_H; marks.push({x: 2, y, w: g.mx - 3.5}, {x: g.W - g.mx + 1.5, y, w: g.mx - 3.5}); }
  return {o, g, faces, pages, marks, sheets: Math.ceil(faces.length / g.per)};
}

/* ---------- the window ---------- */
let pdfBusy = false;
const pmm = v => `calc(var(--mm)*${+v.toFixed(2)})`, pmany = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const PR_ICO = {
  a4: '<svg viewBox="0 0 48 40"><rect x="13" y="4" width="22" height="32" rx="2"/><path d="M17 9h14v22H17zM21.700 9v22M26.300 9v22M17 16.300h14M17 23.700h14"/></svg>',
  a3: '<svg viewBox="0 0 48 40"><rect x="2" y="4" width="44" height="32" rx="2"/><path d="M6 9h36v22H6zM12 9v22M18 9v22M24 9v22M30 9v22M36 9v22M6 16.300h36M6 23.700h36"/></svg>',
  none: '<svg viewBox="0 0 48 40"><rect x="14" y="6" width="20" height="28" rx="2.500"/><path d="M18 10h12v10H18zM18 25h12M18 29h8"/></svg>',
  two: '<svg viewBox="0 0 48 40"><rect x="4" y="6" width="17" height="24" rx="2.500"/><path d="M7.500 9.500h10v8h-10zM7.500 22h10"/><rect x="27" y="6" width="17" height="24" rx="2.500"/><ellipse cx="35.500" cy="18" rx="5" ry="8"/><path d="M12.500 33.500c6 4 17 4 23 0m-4.500-.5l4.500.5-1 4"/></svg>',
  fold: '<svg viewBox="0 0 48 40"><rect x="7" y="6" width="34" height="24" rx="2.500"/><path d="M10.500 9.500h10v8h-10zM10.500 22h10"/><ellipse cx="32.500" cy="18" rx="5" ry="8"/><path d="M24 3v30" stroke-dasharray="2.500 2.500"/><path d="M33 34c-4 3.500-11 3.500-15 0"/></svg>'};
const prPick = (kind, k, on, name, t) => `<button class="pr-pick ${on ? "on" : ""}" data-pr="${kind}:${k}" aria-pressed="${on}">${PR_ICO[k]}<b>${name}</b><small>${t}</small></button>`;
/* Which back: Magic's, or your own (made in the card view like any artwork). */
const backRowHTML = (d, off) => { const k = backOf(d), own = ownsBack(d); return `<div class="pr-back"><img src="${esc(imgOf(k))}" alt=""><div><b>${own ? "Your own back" : "Magic’s own back"}</b><small>${off ? "Printed when you choose Two-sided or Fold over." : "On every card in this deck."}</small>${roDeck(d) ? `<small>Only ${esc(ownerName(d))} can change it.</small>` : ""}</div>${roDeck(d) ? "" : `<button class="btn ed-make" data-prback>${I.sparkle}${own ? "Change the back" : "Make your own back"}</button>`}</div>`; };
function printOptsHTML(d, P){
  const {o, g} = P, a3 = o.paper === "a3", first = o.back === "two" ? "pages 1 and 2" : "page 1", per = p => printSheet({paper: p, back: o.back}).per;
  const n = inDeckCount(d), nt = sumQ((d.tokens || []).filter(k => tokZone(k) === "deck")), extra = P.faces.filter(f => f.other).length;
  const how = [
    ["Size", "100%", "or “Actual size”. Never “Fit to page”: that makes the cards too small."],
    ["Paper", `${PAPERS[o.paper].name}${g.lies ? ", landscape" : ""}`, `${PAPERS[o.paper].size}. Choose the same in the printer’s own settings.`],
    ["Two-sided", o.back === "two" ? "On, flip on long edge" : "Off", o.back === "two" ? "With “short edge” the backs land on the wrong cards." : ""],
    ["Quality", "300 DPI", "or “High”. More than that can’t be seen on a card."],
    ["Thickness", o.back === "fold" ? "120–160 g" : o.back === "two" ? "250–300 g" : "Any", o.back === "fold" ? "Folded and glued, two layers feel like one card." : o.back === "two" ? "Matte paper, if your printer takes it. That feels most like a card." : "In a sleeve with an old card behind it, or 250–300 g on its own."]];
  return `<section><h3>Paper</h3><div class="pr-picks">${Object.keys(PAPERS).map(p => prPick("paper", p, p === o.paper, PAPERS[p].name, `${per(p)} cards a sheet`)).join("")}</div></section>
    <section><h3>Card backs</h3><div class="pr-picks three">${prPick("back", "none", o.back === "none", BACKS.none, "only the fronts")}${prPick("back", "two", o.back === "two", BACKS.two, "back behind each card")}${prPick("back", "fold", o.back === "fold", BACKS.fold, "for any printer")}</div>
      <p class="pr-note">${o.back === "two" ? "The back is printed on the other side of the paper, so you cut out finished cards. Your printer must be able to print on both sides." : o.back === "fold" ? "Front and back lie side by side on the same side of the paper. Cut them out as one piece, fold in the middle and glue. They always fit each other exactly." : "Good for cards in sleeves."}</p>${backRowHTML(d, o.back === "none")}</section>
    <p class="pr-sum"><b>${pmany(P.sheets, "sheet")}</b> of ${PAPERS[o.paper].name}<span>${pmany(n, "card")}${nt ? ` + ${pmany(nt, "token")}` : ""}${extra ? ` + ${pmany(extra, "other side")}` : ""}${n < 100 ? ". The deck isn’t at 100 yet." : ""}</span>${extra ? `<span>Double-faced cards are printed as two cards. Put both in the same sleeve.</span>` : ""}</p>
    <section><h3>How to print it</h3><p class="pr-note top">Then every card gets its real size, 6.3 × 8.8 cm.</p><dl class="pr-how">${how.map(([k, v, t]) => `<div><dt>${k}</dt><dd><b>${v}</b>${t ? ` ${t}` : ""}</dd></div>`).join("")}</dl>
      <ol class="pr-steps"><li><b>Test first:</b> print only ${first}.</li><li><b>Measure</b> the black and white bar at the bottom: exactly <b>5 cm</b>.<span class="pr-bar" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span></li><li>${o.back === "fold" ? "<b>Cut</b> along the lines at the edges, <b>fold</b> at the dashed ones, glue." : "Print the rest and <b>cut</b> along the lines at the edges."}</li></ol>
      <p class="pr-note">${a3 ? "No A3 printer? " : PHONE_PRINT ? "No such choices on your phone? " : "Printing somewhere else? "}Download the PDF and take it to ${a3 ? "a print shop" : "a computer or a print shop"}: ask for “100%, no scaling${o.back === "two" ? ", two-sided on the long edge" : ""}”.</p></section>`;
}
function printPagesHTML(d, P){
  const {g, pages, marks} = P, pct = (v, of) => (v / of * 100).toFixed(3) + "%", box = `width:${pct(CARD_W, g.W)};height:${pct(CARD_H, g.H)}`, spill = BACK_SPILL;
  const cuts = marks.map(m => `<i class="cut ${m.fold ? "fold" : ""} ${m.w ? "h" : "v"}" style="left:${pct(m.x, g.W)};top:${pct(m.y, g.H)};${m.w ? "width:" + pct(m.w, g.W) : "height:" + pct(m.h, g.H)}"></i>`).join("");
  const bar = `<span class="scalebar" style="left:${pmm(g.mx)};top:${pmm(g.H - 13)}"><span class="sb-bar"><i></i><i></i><i></i><i></i><i></i></span><span class="sb-txt"><b>CHECK THE SCALE: this bar must measure exactly 5 cm.</b></span></span>`;
  return pages.map((p, i) => `<figure class="pr-page ${g.lies ? "lies" : ""}"><div class="a4" style="--w:${g.W};aspect-ratio:${g.W}/${g.H}">${p.side === "front" ? cuts + bar : p.cells.map(c => `<i class="spill" style="left:${pct(c.x - spill, g.W)};top:${pct(c.y - spill, g.H)};width:${pct(CARD_W + 2 * spill, g.W)};height:${pct(CARD_H + 2 * spill, g.H)}"></i>`).join("")}${p.cells.map(c => `<img src="${esc(c.f.magic ? PL_BACK_PIC : c.f.thumb)}" alt="${esc(c.f.name)}" title="${esc(c.f.name)}" loading="lazy" class="${c.turn ? "turn" : ""}" style="left:${pct(c.x, g.W)};top:${pct(c.y, g.H)};${box}">`).join("")}</div><figcaption>${P.o.back === "two" ? `Sheet ${p.sheet}, ${p.side}` : `Sheet ${p.sheet}`}</figcaption></figure>`).join("");
}
function openPdf(){
  const d = cur(); if (!d || !d.commander) return;
  $("#pdfModal").innerHTML = `<div class="modal-head"><h2>Print · ${esc(displayName(d))}</h2><button class="icon-btn" data-close title="Close" aria-label="Close">${I.close}</button></div>
    <div class="pr-body"><div class="pr-left"><div id="prOpts"></div></div><div class="pr-right"><div class="pdf-pages" id="prPages"></div></div></div>
    <div class="pdf-foot"><span id="pdfMsg" role="status"></span><div class="progress" hidden id="pdfProg"><i></i></div><div class="pr-btns"><button class="btn" id="makePdf">Download PDF</button><button class="btn primary" id="printPdf" title="Print these sheets at real card size"><svg class="i" viewBox="0 0 24 24"><path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z"/></svg>Print</button></div></div>`;
  showScrim("#pdfScrim"); prFit(); prDraw();
}
function prDraw(){ pdfReady = null; const d = cur(), P = printPlan(d), pages = $("#prPages"); setHTML($("#prOpts"), printOptsHTML(d, P)); setHTML(pages, printPagesHTML(d, P)); pages.classList.toggle("lie", P.g.lies); }
/* Choices and sheets side by side when there is room for both, at every interface size. */
function prFit(){ const m = $("#pdfModal"), w = m.clientWidth; if (w) m.classList.toggle("two", w / ((+UI.uiz || 100) / 100) >= 720 && w >= 600); }
new ResizeObserver(prFit).observe($("#pdfModal"));

/* ---------- the PDF ---------- */
/* Magic's back, the largest that is there. */
async function magicBack(){ for (const u of [PL_BACK_PIC.replace("/normal/", "/display/").replace(".jpg", ".webp"), PL_BACK_PIC.replace("/normal/", "/large/"), PL_BACK_PIC]) try { return await toDataURL(u); } catch {} return null; }
async function upsideDown(data){ const im = await loadImage(data), c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext("2d"); x.translate(c.width, c.height); x.rotate(Math.PI); x.drawImage(im, 0, 0); return c.toDataURL("image/jpeg", .94); }
async function buildPdf(onProgress){
  const d = cur();
  if (!window.jspdf) await loadScript("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js");
  await custsReady(d); const P = printPlan(d), {o, g, marks, pages} = P, way = g.lies ? "landscape" : "portrait";
  const doc = new window.jspdf.jsPDF({unit: "mm", format: o.paper, orientation: way, compress: true}), cache = new Map(), failed = new Set(), total = pages.reduce((a, p) => a + p.cells.length, 0); let done = 0;
  // the PDF itself asks for real size and the right way to turn the paper (print windows that listen start with it)
  doc.viewerPreferences({PrintScaling: "None", Duplex: o.back === "two" ? "DuplexFlipLongEdge" : "Simplex", PickTrayByPDFSize: true});
  pages.forEach((p, i) => { if (i) doc.addPage(o.paper, way); });
  for (const [i, p] of pages.entries()){
    doc.setPage(i + 1);
    if (p.side === "front"){
      for (const m of marks){ doc.setDrawColor(m.fold ? 90 : 150); doc.setLineWidth(.2); doc.setLineDashPattern(m.fold ? [1.2, 1.2] : [], 0); doc.line(m.x, m.y, m.x + (m.w || 0), m.y + (m.h || 0)); } doc.setLineDashPattern([], 0);
      const small = "If it doesn't, print again at 100% / \"Actual size\" with \"Fit to page\" turned off. Cards are 6.3 x 8.8 cm."; doc.setFont("helvetica", "normal"); doc.setFontSize(7);
      // scale check bar: 5 blocks of exactly 1 cm, black and white, numbered, with a bold instruction next to it
      const rx = g.mx, ry = g.H - 13, bh = 3; doc.setFillColor(255); doc.rect(rx - .5, ry - 1, 67.5 + doc.getTextWidth(small), 8, "F");   // (keeps the cut lines out of the text)
      doc.setLineWidth(.25); doc.setDrawColor(0); for (let b = 0; b < 5; b++){ doc.setFillColor(b % 2 ? 255 : 0); doc.rect(rx + b * 10, ry, 10, bh, "FD"); }
      doc.setFontSize(6.5); doc.setTextColor(0); for (let b = 0; b <= 5; b++) doc.text(b === 5 ? "5 cm" : String(b), rx + b * 10, ry + bh + 3, {align: b === 0 ? "left" : b === 5 ? "right" : "center"});
      doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); doc.text("CHECK THE SCALE: this bar must measure exactly 5 cm.", rx + 66, ry + 1.6);
      doc.setFont("helvetica", "normal"); doc.setFontSize(7); doc.setTextColor(60); doc.text(small, rx + 66, ry + 5.2);
    } else { doc.setFillColor(0); for (const c of p.cells) doc.rect(c.x - BACK_SPILL, c.y - BACK_SPILL, CARD_W + 2 * BACK_SPILL, CARD_H + 2 * BACK_SPILL, "F"); }
    { const t = `${displayName(d)}  -  sheet ${p.sheet} of ${P.sheets}${o.back === "two" ? `, ${p.side}` : ""}`, x = g.W - g.mx - 2; doc.setFont("helvetica", "normal"); doc.setFontSize(7); const w = doc.getTextWidth(t); doc.setFillColor(255); doc.rect(x - w - 1, 3.2, w + 2, 3.8, "F"); doc.setTextColor(60); doc.text(t, x, 6, {align: "right"}); }
    for (const c of p.cells){
      const key = (c.f.magic ? "magic" : c.f.url) + (c.turn ? "|turn" : ""); onProgress && onProgress(done++, total, c.f.name);
      try {
        let data = cache.get(key);
        if (!data){ if (c.f.magic){ data = await magicBack(); if (!data){ failed.add("Magic’s card back (the app’s own is used)"); data = ownBack(); } } else data = await toDataURL(c.f.url); if (c.turn) data = await upsideDown(data); cache.set(key, data); }
        doc.addImage(data, "JPEG", c.x, c.y, CARD_W, CARD_H, key, "FAST");
      } catch {
        failed.add(c.f.name); doc.setFillColor(255); doc.setDrawColor(60); doc.rect(c.x, c.y, CARD_W, CARD_H, "FD"); doc.setFontSize(11); doc.setTextColor(20); doc.text(doc.splitTextToSize(c.f.name, CARD_W - 8), c.x + 4, c.y + 10);
      }
    }
  }
  return {doc, P, failed: [...failed]};
}
/* Phones show only an empty page for a PDF made here. So Android prints the sheets themselves, laid out in real millimeters from the same plan (#prSheets, only there on paper: css/dialogs.css);
   an iPhone keeps its own margins around a web page, so it gets the PDF in its share window, which has Print. */
const PHONE_PRINT = matchMedia("(pointer: coarse) and (hover: none)").matches, APPLE_PHONE = /iP(hone|od|ad)/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
function sheetsHTML(d, P, magic){
  const {g, pages, marks, o} = P, mm = (x, y, w, h) => `left:${+x.toFixed(2)}mm;top:${+y.toFixed(2)}mm;width:${+w.toFixed(2)}mm;height:${+h.toFixed(2)}mm`;
  const cuts = marks.map(m => `<i class="${m.fold ? "fold" : ""}" style="left:${+m.x.toFixed(2)}mm;top:${+m.y.toFixed(2)}mm;${m.w ? `width:${+m.w.toFixed(2)}mm;border-top-width:.2mm` : `height:${+m.h.toFixed(2)}mm;border-left-width:.2mm`}"></i>`).join("");
  const bar = `<div class="ps-bar" style="left:${+(g.mx - .5).toFixed(2)}mm;top:${+(g.H - 14).toFixed(2)}mm">${"<u></u>".repeat(5)}<b>CHECK THE SCALE: this bar must measure exactly 5 cm.</b><small>If it doesn’t, print again at 100% / “Actual size”. Cards are 6.3 × 8.8 cm.</small></div>`;
  return pages.map(p => `<div class="ps" style="width:${g.W}mm;height:${g.H - .4}mm">${p.side === "front" ? cuts + bar : p.cells.map(c => `<s style="${mm(c.x - BACK_SPILL, c.y - BACK_SPILL, CARD_W + 2 * BACK_SPILL, CARD_H + 2 * BACK_SPILL)}"></s>`).join("")}<p style="right:${+(g.mx + 1).toFixed(2)}mm">${esc(displayName(d))} – sheet ${p.sheet} of ${P.sheets}${o.back === "two" ? `, ${p.side}` : ""}</p>${p.cells.map(c => `<img src="${esc(c.f.magic ? magic : c.f.url)}" alt="${esc(c.f.name)}" class="${c.turn ? "turn" : ""}" style="${mm(c.x, c.y, CARD_W, CARD_H)}">`).join("")}</div>`).join("");
}
/* Every picture has to be there before the print window takes its copy. Returns the names of those that didn't come. */
async function sheetsReady(onProgress){
  const d = cur(); await custsReady(d); const P = printPlan(d), failed = new Set(); let magic = "";
  if (P.o.back !== "none" && !ownsBack(d)){ magic = await magicBack(); if (!magic){ failed.add("Magic’s card back (the app’s own is used)"); magic = ownBack(); } }
  sheetsGone(); const box = document.createElement("div"); box.id = "prSheets"; box.innerHTML = `<style>@page{size:${P.g.W}mm ${P.g.H}mm;margin:0}</style>` + sheetsHTML(d, P, magic); const all = [...box.querySelectorAll("img")]; let n = 0;
  const came = all.map(im => new Promise(res => { const ok = () => res(im.naturalWidth > 0); if (im.complete && im.naturalWidth) return ok(); im.onload = ok; im.onerror = () => res(false); setTimeout(ok, 30000); }).then(async ok => {
    onProgress(++n, all.length, im.alt); if (ok){ await im.decode().catch(() => {}); return; }
    failed.add(im.alt); const t = document.createElement("div"); t.className = "ps-no"; t.style.cssText = im.style.cssText; t.textContent = im.alt; im.replaceWith(t); }));
  document.body.appendChild(box); document.documentElement.classList.add("sheets"); await Promise.all(came); return {P, failed: [...failed]};
}
function sheetsGone(){ document.getElementById("prSheets")?.remove(); document.documentElement.classList.remove("sheets"); }
/* Download the PDF, or print: computers and iPhones print that same PDF, so sizes stay exact. */
let pdfReady = null;          // (iPhone: made, but the tap was too long ago to open its window: the next tap does)
async function makePdf(mode = "download"){
  if (pdfBusy) return; const d = cur(), m = $("#pdfModal"), prog = $("#pdfProg"), msg = $("#pdfMsg");
  if (mode === "print" && pdfReady){ sharePdf(); return; }
  pdfBusy = true; const lock = on => { m.classList.toggle("busy", on); m.querySelectorAll("#makePdf,#printPdf,.pr-pick").forEach(b => b.disabled = on); prog.hidden = !on; };
  prog.firstElementChild.style.width = 0; lock(true); const far = (i, n, t) => { msg.textContent = t; prog.firstElementChild.style.width = Math.round(i / n * 100) + "%"; };
  const bad = l => l.length ? ` Couldn’t load: ${l.join(", ")}.` : "", how = o => `100%${o.back === "two" ? ", two-sided, flip on long edge" : ""}`;
  try {
    if (mode === "print" && PHONE_PRINT && !APPLE_PHONE && window.print){
      msg.textContent = "Getting the sheets ready…"; const {P, failed} = await sheetsReady((i, n) => far(i, n, `Getting the pictures (${i} of ${n})`)), name = document.title;
      document.title = pdfName(d, P.o).replace(/\.pdf$/, ""); setTimeout(() => { document.title = name; }, 4000); window.print();
      msg.textContent = `In the print window choose your printer, ${PAPERS[P.o.paper].name}${P.g.lies ? ", landscape" : ""}${P.o.back === "two" ? ", two-sided, flip on long edge" : ""}.${bad(failed)}`;
    } else {
      msg.textContent = "Loading PDF tools…"; const {doc, P, failed} = await buildPdf((i, n, name) => far(i + 1, n, `Adding ${name} (${i + 1} of ${n})`)), {o} = P, file = pdfName(d, o), done = bad(failed);
      if (mode === "print" && PHONE_PRINT){
        const f = new File([doc.output("blob")], file, {type: "application/pdf"});
        if (navigator.canShare && navigator.canShare({files: [f]})){ pdfReady = {f, t: `Choose Print there, then ${PAPERS[o.paper].name}, ${how(o)}.${done}`}; lock(false); pdfBusy = false; await sharePdf(); return; }
        doc.save(file); msg.textContent = `Downloaded. Open it and print it at ${how(o)}.${done}`;
      }
      else if (mode === "print"){ printPdfUrl(URL.createObjectURL(doc.output("blob"))); msg.textContent = `In the print window choose ${PAPERS[o.paper].name}, ${how(o)}.${done}`; }
      else { doc.save(file); msg.textContent = `Downloaded. Print it at ${how(o)}.${done}`; }
    }
  } catch (err){ msg.textContent = err.message || "The PDF couldn’t be created."; }
  lock(false); pdfBusy = false;
}
const pdfName = (d, o) => `${displayName(d).replace(/[\\/:*?"<>|]+/g, "")} ${PAPERS[o.paper].name}${o.back === "none" ? "" : o.back === "two" ? " two-sided" : " fold over"}.pdf`;
async function sharePdf(){ const r = pdfReady, msg = $("#pdfMsg"); try { await navigator.share({files: [r.f]}); msg.textContent = r.t; } catch (e){ msg.textContent = e.name === "AbortError" ? "" : "Ready. Tap Print once more."; } }
/* computers: the PDF loads in a hidden frame and that frame's print dialog opens */
function printPdfUrl(url){
  document.getElementById("pdfPrintFrame")?.remove();
  const f = document.createElement("iframe"); f.id = "pdfPrintFrame"; f.title = "PDF for printing";
  Object.assign(f.style, {position: "fixed", right: "0", bottom: "0", width: "1px", height: "1px", border: "0", opacity: "0", pointerEvents: "none"});
  f.onload = () => setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch { window.open(url, "_blank"); } }, 300);
  f.src = url; document.body.appendChild(f);
}
$("#pdfModal").addEventListener("click", e => {
  if (e.target.closest("[data-close]") && !pdfBusy){ hideScrim("#pdfScrim"); sheetsGone(); }
  if (e.target.closest("#makePdf")) makePdf("download");
  if (e.target.closest("#printPdf")) makePdf("print");
  const k = e.target.closest("[data-prback]"); if (k && !pdfBusy) openDetail({kind: "back"}, null);
  const b = e.target.closest("[data-pr]"); if (b && !pdfBusy){ const [k, v] = b.dataset.pr.split(":"); UI[k === "paper" ? "printPaper" : "printBack"] = v; saveUI(); $("#pdfMsg").textContent = ""; prDraw(); }
});
$("#pdfBtn").onclick = openPdf;
