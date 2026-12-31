// Stands in for OpenRouter in tests (by fetch), as strict as the real one. Load it after fake-gemini.js.
// window.ORT: what was asked (log), what to answer next (next: {pic, status, error} or {words} or {calls}), the login page's address (went).
(() => {
  const real = window.fetch, O = window.ORT = {log: [], next: [], went: "", code: "", ch: "", key: "sk-or-v1-test", cost: .0512}, enc = new TextEncoder(), fail = (status, message, metadata) => new Response(JSON.stringify({error: {code: status, message, metadata}}), {status}), ok = x => new Response(JSON.stringify(x));
  const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const paint = () => { const c = document.createElement("canvas"); c.width = 900; c.height = 1200; const x = c.getContext("2d"); x.fillStyle = `hsl(${O.log.length * 53 % 360} 50% 35%)`; x.fillRect(0, 0, 900, 1200); x.fillStyle = "#fd9"; x.beginPath(); x.arc(450, 420, 200, 0, 7); x.fill(); return c.toDataURL("image/jpeg", .8).split(",")[1]; };
  const ratios = {type: "enum", values: ["1:1", "3:2", "2:3", "4:3", "3:4", "16:9", "9:16", "4:5", "5:4"]}, refs = {type: "integer", min: 0, max: 14};
  const MODELS = [["openai/gpt-image-2.5-sunburst", "OpenAI: GPT Image 2.5 Sunburst", {aspect_ratio: ratios, quality: {type: "enum", values: ["auto", "low", "medium", "high"]}, input_references: refs}], ["google/gemini-nano-banana-3", "Google: Nano Banana 3", {aspect_ratio: ratios, resolution: {type: "enum", values: ["1K", "2K"]}, input_references: refs}], ["acme/plain-one", "Acme: Plain One", {input_references: refs}], ["recraft/recraft-v4-vector", "Recraft: Vector", {input_references: refs}], ["acme/text-only", "Acme: Text only", {}]];
  window.orLeave = url => { O.went = url; };
  window.fetch = async (url, o = {}) => {
    url = String(url); if (!url.startsWith("https://openrouter.ai/")) return real(url, o); if (url.includes(O.key)) throw new Error("the key must never be in an address");
    const path = url.replace("https://openrouter.ai/api/v1/", ""), body = o.body ? JSON.parse(o.body) : null, auth = (o.headers || {}).Authorization;
    if (path === "auth/keys"){ const c = b64u(await crypto.subtle.digest("SHA-256", enc.encode(body.code_verifier || ""))); return body.code === O.code && c === O.ch && body.code_challenge_method === "S256" ? ok({key: O.key}) : fail(403, "Invalid code or code_verifier"); }
    if (path === "images/models") return ok({data: MODELS.map(([id, name, supported_parameters]) => ({id, name, supported_parameters}))});
    if (auth !== "Bearer " + O.key) return fail(401, "No auth credentials found"); if (path === "key") return ok({data: {label: "x"}});
    O.log.push({path, body}); const nx = O.next[0] && !!O.next[0].pic === (path === "images") ? O.next.shift() : null; if (nx && nx.status) return fail(nx.status, nx.error, nx.meta);
    if (path === "images"){
      const m = MODELS.find(m => m[0] === body.model); if (!m) return fail(404, "No endpoints found"); if (typeof body.prompt !== "string" || !body.prompt) return fail(400, "prompt is required");
      for (const k of Object.keys(body)) if (!["model", "prompt"].includes(k)){ const p = m[2][k]; if (!p || (p.values && !p.values.includes(body[k]))) return fail(400, `${k} is not supported`); }
      for (const r of body.input_references || []) if (r.type !== "image_url" || !/^data:image\/\w+;base64,./.test(r.image_url.url)) return fail(400, "bad reference");
      await new Promise(r => setTimeout(r, 40)); return ok({created: 1, data: [{b64_json: paint(), media_type: "image/jpeg"}], usage: {cost: O.cost}});
    }
    // chat: every tool call has to be answered right after it, nothing else may stand between
    const ms = body.messages; for (let i = 0; i < ms.length; i++) if (ms[i].tool_calls) ms[i].tool_calls.forEach((k, n) => { const t = ms.slice(i + 1, i + 1 + ms[i].tool_calls.length); if (!t.some(x => x.role === "tool" && x.tool_call_id === k.id)) throw new Error("a tool call without its answer"); });
    if (ms.some((m, i) => m.role === "tool" && !ms.slice(0, i).some(x => (x.tool_calls || []).some(k => k.id === m.tool_call_id)))) return fail(400, "tool answer without a call");
    const ch = d => "data: " + JSON.stringify({choices: [{delta: d}]}) + "\n\n", out = [": OPENROUTER PROCESSING\n\n"], words = nx && nx.calls ? nx.words || "" : (nx && nx.words) || "Think of a **velvet throne** by candlelight."; for (const t of words.match(/[\s\S]{1,17}/g) || []) out.push(ch({content: t}));
    if (nx && nx.calls){ out.push(ch({reasoning_details: [{type: "reasoning.encrypted", data: "SIG", index: 0}]})); nx.calls.forEach((k, i) => { const a = JSON.stringify(k.args); out.push(ch({tool_calls: [{index: i, id: k.id, type: "function", function: {name: k.name, arguments: ""}}]})); for (const t of a.match(/[\s\S]{1,30}/g)) out.push(ch({tool_calls: [{index: i, function: {arguments: t}}]})); }); }
    out.push("data: " + JSON.stringify({choices: [{delta: {}, finish_reason: nx && nx.calls ? "tool_calls" : "stop"}], usage: {cost: .004}}) + "\n\n", "data: [DONE]\n\n"); const all = enc.encode(out.join(""));
    return new Response(new ReadableStream({start(c){ for (let i = 0; i < all.length; i += 83) c.enqueue(all.slice(i, i + 83)); c.close(); }}));
  };
  return "fake OpenRouter on";
})()
