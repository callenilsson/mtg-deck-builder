// Drive headless Chromium over the DevTools protocol: run steps, collect console errors, take screenshots.
import fs from "node:fs";
const [port, url, outDir, w, h, mobile] = process.argv.slice(2);
let at = process.env.PAGE_WS; for (let i = 0; !at && i < 200; i++){ try { at = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === "page").webSocketDebuggerUrl; } catch { await new Promise(r => setTimeout(r, 50)); } }
const ws = new WebSocket(at);
await new Promise(r => ws.onopen = r);
let id = 0; const pending = new Map(); const errors = [];
ws.onmessage = ev => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)){ pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === "Runtime.exceptionThrown") errors.push("EXC " + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push("CONSOLE " + m.params.args.map(a => a.value ?? a.description).join(" "));
};
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({id: i, method, params})); });
// SPEED=3: time in the page (and in the steps) runs three times as fast: clocks, timers, animations. Most of a test is waiting for those, and fewer pictures have to be drawn.
// DPR=1: fewer pixels than a phone really has (only the pictures look coarser).
const K = +process.env.SPEED || 1, DPR = mobile ? +process.env.DPR || 2 : 1, real = ms => new Promise(r => setTimeout(r, ms)), sleep = ms => real(ms / K);
const fast = `(() => { const K = ${K}, st = setTimeout, si = setInterval, pn = performance.now.bind(performance), dn = Date.now, d0 = dn(), raf = requestAnimationFrame, D = Date, ts = Object.getOwnPropertyDescriptor(Event.prototype, "timeStamp").get;
  performance.now = () => pn() * K; window.setTimeout = (f, ms, ...a) => st(f, (ms || 0) / K, ...a); window.setInterval = (f, ms, ...a) => si(f, (ms || 0) / K, ...a); window.requestAnimationFrame = f => raf(t => f(t * K));
  const now = () => Math.round(d0 + (dn() - d0) * K); window.Date = class extends D { constructor(...a){ a.length ? super(...a) : super(now()); } static now(){ return now(); } }; Object.defineProperty(Event.prototype, "timeStamp", {get(){ return ts.call(this) * K; }, configurable: true});
  for (const [P, f] of [[Element.prototype, "scrollTo"], [Element.prototype, "scrollBy"], [Element.prototype, "scrollIntoView"], [window, "scrollTo"]]){ const was = P[f]; P[f] = function(...a){ if (a[0] && a[0].behavior === "smooth") a[0] = {...a[0], behavior: "instant"}; return was.apply(this, a); }; } })()`;          // (the browser's own smooth scrolling can't be sped up)
const ev = async expr => { const r = await send("Runtime.evaluate", {expression: expr, awaitPromise: true, returnByValue: true}); if (r.result?.exceptionDetails) errors.push("EVAL " + expr.slice(0, 60) + " -> " + (r.result.exceptionDetails.exception?.description || "")); return r.result?.result?.value; };
// a test that hangs: says how far it came (window.PLAY_OUT or window.PROG = its list of results, when it has one) and ends, LIMIT seconds at the most
if (process.env.LIMIT) setTimeout(async () => { const r = await Promise.race([send("Runtime.evaluate", {expression: 'JSON.stringify([(window.PLAY_OUT || window.PROG || []).slice(-2), document.visibilityState, performance.now() | 0])', returnByValue: true}), real(3000)]); console.log("FAIL: stuck after " + (r ? r.result?.result?.value : "(the page itself doesn't answer: an endless loop)")); process.exit(1); }, +process.env.LIMIT * 1000);
const shot = async name => { const r = await send("Page.captureScreenshot", {format: "png"}); fs.writeFileSync(`${outDir}/${name}.png`, Buffer.from(r.result.data, "base64")); };
await send("Runtime.enable"); await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", {width: +w, height: +h, deviceScaleFactor: DPR, mobile: !!mobile});
if (mobile) await send("Emulation.setTouchEmulationEnabled", {enabled: true});
if (K !== 1){ await send("Page.addScriptToEvaluateOnNewDocument", {source: fast}); await send("Animation.enable"); await send("Animation.setPlaybackRate", {playbackRate: K}); }
await send("Page.navigate", {url});
// ready as soon as the app is: its last script ran and the board is there
for (let i = 0; i < 360; i++){ await real(50); const r = await send("Runtime.evaluate", {expression: 'document.readyState === "complete" && (!document.querySelector("#board") || (typeof cur === "function" && !!document.querySelector(cur() && cur().cards.length ? "#board .cw" : "#board")))', returnByValue: true}); if (r.result?.result?.value) break; }
await sleep(400);
const stepsPath = process.env.STEPS || `${outDir}/steps.json`;
const steps = JSON.parse(fs.readFileSync(stepsPath, "utf8"));
// {"jsfile": "dev/tests/x.js"} runs a script file from the repo (paths relative to the repo root)
for (const s of steps) if (s.jsfile) s.js = fs.readFileSync(new URL("../" + s.jsfile, import.meta.url), "utf8");
for (const s of steps){
  // how much work it is: {"cpu": 6} = a processor six times slower, {"work": "name", "work_js": "…"} = seconds of main thread and drawing work it took
  if (s.cpu) await send("Emulation.setCPUThrottlingRate", {rate: s.cpu});
  if (s.work){
    const got = {}, on = m => { const d = JSON.parse(m.data); if (d.method === "Tracing.dataCollected") for (const e of d.params.value) if (e.ph === "X" && /^(RunTask|Paint|RasterTask|UpdateLayoutTree|Layout|FunctionCall|Decode Image|Commit)$/.test(e.name)){ const g = got[e.name] = got[e.name] || {n: 0, ms: 0}; g.n++; g.ms += (e.dur || 0) / 1000; } }; ws.addEventListener("message", on);
    await send("Tracing.start", {traceConfig: {includedCategories: ["devtools.timeline", "disabled-by-default-devtools.timeline", "toplevel", "cc"]}}); const v = await ev(s.work_js); const done = new Promise(r => ws.addEventListener("message", m => { if (JSON.parse(m.data).method === "Tracing.tracingComplete") r(); })); await send("Tracing.end"); await done; ws.removeEventListener("message", on);
    console.log(s.work, v, Object.entries(got).map(([k, g]) => `${k} ${g.n}× ${Math.round(g.ms)} ms`).join(" · "));
  }
  if (s.js) { const v = await ev(s.js); if (s.log) console.log(s.log, JSON.stringify(v)); if (s.save) (await import("node:fs")).writeFileSync(s.save, String(v)); }
  if (s.clickjs){ const pt = await ev(s.clickjs); if (pt){ for (const type of ["mouseMoved","mousePressed","mouseReleased"]) await send("Input.dispatchMouseEvent", {type, x: pt.x, y: pt.y, button: "left", clickCount: 1}); } console.log("clicked", JSON.stringify(pt)); }
  if (s.dblclickjs){ const pt = await ev(s.dblclickjs); for (const n of [1, 2]){ for (const type of ["mousePressed","mouseReleased"]) await send("Input.dispatchMouseEvent", {type, x: pt.x, y: pt.y, button: "left", clickCount: n}); if (n === 1) await sleep(120); } console.log("dblclicked", JSON.stringify(pt)); }
  if (s.pinchjs){ const pt = await ev(s.pinchjs); const tp = (d) => [{x: pt.x - d, y: pt.y, id: 1}, {x: pt.x + d, y: pt.y, id: 2}]; await send("Input.dispatchTouchEvent", {type: "touchStart", touchPoints: tp(pt.from)}); for (let k = 1; k <= 12; k++){ await send("Input.dispatchTouchEvent", {type: "touchMove", touchPoints: tp(pt.from + (pt.to - pt.from) * k / 12)}); await sleep(30); } await send("Input.dispatchTouchEvent", {type: "touchEnd", touchPoints: []}); console.log("pinched", JSON.stringify(pt)); }
  // hold the mouse down on something and look: {"pressjs": "→ {x, y}", "held": "js while it is held down", "log": name}
  if (s.pressjs){ const pt = await ev(s.pressjs), m = (type, n = 1) => send("Input.dispatchMouseEvent", {type, x: pt.x, y: pt.y, button: type === "mouseMoved" ? "none" : "left", clickCount: n}); await m("mouseMoved"); await m("mousePressed"); await sleep(s.hold || 200); const v = await ev(s.held || "1"); if (s.shot) await shot(s.shot + (mobile ? "-m" : "")); await send("Input.dispatchMouseEvent", {type: "mouseMoved", x: 1, y: 1, button: "left"}); await send("Input.dispatchMouseEvent", {type: "mouseReleased", x: 1, y: 1, button: "left"}); if (s.log) console.log(s.log, JSON.stringify(v)); continue; }
  if (s.dragjs){ const pt = await ev(s.dragjs); const steps = 12; await send("Input.dispatchMouseEvent", {type: "mouseMoved", x: pt.x, y: pt.y}); await send("Input.dispatchMouseEvent", {type: "mousePressed", x: pt.x, y: pt.y, button: "left", clickCount: 1}); for (let k = 1; k <= steps; k++){ await send("Input.dispatchMouseEvent", {type: "mouseMoved", x: pt.x + pt.dx * k / steps, y: pt.y + (pt.dy || 0) * k / steps, button: "left", buttons: 1}); await sleep(16); } await send("Input.dispatchMouseEvent", {type: "mouseReleased", x: pt.x + pt.dx, y: pt.y + (pt.dy || 0), button: "left", clickCount: 1}); console.log("dragged", JSON.stringify(pt)); }
  // finger drag with a long press first (like on a phone); before lifting the finger, runs window.__probe() if set
  if (s.touchdragjs){ const pt = await ev(s.touchdragjs); const steps = 16; await send("Input.dispatchTouchEvent", {type: "touchStart", touchPoints: [{x: pt.x, y: pt.y}]}); await sleep(pt.hold || 600); for (let k = 1; k <= steps; k++){ await send("Input.dispatchTouchEvent", {type: "touchMove", touchPoints: [{x: pt.x + pt.dx * k / steps, y: pt.y + (pt.dy || 0) * k / steps}]}); await sleep(30); } await sleep(400); console.log("probe", JSON.stringify(await ev("window.__probe ? window.__probe() : null"))); await send("Input.dispatchTouchEvent", {type: "touchEnd", touchPoints: []}); }
  // finger taps: {x, y, count, gap}
  if (s.tapjs){ const pt = await ev(s.tapjs); for (let k = 0; k < (pt.count || 1); k++){ await send("Input.dispatchTouchEvent", {type: "touchStart", touchPoints: [{x: pt.x, y: pt.y}]}); await sleep(40); await send("Input.dispatchTouchEvent", {type: "touchEnd", touchPoints: []}); if (k < (pt.count || 1) - 1) await sleep(pt.gap || 150); } console.log("tapped", JSON.stringify(pt)); }
  if (s.swipejs){ const pt = await ev(s.swipejs); const steps = 12; await send("Input.dispatchTouchEvent", {type: "touchStart", touchPoints: [{x: pt.x, y: pt.y}]}); for (let k = 1; k <= steps; k++){ await send("Input.dispatchTouchEvent", {type: "touchMove", touchPoints: [{x: pt.x + pt.dx * k / steps, y: pt.y + (pt.dy || 0) * k / steps}]}); await sleep(16); } await send("Input.dispatchTouchEvent", {type: "touchEnd", touchPoints: []}); console.log("swiped", JSON.stringify(pt)); }
  // another screen size meanwhile, e.g. a keyboard that takes room: {"size": [w, h]}
  if (s.size) await send("Emulation.setDeviceMetricsOverride", {width: s.size[0], height: s.size[1], deviceScaleFactor: DPR, mobile: !!mobile});
  // an animation in slow motion, picture by picture: {film: name, film_js: what starts it, ms: how long it is watched, every: ms between pictures, slow: 12}. Files: name-0000.png (= the ms)
  if (s.film){
    const K = s.slow || 12, every = s.every || 40; await send("Animation.enable"); await send("Animation.setPlaybackRate", {playbackRate: 1 / K});
    await ev(`(() => { if (window.__film) return; const st = window.setTimeout, pn = performance.now.bind(performance), raf = window.requestAnimationFrame; const f = window.__film = {k: 1, base: 0, at: 0, st}; const now = () => f.base + (pn() - f.at) / f.k; f.set = k => { f.base = now(); f.at = pn(); f.k = k; }; f.at = f.base = pn(); performance.now = now; window.setTimeout = (g, ms, ...a) => st(g, (ms || 0) * f.k, ...a); window.requestAnimationFrame = g => raf(() => g(now())); })(); __film.set(${K});`);
    await send("Runtime.evaluate", {expression: s.film_js}); const t0 = Date.now(); let last = -1e9;
    for (;;){ const t = (Date.now() - t0) / K; if (t > (s.ms || 1000)) break; if (t - last < every){ await sleep(4); continue; } last = t; await shot(`${s.film}-${String(Math.round(t)).padStart(4, "0")}`); }
    await ev("__film.set(1)"); await send("Animation.setPlaybackRate", {playbackRate: 1});
  }
  // what would come out of the printer: {"pdf": name, "paper": [210, 297]} = on that paper, like a phone's print window does it
  if (s.pdf){ const [w, h] = s.paper || [210, 297], r = await send("Page.printToPDF", {paperWidth: w / 25.4, paperHeight: h / 25.4, marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0, printBackground: !!s.bg, preferCSSPageSize: !!s.css}); fs.writeFileSync(`${outDir}/${s.pdf}.pdf`, Buffer.from(r.data || r.result.data, "base64")); }
  if (s.wait) await sleep(s.wait);
  if (s.shot) await shot(s.shot + (mobile ? "-m" : ""));
}
console.log("ERRORS:", errors.length ? "\n" + errors.join("\n") : "none");
ws.close(); process.exit(0);
