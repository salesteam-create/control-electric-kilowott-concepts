#!/usr/bin/env bash
# Build the site for GitHub Pages (served under /<repo>/) into ./docs
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BASE="/control-electric-kilowott-concepts"
cd "$ROOT/site" && npm run build >/dev/null
rm -rf "$ROOT/docs" && cp -r "$ROOT/site/dist" "$ROOT/docs"
cd "$ROOT/docs"
rm -f _headers && touch .nojekyll
DIRS="$(ls -1 | grep -v '^\.' | sed 's/\./\\./g' | paste -sd'|')"
find . -type f \( -name '*.html' -o -name '*.css' -o -name '*.js' \) -print0 |
  xargs -0 perl -pi -e "s#(?<=[\"'(\`,=\\s])/(${DIRS})(?=[/\"'?\\#\\s)\`]|\$)#${BASE}/\$1#g; s#(?<=href=[\"'])/(?=[\"'\\#])#${BASE}/#g"
echo "docs/ ready"
