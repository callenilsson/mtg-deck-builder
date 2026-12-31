"use strict";
/* aiKeep: what is kept on this device besides preferences, so a phone closing the app doesn't lose a conversation or a picture on its way to Drive
   Pictures Drive doesn't have yet never run out; two months for conversations; a week for pictures it has (only so they show at once).
   Encrypted with a key this browser made and never gives out; all of it goes at sign-out. The key for the AI is never in it. */
const AI_KEEP_MS = 60 * 864e5, AI_NEAR_MS = 7 * 864e5, AI_EVER = 3650 * 864e5;
const aiKeep = (() => {
  let p, last = Promise.resolve();
  const open = () => p || (p = new Promise((res, rej) => { const q = indexedDB.open("mtg-ai", 1); q.onupgradeneeded = () => q.result.createObjectStore("s"); q.onsuccess = () => res(q.result); q.onerror = () => { p = null; rej(q.error); }; }));
  const run = (mode, fn) => open().then(db => new Promise((res, rej) => { const t = db.transaction("s", mode), q = fn(t.objectStore("s")); t.oncomplete = () => res(q && q.result); t.onerror = t.onabort = () => rej(t.error); }));
  const next = fn => (last = last.then(fn).catch(() => null));
  const secret = async () => { let k = await run("readonly", s => s.get("key")); if (!k){ k = await crypto.subtle.generateKey({name: "AES-GCM", length: 256}, false, ["encrypt", "decrypt"]); await run("readwrite", s => s.put(k, "key")); } return k; };
  return {
    set: (id, data, ms = AI_KEEP_MS) => next(async () => { const k = await secret(), iv = crypto.getRandomValues(new Uint8Array(12)), box = await crypto.subtle.encrypt({name: "AES-GCM", iv}, k, new TextEncoder().encode(JSON.stringify(data))); await run("readwrite", s => s.put({at: Date.now(), ms, iv, box}, "d|" + id)); }),
    fade: id => next(async () => { const b = await run("readonly", s => s.get("d|" + id)); if (b) await run("readwrite", s => s.put({...b, at: Date.now(), ms: AI_NEAR_MS}, "d|" + id)); }),
    get: id => next(async () => { const b = await run("readonly", s => s.get("d|" + id)); if (!b || Date.now() - b.at > (b.ms || AI_NEAR_MS)) return null; return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name: "AES-GCM", iv: b.iv}, await secret(), b.box))); }),
    del: ids => next(() => run("readwrite", s => { for (const i of ids) s.delete("d|" + i); })),
    list: pre => next(async () => (await run("readonly", s => s.getAllKeys())).map(String).filter(k => k.startsWith("d|" + pre)).map(k => k.slice(2))),
    old: () => next(async () => { const keys = (await run("readonly", s => s.getAllKeys())).filter(k => String(k).startsWith("d|")); for (const k of keys){ const b = await run("readonly", s => s.get(k)); if (b && Date.now() - b.at > (b.ms || AI_NEAR_MS)) await run("readwrite", s => s.delete(k)); } }),
    wipe: () => next(() => run("readwrite", s => s.clear()))
  };
})();
