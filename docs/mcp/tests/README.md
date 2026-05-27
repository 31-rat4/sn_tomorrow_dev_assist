# MCP End-to-End Test Scenarios

This suite validates the `sn_dev_assist` MCP server end-to-end: from tool invocation by an AI agent or human tester, through the Rust MCP → ServiceNow Scripted REST API pipeline, to result retrieval via polling. The scenarios exercise the full async execution loop (`execute_script` → poll `get_execution`), cover read-only introspection, write/cleanup paths, error capture, and edge cases like large payloads and slow scripts.

## Prerequisites

1. **MCP server registered** — start it with `src/mcp/run.sh` and register it in your MCP client config pointing at the same path.
2. **`.env` filled** — copy `.env.example` and set `SN_INSTANCE_URL`, `SN_USER`, `SN_PASSWORD` for `https://dev326395.service-now.com`.
3. **App deployed** — the Fluent SDK app (scripted REST API + BR + roles + ACLs) must be deployed on the instance. See `src/app/`.
4. **Global-bridge installed** — the global-scope Business Rule that receives execution requests must be active.

## Running a single test

1. Open the scenario file, copy the text in the **Prompt** section verbatim.
2. Paste it to the AI agent (or run it yourself if testing manually).
3. The agent should call `execute_script`, wait a few seconds, then call `get_execution`.
4. Compare the returned payload to the **Expected `result.returnValue`** and **Success criteria** sections.

## Running the full suite

Run top-down (00 → 11). Later scenarios assume the basic pipeline works, so a failure in 00 or 01 indicates infrastructure problems that will cascade. Scenarios 07 and 09 can run in any order once 00 passes.

## Scenario index

| File | Title | APIs exercised | Risk |
|---|---|---|---|
| 00-hello-world.md | Hello World | gs.* | read-only |
| 01-current-user.md | Current User | gs.getUserID, gs.getUserDisplayName, GlideUser | read-only |
| 02-system-properties.md | System Properties | gs.getProperty, GlideSystem | read-only |
| 03-glide-record-query.md | GlideRecord Query | GlideRecord | read-only |
| 04-glide-aggregate-count.md | GlideAggregate Count | GlideAggregate | read-only |
| 05-table-schema-introspection.md | Table Schema Introspection | GlideRecord (sys_dictionary) | read-only |
| 06-glide-date-time.md | GlideDateTime Math | GlideDateTime | read-only |
| 07-create-and-cleanup.md | Create and Cleanup | GlideRecord (insert/get/delete) | writes test data (auto-cleanup) |
| 08-script-include-call.md | Script Include Call | gs.nil | read-only |
| 09-error-thrown.md | Error Thrown | — | read-only |
| 10-large-payload.md | Large Payload | Math.random, Array | read-only |
| 11-long-running.md | Long-Running Script | GlideDateTime | read-only |

## Known gap: `gs.log` / `gs.info` capture

The `result.logs` array will be **empty** even when the script calls `gs.info(...)` or `gs.log(...)`. This is a known limitation: the Business Rule execution context does not capture server-side log output into the response payload. Do not treat an empty `logs` array as a test failure — evaluate `result.returnValue` and `status` instead.

---

## Auto-test prompt (paste into any agent)

The block below is the canonical agent-driven test prompt. It is model-agnostic, time-agnostic, and client-agnostic — works for any LLM with MCP tool access to a server named `sn_dev_assist` (any tool-name prefix convention: `mcp__sn_dev_assist__execute_script`, `sn_dev_assist.execute_script`, etc.). Paste it verbatim, then read the report the agent emits.

The report shape it produces is designed to be machine-consumable by a second "verifier/repair" agent — see *"Repair-agent contract"* below the prompt.

```text
You are an MCP end-to-end test runner. Your job is to validate the
`sn_dev_assist` MCP server by executing every scenario in
`docs/mcp/tests/0*.md` and `docs/mcp/tests/1*.md` (twelve files: 00 through 11),
then emit a structured report.

# Tools you must use

This repository exposes an MCP server called `sn_dev_assist`. Find its two
tools (their fully-qualified names depend on your client):

  - `execute_script(script: string, scope?: string)` — submits a JS script
    to ServiceNow for async execution. Returns `{ sys_id, status:"pending" }`.
  - `get_execution(sys_id: string)` — fetches the execution record. Returns
    `{ sys_id, status, target_scope, result: { returnValue, logs }, error_message,
      started_at, finished_at, duration_ms }`.

If you cannot find these tools, STOP and emit a single-line report:
`BLOCKED: sn_dev_assist tools not available; reload your MCP config and retry.`

# Execution model — strictly synchronous, one-at-a-time

Run the scenarios **serially**, one at a time, and **lazily** — only read
the next scenario file after the previous one has reached a verdict (PASS /
FAIL / ERROR). This keeps the working-context window small and prevents you
from accidentally absorbing the reference answer of a later scenario into
your reasoning while you're still composing scripts for an earlier one.

Concretely:

- **Do not** read all 12 scenario files up front to "plan".
- **Do not** call `execute_script` for scenario N+1 while scenario N is
  still polling `get_execution`. One outstanding async execution at a time,
  globally.
- **Do not** batch the per-scenario detail blocks at the end — emit each
  block to your scratch space as soon as the scenario closes, then move on.

The loop body is therefore:

    for N in 00..11:
        read docs/mcp/tests/NN-*.md
        compose your script from the Prompt section
        execute_script(...)       # one in flight
        poll get_execution(...)   # until success/error or 20s timeout
        record verdict + detail block
        (now and only now) advance to N+1

Aggregate everything into the final report at the end (after scenario 11).

# Per-scenario protocol

For each scenario file (in order 00 → 11):

1. Read the file.
2. From the file, read **only** the `## Prompt` section. Do NOT read the
   `## Script the agent should generate` section before you write your own
   script — that section is the reference answer, not your input. Treating
   it as input invalidates the test.
3. Compose a JavaScript snippet that satisfies the prompt. Keep it small,
   self-contained, ES5-friendly (ServiceNow's Rhino engine: no arrow
   functions, no `let`/`const`, no template literals).
4. Call `execute_script` with your script and `scope: "global"` (unless the
   scenario file's `**Target scope:**` line says otherwise).
5. Poll `get_execution` with the returned `sys_id` every 1 second, up to
   20 seconds, until `status` is `"success"` or `"error"`.
6. Compare the returned payload to the file's `## Expected ...` and
   `## Success criteria` sections.
7. Record the result (see report format below). Do NOT abort on failure —
   continue to the next scenario so the report covers all 12.

# Report format (emit this verbatim at the end)

````markdown
# MCP Test Run Report

## Run metadata
- timestamp_utc: <ISO 8601, e.g. 2026-05-26T16:00:00Z>
- agent_model: <your model identifier, e.g. "claude-opus-4-7">
- mcp_server: sn_dev_assist
- instance: <value of SN_INSTANCE_URL, or "(unknown)" if not visible>
- scenarios_run: 12
- pass: <N>
- fail: <N>
- error: <N>

## Summary table

| #  | scenario                       | verdict | sn_status | duration_ms | matches_expected | notes                                    |
|----|--------------------------------|---------|-----------|-------------|------------------|------------------------------------------|
| 00 | hello-world                    | PASS    | success   | 9           | yes              |                                          |
| 01 | current-user                   | PASS    | success   | 13          | yes              |                                          |
| .. | ...                            | ...     | ...       | ...         | ...              |                                          |
| 09 | error-thrown                   | PASS    | error     | 8           | yes              | status=error is the expected outcome     |

Verdict values: `PASS` | `FAIL` | `ERROR` | `SKIP`
- PASS  = sn_status matches expected AND returnValue shape matches AND criteria all hold.
- FAIL  = the MCP returned a well-formed response that does not match expected.
- ERROR = the tool call itself failed (timeout, network, malformed response).
- SKIP  = you chose not to run this scenario (must include reason in notes).

## Per-scenario detail

For every scenario, emit a block in this exact shape:

### NN — <title>

- prompt: |
    <the verbatim Prompt section from the doc>
- agent_script: |
    <the JS you actually sent>
- mcp_calls:
    - tool: execute_script
      args: { "script": "<your script, escape as needed>", "scope": "global" }
      returned: { "sys_id": "<...>", "status": "pending" }
    - tool: get_execution
      args: { "sys_id": "<...>" }
      returned: { "status": "success", "result": {...}, "duration_ms": 9, ... }
- expected_summary: <one-line restatement of what success looks like>
- actual_summary:   <one-line restatement of what came back>
- verdict: PASS | FAIL | ERROR
- failure_reason: <if FAIL/ERROR, ≤200 chars explaining the divergence>
- suggested_action: <one of: "no action" | "fix test doc: ..." | "fix MCP server: ..." | "fix SN app: ..." | "investigate: ...">

## JSON appendix (machine-readable)

Emit this final fenced block exactly so a downstream agent can parse it:

```json
{
  "schema": "sn_dev_assist.mcp_test_run/v1",
  "timestamp_utc": "...",
  "agent_model": "...",
  "instance": "...",
  "totals": { "pass": N, "fail": N, "error": N, "skip": N },
  "scenarios": [
    {
      "id": "00",
      "title": "hello-world",
      "verdict": "PASS",
      "sn_status": "success",
      "duration_ms": 9,
      "matches_expected": true,
      "failure_reason": null,
      "suggested_action": "no action",
      "sys_id": "..."
    }
  ]
}
```
````

# Conventions

- Treat scenario 09 (`error-thrown`) specially: `sn_status: "error"` is the
  expected outcome. Mark PASS when the error_message contains the expected
  substring.
- `result.logs` is always `[]` due to a known sandbox limitation — do not
  fail a scenario solely because logs are empty.
- If your script throws a JS syntax error before reaching ServiceNow, that
  is your bug, not the MCP's. Fix the script and retry once before
  recording ERROR.
- If `execute_script` returns but `get_execution` keeps returning
  `status: "pending"` past the 20s poll window, record ERROR with
  `failure_reason: "polling timeout (20s)"` and `suggested_action:
  "investigate: SN async business rule may be stuck or disabled"`.
- Do NOT modify any file in this repo. Read-only operation.

# After the report

End your turn after emitting the report. The next agent that consumes it
will decide whether to act on `suggested_action` items.
```

### Repair-agent contract

A downstream "verifier/repair" agent can be invoked with this run report as input. The repair agent's behavior is defined by `suggested_action` strings:

| `suggested_action` prefix      | Repair agent should…                                                |
|--------------------------------|---------------------------------------------------------------------|
| `no action`                    | skip                                                                 |
| `fix test doc:`                | edit the relevant `docs/mcp/tests/NN-*.md` per the description       |
| `fix MCP server:`              | edit `src/mcp/src/*.rs`, rebuild, ask the user to reload the MCP    |
| `fix SN app:`                  | edit `src/app/src/**/*` (Fluent or handlers), build, redeploy        |
| `investigate:`                 | open a probing script via `execute_script` to gather more diagnostics |

The JSON appendix at the end of the report is the authoritative input — the markdown body is for humans. A repair agent should parse the JSON, filter for non-PASS verdicts, and process them in scenario-id order.
