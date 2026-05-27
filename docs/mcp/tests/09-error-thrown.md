# 09 — Error Thrown

**Goal:** Validate that a script-level `throw` is captured and surfaced correctly in `error_message`.
**APIs exercised:** Native JS `Error`
**Risk:** read-only
**Target scope:** global

## Prompt

> Trigger an intentional error to verify the MCP captures error messages properly.

## Script the agent should generate

```javascript
(function() {
  throw new Error('intentional MCP test failure');
})();
```

## MCP calls

1. `execute_script({"script": "(function() { throw new Error('intentional MCP test failure'); })();", "scope": "global"})` → returns `{"sys_id": "<uuid>", "status": "pending"}`
2. (wait 1–5 s)
3. `get_execution({"sys_id": "<from step 1>"})` → returns the payload below

## Expected `result.returnValue`

```json
null
```

`result.returnValue` should be `null` (or absent) because the script did not return a value before throwing.

## Expected `error_message`

```
intentional MCP test failure
```

The exact format depends on how the Business Rule serializes the caught exception. It may include a stack trace prefix or `Error:` label.

## Success criteria

- `status == "error"`
- `error_message` contains the string `"intentional MCP test failure"`
- `result.returnValue == null` (or key is absent)
- `duration_ms < 5000`

## Cleanup

- None

## Notes

- This is the only scenario where `status == "error"` is the **expected** outcome. AI agents being evaluated should not treat this as a pipeline failure.
- If `status == "success"` or `error_message` is empty, the error-capture path in the Business Rule is broken and must be investigated before deploying to any other environment.
- The exact content of `error_message` (whether it includes `"Error: "` prefix or a stack trace) is implementation-dependent — use a substring match, not an exact equality check.
