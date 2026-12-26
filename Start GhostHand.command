#!/bin/zsh
cd "${0:A:h}"
if command -v node >/dev/null 2>&1; then
  runtime="$(command -v node)"
elif [[ -x "$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node" ]]; then
  runtime="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node"
else
  echo 'Install Node.js 24, then retry.'
  exit 1
fi
if [[ ! -d node_modules || ! -f dist/index.html ]]; then
  npm ci && npm run build || exit 1
fi
echo '1) This Mac only    2) Two devices on trusted Wi-Fi'
read 'mode?Choose 1 or 2 [1]: '
if [[ "$mode" = 2 ]]; then
  exec "$runtime" --env-file-if-exists=.env lan.mjs
else
  exec "$runtime" --env-file-if-exists=.env server.mjs
fi
