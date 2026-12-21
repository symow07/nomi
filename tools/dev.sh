#!/usr/bin/env bash
# One-command local demo. Keep the caller's shell and any previous demo data intact.
set -eu
cd "$(dirname "$0")/.."
major=$(cat .nvmrc)
if [[ $(node -p 'process.versions.node.split(".")[0]') != "$major" ]]; then
  for bin in "${NVM_DIR:-$HOME/.nvm}"/versions/node/v"$major".*/bin; do
    if [[ -x "$bin/node" ]]; then
      export PATH="$bin:$PATH"
      break
    fi
  done
fi
node tools/require-node.mjs 'npm run dev'
unset DATABASE_URL MIGRATE_DATABASE_URL OWNER_ACCESS_CODE
# demo.sh resets its scratch directory. Never reuse a caller-supplied path.
scratch=$(mktemp -d /tmp/nomi-demo.XXXXXX)
export SK="$scratch/run"
export DEMO="${DEMO:-university}"
unset SERVE_ONLY
exec bash tools/demo.sh --foreground
