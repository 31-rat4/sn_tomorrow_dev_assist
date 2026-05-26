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
4. Set **API Name** = `global.x_tmr_dev_assist_GlobalBridge`.
5. Set **Accessible from** = `All application scopes`.
6. Paste the contents of `x_tmr_dev_assist_GlobalBridge.js` into the **Script** field.
7. Save.
