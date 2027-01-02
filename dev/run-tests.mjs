// Runs the tests, several at once. Usage:
//   node dev/run-tests.mjs              only the tests that belong to what changed since the last publish (git), and always the general sweep
//   node dev/run-tests.mjs all          everything (after big changes)
//   node dev/run-tests.mjs play views   these
// Says only what failed, and how long it took. What fails is tried once more by itself first: a busy machine can make an animation late.
// JOBS=5 at once. Time runs faster in most tests (PACE below); more at once only makes them wait for each other. DECKS=other test decks. SLOW=1 lists the time of each, SPEED=1 runs all at the real speed.
import {spawn, execSync} from "node:child_process";
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import {fileURLToPath} from "node:url";
const repo = path.dirname(path.dirname(fileURLToPath(import.meta.url))), S = [375, 667, "mobile"], P = [390, 844, "mobile"], F = [884, 916, "mobile"], L = [844, 390, "mobile"], D = [1440, 900];
// name: [the screens it runs on, the files it belongs to]. A new test: add its line here.
const T = {
  sweep: [[S, D], /./],
  feel: [[P, L, D], /css\/|js\/(app\/header|layout|core\/press)/],
  views: [[S, P, F, D], /js\/(layout|app\/(header|render|deck-list))|css\/(dock|header|commander|board|responsive|interface|decks)|index\.html/],
  jump: [[P], /js\/(board|layout|stats)|css\/(board|stats|interface)/],
  "no-scroll": [[P], /js\/(board|data\/deck|app\/render)/],
  redraw: [[P, D], /js\/(board|data\/deck|app\/(render|header)|core\/dom|stats|play\/(anim|open))/],
  duplicates: [[P], /js\/(modals|data\/decks|board\/tiles)/],
  search: [[P, D], /js\/(modals|data\/(scryfall|edhrec))|css\/(add|dialogs)/],
  print: [[S, F, L, D], /js\/modals\/pdf|css\/(dialogs|interface|responsive)/],
  back: [[S, L, D], /js\/(data\/card-back|modals\/pdf|card-view|play\/(open|table)|ai\/(pictures|reuse))/],
  tokens: [[P, D], /js\/(board\/(tokens|clicks)|modals|layout\/toolbar)|css\/modals/],
  keyboard: [[P], /js\/(modals|core\/dom|drive\/auth)/],
  anim: [[P], /js\/card-view/],
  "art-slide": [[P, L, D], /js\/card-view|css\/card-view/],
  "ex-slide": [[P, L, D], /js\/(card-view\/(coverflow|swipe)|ai\/examples)/],
  "chat-scroll": [[S, P, L, D], /css\/ai|js\/ai\/studio/],
  spots: [[P, D], /js\/(card-view|board\/clicks)/],
  look: [[S, P, F, L, D], /js\/(card-view|ai\/card-text)|css\/(card-view|ai)/],
  reuse: [[P], /js\/(ai\/(reuse|pictures)|card-view|data\/decks|modals|drive\/card-pics|app\/deck-list)/],
  pictures: [[P], /js\/core\/images/],
  "card-pics": [[P], /js\/(drive|card-view\/(save|state|versions)|data\/decks)/],
  ai: [[P], /js\/ai/],
  "ai-buttons": [[S, L, D], /js\/(ai|card-view\/(panel|events))|css\/ai/],
  openrouter: [[P], /js\/ai\/(openrouter|shared|studio|chat)|css\/ai/],
  "ai-drive": [[P], /js\/(ai\/(drive-pics|pictures|reuse)|drive)/],
  sim: [[P, F, L, D], /js\/(sim|stats)|css\/(sim|stats)/],
  play: [[P, D], /js\/play|css\/play/],
  versus: [[P], /js\/play|css\/play/],
  keep: [[P], /js\/play/],
  sync: [[P], /js\/(drive|data\/decks)/],
  entry: [[P], /js\/drive/],
  sign: [[S, F, L, D], /js\/drive\/(auth|panel)|google\.html|css\/(dialogs|dock)/],
  races: [[], /js\/(drive\/(sync|auth)|data\/decks)/],
};
const args = process.argv.slice(2), git = c => { try { return execSync("git " + c, {cwd: repo, encoding: "utf8"}).split("\n").filter(Boolean); } catch { return []; } };
const changed = [...new Set([...git("diff --name-only origin/main"), ...git("ls-files --others --exclude-standard")])].filter(f => /^(js|css|index\.html|dev\/tests)/.test(f)), core = changed.some(f => /^js\/core|constants/.test(f));
const names = args[0] === "all" ? Object.keys(T) : args.length ? args : Object.keys(T).filter(n => core ? n !== "races" : changed.some(f => T[n][1].test(f) && (n === "sweep" || !f.startsWith("dev/"))|| f === `dev/tests/${n}.js` || f === `dev/tests/${n}.json`));
if (!names.length){ console.log("Nothing changed that needs a test."); process.exit(0); }
for (const n of names) if (!T[n]){ console.log(`No test called ${n}. There are: ${Object.keys(T).join(", ")}`); process.exit(1); }

const out = fs.mkdtempSync(path.join(os.tmpdir(), "mtg-tests-")), t0 = Date.now(), sec = t => ((Date.now() - t) / 1000).toFixed(0) + " s";
execSync(`bash "${repo}/dev/test.sh" "${out}"`, {env: {...process.env, ONLY_SITE: "1"}, stdio: "inherit"});
const chrome = fs.readFileSync(`${out}/chrome`, "utf8").trim(), sleep = ms => new Promise(r => setTimeout(r, ms));
class Browser {          // one browser per lane; every test gets a storage of its own in it
  async start(i){
    const prof = `${out}/prof${i}`; this.p = spawn(chrome, ["--headless=new", "--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4", "--no-sandbox", "--disable-gpu", `--user-data-dir=${prof}`, "--remote-debugging-port=0", "about:blank"], {stdio: "ignore"});
    for (let t = 0; t < 300; t++){ await sleep(50); try { const [port, p] = fs.readFileSync(`${prof}/DevToolsActivePort`, "utf8").split("\n"); this.port = port; this.ws = new WebSocket(`ws://127.0.0.1:${port}${p}`); break; } catch {} }
    await new Promise((r, x) => { this.ws.onopen = r; this.ws.onerror = x; }); this.id = 0; this.wait = new Map(); this.ws.onmessage = e => { const m = JSON.parse(e.data); this.wait.get(m.id)?.(m.result || {}); this.wait.delete(m.id); }; return this;
  }
  send(method, params = {}){ return new Promise(r => { this.wait.set(++this.id, r); this.ws.send(JSON.stringify({id: this.id, method, params})); }); }
  async run(job, speed = job.speed){
    const {browserContextId} = await this.send("Target.createBrowserContext"), {targetId} = await this.send("Target.createTarget", {url: "about:blank", browserContextId, newWindow: true}), dir = `${out}/${job.id}`; fs.mkdirSync(dir, {recursive: true});
    const text = await cmd("node", [`${repo}/dev/cdp.mjs`, this.port, `file://${out}/site/index.html`, dir, ...job.size.map(String)], {STEPS: `${repo}/dev/tests/${job.name}.json`, SPEED: String(speed), DPR: "1", LIMIT: String(Math.round(60 + 160 / speed)), PAGE_WS: `ws://127.0.0.1:${this.port}/devtools/page/${targetId}`}, 300e3);
    await this.send("Target.disposeBrowserContext", {browserContextId}); return text;
  }
}
const cmd = (c, a, env, ms) => new Promise(r => { let s = ""; const p = spawn(c, a, {cwd: repo, env: {...process.env, ...env}}), t = setTimeout(() => { s += "\nFAIL: took too long"; p.kill(); }, ms); p.stdout.on("data", d => s += d); p.stderr.on("data", d => s += d); p.on("close", () => { clearTimeout(t); r(s); }); });
const look = s => { const l = s.replace(/\\n/g, "\n").replace(/ \| (?=(ok|FAIL):)/g, "\n").split("\n"), bad = l.filter(x => /FAIL|^(EXC|EVAL|CONSOLE)|ERRORS: (?!none)/.test(x)), ok = l.filter(x => /ok:/.test(x)).length; if (!/ERRORS:/.test(s) && !bad.length) bad.push("FAIL: ended without a result"); return {ok, bad}; };
// how many times faster than real time each runs (cdp.mjs, SPEED); 3 unless it is about real fingers or about how things move. What fails is tried again alone, and then at the real speed, so a fast run never cries wolf.
const PACE = {play: 2, versus: 2, "ai-buttons": 2, views: 2, ai: 2, tokens: 2, duplicates: 1, anim: 1, jump: 1, "art-slide": 1, "ex-slide": 1, "chat-scroll": 1};
// the longest first, so they don't come last alone
const took = {play: 9, "no-scroll": 7, jump: 6, "ai-buttons": 5, redraw: 4, "art-slide": 4, views: 4, ai: 4, versus: 3, "chat-scroll": 3}, jobs = names.filter(n => n !== "races").flatMap(n => T[n][0].map(size => ({name: n, size, speed: +process.env.SPEED || PACE[n] || 3, id: `${n}-${size[0]}`}))).sort((a, b) => (took[b.name] || 1) - (took[a.name] || 1)), total = jobs.length, again = []; let ok = 0;
const lanes = Math.min(+process.env.JOBS || 5, jobs.length), bs = await Promise.all(Array.from({length: lanes}, (_, i) => new Browser().start(i)));
await Promise.all(bs.map(async b => { for (let j; (j = jobs.shift());){ const t = Date.now(), r = look(await b.run(j)); if (process.env.SLOW) console.log(`${j.id}: ${r.ok} ok, ${sec(t)}${r.bad.length ? `, ${r.bad.length} FAILED (again later)` : ""}`); if (r.bad.length){ if (process.env.SLOW) console.log("   " + r.bad.slice(0, 5).map(x => x.slice(0, 260)).join("\n   ")); again.push(j); } else ok += r.ok; } }));
let failed = 0;
for (const j of again){ let r = look(await bs[0].run(j)); if (r.bad.length && j.speed > 1) r = look(await bs[0].run(j, 1)); ok += r.ok;          // (alone; then at the real speed)
  if (r.bad.length){ failed++; console.log(`✗ ${j.name} ${j.size.slice(0, 2).join("×")}\n  ` + r.bad.slice(0, 12).map(x => x.slice(0, 400)).join("\n  ")); } }
bs.forEach(b => b.p.kill());
// the saving test closes apps a blink after a change and expects it to be kept: only fair on a machine that isn't busy, so it runs by itself
if (names.includes("races")){ const t = Date.now(), r = look(await cmd("bash", [`${repo}/dev/races.sh`, `${out}/races`, process.env.ROUNDS || "3"], {PORT: "9711"}, 560e3)); ok += r.ok; if (process.env.SLOW) console.log("races", sec(t)); if (r.bad.length){ failed++; console.log("✗ races\n  " + r.bad.slice(0, 12).map(x => x.slice(0, 400)).join("\n  ")); } }
console.log(`${failed ? `${failed} FAILED` : "All good"}: ${total + (names.includes("races") ? 1 : 0)} runs (${names.join(", ")}), ${ok} checks, ${sec(t0)}. Pictures: ${out}`); process.exit(failed ? 1 : 0);
