// Merging decks when several people work at once (data/decks.js mergeDecks / merge3).
// Simulates two people (A and B) starting from the same library copy, each changing things, then exchanging versions
// in both directions. Returns a list of "ok: …" / "FAIL: …" lines.
(() => {
  const out = [], keep = {S, active: S.active};
  const clone = x => JSON.parse(JSON.stringify(x));
  const card = (uid, name, extra = {}) => ({uid, card: {name, type: "Creature", id: name}, bucket: "Creature", zone: "deck", locked: false, focus: false, ...extra});
  const baseDeck = () => ({id: "D", name: "Ygra", ver: "v0", past: [], updated: 1000, commander: {name: "Ygra"}, limits: {Land: 35},
    cards: [card("a", "Alpha"), card("b", "Beta"), card("c", "Gamma"), card("d", "Delta")]});
  // a client: its own decks; edit() makes a new version like touch() does
  const client = decks => ({decks: clone(decks)});
  const edit = (cl, id, fn, t) => { const d = cl.decks[id]; fn(d); d.past.push(d.ver); d.ver = "v" + Math.random().toString(36).slice(2, 8); d.updated = t; };
  const receive = (cl, incoming, bases) => { S = {decks: cl.decks, active: null}; const rep = mergeDecks(clone(incoming), bases && clone(bases)); cl.decks = S.decks; return rep; };
  const names = d => d.cards.map(c => c.card.name + (c.locked ? "🔒" : "") + (c.zone === "options" ? "(pool)" : "")).join(",");
  const check = (what, cond, info) => out.push((cond ? "ok: " : "FAIL: ") + what + (cond ? "" : " → " + info));
  const live = cl => Object.values(cl.decks).filter(d => !d.deleted);
  try {
    // 1. both edit the same deck at once: A locks Alpha, B adds Epsilon → one deck with both changes, and both sides end equal
    {
      const lib = {D: baseDeck()}, A = client(lib), B = client(lib);
      edit(A, "D", d => d.cards[0].locked = true, 2000);
      edit(B, "D", d => d.cards.push(card("e", "Epsilon")), 2001);
      const repA = receive(A, B.decks, lib);           // A pulls B's save (library had B's version)
      check("1 same deck: combined, not duplicated", live(A).length === 1 && repA.combined.length === 1, JSON.stringify(repA));
      check("1 same deck: both changes kept", names(A.decks.D) === "Alpha🔒,Beta,Gamma,Delta,Epsilon", names(A.decks.D));
      receive(B, A.decks, B.decks);                    // B pulls A's combined save
      check("1 same deck: both people end with the same deck", J(B.decks.D) === J(A.decks.D), names(B.decks.D) + " vs " + names(A.decks.D));
    }
    // 2. an older copy never overwrites newer work: library moved on twice, A still has the old version
    {
      const lib = {D: baseDeck()}, A = client(lib), B = client(lib);
      edit(B, "D", d => d.name = "Ygra v2", 2000); edit(B, "D", d => d.cards.pop(), 2001);
      receive(A, B.decks, lib);
      check("2 stale copy: takes the newer version", names(A.decks.D) === "Alpha,Beta,Gamma" && A.decks.D.name === "Ygra v2", names(A.decks.D));
      const before = J(B.decks.D); receive(B, lib, lib);       // the old copy arriving at someone who has newer work
      check("2 stale copy arriving later changes nothing", J(B.decks.D) === before, names(B.decks.D));
    }
    // 3. removed on one side, edited on the other: the edit is kept
    {
      const lib = {D: baseDeck()}, A = client(lib), B = client(lib);
      edit(A, "D", d => d.cards = d.cards.filter(c => c.uid !== "b"), 2000);
      edit(B, "D", d => d.cards[1].locked = true, 2001);
      receive(A, B.decks, lib);
      check("3 remove vs edit: edited card kept", names(A.decks.D) === "Alpha,Beta🔒,Gamma,Delta", names(A.decks.D));
    }
    // 4. same thing changed on both sides (deck name): most recent wins, no duplicate deck
    {
      const lib = {D: baseDeck()}, A = client(lib), B = client(lib);
      edit(A, "D", d => d.name = "Ygra (Calle)", 2000);
      edit(B, "D", d => d.name = "Ygra (partner)", 3000);
      receive(A, B.decks, lib);
      check("4 same field: newest wins", live(A).length === 1 && A.decks.D.name === "Ygra (partner)", A.decks.D.name);
    }
    // 5. one rearranges, the other moves a card to the pool and adds one: order and both changes kept
    {
      const lib = {D: baseDeck()}, A = client(lib), B = client(lib);
      edit(A, "D", d => d.cards.reverse(), 2000);
      edit(B, "D", d => { d.cards[2].zone = "options"; d.cards.splice(1, 0, card("e", "Epsilon")); }, 2001);
      receive(A, B.decks, lib);
      check("5 reorder + move + add", names(A.decks.D) === "Delta,Gamma(pool),Beta,Alpha,Epsilon" || names(A.decks.D) === "Delta,Gamma(pool),Beta,Epsilon,Alpha" || names(A.decks.D).split(",").length === 5 && names(A.decks.D).startsWith("Delta,Gamma(pool)"), names(A.decks.D));
    }
    // 6. no common version known (e.g. very old offline copy): both versions kept, nothing lost
    {
      const lib = {D: baseDeck()}, A = client(lib), B = client(lib);
      edit(A, "D", d => d.cards[0].locked = true, 2000);
      edit(B, "D", d => d.cards.push(card("e", "Epsilon")), 2001);
      receive(A, B.decks, null);
      check("6 no base: both versions kept as two decks", live(A).length === 2, live(A).length);
    }
    // 7. deleted by one, edited by the other: the deck comes back
    {
      const lib = {D: baseDeck()}, A = client(lib), B = client(lib);
      edit(A, "D", d => d.deleted = true, 2000);
      edit(B, "D", d => d.cards.push(card("e", "Epsilon")), 2001);
      receive(A, B.decks, lib);
      check("7 delete vs edit: deck kept", live(A).length === 1 && names(A.decks.D).includes("Epsilon"), JSON.stringify(live(A).map(names)));
    }
    // 8. different decks edited at once: both kept untouched
    {
      const two = {D: baseDeck(), E: {...baseDeck(), id: "E", name: "Braids", ver: "w0"}};
      const A = client(two), B = client(two);
      edit(A, "D", d => d.cards[0].locked = true, 2000);
      edit(B, "E", d => d.cards.pop(), 2001);
      receive(A, B.decks, two);
      check("8 different decks: both changes", A.decks.D.cards[0].locked && A.decks.E.cards.length === 3, names(A.decks.D) + " | " + names(A.decks.E));
    }
    // 9. three-way chain: A and B combine, then A edits again and B (offline meanwhile) edits again: still converges
    {
      const lib = {D: baseDeck()}, A = client(lib), B = client(lib);
      edit(A, "D", d => d.cards[0].locked = true, 2000);
      edit(B, "D", d => d.cards.push(card("e", "Epsilon")), 2001);
      receive(A, B.decks, lib); const lib2 = clone(A.decks);
      edit(A, "D", d => d.cards[3].qty = 2, 2002);
      edit(B, "D", d => d.cards[1].locked = true, 2003);           // B never saw the combined version
      receive(B, A.decks, lib);                                      // B's base is still the old library copy
      check("9 offline chain: all changes present", names(B.decks.D).includes("Alpha🔒") && names(B.decks.D).includes("Beta🔒") && names(B.decks.D).includes("Epsilon") && B.decks.D.cards.find(c => c.uid === "d").qty === 2, names(B.decks.D));
      receive(A, B.decks, lib2);
      check("9 offline chain: both end equal", J(A.decks.D) === J(B.decks.D), names(A.decks.D) + " vs " + names(B.decks.D));
    }
  } catch (e){ out.push("FAIL: crashed " + e.stack); }
  S = keep.S; S.active = keep.active;
  return out.join("\n");
})()
