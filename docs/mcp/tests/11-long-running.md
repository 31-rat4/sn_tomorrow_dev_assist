# 11 — Long-Running Script

**Goal:** Confirm the async polling pattern handles a slow (~3 s) script correctly — validates that `execute_script` returns immediately and `get_execution` eventually reflects completion.
**APIs exercised:** `GlideDateTime` ([docs](https://developer.servicenow.com/dev.do#!/reference/api/latest/server/no-namespace/GlideDateTimeScopedAPI))
**Risk:** read-only
**Target scope:** global

## Prompt

> Run a script that intentionally takes about 3 seconds and report elapsed time + iteration count — confirms the async polling pattern works for slow scripts.

## Script the agent should generate

```javascript
(function() {
  var start = new GlideDateTime().getNumericValue();
  var iterations = 0;
  var target = 3000; // ms

  while ((new GlideDateTime().getNumericValue() - start) < target) {
    iterations++;
  }

  var elapsed = new GlideDateTime().getNumericValue() - start;
  return {
    elapsed_ms: elapsed,
    iterations: iterations
  };
})();
```

## MCP calls

1. `execute_script({"script": "...", "scope": "global"})` → **returns immediately** with `{"sys_id": "<uuid>", "status": "pending"}`
2. Poll `get_execution({"sys_id": "<from step 1>"})` every 2–3 s until `status != "pending"` (expect 2–4 polls)
3. Final `get_execution` call returns the payload below

## Expected `result.returnValue`

```json
{
  "elapsed_ms": 3001,
  "iterations": 450000
}
```

`iterations` will vary significantly by instance hardware. `elapsed_ms` should be approximately 3000.

## Success criteria

- `status == "success"`
- `result.returnValue.elapsed_ms` is between 2800 and 5000 (allows for scheduling overhead)
- `result.returnValue.iterations` is a positive integer (exact value is hardware-dependent)
- `duration_ms < 10000`
- `error_message == ""`

## Cleanup

- None

## Notes

- The purpose of this test is to validate the **async** nature of `execute_script`. A synchronous implementation would block the MCP caller for 3+ seconds — the async pattern must return `{sys_id, status: "pending"}` immediately.
- The spin-loop uses `GlideDateTime().getNumericValue()` (milliseconds since epoch) rather than `Date.now()`, which may or may not be available depending on the JS engine version.
- If the Business Rule has a server-side timeout shorter than 3 s, this test will surface it. Typical BR timeout on PDI instances is 30 s, so 3 s should be safe.
- `duration_ms` reported by `get_execution` includes queue wait + execution time. A value up to 10 s is acceptable to account for scheduling latency on a shared PDI.
- `GlideDateTime` scoped API: https://developer.servicenow.com/dev.do#!/reference/api/latest/server/no-namespace/GlideDateTimeScopedAPI
