// Having a card already never stops you: basics count up per artwork, other artworks get their own tile, any card can be added again,
// owned cards stay in Add cards (darkened), and adding from the card view keeps the one you have. Needs fake-scryfall.js first.
(async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms)), out = [], check = (w, c, i) => out.push((c ? "ok: " : "FAIL: ") + w + (c ? "" : " → " + JSON.stringify(i)));
  const d = cur(), keep = JSON.stringify(d), mine = n => d.cards.filter(c => c.card.name === n), shape = n => mine(n).map(c => `${c.card.id.split("-").pop()}×${qOf(c)}${c.zone === "deck" ? "" : "p"}`).join(" ");
  const find = async (q, bucket) => { openAdd(bucket || "Any", "deck"); if (q){ A.q = q; $("#addQ").value = q; await loadAdd(); } else await wait(900); await wait(100); };
  const tile = n => [...document.querySelectorAll("#addBody .rt")].find(t => t.querySelector(".rt-meta b").textContent === n), press = (n, z = "deck") => tile(n).querySelector(`[data-addto="${z}"]`).click();
  const until = async f => { const t = Date.now(); while (!f()){ if (Date.now() - t > 15000) throw new Error("waited too long: " + f); await wait(40); } }, at = (n, i) => V && V.prints ? entries().findIndex(e => e.p && e.p.id === `${n}-${i}`) : -1;
  const artAdd = async (n, i) => { tile(n).querySelector(".rt-img").click(); await until(() => at(n, i) >= 0); await wait(1300); setFlow(at(n, i)); await until(() => V.fi === at(n, i)); await wait(500); document.querySelector('[data-d="addDeck"]').click(); await until(() => !V); await wait(700); };
  const n0 = mine("Command Tower").length;
  await find("swamp");
  check("a new Swamp isn't darkened", !tile("Swamp").classList.contains("have"));
  press("Swamp"); await wait(100); check("added", shape("Swamp") === "0×1", shape("Swamp")); check("darkened at once, with a check", tile("Swamp").classList.contains("have") && /In deck/.test(tile("Swamp").textContent), tile("Swamp").textContent);
  press("Swamp"); await wait(100); check("again: the same artwork counts up", shape("Swamp") === "0×2", shape("Swamp")); check("the picture says 2", /2 in deck/.test(tile("Swamp").textContent), tile("Swamp").textContent);
  await artAdd("Swamp", 2); check("another artwork gets its own card", shape("Swamp") === "0×2 2×1", shape("Swamp"));
  await artAdd("Swamp", 3); await artAdd("Swamp", 2); check("a third one, and one more of the second", shape("Swamp") === "0×2 2×2 3×1", shape("Swamp"));
  press("Swamp", "options"); await wait(100); check("one in the card pool too", shape("Swamp") === "0×2 2×2 3×1 0×1p" && /5 in deck/.test(tile("Swamp").textContent) && /1 in pool/.test(tile("Swamp").textContent), [shape("Swamp"), tile("Swamp").textContent]);
  await find("command tower"); check("an owned land is still in the list, darkened", !!tile("Command Tower") && tile("Command Tower").classList.contains("have"));
  await artAdd("Command Tower", 1); check("and can be added again in another artwork", mine("Command Tower").length === n0 + 1, shape("Command Tower"));
  check("with a note that Commander allows one", /Commander allows one/.test($("#toast").textContent), $("#toast").textContent);
  const cmd = d.commander.name; check("the commander isn't offered twice", (() => { const t = document.createElement("div"); t.innerHTML = resultHTML({card: d.commander}); return !!t.querySelector("[disabled]") && /Commander/.test(t.textContent); })(), cmd);
  await find("", "Land"); check("basics lead the EDHREC lands", document.querySelector("#addBody .rt b:not(.rt-have b)") && /Swamp|Forest/.test(document.querySelector("#addBody .rt-meta b").textContent) && !!tile("Forest"), document.querySelector("#addBody").textContent.slice(0, 80));
  check("owned lands are among the picks", !!tile("Command Tower"));
  $("#hideMine").click(); await wait(100); check("Hide cards I have leaves them out, but not the basics", !tile("Command Tower") && !!tile("Swamp"));
  $("#hideMine").click(); await wait(100); check("and back", !!tile("Command Tower"));
  const inside = [...document.querySelectorAll("#addModal .modal-top *, #addBody .rt-acts .btn")].filter(e => e.offsetWidth && !e.closest(".chips")).filter(e => { const r = e.getBoundingClientRect(); return r.right > innerWidth + 1 || r.left < -1; }).length; check("nothing sticks out", !inside, inside);
  hideScrim("#addScrim"); await wait(900);
  // from the card's own view
  const first = mine("Swamp")[0]; openDetail({kind: "item", uid: first.uid}, null); await wait(1200);
  check("the card view says you can add another artwork", !!$("#dvSide .add-hint") && !$('[data-d="addArt"]'));
  setFlow(V.prints.findIndex(p => p.id === "Swamp-4")); await wait(500); const b = $('[data-d="addArt"]'); check("swiped: Add this one too", !!b); b.click(); await wait(1500);
  check("the new artwork is added, the old card unchanged", shape("Swamp") === "0×2 2×2 3×1 0×1p 4×1", shape("Swamp")); check("no question about saving, view closed", !V && $("#confirmScrim").hidden);
  S.decks[d.id] = JSON.parse(keep); render();
  return out.join("\n");
})()
