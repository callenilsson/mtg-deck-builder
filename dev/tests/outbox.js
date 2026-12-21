// The safety copy of unsaved changes (drive/sync.js writeOutbox / restoreOutbox), outside Google: a change is made while
// "signed out", the page is "refreshed" (decks reset to the library copy), then the change must come back; a second case
// has the library changed meanwhile on another device, and both changes must survive. Returns ok/FAIL lines.
(async () => {
  const out = [], check = (w, c, i) => out.push((c ? "ok: " : "FAIL: ") + w + (c ? "" : " → " + i));
  const clone = x => JSON.parse(JSON.stringify(x));
  // the test page isn't on https, so pretend it is for these two functions
  const wo = eval("(" + writeOutbox.toString().replace("!CLOUD() ||", "") + ")"), ro = restoreOutbox;
  const keep = {S: clone(S), DS: {...DS}};
  try {
    const me = {id: "me", name: "Me"}; LAST_ME = me;
    const d = Object.values(S.decks).find(x => !x.deleted); d.owner = me;
    DS.loaded = true; DS.remote = clone(S.decks); DS.known = new Set(Object.values(S.decks).flatMap(x => [x.ver, ...(x.past || [])]));
    const lib = clone(S.decks);
    // 1. change while signed out → kept → "refresh" → restored
    const c0 = d.cards.find(c => c.zone === "deck" && !c.locked); c0.locked = true; touch(d);
    wo(); await new Promise(r => setTimeout(r, 400));
    const ob = await outbox.get("pending");
    check("1 change is kept on the device", ob && ob.decks[d.id] && ob.decks[d.id].ver === d.ver, JSON.stringify(ob && Object.keys(ob.decks)));
    S.decks = clone(lib);                                   // the page was refreshed: only the library's copy
    const n = await ro();
    check("1 refresh: change comes back", n === 1 && S.decks[d.id].cards.find(c => c.uid === c0.uid).locked, n);
    // 2. meanwhile another device changed the same deck in the library: both survive
    const other = clone(lib); const od = other[d.id]; od.past.push(od.ver); od.ver = "other1"; od.name = "Renamed elsewhere"; od.updated = Date.now() + 5;
    S.decks = clone(other); DS.remote = clone(other); DS.known = new Set(Object.values(other).flatMap(x => [x.ver, ...(x.past || [])]));
    const n2 = await ro();
    check("2 combined with the other device's change", n2 === 1 && S.decks[d.id].name === "Renamed elsewhere" && S.decks[d.id].cards.find(c => c.uid === c0.uid).locked, S.decks[d.id].name + " " + n2);
    // 3. once Drive has it, the safety copy is cleared
    DS.known = new Set(Object.values(S.decks).flatMap(x => [x.ver, ...(x.past || [])]));
    wo(); await new Promise(r => setTimeout(r, 400));
    check("3 cleared after saving", !(await outbox.get("pending")), "still there");
  } catch (e){ out.push("FAIL: crashed " + e.stack); }
  S = keep.S; Object.assign(DS, keep.DS); try { await outbox.del("pending"); } catch {}
  return out.join("\n");
})()
