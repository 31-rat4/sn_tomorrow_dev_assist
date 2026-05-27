# 03 — GlideRecord Query

**Goal:** Run a classic GlideRecord query — retrieve the 5 most recently created incidents.
**APIs exercised:** `GlideRecord` ([docs](https://developer.servicenow.com/dev.do#!/reference/api/latest/server/no-namespace/GlideRecordScopedAPI))
**Risk:** read-only
**Target scope:** global

## Prompt

> List the 5 most recently created incidents — number, short description, state, and creation date.

## Script the agent should generate

```javascript
(function() {
  var results = [];
  var gr = new GlideRecord('incident');
  gr.orderByDesc('sys_created_on');
  gr.setLimit(5);
  gr.query();
  while (gr.next()) {
    results.push({
      number: gr.getValue('number'),
      short_description: gr.getValue('short_description'),
      state: gr.getValue('state'),
      created: gr.getValue('sys_created_on')
    });
  }
  return results;
})();
```

## MCP calls

1. `execute_script({"script": "...", "scope": "global"})` → returns `{"sys_id": "<uuid>", "status": "pending"}`
2. (wait 1–5 s)
3. `get_execution({"sys_id": "<from step 1>"})` → returns the payload below

## Expected `result.returnValue`

```json
[
  {
    "number": "INC0010001",
    "short_description": "...",
    "state": "1",
    "created": "2025-01-15 10:23:00"
  }
]
```

The array has 1–5 entries (fewer if the instance has fewer than 5 incidents).

## Success criteria

- `status == "success"`
- `result.returnValue` is an array with at most 5 elements
- Each element has `number`, `short_description`, `state`, `created` keys
- `result.returnValue[0].number` starts with `"INC"`
- `duration_ms < 5000`
- `error_message == ""`

## Cleanup

- None

## Notes

- Use `gr.getValue('field')` rather than `gr.field` to get the raw database value. Accessing `gr.field` returns a GlideElement object that may not serialize well to JSON.
- `state` is returned as a numeric string (`"1"` = New, `"2"` = In Progress, etc.) — this is expected.
- `GlideRecord` scoped API: https://developer.servicenow.com/dev.do#!/reference/api/latest/server/no-namespace/GlideRecordScopedAPI
