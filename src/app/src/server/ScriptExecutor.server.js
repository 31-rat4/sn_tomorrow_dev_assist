/**
 * ScriptExecutor — scoped script include for x_tmr_dev_assist.
 * Runs a queued x_tmr_dev_assist_script_execution record by delegating
 * the actual evaluation to the global-scope bridge.
 *
 * Constructor takes an optional `bridge` for unit testing. In production,
 * it falls back to `new global.x_tmr_dev_assist_GlobalBridge()`.
 */
function ScriptExecutor(bridge) {
    // eslint-disable-next-line no-undef, no-unsupported-node-builtins
    this._bridge = bridge || new global.x_tmr_dev_assist_GlobalBridge();
}

ScriptExecutor.prototype.run = function (record) {
    var script = record.getValue('script') || '';
    var scope = record.getValue('target_scope') || 'global';

    var startedGdt = new GlideDateTime();
    record.setValue('status', 'running');
    record.setValue('started_at', startedGdt.getDisplayValueInternal());
    record.update();

    var startMs = startedGdt.getNumericValue();
    var outcome;
    try {
        outcome = this._bridge.evaluate(script, scope);
    } catch (e) {
        outcome = { ok: false, error: String(e), errorStack: e && e.stack ? String(e.stack) : '', logs: [] };
    }

    var finishedGdt = new GlideDateTime();
    record.setValue('finished_at', finishedGdt.getDisplayValueInternal());
    record.setValue('duration_ms', finishedGdt.getNumericValue() - startMs);

    if (outcome.ok) {
        record.setValue('status', 'success');
        record.setValue('result', JSON.stringify({
            returnValue: outcome.returnValue,
            logs: outcome.logs || [],
        }));
        record.setValue('error_message', '');
    } else {
        record.setValue('status', 'error');
        var msg = outcome.error || 'Unknown error';
        if (outcome.errorStack) msg += '\n' + outcome.errorStack;
        record.setValue('error_message', msg);
        record.setValue('result', JSON.stringify({
            returnValue: null,
            logs: outcome.logs || [],
        }));
    }
    record.update();
};

module.exports = ScriptExecutor;
