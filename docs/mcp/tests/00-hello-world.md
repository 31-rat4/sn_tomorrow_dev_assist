# 00 — Hello World

**Goal:** Smoke-test the full pipeline by running `1 + 1` and verifying the result reaches the caller.
**APIs exercised:** `gs.*` ([docs](https://developer.servicenow.com/dev.do#!/reference/api/latest/server/no-namespace/GlideSystemScopedAPI))
**Risk:** read-only
**Target scope:** global

## Prompt

> Use the sn_dev_assist tools to run `1 + 1` on the ServiceNow instance and report the result.

## Script the agent should generate

```javascript
(function() {
  return 1 + 1;
})();
```

## MCP calls

1. `execute_script({"script": "(function() { return 1 + 1; })();", "scope": "global"})` → returns `{"sys_id": "<uuid>", "status": "pending"}`
2. (wait 1–5 s)
3. `get_execution({"sys_id": "<from step 1>"})` → returns the payload below

## Expected `result.returnValue`

```json
2
```

## Success criteria

- `status == "success"`
- `result.returnValue == 2`
- `duration_ms < 5000`
- `error_message == ""`

## Cleanup

- None

## Notes

- This is the mandatory first test. If it fails, stop and check MCP server connectivity, `.env` credentials, and app deployment before running any other scenario.
- The IIFE wrapper is optional here since the server wraps the script internally, but it's good practice for the agent to use it.
