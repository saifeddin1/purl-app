#!/usr/bin/env bash
# Runs every two minutes on the server. When GitHub has published a new version it backs up the
# database, switches over, and goes back to the previous version if the new one does not answer.
set -euo pipefail
cd "${PURL_DIR:-/opt/purl}"
SOURCE=${PURL_SOURCE:-ghcr.io/saifeddin1/purl-app:live}
export PURL_TAG=${PURL_TAG:-purl} PURL_PORT=${PURL_PORT:-8080}
PROJECT=$(basename "$PWD") KEEP=5
say() { echo "$(date -u +%FT%TZ) $*" | tee -a update.log; }

exec 9>.lock; flock -n 9 || exit 0
[ "${PURL_PULL:-1}" = 0 ] || timeout 600 docker pull -q "$SOURCE" >/dev/null
new=$(docker image inspect -f '{{.Id}}' "$SOURCE")
old=$(docker image inspect -f '{{.Id}}' "$PURL_TAG:live" 2>/dev/null || true)
[ "$new" != "$old" ] || exit 0
[ "$new" != "$(cat failed 2>/dev/null || true)" ] || exit 0 # it already failed once, so wait for a newer one
version=$(docker image inspect -f '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$new")
say "New version ${version:0:7}"

docker run --rm --network none -v "${PROJECT}_purl_data:/data" "$new" node -e '
  const { DatabaseSync } = require("node:sqlite"), fs = require("fs"), dir = "/data/backups"
  if (!fs.existsSync("/data/purl.db")) process.exit(0)
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
  const to = `${dir}/purl-${new Date().toISOString().slice(0, 19).replace(/[-:]/g, "").replace("T", "-")}-update.db`
  new DatabaseSync("/data/purl.db").exec(`VACUUM INTO \u0027${to}\u0027`); fs.chmodSync(to, 0o600)
  if (new DatabaseSync(to, { readOnly: true }).prepare("PRAGMA integrity_check").get().integrity_check !== "ok") throw Error("damaged backup")
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith("-update.db")).sort().reverse().slice(+process.argv[1])) fs.rmSync(`${dir}/${f}`)
' "$KEEP" 2>>update.log || { say "Backup failed, so nothing was changed"; exit 1; }

up() { timeout 120 docker compose up -d --no-build >>update.log 2>&1; }
answers() { for _ in $(seq 45); do curl -sf -m 3 "http://127.0.0.1:$PURL_PORT$1" 2>/dev/null | grep -q "$2" && return 0; sleep 1; done; return 1; }

[ -z "$old" ] || docker tag "$old" "$PURL_TAG:previous"
docker tag "$new" "$PURL_TAG:live"
if up && answers /api/health "\"version\":\"$version\""; then
  rm -f failed; say "Live: ${version:0:7}"
else
  say "Version ${version:0:7} did not answer"; echo "$new" > failed
  docker compose logs --tail 20 >>update.log 2>&1 || true
  [ -n "$old" ] || exit 1
  docker tag "$old" "$PURL_TAG:live"
  if up && answers / 'id="root"'; then say "Went back to the previous version"; else say "The previous version does not answer either"; fi
  exit 1
fi
# Remove Purl versions that are neither live nor previous. Other images on the server are not touched.
docker images -q --no-trunc --filter label=org.opencontainers.image.source=https://github.com/saifeddin1/purl-app | sort -u | while read -r id; do
  case "$id" in "$new"|"$old") ;; *) docker rmi "$id" >/dev/null 2>&1 || true ;; esac
done
tail -n 500 update.log > update.log.new && mv update.log.new update.log
