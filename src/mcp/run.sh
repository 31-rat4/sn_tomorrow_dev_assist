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

# Tee stderr to a log file so we can debug MCP-client handshake issues without
# losing the original stderr stream (which the client may also be reading).
# Override the log path with SN_DEV_ASSIST_MCP_LOG if needed.
LOGFILE="${SN_DEV_ASSIST_MCP_LOG:-/tmp/sn-dev-assist-mcp.log}"
echo "---- $(date -Iseconds) startup pid=$$ cwd=$(pwd) ----" >> "$LOGFILE"

# RUST_LOG defaults to verbose if unset, so we capture rmcp's per-message tracing
: "${RUST_LOG:=rmcp=debug,sn_dev_assist_mcp=debug}"
export RUST_LOG

exec "$BIN" 2> >(tee -a "$LOGFILE" >&2)
