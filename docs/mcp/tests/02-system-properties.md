# 02 — System Properties

**Goal:** Read multiple `sys_properties` values to identify the instance being targeted.
**APIs exercised:** `gs.getProperty()` ([docs](https://developer.servicenow.com/dev.do#!/reference/api/latest/server/no-namespace/GlideSystemScopedAPI))
**Risk:** read-only
**Target scope:** global

## Prompt

> Read the basic system identification properties: instance URI, release name, build tag, product name, and instance hostname.

## Script the agent should generate

```javascript
(function() {
  return {
    uri: gs.getProperty('glide.servlet.uri'),
    release: gs.getProperty('glide.buildname'),
    build_tag: gs.getProperty('glide.buildtag'),
    product: gs.getProperty('glide.product.name'),
    instance: gs.getProperty('instance_name')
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
  "uri": "https://dev326395.service-now.com/",
  "release": "Zurich",
  "build_tag": "glide-zurich-07-01-2025__patch6-01-16-2026",
  "product": "ServiceNow",
  "instance": "dev326395"
}
```

## Success criteria

- `status == "success"`
- `result.returnValue.uri` contains the instance hostname
- `result.returnValue.release` is a non-empty release name (e.g. `Zurich`, `Yokohama`)
- `result.returnValue.build_tag` starts with `glide-`
- `result.returnValue.product` is `"ServiceNow"`
- `result.returnValue.instance` matches the subdomain in `uri`
- `duration_ms < 5000`
- `error_message == ""`

## Cleanup

- None

## Notes

- These five properties are reliably populated on every modern ServiceNow instance — they're set by the platform itself, not by tenant config.
- Properties to AVOID (often null on PDIs / new instances): `glide.product.version`, `glide.installation.identifier`, `glide.cluster.node.id`, `glide.instance.name`.
- `gs.getProperty(name)` returns `null` (not `undefined`, not empty string) for unset properties. AI agents should check for `null` explicitly.
- This test is useful for confirming the MCP is talking to the intended instance before running write tests.
