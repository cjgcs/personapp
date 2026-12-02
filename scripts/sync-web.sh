#!/usr/bin/env bash
# Sync static web assets from cjgcs/aether-hub into app/src/main/assets/web/
# Usage:
#   ./scripts/sync-web.sh                          # clones latest main from GitHub
#   ./scripts/sync-web.sh /path/to/local/aether-hub # copies from a local directory
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
TARGET_DIR="${REPO_ROOT}/app/src/main/assets/web"
SOURCE_REPO="${AETHER_SOURCE_REPO:-https://github.com/cjgcs/aether-hub.git}"
SOURCE_BRANCH="${AETHER_SOURCE_BRANCH:-main}"

TMP_DIR=""
cleanup() {
  if [[ -n "${TMP_DIR}" && -d "${TMP_DIR}" ]]; then
    rm -rf "${TMP_DIR}"
  fi
}
trap cleanup EXIT

if [[ $# -ge 1 && -d "$1" ]]; then
  SRC_DIR="$1"
  echo "==> Syncing web assets from local directory: ${SRC_DIR}"
else
  TMP_DIR="$(mktemp -d)"
  echo "==> Cloning ${SOURCE_REPO} (${SOURCE_BRANCH})..."
  git clone --depth=1 --branch "${SOURCE_BRANCH}" "${SOURCE_REPO}" "${TMP_DIR}/aether-hub"
  SRC_DIR="${TMP_DIR}/aether-hub"
fi

if [[ ! -f "${SRC_DIR}/index.html" ]]; then
  echo "Error: ${SRC_DIR}/index.html not found." >&2
  exit 1
fi

rm -rf "${TARGET_DIR}"
mkdir -p "${TARGET_DIR}"

cp "${SRC_DIR}/index.html" "${TARGET_DIR}/"
[[ -f "${SRC_DIR}/manifest.json" ]] && cp "${SRC_DIR}/manifest.json" "${TARGET_DIR}/"
[[ -d "${SRC_DIR}/css" ]] && cp -R "${SRC_DIR}/css" "${TARGET_DIR}/"
[[ -d "${SRC_DIR}/js" ]] && cp -R "${SRC_DIR}/js" "${TARGET_DIR}/"
[[ -d "${SRC_DIR}/assets" ]] && cp -R "${SRC_DIR}/assets" "${TARGET_DIR}/"

COMMIT_HASH="$(git -C "${SRC_DIR}" rev-parse --short HEAD 2>/dev/null || echo 'local')"
echo "Synced from ${SOURCE_REPO}@${COMMIT_HASH} on $(date -u '+%Y-%m-%dT%H:%M:%SZ')" > "${TARGET_DIR}/.sync-info"

echo "==> Web assets synced successfully into ${TARGET_DIR} (commit: ${COMMIT_HASH})"
