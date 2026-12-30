#!/usr/bin/env bash
# Stress test for saving to Google Drive (dev/tests/races.html): real copies of the app, a made-up Drive. Usage: dev/races.sh OUT [rounds] ; PORT= as in test.sh
set -e
REPO=${REPO:-$(cd "$(dirname "$0")/.." && pwd)}; HERE=$(cd "$(dirname "$0")" && pwd); OUT=$1; ROUNDS=${2:-6}; PORT=${PORT:-9333}; WEB=$((PORT + 1000))
CHROME=${CHROME:-$(command -v chromium-browser || command -v chromium || command -v google-chrome || command -v google-chrome-stable || ls -d "$HOME"/.cache/ms-playwright/chromium-*/chrome-linux*/chrome 2>/dev/null | head -1 || true)}
mkdir -p "$OUT"; rm -rf "$OUT/site" "$OUT/prof"; mkdir "$OUT/site"; cp -r "$REPO/index.html" "$REPO/css" "$REPO/js" "$HERE/tests/races.html" "$OUT/site/"
PY=$(command -v python3 || command -v python)
"$PY" -I - "$OUT/site" <<'PY'
import re, sys
d = sys.argv[1]; p = d + '/js/drive/auth.js'; t = open(p, encoding='utf-8').read(); a = 'driveConfigured() && location.protocol === "https:"'; assert a in t; open(p, 'w', encoding='utf-8').write(t.replace(a, 'true'))
p = d + '/js/data/prices.js'; t = open(p, encoding='utf-8').read(); open(p, 'w', encoding='utf-8').write(t.replace('async function refreshCheap(d){', 'async function refreshCheap(d){ return;'))
p = d + '/index.html'; t = open(p, encoding='utf-8').read(); t = re.sub(r'<link[^>]+https://[^>]+>', '', t)
# every device has its own storage, no Google, and the made-up Drive of the page around it
own = '<script>const C_ = new URLSearchParams(location.search).get("c") + ":", ls_ = window.localStorage, io_ = indexedDB.open.bind(indexedDB); Object.defineProperty(window, "localStorage", {value: {getItem: k => ls_.getItem(C_ + k), setItem: (k, v) => ls_.setItem(C_ + k, v), removeItem: k => ls_.removeItem(C_ + k)}}); indexedDB.open = (n, v) => io_(C_ + n, v);</script>'
t = t.replace('<head>', '<head>' + own, 1); i = t.index('<script src="js/app/main.js')
open(p, 'w', encoding='utf-8').write(t[:i] + '<script>window.dfetch = (p, o) => parent["drive_" + C_[0]](p, o); window.initGoogle = () => {}; if (typeof keptSign === "undefined"){ window.signedInAs = u => { DS.user = u; DS.me = LAST_ME = {id: u.permissionId, name: u.displayName}; }; window.keptSign = {save(){}}; setTimeout(() => { const n = C_[0]; DS.token = "t"; DS.exp = Date.now() + 3500e3; signedInAs(parent.eval("USERS")[n]); if (DS.file) driveSync(false); }, 0); }</script>' + t[i:])
PY
(cd "$OUT/site" && exec "$PY" -m http.server "$WEB" >/dev/null 2>&1) & WS=$!
"$CHROME" --headless=new --no-sandbox --disable-gpu --user-data-dir="$OUT/prof" --remote-debugging-port="$PORT" about:blank >/dev/null 2>&1 & CH=$!; sleep 4
echo '[{"wait":500},{"js":"run().catch(e => \"FAIL: crashed \" + e.stack)","log":"races"}]' > "$OUT/steps.json"
(cd "$OUT" && timeout 550 node "$HERE/cdp.mjs" "$PORT" "http://localhost:$WEB/races.html?rounds=$ROUNDS" "$OUT" 1200 800) || true
kill $CH $WS 2>/dev/null; wait $CH $WS 2>/dev/null || true
