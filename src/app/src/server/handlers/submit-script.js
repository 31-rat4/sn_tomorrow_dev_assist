/**
 * POST /scripts
 * Body: { "script": "...", "scope"?: "global" }
 * Response 201: { "sys_id": "...", "status": "pending" }
 * Response 400: { "error": "script (string) is required" }
 *
 * The new row's status starts as 'pending'; the async business rule
 * (Task 5) picks it up and runs it.
 */
function submitScript(request, response) {
    var body = (request && request.body && request.body.data) || {};
    var script = body.script;
    if (!script || typeof script !== 'string') {
        response.setStatus(400);
        response.setBody({ error: 'script (string) is required' });
        return;
    }
    var scope = (typeof body.scope === 'string' && body.scope) || 'global';

    // eslint-disable-next-line no-undef
    var gr = new GlideRecord('x_tmr_dev_assist_script_execution');
    gr.initialize();
    gr.setValue('script', script);
    gr.setValue('target_scope', scope);
    gr.setValue('status', 'pending');
    gr.setValue('requested_by', gs.getUserID());
    var sysId = gr.insert();

    response.setStatus(201);
    response.setBody({ sys_id: String(sysId), status: 'pending' });
}

// Jest: enable `require(...)` in unit tests.
if (typeof module !== 'undefined' && typeof module.exports !== 'undefined') {
    module.exports = submitScript;
}

// ServiceNow Scripted REST runtime: `request`/`response` are bound globals on each call.
// eslint-disable-next-line no-undef
if (typeof request !== 'undefined' && typeof response !== 'undefined') {
    // eslint-disable-next-line no-undef
    submitScript(request, response);
}
