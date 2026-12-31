#!/usr/bin/env bash
# Headless test run: copies the site to OUT with test decks embedded (made by dev/test-decks.py, or $DECKS)
# and background price refresh off, then drives Chrome/Chromium with the steps file ($STEPS, else OUT/steps.json).
# Usage: [STEPS=dev/tests/sweep.json] dev/test.sh OUT W H [mobile]
# PORT=9444 (any free port) lets several runs go at the same time.
# Works in Termux and in Linux cloud sandboxes (finds chromium / google-chrome / Playwright's Chrome).
set -e
REPO=$(cd "$(dirname "$0")/.." && pwd); OUT=$1; shift; unset PAGE_WS
PY=$(command -v python3 || command -v python)
CHROME=${CHROME:-$(command -v chromium-browser || command -v chromium || command -v google-chrome || command -v google-chrome-stable || ls -d "$HOME"/.cache/ms-playwright/chromium-*/chrome-linux*/chrome 2>/dev/null | head -1 || true)}
[ -x "$CHROME" ] || { echo "No Chrome/Chromium found. Install one (e.g. npx playwright install chromium) or set CHROME=/path"; exit 1; }
mkdir -p "$OUT"; [ -n "$DECKS" ] || { DECKS=$OUT/decks.json; "$PY" -I "$REPO/dev/test-decks.py" "$REPO/dev/fixtures/decks.json" "$DECKS"; }          # drawn pictures, invented people
rm -rf "$OUT/site"; mkdir "$OUT/site"
cp -r "$REPO/index.html" "$REPO/css" "$REPO/js" "$REPO"/*.png "$REPO/manifest.webmanifest" "$OUT/site/"
"$PY" -I - "$DECKS" "$OUT/site/index.html" <<'PY'
import re, sys
decks = sys.argv[1]
if decks.endswith('.json'): data = open(decks, encoding='utf-8').read()
else: data = re.search(r'<script id="embedded-decks" type="application/json">(.*?)</script>', open(decks, encoding='utf-8').read(), re.S).group(1)
pat = re.compile(r'(<script id="embedded-decks" type="application/json">)(.*?)(</script>)', re.S)
t = open(sys.argv[2], encoding='utf-8').read(); m = pat.search(t)
open(sys.argv[2], 'w', encoding='utf-8').write(t[:m.start(2)] + data.replace('</', '<\\/') + t[m.end(2):])
PY
sed -i 's/^async function refreshCheap(d){/async function refreshCheap(d){ return;/' "$OUT/site/js/data/prices.js"
[ -n "$STEPS" ] && STEPS=$(cd "$REPO" && realpath "$STEPS") && export STEPS
echo "$CHROME" > "$OUT/chrome"; [ -z "$ONLY_SITE" ] || exit 0          # (run-tests.mjs starts the browsers itself)
cd "$OUT"; rm -rf prof
"$CHROME" --headless=new --blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4 --no-sandbox --disable-gpu --user-data-dir=prof --remote-debugging-port="${PORT:-9333}" about:blank >/dev/null 2>&1 &
CH=$!
timeout 300 node "$REPO/dev/cdp.mjs" "${PORT:-9333}" "file://$OUT/site/index.html" "$OUT" "$@" || true
kill $CH 2>/dev/null; wait $CH 2>/dev/null || true
