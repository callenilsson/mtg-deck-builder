"use strict";
/* Per-screen preferences (UI): sort of each side, sizes, which sides show, panel widths, folded sections. Kept in this browser only. */
const UI = {split: .5, view: "both", zoom: 100, cur: "eur", pin: false, addSort: "best", pricey: 20, collapsed: {}, uiz: 100, hideMine: false};
try { Object.assign(UI, JSON.parse(localStorage.getItem(UIKEY) || "{}")); } catch {}
try { const z = localStorage.getItem("command-zone-card-size"); if (z && !localStorage.getItem(UIKEY)) UI.zoom = +z; } catch {}
function saveUI(){ try { localStorage.setItem(UIKEY, JSON.stringify(UI)); } catch {} }
