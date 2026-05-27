# 01 — Current User

**Goal:** Identify the user the Business Rule runs as and their platform roles.
**APIs exercised:** `gs.getUserID()`, `gs.getUserDisplayName()`, `GlideUser` ([docs](https://developer.servicenow.com/dev.do#!/reference/api/latest/server/no-namespace/GlideUserScopedAPI)), `gs.*` ([docs](https://developer.servicenow.com/dev.do#!/reference/api/latest/server/no-namespace/GlideSystemScopedAPI))
**Risk:** read-only
**Target scope:** global

## Prompt

> Who is the user running scripts on the instance, and what roles do they have?

## Script the agent should generate

```javascript
(function() {
  var user = gs.getUser();
  return {
    sys_id: gs.getUserID(),
    name: gs.getUserDisplayName(),
    user_name: gs.getUserName(),
    roles: user.getRoles().toArray()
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
  "sys_id": "<32-char sys_id of the service account>",
  "name": "<display name of the executing user>",
  "user_name": "<username>",
  "roles": ["admin", "..."]
}
```

## Success criteria

- `status == "success"`
- `result.returnValue.sys_id` is a non-empty string (32 hex chars)
- `result.returnValue.roles` is a non-empty array
- `duration_ms < 5000`
- `error_message == ""`

## Cleanup

- None

## Notes

- **Critical:** `gs.getUser().getRoles()` returns a `java.util.HashSet`, not a native JS array. Calling `.toArray()` on it is required to produce JSON-serializable output. Without it, the JSON serializer may produce `{}` or throw.
- The executing user is typically the admin account configured in `.env`. Verify `user_name` matches `SN_USER`.
- `GlideUser` scoped API: https://developer.servicenow.com/dev.do#!/reference/api/latest/server/no-namespace/GlideUserScopedAPI
