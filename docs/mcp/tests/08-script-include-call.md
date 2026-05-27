# 08 — Script Include Call

**Goal:** Call a built-in platform utility (`gs.nil`) to confirm Script Include–style calls work from the execution context.
**APIs exercised:** `gs.nil()` ([docs](https://developer.servicenow.com/dev.do#!/reference/api/latest/server/no-namespace/GlideSystemScopedAPI))
**Risk:** read-only
**Target scope:** global

## Prompt

> Use the platform's nil-check utility to test whether undefined, empty string, and the number 0 are considered nil.

## Script the agent should generate

```javascript
(function() {
  return {
    is_nil_undefined: gs.nil(undefined),
    is_nil_empty_string: gs.nil(''),
    is_nil_zero: gs.nil(0),
    is_nil_null: gs.nil(null),
    is_nil_hello: gs.nil('hello')
  };
})();
```

## MCP calls

1. `execute_script({"script": "...", "scope": "global"})` → returns `{"sys_id": "<uuid>", "status": "pending"}`
2. (wait 1–5 s)
3. `get_execution({"sys_id": "<from step 1>"})` → returns the payload below

## Expected `result.returnValue`

```json
{
  "is_nil_undefined": true,
  "is_nil_empty_string": true,
  "is_nil_zero": false,
  "is_nil_null": true,
  "is_nil_hello": false
}
```

## Success criteria

- `status == "success"`
- `result.returnValue.is_nil_undefined == true`
- `result.returnValue.is_nil_empty_string == true`
- `result.returnValue.is_nil_zero == false`
- `result.returnValue.is_nil_null == true`
- `result.returnValue.is_nil_hello == false`
- `duration_ms < 5000`
- `error_message == ""`

## Cleanup

- None

## Notes

- `gs.nil()` is the universally available nil-check — it treats `undefined`, `null`, and `""` as nil, but `0` and `false` as non-nil. This behavior differs from JavaScript's falsy semantics and is worth confirming.
- An alternative to exercise a proper Script Include would be `var u = new global.JSUtil(); return u.isNil(undefined);`, but `gs.nil` is simpler and available in all scopes without cross-scope access concerns.
- `gs.*` scoped API: https://developer.servicenow.com/dev.do#!/reference/api/latest/server/no-namespace/GlideSystemScopedAPI
