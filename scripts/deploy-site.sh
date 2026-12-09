#!/usr/bin/env bash
# Build the deployable copy of the site for https://gsc.chordai.it.com
#
#   bash scripts/deploy-site.sh          # build into .deploy/gsc
#   bash scripts/deploy-site.sh --tar    # also pack .deploy/gsc-site.tar.gz
#
# Never pushes. The tarball is meant to be unpacked into a checkout of
# chord-ai-org/chord-ai-org.github.io and committed by hand.

set -euo pipefail
cd "$(dirname "$0")/.."

PROD="https://gsc.chordai.it.com"
OUT=".deploy/site"
TARBALL=".deploy/gsc-site.tar.gz"

# clear the output dir only: wiping .deploy itself trips the sandbox's trash hook
mkdir -p "$OUT"
find "$OUT" -mindepth 1 -delete 2>/dev/null || true
rm -f "$TARBALL"

# 1 · copy the site, minus the acceptance screenshots (14MB, not referenced)
#     rsync is not on every Windows box, tar is — and it can exclude too
tar -cf - -C site --exclude='shots' . | tar -xf - -C "$OUT"

# 2 · rewrite the cross-language block so it points at production
node scripts/deploy-rewrite.mjs "$OUT" "$PROD"

# 3 · crawl metadata
cat > "$OUT/robots.txt" <<EOF
User-agent: *
Allow: /
Sitemap: $PROD/sitemap.xml
EOF

cat > "$OUT/sitemap.xml" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>$PROD/</loc><changefreq>weekly</changefreq></url>
  <url><loc>$PROD/en/</loc><changefreq>weekly</changefreq></url>
</urlset>
EOF

# 4 · nothing that must not ship
rm -rf "$OUT/shots" "$OUT/en/shots"
rm -f "$OUT/CNAME"
if [ -d "$OUT/shots" ]; then echo "shots/ survived the copy"; exit 1; fi

echo
echo "built   $OUT"
du -sh "$OUT"
printf 'files:  %s\n' "$(find "$OUT" -type f | wc -l | tr -d ' ')"

if [[ "${1:-}" == "--tar" ]]; then
  tar -czf "$TARBALL" -C .deploy site
  echo "packed  $TARBALL"
  python -c "import os,sys; print('size:  %.2f MB' % (os.path.getsize(sys.argv[1])/1048576))" "$TARBALL"
fi
