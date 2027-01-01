// The card types under each side's heading: a tap goes exactly there, the gold one is where you are, and it works at every interface size. And the card types table: totals and width.
(async () => {
  const out = [], check = (w, c, i = "") => out.push((c ? "ok: " : "FAIL: ") + w + (c ? "" : " → " + i)), wait = ms => new Promise(r => setTimeout(r, ms)), keep = {uiz: UI.uiz, view: viewNow()};
  const still = async sc => { for (let y = -1, n = 0; n < 4;){ await wait(35); n = sc.scrollTop === y ? n + 1 : 0; y = sc.scrollTop; } };
  for (const [u, v] of [[40, "both"], [100, "both"], [100, "deck"], [200, "both"]]){
    UI.uiz = u; applyUiZoom(); setView(v); await wait(500);
    const p = document.querySelector('.panel[data-zone="deck"]'), sc = p.querySelector(".panel-scroll"), nav = p.querySelector(".jump"), head = p.querySelector(".panel-head"), bad = [], types = [...nav.children].map(b => b.dataset.jump);
    if (nav.offsetHeight < 10 || [...nav.children].some(b => b.textContent !== PLURAL[b.dataset.jump])) bad.push("names");
    for (const t of [...types].reverse()){
      nav.querySelector(`[data-jump="${t}"]`).click(); await still(sc); const box = p.querySelector(`.box[data-type="${t}"]`).getBoundingClientRect(), H = head.getBoundingClientRect().bottom, end = sc.scrollTop >= sc.scrollHeight - sc.clientHeight - 2;
      if (!end && Math.abs(box.top - H - 8) > 5) bad.push(`${t} lands ${Math.round(box.top - H)} off`); if (!end && (nav.querySelector(".on") || {dataset: {}}).dataset.jump !== t) bad.push(`${t} isn't gold`);
      const on = (await wait(120), nav.querySelector(".on")), r = on.getBoundingClientRect(), n = nav.getBoundingClientRect(); if (r.right < n.left || r.left > n.right) bad.push(`${t} is out of view in the row`);
      const h = p.querySelector(`.box[data-type="${t}"] .box-head`).getBoundingClientRect(); if (!end && h.top < H - 2) bad.push(`${t} title under the heading`);
    }
    check(`ui ${u}% ${v}: every type`, !bad.length, bad.slice(0, 4).join("; ")); sc.scrollTop = 0;
  }
  UI.uiz = keep.uiz; applyUiZoom(); setView(keep.view);
  // the table
  const d = cur(), {n} = deckTotals(d), rows = [...document.querySelectorAll(".stbl tbody tr")], num = r => +r.children[2].textContent, by = t => rows.find(r => r.children[1].textContent === t);
  check("All cards = the count everywhere else", num(by("All cards")) === n, [num(by("All cards")), n]); check("Without lands + Lands = All cards", num(by("Without lands")) + num(by("Lands")) === n); check("the rows add up", rows.filter(r => !/tot|sub|tok/.test(r.className)).reduce((a, r) => a + num(r), 0) === n); { const t = {uid: "tkx", card: {...plainPrint(d.cards[0].card), type: "Token Creature"}, qty: 3, zone: "deck"}, had = num(by("Tokens")); d.tokens = [...(d.tokens || []), t]; renderStats(); const r2 = [...document.querySelectorAll(".stbl tbody tr")], q = l => +r2.find(r => r.children[1].textContent === l).children[2].textContent; check("tokens have a line of their own, last, and aren't in the sums", q("Tokens") === had + 3 && q("All cards") === n && r2[r2.length - 1].children[1].textContent === "Tokens"); d.tokens.pop(); renderStats(); }
  if (isDock() && !panelOpen()) setMini(false); await wait(500); const t = document.querySelector(".stbl"), w = t.closest(".viz"); check("the table fits", t.getBoundingClientRect().right <= w.getBoundingClientRect().right + 1.5 && $("#top").scrollWidth <= $("#top").clientWidth + 1, [t.getBoundingClientRect().right, w.getBoundingClientRect().right, $("#top").scrollWidth, $("#top").clientWidth]); { const words = t => [...document.querySelectorAll("#top .eyebrow")].map(e => e.textContent).join("|"); check("the commander view has only what belongs there", document.querySelectorAll("#stats .viz").length === 2, words()); check("the deck heading counts the commander too, like everywhere else", parseInt($("#deckMeta").textContent, 10) === n && $("#chipDeck").textContent === String(n), $("#deckMeta").textContent); }
  return out.join("\n");
})()
