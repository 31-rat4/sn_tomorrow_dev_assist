/**
 * GET /auth/context
 * The bearer token is validated implicitly by ServiceNow before this runs.
 * Returns the caller's identity + their stored LLM virtual key.
 */
function authContext(request, response) {
    // eslint-disable-next-line no-undef
    var user = gs.getUser();
    response.setStatus(200);
    response.setBody({
        user_sys_id: String(user.getID()),
        user_name: String(user.getName()),
        llm_virtual_key: String(user.getPreference('x_tmr_dev_assist.llm_virtual_key') || ''),
    });
}

// Jest: enable `require(...)` in unit tests.
if (typeof module !== 'undefined' && typeof module.exports !== 'undefined') {
    module.exports = authContext;
}

// ServiceNow Scripted REST runtime: `request`/`response` are bound globals on each call.
// eslint-disable-next-line no-undef
if (typeof request !== 'undefined' && typeof response !== 'undefined') {
    // eslint-disable-next-line no-undef
    authContext(request, response);
}
