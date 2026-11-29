#!/usr/bin/env bash
# SunuVet sur VPS — domaine sunuvet.com (remplace Infomaniak).
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

DEPLOY_HOST="${DEPLOY_HOST:-180.149.198.229}"
DEPLOY_USER="${DEPLOY_USER:-ousmane}"
DEPLOY_BASE="${DEPLOY_BASE:-/var/www/projects/sunuvet-pro}"
DEPLOY_STATIC="${DEPLOY_STATIC:-${DEPLOY_BASE}/static}"
# Préprod historique : BASE_HREF=/pro/ BUILD_CONFIG=vps-pro
BASE_HREF="${BASE_HREF:-/}"
BUILD_CONFIG="${BUILD_CONFIG:-production}"
SSH_KEY="${SSH_KEY:-$HOME/.ssh/gitlab_ci_deploy}"
PUBLIC_URL="https://www.sunuvet.com"

DIST_DIR="$ROOT_DIR/dist/frontend2/browser"
REMOTE_UPLOAD="${DEPLOY_USER}@${DEPLOY_HOST}:${DEPLOY_BASE}/static-upload/"

echo "→ Build ${BUILD_CONFIG} (base-href=${BASE_HREF})"
npm run build -- --configuration "${BUILD_CONFIG}" --base-href "${BASE_HREF}"

echo "→ Sync vers ${REMOTE_UPLOAD}"
ssh -i "${SSH_KEY}" -o StrictHostKeyChecking=accept-new -o BatchMode=yes \
  "${DEPLOY_USER}@${DEPLOY_HOST}" "mkdir -p '${DEPLOY_BASE}/static-upload'"

rsync -avz --delete \
  -e "ssh -i ${SSH_KEY} -o StrictHostKeyChecking=accept-new" \
  "${DIST_DIR}/" \
  "${REMOTE_UPLOAD}"

echo "→ Publication dans ${DEPLOY_STATIC} (volume nginx, droits root via Docker)"
ssh -i "${SSH_KEY}" -o StrictHostKeyChecking=accept-new -o BatchMode=yes \
  "${DEPLOY_USER}@${DEPLOY_HOST}" \
  "cd '${DEPLOY_BASE}' && docker run --rm -v \"\$(pwd)/static:/target\" -v \"\$(pwd)/static-upload:/source:ro\" alpine:3.20 sh -c 'rm -rf /target/* /target/.[!.]* 2>/dev/null || true; cp -a /source/. /target/'"

echo "→ Fichiers stack SunuVet (docker-compose, nginx)"
scp -i "${SSH_KEY}" -o StrictHostKeyChecking=accept-new \
  "${ROOT_DIR}/deploy/vps-pro/docker-compose.yml" \
  "${ROOT_DIR}/deploy/vps-pro/nginx.conf" \
  "${ROOT_DIR}/deploy/vps-pro/setup-sunuvet-once.sh" \
  "${ROOT_DIR}/deploy/vps-pro/sync-caddy-sunuvet.sh" \
  "${DEPLOY_USER}@${DEPLOY_HOST}:${DEPLOY_BASE}/"

ssh -i "${SSH_KEY}" -o StrictHostKeyChecking=accept-new -o BatchMode=yes \
  "${DEPLOY_USER}@${DEPLOY_HOST}" \
  "chmod +x '${DEPLOY_BASE}/setup-sunuvet-once.sh' '${DEPLOY_BASE}/sync-caddy-sunuvet.sh' && cd '${DEPLOY_BASE}' && docker compose up -d && docker exec sunuvet_front_pro nginx -s reload && (bash '${DEPLOY_BASE}/sync-caddy-sunuvet.sh' || true)"

echo ""
echo "✓ SunuVet déployé"
echo "  URL : ${PUBLIC_URL}"
echo "  API : https://api.sunuvet.com (inchangée, reste sur Infomaniak)"
