#!/bin/zsh
cd "${0:A:h}"
set -e
if [[ -x "$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node" ]]; then
  runtime="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node"
elif command -v node >/dev/null 2>&1; then
  runtime="$(command -v node)"
else
  echo 'Install Node.js 24 first.'
  exit 1
fi
if [[ ! -d node_modules ]]; then
  npm ci
fi
if [[ ! -f forge-dist/index.html ]]; then
  "$runtime" node_modules/vite/bin/vite.js build --outDir forge-dist
fi
export WEB_ROOT=forge-dist DESK_PORT=8090 PORT=8445
exec "$runtime" --env-file-if-exists=.env lan.mjs
