// Saving safety against a fake Google Drive (replaces dfetch for the test): a damaged library file, a download that fails,
// and an upload that would drop decks must never change or wipe anything, and must show a clear warning (red, with a reason).
(async () => {
  const out = [], check = (w, c, i) => out.push((c ? "ok: " : "FAIL: ") + w + (c ? "" : " → " + i));
  const clone = x => JSON.parse(JSON.stringify(x));
  const keep = {S: clone(S), DS: {...DS}, dfetch};
  const server = {rev: "r1", body: "", uploads: 0, failMedia: false};
  const resp = (obj, text) => ({ok: true, status: 200, json: async () => obj, text: async () => text ?? JSON.stringify(obj)});
  dfetch = async (path, opts = {}) => {
    if (opts.method === "PATCH"){ server.uploads++; server.body = opts.body; server.rev = "r" + (server.uploads + 1); return resp({id: "F", name: "lib.json", headRevisionId: server.rev, capabilities: {canEdit: true}}); }
    if (path.includes("alt=media")){ if (server.failMedia) throw new TypeError("Failed to fetch"); return resp(null, server.body); }
    if (path.includes("/revisions")) return resp({revisions: [{id: server.rev}]});
    if (path.includes("/permissions")) return resp({permissions: []});
    return resp({id: "F", name: "lib.json", size: String(server.body.length), headRevisionId: server.rev, capabilities: {canEdit: true}, owners: [{me: true}]});
  };
  // the test page isn't on https: judge the status as the website would
  const state = eval("(" + syncState.toString().replace('if (!driveUsable()) return {k: "off", t: "Not syncing"};', "") + ")");
  try {
    LAST_ME = {id: "me", name: "Me"}; Object.values(S.decks).forEach(d => d.owner = {id: "me", name: "Me"});
    const lib = {version: 2, decks: clone(S.decks), images: {}, members: {}};
    server.body = JSON.stringify(lib);
    Object.assign(DS, {token: "t", exp: Date.now() + 3600e3, file: {id: "F", name: "lib.json"}, loaded: true, canEdit: true, rev: null, known: null, remote: null, busy: false, again: false, fatal: "", status: "ok"});
    await driveSync(false);
    check("normal sync works", DS.status === "ok" && DS.known && DS.known.size > 0, DS.status + " " + DS.msg);
    const before = J(S.decks), n = Object.keys(S.decks).length;
    // 1. damaged file: nothing changes, nothing uploaded, red warning with a reason
    server.body = "{\"decks\": {broken"; server.rev = "rX"; const up0 = server.uploads;
    await driveSync(true);
    check("1 damaged file: decks untouched", J(S.decks) === before, "changed");
    check("1 damaged file: nothing uploaded over it", server.uploads === up0, server.uploads - up0 + " uploads");
    check("1 damaged file: red warning with reason", state().k === "bad" && /couldn.t be read/.test(state().why || ""), JSON.stringify(state()));
    // 2. download fails midway: not treated as an empty library
    server.body = JSON.stringify(lib); server.rev = "rY"; server.failMedia = true; DS.fatal = "";
    await driveSync(true);
    check("2 failed download: decks untouched", J(S.decks) === before && Object.keys(S.decks).length === n, "changed");
    check("2 failed download: nothing uploaded", server.uploads === up0, "uploaded");
    check("2 failed download: waiting (gold), retries by itself", state().k === "wait" || state().k === "ok", JSON.stringify(state()));
    server.failMedia = false;
    // 3. an upload that would drop a deck the library has: stopped, red warning
    await driveSync(false);
    DS.remote = {...DS.remote, ghost: {id: "ghost", ver: "g1", past: [], name: "Ghost", cards: []}};
    const d = Object.values(S.decks).find(x => !x.deleted); touch(d); clearTimeout(DS.pushT);
    const up1 = server.uploads; DS.rev = server.rev;
    await drivePushNow().then(() => check("3 safety stop", false, "upload went through"), e => {
      check("3 safety stop: upload refused", e.status === 409 && server.uploads === up1, e.message);
    });
  } catch (e){ out.push("FAIL: crashed " + e.stack); }
  dfetch = keep.dfetch; S = keep.S; Object.assign(DS, keep.DS); DS.fatal = ""; DS.status = "off"; render();
  return out.join("\n");
})()
