// Card pictures: old Scryfall addresses (in saved decks) become the new ones, and a picture that fails falls back to the normal one.
(async () => {
  const out = [], check = (w, c, i) => out.push((c ? "ok: " : "FAIL: ") + w + (c ? "" : " → " + JSON.stringify(i))), wait = ms => new Promise(r => setTimeout(r, ms));
  const b = "https://cards.scryfall.io/", id = "/front/6/d/6da045f8-6278-4c84-9d39-025adf0789c1", q = "?1562404626";
  for (const [a, n] of [["large", "display"], ["png", "display"], ["art_crop", "art"], ["small", "thumb"], ["border_crop", "crop"]]) check(`${a} becomes ${n}`, sfPic(b + a + id + (a === "png" ? ".png" : ".jpg") + q) === b + n + id + ".webp" + q, sfPic(b + a + id + ".jpg" + q));
  for (const u of [b + "normal" + id + ".jpg" + q, b + "display" + id + ".webp" + q, "data:image/png;base64,AAAA", "", "https://example.com/large/x.jpg"]) check("left alone: " + (u.slice(0, 40) || "(empty)"), sfPic(u) === u && sfPic(sfPic(u)) === u);
  check("the picture that stays", sfPlain(b + "display" + id + ".webp" + q) === b + "normal" + id + ".jpg" + q && sfPlain("data:x") === "data:x");
  const now = toCard({id: "x", name: "X", type_line: "Creature", image_uris: {jpeg: "J", grid: "G", display: "D", art: "A"}}), old = toCard({id: "x", name: "X", type_line: "Creature", image_uris: {normal: "N", large: b + "large" + id + ".jpg", art_crop: b + "art_crop" + id + ".jpg"}});
  check("cards with the new names", now.img === "J" && now.large === "D" && now.art === "A", now); check("cards with the old names", old.img === "N" && old.large === b + "display" + id + ".webp" && old.art === b + "art" + id + ".webp", old);
  const im = new Image(); let gaveUp = false; im.setAttribute("onerror", "this._gone=1"); document.body.appendChild(im); im.src = b + "display" + id + ".webp"; for (let i = 0; i < 40 && !im._gone; i++) await wait(100);
  check("a picture that fails is tried as the normal one first", im._plain && im.src === b + "normal" + id + ".jpg", im.src); im.remove();
  const real = window.fetch, seen = []; window.fetch = async u => { seen.push(u); return /normal/.test(u) ? new Response(new Blob(["x"], {type: "image/jpeg"})) : new Response("", {status: 404}); };
  const bl = await picFetch(b + "large" + id + ".jpg"); check("downloads fall back too", bl.type === "image/jpeg" && seen.length === 2 && /display/.test(seen[0]), seen);
  const cv = document.createElement("canvas"); cv.width = cv.height = 8; const web = await new Promise(r => cv.toBlob(r, "image/webp")); window.fetch = async () => new Response(web); check("the PDF gets a JPEG", (await toDataURL(b + "large" + id + ".jpg")).startsWith("data:image/jpeg")); window.fetch = real;
  return out.join("\n");
})()
