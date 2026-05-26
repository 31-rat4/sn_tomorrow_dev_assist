#!/usr/bin/env bash
# Wrapper that sources the project's .env then execs the MCP binary.
# Pointed-at by MCP client configs so secrets stay in .env (gitignored).
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
REPO_ROOT="$(cd "$HERE/../.." && pwd -P)"

if [[ -f "$REPO_ROOT/.env" ]]; then
    set -a
    # shellcheck disable=SC1091
    source "$REPO_ROOT/.env"
    set +a
fi

BIN="$HERE/target/release/sn_dev_assist_mcp"
if [[ ! -x "$BIN" ]]; then
    echo "error: $BIN not built — run 'cargo build --release' in $HERE" >&2
    exit 1
fi
exec "$BIN"
