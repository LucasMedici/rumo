#!/usr/bin/env bash
# Checks the code and drives a disposable copy of the app. See ../SKILL.md.
#   verify.sh          everything
#   verify.sh checks   lint, types, tests and builds
#   verify.sh flow     only the user's flow
set -uo pipefail
cd "$(dirname "$0")/../../../.."
mode=${1:-all}
cache=$HOME/.cache/rumo-verify
mkdir -p "$cache/deps" "$cache/last-run"

# Node 24 (.nvmrc) even where the shell's default is another one.
if [ "$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null)" != "$(cat .nvmrc)" ]; then
  node_bin=$(ls -d "$HOME"/.nvm/versions/node/v"$(cat .nvmrc)".*/bin 2>/dev/null | sort -V | tail -1)
  [ -n "$node_bin" ] || { echo "Node $(cat .nvmrc) não encontrado: rode 'nvm install'"; exit 2; }
  PATH=$node_bin:$PATH
fi
PATH=$PATH:$HOME/.local/bin
export PATH NEXT_TELEMETRY_DISABLED=1

failures=0
check() { # name, command...
  local name=$1 start=$SECONDS
  shift
  if "$@" >"$cache/last-run/$name.log" 2>&1; then
    echo "ok      $name ($((SECONDS - start))s)"
  else
    echo "FALHOU  $name: veja $cache/last-run/$name.log"
    return 1
  fi
}
join() { for pid in "$@"; do wait "$pid" || failures=$((failures + 1)); done; }

if [ "$mode" != flow ]; then
  check lint pnpm lint & a=$!
  check tipos pnpm typecheck & b=$!
  check testes pnpm test & c=$!
  join $a $b $c
  check build-api pnpm --filter @rumo/api build & a=$!
  check build-web pnpm --filter @rumo/web build & b=$!
  join $a $b
  echo
fi

if [ "$mode" != checks ]; then
  # Test tools live outside the repository (versions pinned here).
  if ! grep -q '"playwright-core": *"1.66.1"' "$cache/deps/package.json" 2>/dev/null ||
    [ ! -d "$cache/deps/node_modules/embedded-postgres" ]; then
    (cd "$cache/deps" && echo '{"private":true}' >package.json &&
      npm install --no-audit --no-fund --save-exact --ignore-scripts \
        embedded-postgres@17.12.0-beta.19 playwright-core@1.66.1) >"$cache/last-run/deps.log" 2>&1 ||
      { echo "FALHOU  instalar as ferramentas: veja $cache/last-run/deps.log"; exit 2; }
  fi
  (cd "$cache/deps/node_modules/@embedded-postgres/"* && node scripts/hydrate-symlinks.js) >/dev/null 2>&1
  (cd "$cache/deps" && node node_modules/playwright-core/cli.js install chromium-headless-shell) \
    >"$cache/last-run/browser.log" 2>&1 ||
    { echo "FALHOU  instalar o navegador: veja $cache/last-run/browser.log"; exit 2; }
  node .claude/skills/verify/scripts/run.mjs || failures=$((failures + 1))
fi

[ "$failures" -eq 0 ]
