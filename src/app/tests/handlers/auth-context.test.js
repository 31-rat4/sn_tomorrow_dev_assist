const authContext = require('../../src/server/handlers/auth-context.js');

function makeRes() {
    return { status: null, body: null,
        setStatus(s){ this.status = s; }, setBody(b){ this.body = b; } };
}

describe('auth-context handler', () => {
    test('returns 200 with user identity + virtual key', () => {
        global.gs = { getUser: () => ({
            getID: () => 'usr_1',
            getName: () => 'admin',
            getPreference: (k) => k === 'x_tmr_dev_assist.llm_virtual_key' ? 'sk-virtual-abc' : null,
        }) };
        const res = makeRes();
        authContext({}, res);
        expect(res.status).toBe(200);
        expect(res.body).toEqual({ user_sys_id: 'usr_1', user_name: 'admin', llm_virtual_key: 'sk-virtual-abc' });
    });

    test('returns empty string for virtual_key when preference unset', () => {
        global.gs = { getUser: () => ({
            getID: () => 'usr_2', getName: () => 'dev', getPreference: () => null,
        }) };
        const res = makeRes();
        authContext({}, res);
        expect(res.status).toBe(200);
        expect(res.body.llm_virtual_key).toBe('');
    });
});
