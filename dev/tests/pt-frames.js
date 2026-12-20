// Paints "4/4" over the power/toughness of one card per frame style (2015, 2003, 1997, 1993) and returns the
// bottom-right corners as one picture (data URL), to check that the new numbers blend into each frame.
(async () => {
  const cards = [["2015", "Camellia, the Seedmiser"], ["2003", "Llanowar Elves", "10e"], ["1997", "Advance Scout", "tmp"], ["1993", "Grizzly Bears", "lea"]];
  const out = document.createElement("canvas"); out.width = 4 * 336; out.height = 2 * 176;
  const o = out.getContext("2d");
  const keep = V;
  for (let i = 0; i < cards.length; i++){
    const [frame, name, set] = cards[i];
    const j = await (await fetch(`https://api.scryfall.com/cards/named?exact=${encodeURIComponent(name)}${set ? "&set=" + set : ""}`)).json();
    const base = await corsImage(j.image_uris.large);
    const card = {frame, pt: j.power + "/" + j.toughness, mana: j.mana_cost, name: j.name};
    for (const [row, pt] of [[0, ""], [1, "4/4"]]){
      V = {base, drawCard: card, card, pt, name: "", mode: "frame", user: null, box: [...frameOf(card).box]};
      const cv = document.createElement("canvas"); cv.width = 1344; cv.height = 1872;
      compose(cv.getContext("2d"), false);
      o.drawImage(cv, 420 * 2, 760 * 2, 252 * 2, 176 * 2, i * 336, row * 176, 336, 176);
    }
  }
  V = keep;
  return out.toDataURL("image/png");
})()
