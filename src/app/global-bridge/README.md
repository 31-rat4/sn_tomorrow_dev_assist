# Global-Scope Bridge

These scripts must be installed manually to the **global** scope of the target instance.
A scoped Fluent app cannot author global-scope artifacts.

The bridge `x_tmr_dev_assist_GlobalBridge` (added in Task 3) wraps
`GlideEvaluator` / `GlideScopedEvaluator` so the scoped `ScriptExecutor`
can evaluate user-submitted scripts in any installed scope.

## Install

1. Switch your instance to **Global** application scope.
2. Navigate to **System Definition → Script Includes → New**.
3. Set **Name** = `x_tmr_dev_assist_GlobalBridge`.
4. The **API Name** will auto-populate as `global.x_tmr_dev_assist_GlobalBridge` (ServiceNow prepends the scope). Leave it.
5. Set **Accessible from** = `All application scopes`.
6. Paste the contents of `x_tmr_dev_assist_GlobalBridge.js` (added in Task 3) into the **Script** field.
7. Save.

## Why isn't this in the Fluent app?

The "Fluent app" is the scoped application (`x_tmr_dev_assist`) under `src/app/` — written with the ServiceNow Fluent SDK and deployable via `now-sdk install`.
Scoped applications cannot author global-scope artifacts. This bridge must live
in `global` so that `GlideScopedEvaluator` can target any installed scope
without scope-isolation errors. It also intercepts `gs.log`/`info`/`warn`/`error`/`print`
during evaluation so the captured logs flow back to the caller.
