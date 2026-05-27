# 10 — Large Payload

**Goal:** Round-trip a 100-element JSON array to verify large payloads are not truncated or corrupted in transit.
**APIs exercised:** Native JS `Array`, `Math.random()`
**Risk:** read-only
**Target scope:** global

## Prompt

> Generate a payload of 100 rows (index, label, random value) and return the full array — we want to verify large JSON survives the round trip.

## Script the agent should generate

```javascript
(function() {
  var rows = [];
  for (var i = 0; i < 100; i++) {
    rows.push({
      i: i,
      label: 'Row ' + i,
      value: Math.random()
    });
  }
  return rows;
})();
```

## MCP calls

1. `execute_script({"script": "...", "scope": "global"})` → returns `{"sys_id": "<uuid>", "status": "pending"}`
2. (wait 1–5 s)
3. `get_execution({"sys_id": "<from step 1>"})` → returns the payload below

## Expected `result.returnValue`

```json
[
  { "i": 0, "label": "Row 0", "value": 0.123456 },
  { "i": 1, "label": "Row 1", "value": 0.789012 },
  "...",
  { "i": 99, "label": "Row 99", "value": 0.345678 }
]
```

`value` fields will differ each run. The array must have exactly 100 elements.

## Success criteria

- `status == "success"`
- `result.returnValue` is an array with exactly 100 elements
- `result.returnValue[0].i == 0` and `result.returnValue[99].i == 99`
- All `label` values follow the pattern `"Row N"` where N matches `i`
- All `value` fields are floating-point numbers in `[0, 1)`
- `duration_ms < 5000`
- `error_message == ""`

## Cleanup

- None

## Notes

- This test catches serialization bugs where the payload is silently truncated at a size boundary (e.g., a fixed-length `sys_journal_field` column or a REST response buffer limit).
- If the array has fewer than 100 elements, inspect the storage column used by the Business Rule to write the result — it may have a `max_length` constraint.
- `Math.random()` is available in the ServiceNow Rhino/GraalVM JS engine used by Business Rules.
