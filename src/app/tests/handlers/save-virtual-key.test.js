const saveVirtualKey = require('../../src/server/handlers/save-virtual-key.js');

function makeRes() {
    return { status: null, body: null,
        setStatus(s){ this.status = s; }, setBody(b){ this.body = b; } };
}

describe('save-virtual-key handler', () => {
    test('saves preference and returns 204', () => {
        let saved = {};
        global.gs = { getUser: () => ({ savePreference: (k, v) => { saved[k] = v; } }) };
        const req = { body: { data: { virtual_key: 'sk-virtual-xyz' } } };
        const res = makeRes();
        saveVirtualKey(req, res);
        expect(saved['x_tmr_dev_assist.llm_virtual_key']).toBe('sk-virtual-xyz');
        expect(res.status).toBe(204);
    });

    test('rejects missing virtual_key with 400', () => {
        global.gs = { getUser: () => ({ savePreference: () => {} }) };
        const req = { body: { data: {} } };
        const res = makeRes();
        saveVirtualKey(req, res);
        expect(res.status).toBe(400);
    });
});
