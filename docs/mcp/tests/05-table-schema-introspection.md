# 05 — Table Schema Introspection

**Goal:** Enumerate the columns of the `incident` table — a critical prerequisite for AI-driven data workflows.
**APIs exercised:** `GlideRecord` on `sys_dictionary` ([docs](https://developer.servicenow.com/dev.do#!/reference/api/latest/server/no-namespace/GlideRecordScopedAPI))
**Risk:** read-only
**Target scope:** global

## Prompt

> Give me the column schema of the incident table — for each field: name, label, type, max length, and reference table if any.

## Script the agent should generate

```javascript
(function() {
  var fields = [];
  var gr = new GlideRecord('sys_dictionary');
  gr.addQuery('name', 'incident');
  gr.addQuery('active', true);
  gr.addNotNullQuery('element');
  gr.orderBy('element');
  gr.query();
  while (gr.next()) {
    fields.push({
      element: gr.getValue('element'),
      column_label: gr.getValue('column_label'),
      internal_type: gr.getValue('internal_type'),
      max_length: gr.getValue('max_length'),
      reference: gr.getValue('reference')
    });
  }
  return fields;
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
    "element": "active",
    "column_label": "Active",
    "internal_type": "boolean",
    "max_length": "40",
    "reference": null
  },
  {
    "element": "assigned_to",
    "column_label": "Assigned to",
    "internal_type": "reference",
    "max_length": "32",
    "reference": "sys_user"
  }
]
```

Array will have ~100+ entries for a standard incident table.

## Success criteria

- `status == "success"`
- `result.returnValue` is an array with at least 50 elements (standard incident schema)
- Each element has `element`, `column_label`, `internal_type` as non-empty strings
- Reference fields have a non-null `reference` value
- `duration_ms < 5000`
- `error_message == ""`

## Cleanup

- None

## Notes

- This query targets `sys_dictionary` directly. The result is sorted by `element` for deterministic output.
- **Common AI-agent pitfall:** GlideRecord does NOT accept `addQuery('field', 'ISNOTEMPTY')` as a string operator — that silently matches nothing. Use `addNotNullQuery('field')` instead (or an encoded query: `gr.addEncodedQuery('elementISNOTEMPTY')`).
- `reference` will be `null` for non-reference field types — this is expected and the agent should handle it gracefully.
- This scenario is foundational for AI agents that need to discover fields before writing queries — if this fails, field-targeting agents will hallucinate column names.
- `GlideRecord` scoped API: https://developer.servicenow.com/dev.do#!/reference/api/latest/server/no-namespace/GlideRecordScopedAPI
