/**
 * GET /scripts/{sys_id}
 * Response 200: {
 *   sys_id, status, target_scope, result (object|string|null),
 *   error_message, started_at, finished_at, duration_ms (number)
 * }
 * Response 400: { error } — when sys_id path param missing
 * Response 404: { error, sys_id } — when row not found
 */
function getExecution(request, response) {
    var sysId = request && request.pathParams && request.pathParams.sys_id;
    if (!sysId) {
        response.setStatus(400);
        response.setBody({ error: 'sys_id path param required' });
        return;
    }

    // eslint-disable-next-line no-undef
    var gr = new GlideRecord('x_tmr_dev_assist_script_execution');
    if (!gr.get(sysId)) {
        response.setStatus(404);
        response.setBody({ error: 'execution not found', sys_id: sysId });
        return;
    }

    var resultRaw = gr.getValue('result');
    var resultParsed = null;
    if (resultRaw) {
        try { resultParsed = JSON.parse(resultRaw); }
        catch (e) { resultParsed = resultRaw; }
    }

    response.setStatus(200);
    response.setBody({
        sys_id: String(gr.getUniqueValue()),
        status: String(gr.getValue('status') || ''),
        target_scope: String(gr.getValue('target_scope') || ''),
        result: resultParsed,
        error_message: String(gr.getValue('error_message') || ''),
        started_at: String(gr.getValue('started_at') || ''),
        finished_at: String(gr.getValue('finished_at') || ''),
        duration_ms: Number(gr.getValue('duration_ms') || 0),
    });
}

// Jest: enable `require(...)` in unit tests.
if (typeof module !== 'undefined' && typeof module.exports !== 'undefined') {
    module.exports = getExecution;
}

// ServiceNow Scripted REST runtime: `request`/`response` are bound globals on each call.
// eslint-disable-next-line no-undef
if (typeof request !== 'undefined' && typeof response !== 'undefined') {
    // eslint-disable-next-line no-undef
    getExecution(request, response);
}
