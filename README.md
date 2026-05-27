# sn-tomorrow-dev-assist

An MCP (Model Context Protocol) developer assistant for ServiceNow. Lets any MCP-aware LLM client (Claude Code, Claude Desktop, Cursor, etc.) submit JavaScript to a ServiceNow instance for **asynchronous** execution and poll for results — without holding a browser session for each script.

> Think of it as a programmable, network-driven version of the classic "Background Scripts" UI, designed so an AI agent can drive ServiceNow development end-to-end.

---

## Why

ServiceNow's classic Background Scripts UI runs synchronously and holds the browser. The popular [Xplore Developer Toolkit](https://github.com/sharelogic/snd_Xplore) improved the UX but stayed synchronous. For an AI agent, neither pattern works well — the agent wants to *submit, get a handle, do other work, then poll*.

This project provides exactly that:

1. **Submit** a script → get a `sys_id` immediately.
2. **Poll** by `sys_id` until `status: success | error`.
3. **Read** the structured result (return value + execution metadata).

---

## Architecture

```
┌─────────────────┐   stdio JSON-RPC    ┌──────────────────┐
│  MCP client     │ ◄─────────────────► │  Rust MCP server │
│  (Claude Code,  │                     │  src/mcp/        │
│   Desktop, ...) │                     │  • execute_script│
│                 │                     │  • get_execution │
└─────────────────┘                     └────────┬─────────┘
                                                 │ HTTPS  + Basic auth
                                                 ▼
┌────────────────────────────────────────────────────────────────┐
│  ServiceNow instance                                           │
│                                                                │
│  Scripted REST API                                             │
│    POST /api/x_tmr_dev_assist/v1/script_runner/scripts         │
│    GET  /api/x_tmr_dev_assist/v1/script_runner/scripts/{id}    │
│             │                                                  │
│             ▼  inserts row                                     │
│  Table: x_tmr_dev_assist_script_execution                      │
│             │                                                  │
│             ▼  async business rule fires                       │
│  ScriptExecutor   (scoped script include)                      │
│             │                                                  │
│             ▼  delegates to                                    │
│  x_tmr_dev_assist_GlobalBridge   (global-scope script include) │
│             │                                                  │
│             ▼  evaluates user code                             │
│  GlideEvaluator.evaluateString  /  GlideScopedEvaluator        │
└────────────────────────────────────────────────────────────────┘
```

### Three cooperating pieces

| Component | Location | Language | Where it runs |
|---|---|---|---|
| **MCP server** | `src/mcp/` | Rust (`rmcp` 1.7) | Your machine, stdio under the MCP client |
| **Scoped Fluent app** | `src/app/` | TypeScript / JS (Fluent SDK) | ServiceNow instance, scope `x_tmr_dev_assist` |
| **Global bridge** | `src/app/global-bridge/` | Raw ES5 JS (manual deploy) | ServiceNow instance, `global` scope |

The global bridge exists because a scoped Fluent app **cannot** author artifacts in the `global` scope, but `GlideScopedEvaluator` works most cleanly when invoked from there. It's a tiny (~130 LOC), audited script include you install once per instance.

### Flow of a single tool call

1. LLM client calls `execute_script({script, scope?})` over MCP.
2. Rust server POSTs to the scripted REST endpoint with Basic auth.
3. REST handler inserts a row in the execution table, returns the `sys_id`.
4. `after insert` async business rule fires, hands the row to `ScriptExecutor`.
5. `ScriptExecutor` calls the global bridge, which evaluates the script and captures the return value.
6. Result + timing are written back onto the row.
7. LLM client polls `get_execution({sys_id})` and receives the full record.

Typical end-to-end latency for a trivial script: **10–30 ms** + your network round-trip.

---

## Get started

### Prerequisites

| Tool | Min version | Why |
|---|---|---|
| Node.js | 18+ | ServiceNow Fluent SDK CLI |
| Rust toolchain | 1.85+ (`edition = "2024"`) | Build the MCP server |
| A ServiceNow instance | Zurich+ recommended | Target for script execution. A free [PDI](https://developer.servicenow.com/dev.do#!/learn/learning-plans/zurich/new_to_servicenow/app_store_learnv2_buildmyfirstapp_zurich_personal_developer_instances) works. |
| An MCP-aware client | latest | e.g. Claude Code, Claude Desktop, Cursor |

### 1. Clone

```bash
git clone git@github.com:31-rat4/sn_tomorrow_dev_assist.git
cd sn_tomorrow_dev_assist
```

### 2. Configure credentials

```bash
cp .env.example .env
# Edit .env and set:
#   SN_INSTANCE_URL=https://<your-instance>.service-now.com
#   SN_USER=admin
#   SN_PASSWORD=<your password>
```

`.env` is gitignored — credentials never leave your machine.

### 3. Build the Rust MCP server

```bash
cd src/mcp
cargo build --release
cd ../..
```

Produces `src/mcp/target/release/sn_dev_assist_mcp`. The wrapper `src/mcp/run.sh` sources `.env` and execs this binary.

### 4. Deploy the ServiceNow scoped app

```bash
cd src/app
npm install
npx @servicenow/sdk auth add        # alias: dev (instance URL + admin creds)
npx @servicenow/sdk build
npx @servicenow/sdk install --auth dev
cd ../..
```

> **Heads-up:** `now-sdk install` sometimes prints `Could not determine app installation status` even when the upload succeeded. Confirm by browsing to **System Applications → All Applications** on the instance and looking for "tmr_dev_assist".

### 5. Install the global-scope bridge (once per instance)

The bridge is a single Script Include that must live in `global` scope. A scoped app can't deploy this for you.

1. Open Studio on the instance, switch the application scope (top right) to **Global**.
2. Navigate to **System Definition → Script Includes → New**.
3. **Name:** `x_tmr_dev_assist_GlobalBridge`
4. **Accessible from:** `All application scopes`
5. **Script:** paste the contents of [`src/app/global-bridge/x_tmr_dev_assist_GlobalBridge.js`](src/app/global-bridge/x_tmr_dev_assist_GlobalBridge.js).
6. Save.

The bridge is tiny, audited, and only ever invoked by the scoped `ScriptExecutor`.

### 6. Register the MCP server in your client

The repo ships a project-level [`.mcp.json`](.mcp.json) pointing at the wrapper. For Claude Code, opening the project is enough:

```bash
# in Claude Code, inside the project dir:
/mcp        # confirm sn_dev_assist shows "connected"
```

For other clients, copy the entry from `.mcp.json` into the client's MCP configuration. The wrapper resolves `.env` at start, so credentials don't need to be duplicated in the client config.

### 7. Smoke test

In your MCP client, prompt the agent:

> Use the `sn_dev_assist` tools to run `gs.info('hi'); 1 + 1` on the ServiceNow instance and report the result.

Expected: the agent calls `execute_script`, polls `get_execution`, returns `{ returnValue: 2, status: "success", duration_ms: ~10 }`.

### 8. (Optional) Run the full test suite

[`docs/mcp/tests/README.md`](docs/mcp/tests/README.md) contains a canonical agent-driven test prompt that runs all 12 scenarios (gs.\*, GlideRecord, GlideAggregate, GlideDateTime, sys\_dictionary introspection, write+cleanup, error path, large payload, long-running) and emits a structured JSON report. Paste it into the agent and let it work.

---

## Project structure

```
.
├── .env.example                    # SN_INSTANCE_URL + creds template
├── .mcp.json                       # MCP server registration for clients
├── src/
│   ├── app/                        # ServiceNow scoped Fluent SDK app
│   │   ├── src/
│   │   │   ├── fluent/             # Fluent DSL (tables, REST, BR, ACLs, ...)
│   │   │   └── server/             # Handler functions, script includes, BRs
│   │   ├── tests/                  # Jest unit tests (14 tests, all mocked)
│   │   └── global-bridge/          # Raw JS for manual install in global scope
│   └── mcp/                        # Rust MCP server
│       ├── src/
│       │   ├── main.rs             # stdio bootstrap, tracing, ServerInfo
│       │   ├── tools.rs            # execute_script + get_execution
│       │   ├── sn_client.rs        # reqwest HTTP client + SN envelope unwrap
│       │   ├── config.rs           # env var loading
│       │   └── error.rs            # McpError enum
│       ├── run.sh                  # wrapper: source .env, exec binary
│       └── Cargo.toml
└── docs/
    └── mcp/
        └── tests/                  # 12 end-to-end test scenarios + auto-test prompt
```

---

## Configuration reference

### Environment variables (`.env`)

| Variable | Required | Description |
|---|---|---|
| `SN_INSTANCE_URL` | yes | `https://<instance>.service-now.com` (no trailing slash needed) |
| `SN_USER` | yes | ServiceNow username with `x_tmr_dev_assist.user` (or `admin`) role |
| `SN_PASSWORD` | yes | Password for that user |
| `SN_DEV_ASSIST_MCP_LOG` | no | Override stderr log path. Default: `/tmp/sn-dev-assist-mcp.log` |
| `RUST_LOG` | no | Tracing filter. Default: `rmcp=debug,sn_dev_assist_mcp=debug` |

### Permissions model

- **REST endpoints** are gated by the `x_tmr_dev_assist.user` role + a `rest_endpoint` ACL.
- **Table operations** (read/write/create/delete on `x_tmr_dev_assist_script_execution`) are gated by record-level ACLs requiring the same role.
- **Admin always overrides** all ACLs (`adminOverrides: true`).
- The `system` user runs the async business rule, so it can evaluate any script with full system privileges. **Anyone with the `x_tmr_dev_assist.user` role can effectively run code as `system`** — only grant the role to trusted developers.

---

## Known limitations

| Limitation | Workaround / status |
|---|---|
| `gs.log` / `gs.info` / `gs.print` output from user scripts isn't captured into `result.logs` | Inner `GlideEvaluator` sandbox sees a different `gs` than the bridge mutates. Tracked. Use the script's return value to surface data. |
| `now-sdk install` sometimes reports "Could not determine app installation status" | The upload usually succeeds anyway. Verify by checking the app version on the instance. |
| Direct `sys_security_acl` insert via the Table API is blocked by ServiceNow's high-security plugin | Use `now-sdk install` (works) or upload the packed `.zip` via Studio. |
| No retry layer on the Rust HTTP client | Transient `submit failed` errors require manual retry. Acceptable for v1; add backoff if it becomes frequent. |
| Concurrent scoped executions race on the bridge's transient host script include | Acceptable for dev use; single-developer pattern. |
| Auth is HTTP Basic only | OAuth would slot in as a new module wrapping `SnClient`. Not v1. |

---

## Development

### Run the Jest suite (scoped-app handlers + ScriptExecutor)

```bash
cd src/app && npx jest
```

14 tests, all unit-level with `GlideRecord`/`gs` mocks. No instance required.

### Run the Cargo suite (Rust HTTP client + envelope unwrap)

```bash
cd src/mcp && cargo test
```

4 tests using [`mockito`](https://crates.io/crates/mockito). No instance required.

### Tail MCP server logs

```bash
tail -f /tmp/sn-dev-assist-mcp.log
```

The wrapper tees stderr (including `tracing` output) here for post-hoc debugging.

---

## Contributing

This is an open-source experiment. PRs welcome — especially:

- Fix the `gs.log` capture gap in the global bridge.
- Add OAuth 2.0 auth as an alternative to Basic.
- Wire a retry layer with backoff into `src/mcp/src/sn_client.rs`.
- Additional test scenarios in `docs/mcp/tests/` covering Workflow APIs, EmailOutbound, GlideSchedule.

See [`docs/mcp/tests/README.md`](docs/mcp/tests/README.md) for the agent-driven test protocol and report format used to validate changes.

---

## License

See [LICENSE](LICENSE).
