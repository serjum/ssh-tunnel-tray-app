#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"

# Per-user installs cannot rely on Electron's setuid sandbox helper being root-owned.
exec "${APP_ROOT}/node_modules/electron/dist/electron" --no-sandbox "${APP_ROOT}/dist/main/main.js"
