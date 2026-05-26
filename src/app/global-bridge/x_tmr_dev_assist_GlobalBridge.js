/**
 * x_tmr_dev_assist_GlobalBridge
 *
 * Lives in GLOBAL scope. Deployed manually (a scoped app cannot author
 * global-scope artifacts). The scoped ScriptExecutor calls this to
 * evaluate user code in global scope or in any target scope using
 * GlideScopedEvaluator against a transient host script include.
 *
 * Returns an object: { ok, returnValue, error, errorStack, logs: [...] }
 * `logs` captures gs.log/info/warn/error/print calls during evaluation.
 */
var x_tmr_dev_assist_GlobalBridge = Class.create();
x_tmr_dev_assist_GlobalBridge.HOST_SI_NAME = 'x_tmr_dev_assist_TransientHost';

x_tmr_dev_assist_GlobalBridge.prototype = {
    initialize: function () {},

    /**
     * @param {string} script - JS source to evaluate
     * @param {string} scope  - target scope name (e.g. 'global', 'x_foo')
     */
    evaluate: function (script, scope) {
        var logs = [];
        var origLog = gs.log,
            origInfo = gs.info,
            origWarn = gs.warn,
            origError = gs.error,
            origPrint = gs.print;
        var capture = function (level) {
            return function (msg, source) {
                logs.push({
                    level: level,
                    message: String(msg),
                    ts: new GlideDateTime().getDisplayValue(),
                });
            };
        };
        gs.log = capture('log');
        gs.info = capture('info');
        gs.warn = capture('warn');
        gs.error = capture('error');
        gs.print = capture('print');

        var result = { ok: false, returnValue: null, logs: logs };
        try {
            var wrapped = 'try { ' + script + '\n} catch(__e){ __e; }';

            if (!scope || scope === 'global') {
                var ret = GlideEvaluator.evaluateString(wrapped);
                if (this._isErrorLike(ret)) {
                    result.error = String(ret);
                    result.errorStack = ret.stack ? String(ret.stack) : '';
                } else {
                    result.ok = true;
                    result.returnValue = this._serialize(ret);
                }
            } else {
                var host = this._getHostInclude(scope);
                host.script = wrapped;
                if (!host.update()) {
                    throw new Error('Failed to update host script include for scope ' + scope);
                }
                var gse = new GlideScopedEvaluator();
                var ret2 = gse.evaluateScript(host, 'script');
                if (this._isErrorLike(ret2)) {
                    result.error = String(ret2);
                    result.errorStack = ret2.stack ? String(ret2.stack) : '';
                } else {
                    result.ok = true;
                    result.returnValue = this._serialize(ret2);
                }
            }
        } catch (e) {
            result.error = String(e);
            result.errorStack = e.stack ? String(e.stack) : '';
        } finally {
            gs.log = origLog;
            gs.info = origInfo;
            gs.warn = origWarn;
            gs.error = origError;
            gs.print = origPrint;
        }
        return result;
    },

    _serialize: function (value) {
        if (value === null || typeof value === 'undefined') return null;
        if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
            return value;
        }
        try {
            return JSON.parse(JSON.stringify(value));
        } catch (e) {
            return String(value);
        }
    },

    _isErrorLike: function (ret) {
        if (ret instanceof Error) return true;
        if (!ret || typeof ret !== 'object') return false;
        if (typeof ret.name !== 'string' || typeof ret.message !== 'string') return false;
        // GlideRecord/GlideElement carry getValue — they're user data, not errors.
        if (typeof ret.getValue === 'function') return false;
        return true;
    },

    _getHostInclude: function (scope) {
        var gr = new GlideRecord('sys_script_include');
        gr.get('name', x_tmr_dev_assist_GlobalBridge.HOST_SI_NAME);
        gr.setWorkflow(false);
        gr.setUseEngines(false);
        if (!gr.isValidRecord()) {
            gr.newRecord();
            gr.name = x_tmr_dev_assist_GlobalBridge.HOST_SI_NAME;
            gr.access = 'public';
            gr.description = 'Transient host for x_tmr_dev_assist scoped script evaluation.';
        }
        gr.api_name = scope + '.' + x_tmr_dev_assist_GlobalBridge.HOST_SI_NAME;
        var scopeRec = new GlideRecord('sys_scope');
        if (scope === 'global') {
            gr.sys_scope = 'global';
        } else if (scopeRec.get('scope', scope)) {
            gr.sys_scope = scopeRec.getUniqueValue();
        } else {
            throw new Error('Unknown scope: ' + scope);
        }
        return gr;
    },

    type: 'x_tmr_dev_assist_GlobalBridge',
};
