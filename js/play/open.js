"use strict";
/* Play: opening and leaving the table, its buttons and keys. */
/* The empty table, ready for a game. */
function plTableReady(){
  closePanelMenu(); closeSizeMenu(); prev.hidden = true; if (document.activeElement) document.activeElement.blur();
  const root = $("#play"); if (!root.firstChild){ plBuild(); plWire(); $("#plPanel").addEventListener("pointerdown", plPanelDown); addEventListener("pointermove", plPanelMove); addEventListener("pointerup", plPanelUp); addEventListener("pointercancel", plPanelUp); }
  PLE.forEach(el => el.remove()); PLE.clear(); PLAT.clear(); plDiceClear(); plSel = plGrown = 0; PP = null; PD = null; PLK = 0; PLT = null; root.classList.remove("tokens-out"); $("#plTokBar").hidden = $("#plLibTools").hidden = true; plPickEnd(); $("#plDiceBtn").classList.toggle("nudge", !UI.playDieDrag);
  $("#plPanel").hidden = $("#plShade").hidden = $("#plLook").hidden = true; $("#toast").classList.remove("show");
  root.classList.remove("opening", "nolib"); return root;
}
function openPlay(){
  const d = cur(); if (PL || !d || !d.commander) return;
  if (!d.cards.some(c => c.zone === "deck")){ toast("Add cards to the deck first"); return; }
  const root = plTableReady(); plHold = true;
  root.hidden = false; root.classList.add("opening", "nolib"); document.body.classList.add("playing");
  // the game is dealt once the places are known; the last one stays available
  Object.assign(PCAM, {z: 1, u: 0, v: 0}); plNewGame(d); plMeasure(); plLayout({still: true}); plMarks();
  if (!PL_LAST){ const s = plGameKept(); if (s && s.deck === d.id) PL_LAST = plGameFrom(s, d); }
  const last = PL_LAST && PL_LAST.deck === d.id ? PL_LAST : null; if (!last) PL_LAST = null;
  const me = PL, a = REDUCED.matches ? null : root.animate([{opacity: 0}, {opacity: 1}], {duration: 620, easing: "ease-out"});
  const flight = REDUCED.matches ? (hideSpot(PL_SPOTS), Promise.resolve()) : plOpenFlight();
  if (CMP_OPEN && isPhone()) setMini(true);             // phones: the panel you came from slides away behind the table
  flight.then(() => {
    if (PL !== me || me.closing) return; if (a) a.finish(); (PL.cmdA || []).forEach(x => { try { x.finish(); } catch {} }); PL.cmdA = null;
    document.body.classList.add("play-full"); $("#app").inert = true; plDeal(); setTimeout(() => { if (PL === me && !me.made) plTokensFind().catch(() => {}); }, 900);
    if (last) plSnack("New game", [["Continue your last game", "lastgame"]]);
  });
}
function closePlay(){
  if (!PL || PL.closing) return; if (PLFX) PLFX.skip();
  const root = $("#play"), me = PL, played = PL.turn > 1 || PL.z.bf.length || PL.z.gy.length || PL.z.ex.length || PL.undo.length > 0;
  PL.closing = true; clearTimeout(plHoldT); PD = null; plSelect(0); plDieSelect(0); plPickEnd(); plTokClose(); plLibToolsHide(); plPanelClose(); plPeekOff(); plHideSnack(); $("#plLook").hidden = true; root.classList.remove("dragging");
  document.body.classList.remove("play-full", "playing"); $("#app").inert = false;
  const end = layer => {
    hideSpot(PL_SPOTS, false); for (const k of ["commander", "partner"]) hideSpot(`#cmds [data-cmd="${k}"]`, false);
    root.hidden = true; root.classList.remove("opening", "nolib"); PLE.forEach(el => { clearTimeout(el._zT); clearTimeout(el._gone); el.remove(); }); PLE.clear(); PLAT.clear(); plDiceClear();
    PL = null; plHold = false; if (played){ me.closing = false; me.cmdA = null; PL_LAST = me; } plGameLeft(played ? me : null);
    if (layer){ const f = layer.animate([{opacity: 1}, {opacity: 0}], {duration: 110, fill: "forwards"}); f.onfinish = f.oncancel = () => layer.remove(); }
    if (zoneHidden("deck") && !REDUCED.matches) pulseSide("deck");
  };
  if (REDUCED.matches || S.active !== me.deck || $("#board").hidden){ end(); return; }
  const flight = plReturnFlight();
  $("#plStage").style.visibility = "hidden";                // the flying copies took their places
  const a = root.animate([{opacity: 1}, {opacity: 0}], {duration: 420, easing: "ease-in-out", fill: "forwards"});
  flight.then(({layer, flown}) => {
    const rest = plBoardTiles().filter(t => !flown.has(t.uid)); end(layer); a.cancel(); $("#plStage").style.visibility = "";
    rest.forEach(t => t.ct.animate([{opacity: 0}, {opacity: 1}], {duration: 180}));
  });
}
function plLastGame(){
  const l = PL_LAST; if (!l || l.deck !== PL.deck) return; const now = PL; plPanelClose(); plHideSnack(); plTokClose(); plSelect(0);
  PLAT.clear(); PLE.forEach(el => el.remove()); PLE.clear(); plDiceClear(); PL = l; PL_LAST = now; PL.key = null; for (const id of PL.cards.keys()) PLAT.set(id, "lib"); plDraw(); if (PL.o) plViewFit();
}
/* ---------------- Buttons ---------------- */
const PLA = {
  close: closePlay, next: plNextTurn, untap: plUntapAll, undo: () => plUndo(), redo: () => plRedo(), mull(){ plLibToolsHide(); plMulligan(); }, restart: () => plPanelOpen({kind: "ask"}), restartgo(p){ plPanelClose(); plRestart(+p || 0); }, foes: () => PP && PP.kind === "foe" ? plPanelClose() : plPanelOpen({kind: "foe"}), foe: id => plFoe(id), view: v => plViewTo(v), seat: p => plSeatTo(+p),
  vlife(a){ const [p, n] = a.split(":"); plVsLife(+p, +n); }, vnum: p => PP && PP.kind === "player" && PP.p === +p ? plPanelClose() : plPanelOpen({kind: "player", p: +p}), lastgame: plLastGame,
  keep(){ PL.kept = true; plKeepBar(); setTimeout(() => { if (PL && !PL.closing && !PP && !PD && !DD) plDiceHint(); }, 350); },
  life(a){ plLife(+a); plLifeFx(+a); }, player: () => PP && PP.kind === "player" ? plPanelClose() : plPanelOpen({kind: "player"}), help: () => PP && PP.kind === "help" ? plPanelClose() : plPanelOpen({kind: "help"}), handmenu: () => plHandTools(), tokens: () => plTokToggle(),
  libmenu: () => plLibTools(), liblook(){ plLibToolsHide(); if (PL.z.lib.length) plPanelOpen({kind: "look"}); else toast("The library is empty"); }, libtop: z => plLibTop(z), tokclose: () => plTokClose(), tokfind: () => plTokFind(),
  pile(z){ if (z === "lib") plLibTools(); else if (z === "tk") plTokToggle(); else if (z !== "cz") plPanelOpen({kind: "browse", zone: z}); else if (PL.z.cz.length) plSelect(PL.z.cz[PL.z.cz.length - 1]); },
  panelclose: plPanelClose,
  // the picked card
  tap(){ const id = PP ? PP.id : plSel; if (!PP) plSelect(0); plTap(id); }, play: () => plPlay(plSel), diceon: () => plDieGive(PP ? PP.id : plSel), link: () => plLinkStart(PP ? PP.id : plSel), unlink(){ const id = PP ? PP.id : plSel; plPanelClose(); plUnlink(id); plSelect(0); }, unlinkall(){ const id = PP.id; plPanelClose(); plUnlinkAll(id); }, linkoff: () => { plHideSnack(); plSelect(0); }, menu: () => plPanelOpen({kind: "card", id: plSel}),
  other: () => plOther(PP ? PP.id : plSel), down: () => plTurnDown(PP.id), copy: () => plDuplicate(PP.id),
  back(){ const id = PP.id; plPanelClose(); plBack(id); }, remove(){ const id = PP.id; plPanelClose(); plRemove(id); },
  send(z){ const id = PP.id; plPanelClose(); plSendTo([id], z); },
  // panels
  n(a){ PP.n = plClamp(1, a[0] === "=" ? +a.slice(1) : PP.n + +a, Math.max(1, PL.z.lib.length)); if (PP.kind === "look"){ PP.ids = PL.z.lib.slice(0, PP.n); PP.sel.clear(); if (PP.n === 1 && PP.ids[0]) PP.sel.add(PP.ids[0]); } plPanelRefresh(); },
  search(){ plLibToolsHide(); plPanelOpen({kind: "search"}); }, shuffle(){ plLibToolsHide(); plPanelClose(); plShuffle(); }, shuffleclose(){ plPanelClose(); plShuffle(); },
  to(z){ const ids = [...PP.sel]; PP.sel.clear(); plSendTo(ids, z, true); if (z === "top" && PP && PP.kind === "look"){ PP.ids = [...ids, ...PP.ids.filter(i => !ids.includes(i))]; plPanelRefresh(); } else if (z === "bottom" && PP && PP.kind === "look"){ PP.ids = PP.ids.filter(i => !ids.includes(i)); plPanelRefresh(); }
    if (PP && PP.kind === "look" && (!PP.ids.length || (z === "top" && ids.length === PP.ids.length))) plPanelClose(); },          // every card has its place
  rest(z){ const ids = z === "bottom" ? plMix([...PP.ids]) : [...PP.ids]; plPanelClose(); plSendTo(ids, z); },
  pickall(){ PL.z[PP.zone].forEach(id => PP.sel.add(id)); plPanelRefresh(); },
  // several cards, the whole hand
  pick: () => plPickStart(plSel), pickend: plPickEnd, pickkind: plPickKind, pickdo: plPickDo,
  hand(w){ plLibToolsHide(); const h = [...PL.z.hand]; if (!h.length) return; if (w === "sort") plHandSort(); else plSendTo(h, w); },
  lookpick: () => plLookAt(plC([...PP.sel][0])),
  lookflip(){ const k = $("#plLook")._k; plLookAt({...k, alt: !k.alt}); },
  seeall(){ plPanelClose(); plSeeAll(); },
  // dice
  dieset: a => plDieSet(plDie(plDieSel).v + +a), dieval(v){ plDiePad = false; plDieSet(+v); plDieTools(); }, diepad(){ plDiePad = plDiePad === "n" ? false : "n"; plDieTools(); }, dieroll: () => plDieRoll(), tax: n => plTaxSet(+n), diekinds(){ plDiePad = plDiePad === "k" ? false : "k"; plDieTools(); }, diekind: n => plDieKindSet(+n), diecolors(){ plDiePad = plDiePad === "c" ? false : "c"; plDieTools(); }, diecolor: i => plDieColor(+i), diecolornew: () => plDieColorNew(), diedrop: () => plDieDrop(),
  snackbottom(){ plHideSnack(); const ids = plSnackIds.filter(id => PL.z.lib.includes(id)); PL.key = null; plAct(() => plMoveTo(ids, "lib", "bottom")); toast("On the bottom of the library"); },
  snackshuffle(){ plHideSnack(); plShuffle(false); toast("Shuffled into the library"); }
};
/* z: a zone, "top" / "bottom" of the library, "mix" = shuffled into it. */
function plSendTo(ids, z, quiet){
  if (!ids.length) return; const lib = z === "top" || z === "bottom", name = ids.length > 1 ? `${ids.length} cards` : plName(plC(ids[0]));
  const libs = new Set(ids.map(id => plHome(plC(id), "lib")));
  plAct(() => { plMoveTo(ids, lib || z === "mix" ? "lib" : z, lib ? z : undefined); if (z === "mix") libs.forEach(plMix); });
  if (z === "mix"){ plRiffleLib(); toast(`${name} shuffled into the library`); } else if (lib && !quiet) toast(`${name} on the ${z} of the library`);
}
$("#play").addEventListener("click", e => {
  if (!PL || PL.closing) return;
  if (performance.now() < plNoClick && !PD){ plNoClick = 0; if (e.target.closest(".pl-panel")) return; }
  const b = e.target.closest("[data-pa]"); if (b && !b.disabled){ const s = b.dataset.pa, i = s.indexOf(":"), k = i < 0 ? s : s.slice(0, i); PLA[k](i < 0 ? undefined : s.slice(i + 1), b.dataset.n); return; }
  if (e.target.closest("#plLook")){ plHide($("#plLook"), "", 130); return; }
  const p = e.target.closest("[data-pick]"); if (p){ const id = +p.dataset.pick; PP.sel.has(id) ? PP.sel.delete(id) : PP.sel.add(id); plPanelRefresh(); return; }
  const t = e.target.closest("[data-tokadd]"); if (t) plTokOpen(plTokKeep(PP.list[+t.dataset.tokadd]));
});
$("#play").addEventListener("submit", e => {
  e.preventDefault(); const f = e.target;
  const n = f.n.value.trim(); if (!n){ f.n.focus(); return; } const pt = f.pt.value.trim(); f.reset(); if (document.activeElement) document.activeElement.blur();
  plTokOpen(plTokKeep({id: "own", name: n, pt, type: "Token", text: "", img: "", large: ""}));
});
$("#play").addEventListener("input", e => { if (e.target.dataset.pq != null){ PP.q = e.target.value; plPanelRefresh(); if (PP.kind === "tokens") plTokenWeb(); } });
/* While something flies, a tap anywhere finishes it. */
window.addEventListener("pointerdown", e => { if (PL && PLFX){ e.preventDefault(); e.stopPropagation(); plSkipClick = performance.now() + 400; PLFX.skip(); } }, true);
let plSkipClick = 0;
window.addEventListener("click", e => { if (performance.now() < plSkipClick){ plSkipClick = 0; e.preventDefault(); e.stopPropagation(); } }, true);
window.addEventListener("keydown", e => {
  if (!PL) return;
  if (e.key === "Escape"){
    e.preventDefault(); e.stopPropagation(); if (PLFX){ PLFX.skip(); return; }
    if (!$("#plLook").hidden) plHide($("#plLook"), "", 130); else if (PP) plPanelClose(); else if (!$("#plLibTools").hidden) plLibToolsHide(); else if (PLT && !plSel) plTokClose(); else if (PLK) PLA.linkoff(); else if (PLS) plPickEnd(); else if (plDieSel) plDieSelect(0); else if (plSel) plSelect(0); else closePlay(); return;
  }
  if (e.target.closest("input,textarea,select") || PLFX || PL.closing || e.altKey || (PD && PD.moved) || DD) return;
  const k = e.key.toLowerCase(); if (k === "z" || k === "y"){ e.preventDefault(); k === "y" || e.shiftKey ? plRedo() : plUndo(); return; } if (e.ctrlKey || e.metaKey || PP) return;
  if (k === "d") plLibDraw(); else if (k === "n") plNextTurn(); else if (k === "u") plUntapAll(); else if (k === "s") plShuffle(); else if (k === "t" && plSel && plZoneOf(plSel) === "bf") plTap(plSel);
}, true);
/* Another size or way up: measure again. Not while you type on a touch screen (that is only the keyboard coming up): then when you're done. */
let plSizeRaf = 0, plSizeLate = false;
const plTyping = () => isCompact() && document.activeElement.tagName === "INPUT" && $("#play").contains(document.activeElement);
function plResize(){
  plSizeRaf = 0; if (!PL || PL.closing) return; if (plTyping()){ plSizeLate = true; return; }
  plSizeLate = false; if (PLFX) PLFX.skip(); plMeasure(); if (PL.o){ plCamFit(); plMeasure(); } plLayout({still: true}); plMarks(); plPlaceTools(); plLibToolsHide(); if (PLS) plPickDraw(); if (!$("#plDieTools").hidden) plDieTools(); plPanelRefresh();
}
addEventListener("resize", () => { if (PL && !plSizeRaf) plSizeRaf = requestAnimationFrame(plResize); });
$("#play").addEventListener("focusout", () => { if (plSizeLate) setTimeout(plResize, 60); });
/* Phones: panels sit above the on-screen keyboard. */
if (window.visualViewport) visualViewport.addEventListener("resize", () => { if (PL) $("#play").style.setProperty("--kb", Math.max(0, Math.round(innerHeight - visualViewport.height * visualViewport.scale)) + "px"); });
document.addEventListener("click", e => { if (e.target.closest("[data-play]")) openPlay(); });
/* The back of the cards comes from Scryfall like every other card picture (never a copy in the repo); fetched quietly after the start, our own back until then. */
const PL_BACK_PIC = "https://backs.scryfall.io/normal/0/a/0aeebaf5-8c7d-4636-9e82-8c27447861f7.jpg";
setTimeout(() => { const im = new Image(); im.onload = () => document.documentElement.style.setProperty("--card-back", `url("${PL_BACK_PIC}")`); im.src = PL_BACK_PIC; }, 2500);
