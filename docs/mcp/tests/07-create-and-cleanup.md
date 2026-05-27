# 07 — Create and Cleanup

**Goal:** Verify the write path by inserting a `sys_user` test record, reading it back, and deleting it — all in one script.
**APIs exercised:** `GlideRecord` insert, get, delete ([docs](https://developer.servicenow.com/dev.do#!/reference/api/latest/server/no-namespace/GlideRecordScopedAPI))
**Risk:** writes test data (auto-cleanup)
**Target scope:** global

## Prompt

> Verify write access: create a throwaway sys_user record, fetch it back, then delete it. Report sys_ids and the cleanup result.

## Script the agent should generate

```javascript
(function() {
  var ts = new GlideDateTime().getNumericValue();

  // Insert
  var ins = new GlideRecord('sys_user');
  ins.initialize();
  ins.setValue('first_name', 'MCPTest');
  ins.setValue('last_name', 'Sandbox-' + ts);
  ins.setValue('user_name', 'mcp_test_' + ts);
  ins.setValue('email', 'mcp_test_' + ts + '@example.invalid');
  var insertedSysId = ins.insert();

  if (!insertedSysId) {
    return { error: 'insert failed' };
  }

  // Retrieve
  var fetched = new GlideRecord('sys_user');
  fetched.get(insertedSysId);
  var retrieved = {
    sys_id: fetched.getValue('sys_id'),
    user_name: fetched.getValue('user_name'),
    first_name: fetched.getValue('first_name'),
    last_name: fetched.getValue('last_name')
  };

  // Delete
  var del = new GlideRecord('sys_user');
  del.get(insertedSysId);
  var deleted = del.deleteRecord();

  return {
    insert_sys_id: insertedSysId,
    retrieved: retrieved,
    deleted: deleted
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
  "insert_sys_id": "<32-char sys_id>",
  "retrieved": {
    "sys_id": "<same 32-char sys_id>",
    "user_name": "mcp_test_<timestamp>",
    "first_name": "MCPTest",
    "last_name": "Sandbox-<timestamp>"
  },
  "deleted": true
}
```

## Success criteria

- `status == "success"`
- `result.returnValue.insert_sys_id` is a valid 32-char sys_id
- `result.returnValue.retrieved.sys_id == result.returnValue.insert_sys_id`
- `result.returnValue.retrieved.first_name == "MCPTest"`
- `result.returnValue.deleted == true`
- `duration_ms < 10000`
- `error_message == ""`

## Cleanup

- Auto-cleanup: the record is deleted within the same script execution. No manual steps required.
- If the script fails mid-way (after insert, before delete), a leftover `sys_user` record with `user_name` starting with `mcp_test_` may remain. Query `sys_user` by that prefix to find and delete it.

## Notes

- The `email` field uses the `.invalid` TLD (RFC 2606) to ensure it can never resolve to a real mailbox.
- `deleteRecord()` returns a boolean — `true` means deletion succeeded.
- The test is fully repeatable because the timestamp suffix makes each run unique.
- `GlideRecord` scoped API: https://developer.servicenow.com/dev.do#!/reference/api/latest/server/no-namespace/GlideRecordScopedAPI
