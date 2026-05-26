const ScriptExecutor = require('../src/server/ScriptExecutor.server.js');

// Minimal Glide stubs
global.GlideRecord = function () {
    return { get: () => false, update: () => true };
};
let _now = 0;
global.GlideDateTime = function () {
    _now += 1000;
    const ts = _now;
    return {
        getNumericValue: () => ts,
        getDisplayValue: () => new Date(ts).toISOString().replace('T', ' ').slice(0, 19),
        getDisplayValueInternal: () => new Date(ts).toISOString().replace('T', ' ').slice(0, 19),
    };
};
global.gs = {
    getUserID: () => 'sys_user_1',
    info: () => {},
    log: () => {},
};

beforeEach(() => { _now = 0; });

describe('ScriptExecutor', () => {
    test('marks execution success and stores returnValue + logs + duration', () => {
        const bridge = {
            evaluate: jest.fn(() => ({
                ok: true,
                returnValue: 42,
                logs: [{ level: 'info', message: 'hello', ts: 'now' }],
            })),
        };
        const record = makeRecord({ script: 'return 42', target_scope: 'global' });
        const executor = new ScriptExecutor(bridge);

        executor.run(record);

        expect(bridge.evaluate).toHaveBeenCalledWith('return 42', 'global');
        expect(record.values.status).toBe('success');
        const parsed = JSON.parse(record.values.result);
        expect(parsed.returnValue).toBe(42);
        expect(parsed.logs).toHaveLength(1);
        expect(record.values.error_message).toBe('');
        expect(record.values.duration_ms).toBe(1000);
        expect(record.updateCount).toBeGreaterThanOrEqual(2);
    });

    test('marks execution error when bridge returns ok=false', () => {
        const bridge = {
            evaluate: jest.fn(() => ({
                ok: false,
                error: 'ReferenceError: foo is not defined',
                errorStack: '  at line 1',
                logs: [],
            })),
        };
        const record = makeRecord({ script: 'foo()', target_scope: 'global' });
        const executor = new ScriptExecutor(bridge);

        executor.run(record);

        expect(record.values.status).toBe('error');
        expect(record.values.error_message).toContain('ReferenceError');
        expect(record.values.error_message).toContain('at line 1');
        const parsed = JSON.parse(record.values.result);
        expect(parsed.returnValue).toBeNull();
    });

    test('captures exception thrown by the bridge itself', () => {
        const bridge = {
            evaluate: jest.fn(() => { throw new Error('bridge crashed'); }),
        };
        const record = makeRecord({ script: 'whatever', target_scope: 'global' });
        const executor = new ScriptExecutor(bridge);

        executor.run(record);

        expect(record.values.status).toBe('error');
        expect(record.values.error_message).toContain('bridge crashed');
    });

    test('defaults target_scope to global when missing on record', () => {
        const bridge = {
            evaluate: jest.fn(() => ({ ok: true, returnValue: null, logs: [] })),
        };
        const record = makeRecord({ script: 'gs.info(1)' });
        const executor = new ScriptExecutor(bridge);

        executor.run(record);
        expect(bridge.evaluate).toHaveBeenCalledWith('gs.info(1)', 'global');
    });
});

function makeRecord(initial) {
    return {
        values: { status: 'pending', ...initial },
        getValue(k) { return this.values[k]; },
        setValue(k, v) { this.values[k] = v; },
        updateCount: 0,
        update() { this.updateCount += 1; return true; },
    };
}
