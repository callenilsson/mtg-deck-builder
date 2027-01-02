// How every button feels: in every window each one changes softly and gives a little when pressed, all from css/feel.css.
(async () => {
  const out = [], check = (n, ok, info = "") => out.push(`${ok ? "ok" : "FAIL"}: ${n}${ok ? "" : " → " + info}`), wait = ms => new Promise(r => setTimeout(r, ms)), until = async (f, ms = 12000) => { const t = Date.now(); while (!f()){ if (Date.now() - t > ms) throw new Error("waited too long: " + f); await wait(40); } };
  const SOFT = "button,summary,a.btn,label.btn,.deck-item", OWN = ".fl,.cmd-slot,.st-c>button", all = new Set();          // (OWN: cards with a movement of their own)
  const look = (where, root = document) => { const bad = new Set(), l = [...root.querySelectorAll(SOFT)].filter(b => b.offsetWidth && !b.matches(OWN)); for (const b of l){ const s = getComputedStyle(b), k = b.className || b.parentElement.className; all.add(k); if (!/scale/.test(s.transitionProperty) || !/background-color/.test(s.transitionProperty) || !(+s.getPropertyValue("--press") > .85)) bad.add(k); } check(`${where}: every button (${l.length}) feels the same`, l.length > 0 && !bad.size, [...bad].join(" · ")); };
  const hide = () => document.querySelectorAll(".scrim").forEach(s => { s.hidden = true; });
  try {
    look("the board", $("#app")); openDecks(); await wait(300); look("Decks", $("#decksScrim")); $(".deck-more").click(); await wait(100); look("a deck's menu"); document.body.click(); hide();
    openPdf(); await wait(200); look("Print", $("#pdfModal")); hide(); openStats(); await until(() => $(".st-tile")); look("Stats", $("#statsScrim")); hide(); openAskAI(); await wait(200); look("Ask AI", $("#chatScrim")); hide();
    openAdd("Creature", "deck"); await wait(500); look("Add cards", $("#addScrim")); hide(); openPics(); await wait(200); look("My pictures", $("#picsScrim")); hide();
    openDetail({kind: "item", uid: cur().cards.find(c => c.zone === "deck").uid}, null); await until(() => $("#artNew")); look("the card view", $("#detailModal")); $("#artNew").click(); await until(() => $(".ed-tabs")); await wait(300); look("new artwork", $("#detailModal")); await closeDetail(true, {anim: false});
    openPlay(); await until(() => PL && !PLFX && !plHold); await wait(300); look("Play", $("#play")); plLibTools(); await wait(200); look("the library's buttons", $("#play")); plTokFind(); await wait(300); look("finding a token", $("#play")); plPanelClose(); await closePlay(); await wait(600);
    check("words around the buttons are never marked, but what you type is", getComputedStyle($("#app")).userSelect === "none" && [...document.querySelectorAll("#app input")].every(e => getComputedStyle(e).userSelect !== "none"));
    check("many different ones were looked at", all.size > 35, all.size);
  } catch (e){ out.push("FAIL: stopped: " + (e && e.stack || e)); }
  return out.join("\n");
})()
