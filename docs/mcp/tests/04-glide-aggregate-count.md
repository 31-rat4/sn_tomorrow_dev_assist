# 04 — GlideAggregate Count

**Goal:** Use GlideAggregate to count incidents grouped by state.
**APIs exercised:** `GlideAggregate` ([docs](https://developer.servicenow.com/dev.do#!/reference/api/latest/server/no-namespace/GlideAggregateScopedAPI))
**Risk:** read-only
**Target scope:** global

## Prompt

> Count incidents by state and return the breakdown.

## Script the agent should generate

```javascript
(function() {
  var results = [];
  var ga = new GlideAggregate('incident');
  ga.addAggregate('COUNT');
  ga.groupBy('state');
  ga.orderByAggregate('COUNT');
  ga.query();
  while (ga.next()) {
    results.push({
      state: ga.getValue('state'),
      count: parseInt(ga.getAggregate('COUNT'), 10)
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
  { "state": "1", "count": 42 },
  { "state": "2", "count": 17 },
  { "state": "6", "count": 5 }
]
```

Exact values vary by instance data. At least one entry is expected on a seeded dev instance.

## Success criteria

- `status == "success"`
- `result.returnValue` is a non-empty array
- Each element has `state` (string) and `count` (integer) keys
- All `count` values are positive integers
- `duration_ms < 5000`
- `error_message == ""`

## Cleanup

- None

## Notes

- `getAggregate('COUNT')` returns a string — `parseInt` prevents the agent from returning stringified numbers.
- `GlideAggregate` scoped API: https://developer.servicenow.com/dev.do#!/reference/api/latest/server/no-namespace/GlideAggregateScopedAPI
- State labels: 1=New, 2=In Progress, 3=On Hold, 6=Resolved, 7=Closed, 8=Canceled.
