"use strict";
/* The text on the card, changed right in the AI art window: tap the name, the stats or the text box on the big picture (or Edit text under it) and the
   controls stand where the chat is, with the card in sight. Every change shows on the card at once. Nothing here uses the AI or costs anything. */
let asEd = null, asHot = "", asEdDirty = null, asEdT = 0, asEdRaf = 0;          // asEd: which part you're at ("name" | "pt" | "text"), null = the chat stands there; asHot: the part the mouse is over
const canText = v => !!(v && v.state === "ok");
/* On the card now = the card's own settings; else what was chosen here for this version; else the card's name and stats, and see-through like the last one. */
const textOf = v => isNow(v) ? {name: V.name, pt: String(V.pt || ""), look: V.look} : {name: v.txt && v.txt.name != null ? v.txt.name : V.name, pt: String(v.txt && v.txt.pt != null ? v.txt.pt : V.pt || ""), look: lookOf(v)};
/* A new version goes on with the text of the one it was made from. */
function textFrom(v, made){ if (!canText(v)) return; const t = textOf(v); made.forEach(m => { m.txt = {name: t.name, pt: t.pt}; if (lookKind(v) === "full") m.look = t.look; }); }
/* Where the parts are on the card (672 × 936). cv._top: where the text begins on this one. */
function textParts(cv, v){
  const c = V.card, f = frameOf(c), p = f.pt.cover, full = lookKind(v) === "full"; const l = [{k: "name", r: full ? [38, 42, 634, 98] : [f.name[0] - 8, f.name[1] - 6, 624, f.name[2] + 6]}];
  if (c.pt) l.push({k: "pt", r: [p[0] - 10, p[1] - 8, Math.max(p[2] + 8, 640), p[3] + 8]}); if (full) l.push({k: "text", r: [38, (cv._top || 620) - 46, 634, 886]}); return l;
}
function textAt(e){
  const v = AS && verOf(AS, AS.sel), cv = $("#asStage canvas"); if (!cv || !cv._im || !canText(v)) return ""; const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 672, y = (e.clientY - r.top) / r.height * 936, near = 9 * 672 / r.width;
  const hit = textParts(cv, v).filter(p => x > p.r[0] - near && x < p.r[2] + near && y > p.r[1] - near && y < p.r[3] + near); return (hit.find(p => p.k === "pt") || hit[0] || {k: ""}).k;
}
/* A dashed line around the part you're changing, so card and controls belong together. */
function textMark(cv, v){
  const k = asEd || asHot, p = k && textParts(cv, v).find(p => p.k === k); if (!p) return; const x = cv.getContext("2d"), S = cv.width / 672, u = 672 / (cv.getBoundingClientRect().width || 300), [x1, y1, x2, y2] = p.r;
  x.save(); x.setTransform(S, 0, 0, S, 0, 0); x.strokeStyle = "#e9bd62"; x.lineWidth = 2 * u; x.setLineDash([6 * u, 4 * u]); x.shadowColor = "rgba(0,0,0,.8)"; x.shadowBlur = 5 * S; x.beginPath(); if (x.roundRect) x.roundRect(x1 - 2 * u, y1 - 2 * u, x2 - x1 + 4 * u, y2 - y1 + 4 * u, 6 * u); else x.rect(x1, y1, x2 - x1, y2 - y1); x.stroke(); x.restore();
}
const textDraw = () => { if (!asEdRaf) asEdRaf = requestAnimationFrame(() => { asEdRaf = 0; const cv = $("#asStage canvas"), v = AS && verOf(AS, AS.sel); if (cv && cv._im && v) asCompose(cv, v); }); };

function asEditOpen(part){
  const s = AS, v = s && verOf(s, s.sel); if (!canText(v)) return; if (!UI.asEd){ UI.asEd = 1; saveUI(); } if (part === "text" && lookKind(v) !== "full") part = "name";
  asPop(false); asEd = part || (lookKind(v) === "full" ? "text" : "name"); if (asOnCard === false){ asOnCard = null; asStage(); } asEditDraw(true); textDraw();
  // tapped the name or the stats: ready to type. The text box has more than words, so there the keyboard waits.
  if (part === "name" || part === "pt"){ const i = $(part === "name" ? "#asNm" : "#asPt"); if (i){ i.focus({preventScroll: true}); i.select(); i.scrollIntoView({block: "nearest"}); } } else if (part) $("#asEdit").scrollTop = 0;
}
function asEditClose(){ if (!asEd) return; textSave(); asEd = null; asEditDraw(); textDraw(); }
function asEditDraw(fresh){
  const m = $("#artModal .as-main"), e = $("#asEdit"); if (!m || !e) return; const s = AS, v = s && verOf(s, s.sel); if (asEd && !canText(v)){ asEd = null; }
  m.classList.toggle("ed", !!asEd); e.hidden = !asEd; if (asEd){ const t = textOf(v), top = fresh ? 0 : e.scrollTop, at = document.activeElement; if (!(e._v === v.id && at && e.contains(at) && /^as(Nm|Pt|LookT|Look)$/.test(at.id)) && asPut(e, asEditHTML(v, t))) e.scrollTop = top; e._v = v.id; } asFit();          // (never while you type in it)
}
function asEditHTML(v, t){
  const kind = lookKind(v), f = frontOf(V.card);
  return `<div class="ae-head"><div><b>Text on the card</b><small>${kind === "full" ? "It costs nothing, and the art stays as it is" : kind === "whole" ? "The AI painted the text. A new name or stats go over it" : "The rules text is the real card’s own here"}</small></div><button class="btn primary" data-as="edone">Done</button></div>
    ${kind === "full" ? `<div class="ed-row"><span class="ed-lbl">See-through</span><div class="ed-btns"><input type="range" id="asLook" min="0" max="100" step="1" value="${lookPct(t.look)}" aria-label="How see-through the text boxes are" title="Left: solid boxes. Right: no boxes, only the text"></div></div>` : ""}
    <div class="ed-row"><span class="ed-lbl">Name</span><span class="ed-field"><input id="asNm" maxlength="40" autocomplete="off" spellcheck="false" placeholder="${esc(f.name)}" value="${esc(t.name)}" aria-label="Name on the card"></span></div>
    ${V.card.pt ? `<div class="ed-row"><span class="ed-lbl">Stats</span><span class="ed-field ed-pt"><input id="asPt" maxlength="7" autocomplete="off" spellcheck="false" placeholder="${esc(V.card.pt)}" value="${esc(t.pt)}" aria-label="Power/toughness on the card"></span></div>` : ""}
    ${kind === "full" ? lookHTML(t.look, f.text, "asLook") : ""}`;
}
/* One change: what = "name", "pt" or one of the look's settings (a, s, c, t); null = automatic again. Shown at once, saved a moment after the last one. */
function textSet(what, val){
  const v = verOf(AS, AS.sel); if (!canText(v)) return; const now = isNow(v), t = textOf(v);
  if (what === "name" || what === "pt"){ v.txt = {name: t.name, pt: t.pt, [what]: val}; if (now) V[what] = val; }
  else { const k = {...t.look}; if (val == null) delete k[what]; else k[what] = val; v.look = Object.keys(k).length ? k : null; if (now) V.look = v.look; }
  if (now) markCust(); asEdDirty = v; clearTimeout(asEdT); asEdT = setTimeout(textSave, 1200); textDraw();
}
function textSave(){
  clearTimeout(asEdT); const v = asEdDirty, s = AS; asEdDirty = null; if (!v || !s) return; artSave(s); const a = (textOf(v).look || {}).a ?? null; if (lookKind(v) === "full" && a !== (UI.fullA ?? null)){ UI.fullA = a; saveUI(); }
  if (isNow(v)){ [["#artName", V.name], ["#artPT", V.pt]].forEach(([q, x]) => { if ($(q)) $(q).value = x || ""; }); drawArt(); renderDetailParts(); if (V.kind !== "add") saveInPlace(); }
}
$("#artModal").addEventListener("input", e => {
  const id = e.target.id, x = e.target.value; if (id === "asLook"){ asEd = "text"; textSet("a", +(1 - x / 100).toFixed(2)); } else if (id === "asLookC") textSet("c", x); else if (id === "asLookT") textSet("t", x === frontOf(V.card).text ? null : x); else if (id === "asNm") textSet("name", x); else if (id === "asPt") textSet("pt", x);
});
$("#artModal").addEventListener("change", e => { if (/^as(Look|LookC|LookT|Nm|Pt)$/.test(e.target.id)){ textSave(); if (/C$|T$/.test(e.target.id)) asEditDraw(); } });
$("#artModal").addEventListener("focusin", e => { const k = {asNm: "name", asPt: "pt", asLookT: "text", asLook: "text"}[e.target.id]; if (k && asEd && asEd !== k){ asEd = k; textDraw(); } });
$("#artModal").addEventListener("keydown", e => { if (e.key === "Enter" && /^as(Nm|Pt)$/.test(e.target.id)) e.target.blur(); });
$("#artModal").addEventListener("click", e => {
  const b = e.target.closest("#asEdit [data-look]"); if (!b) return; asEd = "text"; const [what, val] = b.dataset.look.split(":"), k = textOf(verOf(AS, AS.sel)).look || {};
  if (what === "s-" || what === "s+"){ const n = (Math.round((k.s || 1) * 10) + (what === "s+" ? 1 : -1)) / 10; textSet("s", n === 1 ? null : n); } else if (what === "c") textSet("c", val || null); else if (what === "t") textSet("t", null); else ["a", "s", "c", "t"].forEach(x => textSet(x, null));
  textSave(); asEditDraw();
});
/* A mouse over the text shows that it can be changed. */
$("#artModal").addEventListener("pointermove", e => { if (e.pointerType !== "mouse" || !AS) return; const cv = $("#asStage canvas"); if (!cv) return; const k = e.target.closest(".as-view") ? textAt(e) : ""; if (k === asHot) return; asHot = k; cv.style.cursor = k ? "pointer" : ""; if (!asEd) textDraw(); });
