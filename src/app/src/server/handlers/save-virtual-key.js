/**
 * POST /settings/virtual_key
 * Body: { "virtual_key": "<string>" }
 * Saves to the caller's sys_user_preference, returns 204.
 */
function saveVirtualKey(request, response) {
    var body = (request && request.body && request.body.data) || {};
    var key = body.virtual_key;
    if (!key || typeof key !== 'string') {
        response.setStatus(400);
        response.setBody({ error: 'virtual_key (string) is required' });
        return;
    }
    // eslint-disable-next-line no-undef
    gs.getUser().savePreference('x_tmr_dev_assist.llm_virtual_key', key);
    response.setStatus(204);
}

// Jest: enable `require(...)` in unit tests.
if (typeof module !== 'undefined' && typeof module.exports !== 'undefined') {
    module.exports = saveVirtualKey;
}

// ServiceNow Scripted REST runtime: `request`/`response` are bound globals on each call.
// eslint-disable-next-line no-undef
if (typeof request !== 'undefined' && typeof response !== 'undefined') {
    // eslint-disable-next-line no-undef
    saveVirtualKey(request, response);
}
