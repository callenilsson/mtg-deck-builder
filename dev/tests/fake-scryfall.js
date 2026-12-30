// Stands in for Scryfall and EDHREC in tests (both by fetch): a few lands and spells, five artworks of each. Load it before a test that adds cards.
(() => {
  const TYPE = {Swamp: "Basic Land — Swamp", Forest: "Basic Land — Forest", "Snow-Covered Swamp": "Basic Snow Land — Swamp", "Command Tower": "Land", "Rogue's Passage": "Land", "Bojuka Bog": "Land", "Sol Ring": "Artifact", "Rat Colony": "Creature — Rat"};
  const TEXT = {Swamp: "({T}: Add {B}.)", Forest: "({T}: Add {G}.)", "Rat Colony": "A deck can have any number of cards named Rat Colony."};
  const pic = (n, i) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='488' height='680'><rect width='488' height='680' fill='hsl(${(n.length * 47 + i * 60) % 360} 45% 38%)'/><circle cx='244' cy='${200 + i * 50}' r='90' fill='hsl(${(n.length * 47 + i * 60 + 40) % 360} 60% 65%)'/><text x='30' y='60' font-size='34' fill='white'>${n} ${i}</text></svg>`)}`;
  const card = (n, i = 0) => ({id: `${n}-${i}`, name: n, mana_cost: "", cmc: 0, type_line: TYPE[n], oracle_text: TEXT[n] || "", color_identity: n === "Swamp" ? ["B"] : [], colors: [], image_uris: {normal: pic(n, i), large: pic(n, i), art_crop: pic(n, i)}, prices: {eur: "0.10"}, set_name: `Set ${i}`, set: "s" + i, released_at: `20${10 + i}-01-01`, artist: "Someone", illustration_id: `${n}-ill-${i}`});
  const names = Object.keys(TYPE), json = d => new Response(JSON.stringify(d), {status: 200}), real = window.fetch;
  window.fetch = async (url, o) => {
    url = String(url);
    if (url.includes("json.edhrec.com")) return json({container: {json_dict: {cardlists: [{tag: "lands", cardviews: ["Command Tower", "Rogue's Passage", "Bojuka Bog"].map((n, i) => ({id: n + "-0", name: n, num_decks: 90 - i, potential_decks: 100, synergy: .1}))}, {tag: "topcards", cardviews: [{id: "Sol Ring-0", name: "Sol Ring", num_decks: 80, potential_decks: 100, synergy: 0}]}]}}});
    if (!url.includes("api.scryfall.com")) return real(url, o);
    const q = decodeURIComponent((url.match(/q=([^&]*)/) || [])[1] || ""), exact = q.match(/^!"([^"]+)"/);
    if (url.includes("/cards/collection")) return json({data: JSON.parse(o.body).identifiers.map(x => x.name ? card(x.name) : card(...String(x.id).split(/-(?=\d+$)/).map((v, i) => i ? +v : v))).filter(c => c.type_line)});
    if (url.includes("/cards/named")) return json(card(decodeURIComponent(url.split("exact=")[1])));
    if (exact) return json({data: TYPE[exact[1]] ? [0, 1, 2, 3, 4].map(i => card(exact[1], i)) : [], has_more: false});
    const w = q.replace(/^\(/, "").split(" or ")[0].toLowerCase(); return json({data: names.filter(n => n.toLowerCase().includes(w)).map(n => card(n)), has_more: false});
  };
  return "fake Scryfall on";
})()
