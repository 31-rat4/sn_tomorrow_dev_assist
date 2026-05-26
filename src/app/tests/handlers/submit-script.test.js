const submitScript = require('../../src/server/handlers/submit-script.js');

global.gs = { getUserID: () => 'sys_user_1' };

describe('submit-script handler', () => {
    test('inserts a record and returns 201 with sys_id + pending status', () => {
        const inserted = {};
        global.GlideRecord = function (table) {
            return {
                initialize() {},
                setValue(k, v) { inserted[k] = v; },
                insert: () => 'NEW_SYS_ID',
                table,
            };
        };
        const req = { body: { data: { script: 'gs.info(1)', scope: 'global' } } };
        const res = makeRes();

        submitScript(req, res);

        expect(inserted.script).toBe('gs.info(1)');
        expect(inserted.target_scope).toBe('global');
        expect(inserted.status).toBe('pending');
        expect(inserted.requested_by).toBe('sys_user_1');
        expect(res.status).toBe(201);
        expect(res.body).toEqual({ sys_id: 'NEW_SYS_ID', status: 'pending' });
    });

    test('defaults scope to global when omitted', () => {
        const inserted = {};
        global.GlideRecord = function () {
            return {
                initialize() {},
                setValue(k, v) { inserted[k] = v; },
                insert: () => 'NEW_SYS_ID',
            };
        };
        const req = { body: { data: { script: 'gs.info(1)' } } };
        const res = makeRes();
        submitScript(req, res);
        expect(inserted.target_scope).toBe('global');
    });

    test('rejects missing script body with 400', () => {
        const req = { body: { data: {} } };
        const res = makeRes();
        submitScript(req, res);
        expect(res.status).toBe(400);
        expect(res.body.error).toMatch(/script/);
    });

    test('rejects non-string script with 400', () => {
        const req = { body: { data: { script: 123 } } };
        const res = makeRes();
        submitScript(req, res);
        expect(res.status).toBe(400);
    });

    test('survives missing body entirely', () => {
        const req = {};
        const res = makeRes();
        submitScript(req, res);
        expect(res.status).toBe(400);
    });
});

function makeRes() {
    return {
        status: null,
        body: null,
        setStatus(s) { this.status = s; },
        setBody(b) { this.body = b; },
    };
}
