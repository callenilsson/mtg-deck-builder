#!/usr/bin/env bash
# Publish: stamp a new build number (page + every css/js link, so browsers fetch the new files), commit, push.
# GitHub Pages serves main as-is: on main this publishes; on another branch, merging it into main publishes.
# Needs dev/node_modules (cd dev && npm install) for the load-order check. Usage: ./deploy.sh "commit message"
set -e
cd "$(dirname "$0")"
node dev/check.mjs . >/dev/null || { node dev/check.mjs .; exit 1; }
BUILD=$(date -u +%Y%m%d%H%M%S)
grep -q '"decks":{}}</script>' index.html || { echo "index.html has embedded decks; refusing to publish"; exit 1; }
sed -i -E "s/<meta name=\"build\" content=\"[^\"]*\">/<meta name=\"build\" content=\"$BUILD\">/; s/\.(css|js)\?v=[A-Za-z0-9]+\"/.\1?v=$BUILD\"/g" index.html
git add -A
git commit -q -m "${1:-Update app}

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git push -q -u origin HEAD
BR=$(git rev-parse --abbrev-ref HEAD)
if [ "$BR" = main ]; then echo "published build $BUILD"; else echo "build $BUILD pushed to branch $BR: merge it into main (pull request) to publish"; fi
