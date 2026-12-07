#!/usr/bin/env bash
# serve site/ on 8099 while the screenshot run happens, then stop it
set -u
PY="C:/Users/chkev/.workbuddy/binaries/python/versions/3.13.12/python.exe"
cd "D:/github projects/GSC/site" || exit 1
"$PY" -m http.server 8099 --bind 127.0.0.1 >/tmp/gsc-shot.log 2>&1 &
SERVER=$!
cd "D:/github projects/GSC" || exit 1
for i in $(seq 1 40); do
  code=$(curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:8099/)
  [ "$code" = "200" ] && break
  sleep 0.2
done
node scripts/shot-site-v3.mjs "$@"
STATUS=$?
kill "$SERVER" 2>/dev/null
wait "$SERVER" 2>/dev/null
exit $STATUS
