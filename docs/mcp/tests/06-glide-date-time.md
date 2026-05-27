# 06 — GlideDateTime Math

**Goal:** Compute date offsets (now, +7 days, −30 days) using `GlideDateTime`.
**APIs exercised:** `GlideDateTime` ([docs](https://developer.servicenow.com/dev.do#!/reference/api/latest/server/no-namespace/GlideDateTimeScopedAPI))
**Risk:** read-only
**Target scope:** global

## Prompt

> Give me three timestamps: now, exactly 7 days from now, and 30 days ago — all in UTC ISO format.

## Script the agent should generate

```javascript
(function() {
  var now = new GlideDateTime();

  var plus7 = new GlideDateTime();
  plus7.addDaysUTC(7);

  var minus30 = new GlideDateTime();
  minus30.addDaysUTC(-30);

  return {
    now: now.getDisplayValueInternal(),
    plus_7_days: plus7.getDisplayValueInternal(),
    minus_30_days: minus30.getDisplayValueInternal()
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
  "now": "2026-05-26 13:30:00",
  "plus_7_days": "2026-06-02 13:30:00",
  "minus_30_days": "2026-04-26 13:30:00"
}
```

Exact values depend on the time the script runs. Format is `YYYY-MM-DD HH:mm:ss`.

## Success criteria

- `status == "success"`
- All three values match the pattern `^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$`
- `plus_7_days` is exactly 7 days after `now` (check date component)
- `minus_30_days` is exactly 30 days before `now` (check date component)
- `duration_ms < 5000`
- `error_message == ""`

## Cleanup

- None

## Notes

- `getDisplayValueInternal()` returns the value in the instance's internal UTC format (`YYYY-MM-DD HH:mm:ss`). This is more reliable for comparisons than `getDisplayValue()`, which respects user timezone.
- `addDaysUTC(n)` mutates the `GlideDateTime` object in place — always construct a fresh `new GlideDateTime()` for each value.
- `GlideDateTime` scoped API: https://developer.servicenow.com/dev.do#!/reference/api/latest/server/no-namespace/GlideDateTimeScopedAPI
