# Test run — 2026-05-26 (Zurich patch6, dev326395)

| #  | status  | duration_ms | notes |
|----|---------|-------------|-------|
| 01 | success |          13 | admin user, 68 roles, `.toArray()` works |
| 02 | success |          13 | release=Zurich, instance=dev326395 |
| 03 | success |          12 | `INC0000601` returned (state=1) |
| 04 | success |          11 | 4 state buckets: 27/20/13/7 |
| 05 | success |          13 | incident schema, sorted by element |
| 06 | success |           7 | now / +7d / -30d in UTC |
| 07 | success |         796 | insert → fetch → delete cycle (first run ~3.8s, subsequent ~800ms) |
| 08 | success |           8 | `gs.nil` matrix correct |
| 09 | error   |           8 | error captured: "intentional MCP test failure" |
| 10 | success |          25 | 100-row payload, no truncation |
| 11 | success |        3009 | ~3000ms target, 1.36M iterations |

## Issues found + fixed (test-doc bugs, no platform changes)

1. **02 — wrong property names** — `glide.product.version`, `glide.installation.identifier`, `glide.cluster.node.id` all return `null` on PDIs. Replaced with `glide.buildname`, `glide.buildtag`, `glide.product.name`, `instance_name` — all reliably populated. Added a "properties to avoid" note for future AI agents.
2. **05 — invalid GlideRecord operator** — `addQuery('element', 'ISNOTEMPTY')` silently matches nothing (the string `'ISNOTEMPTY'` is treated as a literal field value). Changed to `addNotNullQuery('element')`. Added a "common AI-agent pitfall" callout in the Notes section.

## Observations (no action)

- **MCP submit transient failure** — one run hit `RuntimeError: submit failed` mid-suite, passed on immediate retry. The Rust client has no retry layer; if this recurs more than ~1 in 50 runs, add retry-with-backoff on `McpError::Http`.
- **Insert-path latency** — Scenario 07's first run was 3.8s, subsequent runs ~800ms. Caused by ServiceNow's lazy compilation of business rules on the `sys_user` table. Acceptable.
- **Logs always empty** — Known limitation; `gs.log/info/warn` interception doesn't pierce the `GlideEvaluator` sandbox (documented in main README footnote).

## Regression test

After the two doc fixes, re-ran the full suite end-to-end via the same MCP wrapper. All 10 scenarios green; durations consistent with prior individual runs.
