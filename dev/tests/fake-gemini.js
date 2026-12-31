// Stands in for Google's Gemini in tests (by fetch): the list of models, pictures and streamed answers. Load it after fake-scryfall.js.
// window.GEM: what was asked (log), what to answer next (next: a list of parts, or {status, error}), how long a picture takes (ms).
(() => {
  const real = window.fetch, G = window.GEM = {log: [], next: [], ms: 60, live: 0, most: 0, pics: 0, slow: 0}, enc = new TextEncoder();
  const wait = (ms, sig) => new Promise((res, rej) => { const t = setTimeout(res, ms); sig && sig.addEventListener("abort", () => { clearTimeout(t); rej(new DOMException("x", "AbortError")); }); });
  const fail = (status, message, details) => new Response(JSON.stringify({error: {code: status, message, details}}), {status});
  const paint = n => { const c = document.createElement("canvas"), tall = G.tall; c.width = tall ? 900 : 1200; c.height = tall ? 1200 : 900; const x = c.getContext("2d"), g = x.createLinearGradient(0, 0, c.width, c.height); g.addColorStop(0, `hsl(${n * 67 % 360} 55% 24%)`); g.addColorStop(1, `hsl(${(n * 67 + 70) % 360} 60% 52%)`); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height); x.fillStyle = "rgba(255,240,200,.85)"; x.beginPath(); x.arc(c.width / 2, c.height * .36, 170, 0, 7); x.fill(); x.fillStyle = "#241a2a"; for (const s of [-1, 1]){ x.beginPath(); x.moveTo(c.width / 2 + s * 150, c.height * .3); x.lineTo(c.width / 2 + s * 130, c.height * .1); x.lineTo(c.width / 2 + s * 30, c.height * .2); x.fill(); } return c.toDataURL("image/jpeg", .8).split(",")[1]; };
  window.fetch = async (url, o = {}) => {
    url = String(url); if (!url.includes("generativelanguage.googleapis.com")) return real(url, o);
    if (url.includes("key=")) throw new Error("the key must never be in an address"); const key = (o.headers || {})["x-goog-api-key"];
    if (key !== "test-key-0123456789abcdef") return fail(400, "API key not valid. Please pass a valid API key.", [{reason: "API_KEY_INVALID"}]);
    if (url.includes("models?")) return new Response(JSON.stringify({models: ["gemini-4-hydrogen", "gemini-3.8-flash", "gemini-nano-banana-3"].map(n => ({name: "models/" + n}))}));
    const body = JSON.parse(o.body), pic = url.includes(":generateContent"); G.log.push({url, body}); const nx = G.next[0] && G.next[0].pic === undefined || (G.next[0] && G.next[0].pic === pic) ? G.next.shift() : null;
    if (pic){
      if (G.slow > 0){ G.slow--; return fail(429, "Resource has been exhausted", [{retryDelay: "1s"}]); }
      G.live++; G.most = Math.max(G.most, G.live); try { await wait(G.ms, o.signal); } finally { G.live--; }
      if (nx && nx.status) return fail(nx.status, nx.error, nx.details); if (nx && nx.parts) return new Response(JSON.stringify({candidates: [{content: {parts: nx.parts}}]}));
      return new Response(JSON.stringify({candidates: [{content: {parts: [{inlineData: {mimeType: "image/jpeg", data: paint(++G.pics)}}]}}], usageMetadata: {promptTokenCount: 1500, candidatesTokenCount: 1120, candidatesTokensDetails: [{modality: "IMAGE", tokenCount: 1120}]}}));
    }
    if (nx && nx.status) return fail(nx.status, nx.error, nx.details); const parts = (nx && nx.parts) || [{text: "Sounds good. A **fluffy cat** on a throne, lit by candles."}];
    const chunks = parts.flatMap(p => p.text ? p.text.match(/[\s\S]{1,40}/g).map(text => ({text})) : [p]).map(p => "data: " + JSON.stringify({candidates: [{content: {role: "model", parts: [p]}}]}) + "\r\n\r\n"); chunks.push("data: " + JSON.stringify({candidates: [{content: {parts: [{text: "", thoughtSignature: "sig"}]}, finishReason: "STOP"}], usageMetadata: {promptTokenCount: 9000, candidatesTokenCount: 200}}) + "\r\n\r\n");
    // cut in odd places, like a real connection
    const all = enc.encode(chunks.join("")), cut = []; for (let i = 0; i < all.length; i += 97) cut.push(all.slice(i, i + 97));
    return new Response(new ReadableStream({async start(c){ for (const b of cut){ if (o.signal && o.signal.aborted){ c.error(new DOMException("x", "AbortError")); return; } c.enqueue(b); if (G.drip) await new Promise(r => setTimeout(r, G.drip)); } c.close(); }}));
  };
  return "fake Gemini on";
})()
