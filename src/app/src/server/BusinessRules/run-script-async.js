/**
 * Async business rule body. Runs after insert on
 * x_tmr_dev_assist_script_execution. We re-query the row by sys_id because
 * the `current` GlideRecord may be detached in async context.
 */
(function executeRule(current, previous /*null*/) {
    var sysId = current.getUniqueValue();
    var gr = new GlideRecord('x_tmr_dev_assist_script_execution');
    if (!gr.get(sysId)) {
        gs.error('script_execution row missing: ' + sysId, 'tmr_dev_assist');
        return;
    }
    // eslint-disable-next-line no-undef
    var executor = new x_tmr_dev_assist.ScriptExecutor();
    executor.run(gr);
})(current, previous);
