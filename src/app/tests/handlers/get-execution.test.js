const getExecution = require('../../src/server/handlers/get-execution.js');

describe('get-execution handler', () => {
    test('returns 200 with serialized record (result parsed as object)', () => {
        const row = {
            sys_id: 'ABC',
            status: 'success',
            target_scope: 'global',
            result: '{"returnValue":42,"logs":[{"level":"info","message":"hi","ts":"t"}]}',
            error_message: '',
            started_at: '2026-05-26 12:00:00',
            finished_at: '2026-05-26 12:00:01',
            duration_ms: '1000',
        };
        global.GlideRecord = makeGr(row);
        const req = { pathParams: { sys_id: 'ABC' } };
        const res = makeRes();
        getExecution(req, res);
        expect(res.status).toBe(200);
        expect(res.body.sys_id).toBe('ABC');
        expect(res.body.status).toBe('success');
        expect(res.body.target_scope).toBe('global');
        expect(res.body.result).toEqual({
            returnValue: 42,
            logs: [{ level: 'info', message: 'hi', ts: 't' }],
        });
        expect(res.body.duration_ms).toBe(1000);
        expect(res.body.started_at).toBe('2026-05-26 12:00:00');
    });

    test('returns 200 with result=null when result column is empty', () => {
        const row = {
            sys_id: 'XYZ', status: 'pending', target_scope: 'global',
            result: '', error_message: '', started_at: '', finished_at: '', duration_ms: '0',
        };
        global.GlideRecord = makeGr(row);
        const req = { pathParams: { sys_id: 'XYZ' } };
        const res = makeRes();
        getExecution(req, res);
        expect(res.status).toBe(200);
        expect(res.body.result).toBeNull();
        expect(res.body.duration_ms).toBe(0);
    });

    test('returns the raw string when result is non-JSON garbage', () => {
        const row = {
            sys_id: 'GBL', status: 'error', target_scope: 'global',
            result: 'not json at all',
            error_message: 'oops', started_at: '', finished_at: '', duration_ms: '0',
        };
        global.GlideRecord = makeGr(row);
        const req = { pathParams: { sys_id: 'GBL' } };
        const res = makeRes();
        getExecution(req, res);
        expect(res.status).toBe(200);
        expect(res.body.result).toBe('not json at all');
        expect(res.body.error_message).toBe('oops');
    });

    test('returns 404 if record not found', () => {
        global.GlideRecord = makeGr(null);
        const req = { pathParams: { sys_id: 'MISSING' } };
        const res = makeRes();
        getExecution(req, res);
        expect(res.status).toBe(404);
        expect(res.body.error).toMatch(/not found/i);
        expect(res.body.sys_id).toBe('MISSING');
    });

    test('returns 400 if sys_id path param missing', () => {
        const req = { pathParams: {} };
        const res = makeRes();
        getExecution(req, res);
        expect(res.status).toBe(400);
    });
});

function makeGr(row) {
    return function () {
        return {
            get: (id) => !!row && row.sys_id === id,
            getValue: (k) => row[k],
            getUniqueValue: () => row.sys_id,
        };
    };
}
function makeRes() {
    return {
        status: null, body: null,
        setStatus(s) { this.status = s; },
        setBody(b) { this.body = b; },
    };
}
