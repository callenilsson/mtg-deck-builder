// The AI chat on a card scrolls inside the card view: at its end (and when it is short) a swipe or the wheel goes on with the whole view. Real touches (chat-scroll.json).
(() => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const box = () => $(SIDE_Q.matches ? "#detailModal .dv-box" : "#detailModal .dv-scroll");
  window.CS = {
    async open(){ AI.key = ""; await orConnect(ORT.key, true); const c = cur().cards.find(c => c.zone === "deck" && c.card.pt); openDetail({kind: "item", uid: c.uid}, null); await wait(600); makeNew(); await partP; await wait(700); return "open"; },
    async again(dy){ await wait(500); const l = $("#asLog"), r = l.getBoundingClientRect(), b = box(); b.scrollTop -= 60; await wait(150); CS.was = [l.scrollTop, b.scrollTop, true]; const q = l.getBoundingClientRect(); return {x: q.left + q.width / 2, y: q.top + Math.min(q.height, 260) * .6, dx: 0, dy, hold: 20}; },          // (a finger brought it to its end: the next swipe)
    async at(n, top, dy){          // n messages in the chat, scrolled to top (or its end); then a move of dy
      AS.msgs = Array.from({length: n}, (_, i) => ({r: i % 2 ? "ai" : "me", t: `Message ${i} `.repeat(12)})); asUpdate(); await wait(120); const l = $("#asLog"), b = box(); b.scrollTop = 0; await wait(60); const br = b.getBoundingClientRect(); b.scrollTop = Math.min(l.getBoundingClientRect().top - br.top - 130, b.scrollHeight - b.clientHeight - 60); for (let k = 0; k < 4; k++){ l.scrollTop = top === "end" ? 1e6 : top; await wait(100); }
      const r = l.getBoundingClientRect(); CS.was = [l.scrollTop, b.scrollTop, l.scrollHeight > l.clientHeight + 2]; return {x: r.left + r.width / 2, y: r.top + Math.min(r.height, 260) * .6, dx: 0, dy, hold: 20}; },
    async is(what, chat, view){ await wait(500); const l = $("#asLog").scrollTop - CS.was[0], b = box().scrollTop - CS.was[1], good = (Math.abs(l) > 15) === chat && (Math.abs(b) > 15) === view; return `${good ? "ok" : "FAIL"}: ${what}${good ? "" : ` → chat ${l}, view ${b}, chat longer than its room: ${CS.was[2]}`}`; }
  }; return "ready";
})()
