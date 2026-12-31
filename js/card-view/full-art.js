"use strict";
/* Full art: your picture fills the whole card, and the app itself writes the real name, mana cost, type, rules text and power/toughness on it.
   V.look = what you changed about that text, everything left out is automatic: {a: how solid the boxes are 0-1, s: text size, c: color of the boxes ("light", "card" or #hex), t: your own rules text}. */
const MANA_FILL = {w: "#f4f0cf", u: "#b5d3ea", b: "#bdb4ae", r: "#eb9f7c", g: "#a3c99a"}, MANA_LINE = {W: "#efe6b8", U: "#6fb0dc", B: "#8d8398", R: "#dc7350", G: "#6fae72"};
/* The symbol font is loaded for the page anyway; a canvas can only use it once it's there. */
let manaP = null;
const manaReady = () => manaP || (manaP = Promise.race([document.fonts ? document.fonts.load("20px Mana", "\ue600").catch(() => {}) : null, sleep(4000)]));
const manaGlyphs = new Map();
function manaGlyph(k){
  if (!manaGlyphs.has(k)){
    const i = document.createElement("i"); i.className = "ms ms-" + k; i.style.cssText = "position:fixed;left:-99px;top:0"; document.body.appendChild(i);
    const m = getComputedStyle(i, "::before").content.match(/^"(.+)"$/); i.remove(); if (!m) return ""; manaGlyphs.set(k, m[1]);
  }
  return manaGlyphs.get(k);
}
/* One mana symbol, its middle at x, y. */
function paintMana(ctx, sym, x, y, d){
  let k = sym.toLowerCase().replace(/[{}/]/g, ""); if (k === "t") k = "tap"; else if (k === "q") k = "untap";
  const phy = /^[wubrg2]{1,2}p$/.test(k), two = /^([wubrg2])([wubrg])p?$/.exec(k), r = d / 2, fill = c => MANA_FILL[c] || "#cfcac4";
  const put = (g, gx, gy, size, plain) => { const ch = manaGlyph(g), ok = ch && document.fonts && document.fonts.check(`${size}px Mana`, ch); ctx.font = ok ? `${size}px Mana` : `700 ${size * .92}px Georgia, "Times New Roman", serif`; ctx.fillText(ok ? ch : plain, gx, gy + size * .04); };
  ctx.save(); ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(0,0,0,.55)"; ctx.beginPath(); ctx.arc(x - d * .03, y + d * .07, r, 0, 7); ctx.fill();
  ctx.fillStyle = fill(two ? two[1] : k[0] && k.length <= 2 ? k[0] : ""); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  if (two){ ctx.fillStyle = fill(two[2]); ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 4, Math.PI * .75); ctx.fill(); }
  ctx.fillStyle = "#14120f";
  if (phy) put("p", x, y, d * .78, "Φ"); else if (two){ put(two[1], x - r * .36, y - r * .36, d * .4, two[1].toUpperCase()); put(two[2], x + r * .36, y + r * .36, d * .4, two[2].toUpperCase()); }
  else put(k, x, y, d * .78, k === "tap" ? "T" : k === "untap" ? "Q" : k.toUpperCase());
  ctx.restore();
}
const symsOf = s => String(s || "").match(/\{[^}]+\}/g) || [];
/* The front of a card: two-faced cards keep both sides' text together. */
function frontOf(c){
  const two = c.name.includes(" // "), name = c.name.split(" // ")[0], type = String(c.type || "").split(" // ")[0]; let text = String(c.text || ""), pt = c.pt || "";
  if (two){ const [head, ...rest] = text.split("\n\n")[0].split("\n"); if (head.startsWith(name + " — ")) text = rest.join("\n"); const m = text.match(/\n?(\S+\/\S+)$/); if (m && /Creature|Vehicle/.test(type)){ pt = pt || m[1]; text = text.slice(0, m.index); } }
  return {name, type, text: /\bBasic\b/.test(type) ? "" : text.trim(), pt: String(pt).replace(/^Loyalty /, ""), mana: String(c.mana || "").split(" // ")[0]};
}
/* Rules text in lines that fit: words, symbols, and reminder text in italics. */
function textLines(ctx, text, fs, w){
  const face = it => `${it ? "italic " : ""}500 ${fs}px Georgia, "Times New Roman", serif`, lines = [], sp = fs * .27; let deep = 0;
  for (const para of text.split("\n")){
    if (!para.trim()) continue; let line = [], x = 0; const star = /^\s*\*(.+)\*\s*$/.exec(para);          // *a whole line in stars* is in italics, like flavor text
    for (const word of (star ? star[1] : para).trim().split(/\s+/)){
      const bits = (word.match(/\{[^}]+\}|[^{]+/g) || []).map(t => { if (/^\{.+\}$/.test(t)) return {sym: t, w: fs * .98}; const it = !!star || deep > 0 || t.includes("("); deep = Math.max(0, deep + t.split("(").length - t.split(")").length); ctx.font = face(it); return {t, it, w: ctx.measureText(t).width}; });
      const bw = bits.reduce((a, b) => a + b.w, 0); if (line.length && x + sp + bw > w){ lines.push({line}); line = []; x = 0; }
      if (line.length) x += sp; for (const b of bits){ line.push({...b, x}); x += b.w; }
    }
    deep = 0; lines.push({line, end: true});
  }
  return {lines, fs, face, h: lines.reduce((a, l, i) => a + fs * 1.2 + (l.end && i < lines.length - 1 ? fs * .38 : 0), 0)};
}
const LOOK_A = .74;
/* A new full art card starts as see-through as the last one you set. */
const lookStart = () => UI.fullA == null ? null : {a: UI.fullA};
const lookPct = k => Math.round(100 - 100 * (k && k.a != null ? k.a : LOOK_A));
const hexRGB = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), lumOf = c => c[0] * .3 + c[1] * .59 + c[2] * .11;
function lookColor(look, cols){
  const c = look.c; if (c === "light") return [244, 240, 228]; if (/^#[0-9a-f]{6}$/i.test(c || "")) return hexRGB(c);
  if (c === "card"){ const h = hexRGB(cols.length === 1 ? MANA_LINE[cols[0]] : cols.length ? "#d9ab4f" : "#b4b8c4"); return h.map(v => Math.round(v * .3 + 8)); }
  return [13, 13, 20];
}
let fullTop = 0;          // where the text box begins on the card drawn last
function paintFull(ctx){
  const card = V.drawCard || V.card, c = frontOf(card), nm = V.name.trim() || c.name, pt = String(V.pt || "").trim() || c.pt, cols = (card.colors && card.colors.length ? card.colors : /Land/.test(c.type) ? card.ci : []) || [];
  const look = V.look || {}, bg = lookColor(look, cols), dark = lumOf(bg) < 140, solid = look.a == null ? LOOK_A : look.a; if (look.t != null) c.text = look.t.trim();
  const L = 38, R = 634, serif = '"Times New Roman", serif', ink = dark ? "#f7f3e7" : "#17130c", soft = dark ? "#dcd7ca" : "#3a342a", rgba = a => `rgba(${bg.join()},${a})`;
  // with hardly any box behind them, the letters get a soft edge of its color, so they can be read on any picture
  const halo = solid < .6 ? Math.min(1, (.6 - solid) * 1.7) : 0, put = (t, x, y) => { if (halo){ ctx.save(); ctx.lineJoin = "round"; ctx.strokeStyle = rgba(halo * .8); ctx.lineWidth = 4.5; ctx.shadowColor = rgba(halo); ctx.shadowBlur = 9 * (ctx.getTransform().a || 1); ctx.strokeText(t, x, y); ctx.restore(); } ctx.fillText(t, x, y); };
  const edge = ctx.createLinearGradient(L, 0, R, 0), hue = cols.length === 1 ? [cols[0], cols[0]] : cols.length === 2 ? cols : null; edge.addColorStop(0, hue ? MANA_LINE[hue[0]] : cols.length ? "#d9ab4f" : "#b4b8c4"); edge.addColorStop(1, hue ? MANA_LINE[hue[1]] : cols.length ? "#d9ab4f" : "#b4b8c4");
  const plate = (x1, y1, x2, y2, r, k = 1) => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x1, y1, x2 - x1, y2 - y1, r); else ctx.rect(x1, y1, x2 - x1, y2 - y1); ctx.fillStyle = rgba(Math.min(1, solid * k)); ctx.fill(); ctx.save(); ctx.globalAlpha = Math.min(1, solid * 2.2); ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); };
  const fit = (t, w, size, min) => { do ctx.font = `700 ${size}px Georgia, ${serif}`; while (ctx.measureText(t).width > w && --size > min); };
  ctx.save(); ctx.textAlign = "start"; ctx.textBaseline = "middle";
  // name and cost
  plate(L, 42, R, 98, 14); const syms = symsOf(c.mana), sd = Math.min(32, 250 / Math.max(1, syms.length)); ctx.fillStyle = ink; fit(nm, R - L - 34 - syms.length * (sd + 3), 33, 15); put(nm, L + 16, 71);
  syms.forEach((s, i) => paintMana(ctx, s, R - 14 - sd / 2 - (syms.length - 1 - i) * (sd + 3), 70, sd));
  if (nm.toLowerCase() !== c.name.toLowerCase()){ let fs = 21; do ctx.font = `italic 600 ${fs}px Georgia, ${serif}`; while (ctx.measureText(c.name).width > 480 && --fs > 13); const w = ctx.measureText(c.name).width + 24; plate(L + 6, 104, L + 6 + w, 136, 16, .9); ctx.fillStyle = ink; put(c.name, L + 18, 121); }
  // the text box is only as high as the text needs, so as much of the picture as possible stays free
  const foot = 886, wide = R - L - 36; let top = foot;
  if (c.text){
    let t; for (let fs = 28; fs >= 14; fs--){ t = textLines(ctx, c.text, fs, wide); if (t.h <= 285) break; }
    if (look.s && look.s !== 1) for (let fs = Math.min(44, Math.round(t.fs * look.s)); fs >= 9; fs--){ t = textLines(ctx, c.text, fs, wide); if (t.h <= 470) break; }
    const last = t.lines[t.lines.length - 1].line.slice(-1)[0], room = pt && last && last.x + last.w > 440 ? 46 : pt ? 14 : 0;
    top = foot - Math.max(58, t.h + 30 + room); plate(L, top, R, foot, 14);
    let y = top + (foot - top - room - t.h) / 2 + t.fs * .62;
    for (const l of t.lines){ for (const b of l.line){ if (b.sym) paintMana(ctx, b.sym, L + 18 + b.x + b.w / 2, y - t.fs * .04, t.fs * .86); else { ctx.font = t.face(b.it); ctx.fillStyle = b.it ? soft : ink; put(b.t, L + 18 + b.x, y); } } y += t.fs * 1.2 + (l.end ? t.fs * .38 : 0); }
    top -= 6;
  }
  fullTop = top; plate(L, top - 46, R, top, 12); ctx.fillStyle = ink; fit(c.type, R - L - 32 - (pt && !c.text ? 110 : 0), 26, 13); put(c.type, L + 16, top - 22);
  if (pt){ const P = frameOf(card).pt, [x1, y1, x2, y2] = P.cover; plate(x1 - 8, y1 - 5, Math.max(x2 + 8, 638), y2 + 6, 13, 1.24); ctx.fillStyle = ink; fit(pt, x2 - x1 - 4, 35, 14); ctx.textAlign = "center"; put(pt, (x1 - 8 + Math.max(x2 + 8, 638)) / 2, (y1 + y2) / 2 + 2); }          // where the field for it lies
  ctx.restore();
}
