"use strict";
/* The back of a deck's cards: Magic's own, or one you made. It is a card of its own (d.cardBack, only there once you made one), so the card view, the AI, My pictures and saving work with it like with any card.
   Magic's comes from Scryfall like every other card picture (never a copy in the repo). */
const PL_BACK_PIC = "https://backs.scryfall.io/normal/0/a/0aeebaf5-8c7d-4636-9e82-8c27447861f7.jpg";
const BACK_CARD = {id: "card-back", name: "Card back", type: "Card back", mana: "", cmc: 0, text: "", pt: "", ci: [], colors: [], set: "Magic’s own back", img: PL_BACK_PIC, large: PL_BACK_PIC, art: ""};
const isBack = c => !!c && c.id === BACK_CARD.id, backOf = d => (d && d.cardBack) || BACK_CARD, ownsBack = d => !!(d && d.cardBack && d.cardBack.custom);
/* The app's own back (as on the Play table), for when Magic's can't be loaded. */
function ownBack(){
  if (ownBack.url) return ownBack.url; const c = document.createElement("canvas"), x = c.getContext("2d"); c.width = 630; c.height = 880;
  x.fillStyle = "#0b0d16"; x.fillRect(0, 0, 630, 880); const g = x.createRadialGradient(315, 440, 20, 315, 440, 520); g.addColorStop(0, "#344a86"); g.addColorStop(1, "#0f1529"); x.fillStyle = g; x.fillRect(28, 28, 574, 824);
  x.strokeStyle = "#b48b3c"; x.lineWidth = 7; x.strokeRect(28, 28, 574, 824); x.lineWidth = 4; x.beginPath(); x.arc(315, 440, 190, 0, 7); x.stroke();
  x.fillStyle = "#d9ab4f"; x.beginPath(); for (let i = 0; i < 8; i++){ const a = i * Math.PI / 4, r = i % 2 ? 50 : 230; x.lineTo(315 + Math.sin(a) * r, 440 - Math.cos(a) * r); } x.fill(); return ownBack.url = c.toDataURL("image/jpeg", .92);
}
/* Wherever Magic's back is shown as a picture and doesn't load: the app's own. */
window.addEventListener("error", e => { const im = e.target; if (im instanceof HTMLImageElement && im.src === PL_BACK_PIC){ e.stopImmediatePropagation(); im.src = ownBack(); } }, true);
/* A deck's own back as an address for the Play table ("" = Magic's). Not here yet: then(…) once it is. */
const BACK_URL = new Map();
function backUrl(d, then){
  if (!ownsBack(d)) return ""; const k = d.cardBack.custom.key; if (BACK_URL.has(k)) return BACK_URL.get(k);
  const src = IMG.get(k); if (!src){ custGet(d.cardBack.custom, d.cardBack).then(then, () => {}); return ""; }
  const [h, b] = src.split(","), bin = atob(b), u8 = Uint8Array.from(bin, c => c.charCodeAt(0)), u = URL.createObjectURL(new Blob([u8], {type: /:(.*?);/.exec(h)[1]})); BACK_URL.set(k, u); return u;
}
