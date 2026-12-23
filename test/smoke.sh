#!/bin/sh
# Run from the repository root with Node and curl available.
set -eu
dir=$(mktemp -d)
PORT=0 DATA_DIR="$dir" ALLOW_REGISTRATION=true node server/index.js > "$dir/start.log" &
pid=$!
cleanup() {
  kill "$pid" 2>/dev/null || true
  wait "$pid" 2>/dev/null || true
  node -e 'require("node:fs").rmSync(process.argv[1],{recursive:true,force:true})' "$dir"
}
trap cleanup EXIT
for i in 1 2 3 4 5; do
  if grep -q 'Floe listening' "$dir/start.log"; then break; fi
  kill -0 "$pid"
  sleep 1
done
port=$(awk '/Floe listening/{print $4}' "$dir/start.log")
test -n "$port"
base="http://127.0.0.1:$port"
curl -fsS "$base/api/health" | grep '"ok":true'
token=$(curl -fsS "$base/api/auth/register" -H 'Content-Type: application/json' \
  -d '{"username":"test","password":"temporary123"}' | node -pe 'JSON.parse(require("node:fs").readFileSync(0)).token')
auth="Authorization: Bearer $token"
curl -fsS "$base/api/sync/push" -H "$auth" -H 'Content-Type: application/json' \
  -d '{"changes":[{"id":"n","deviceId":"dev","title":"Curl check","body":"hello","kind":"note","updatedAt":123}]}' | grep '"conflicts":\[\]'
curl -fsS "$base/api/sync/pull?since=0" -H "$auth" | grep 'Curl check'
curl -fsS "$base/" | grep app.js
