import { RestApi } from '@servicenow/sdk/core'
import { restExecuteAcl } from './acls.now'

RestApi({
    $id: Now.ID['rest-script-runner'],
    name: 'Script Runner',
    serviceId: 'script_runner',
    consumes: 'application/json',
    produces: 'application/json',
    enforceAcl: [restExecuteAcl],
    versions: [{ $id: Now.ID['v1'], version: 1, isDefault: true }],
    routes: [
        {
            $id: Now.ID['route-submit'],
            name: 'Submit Script',
            path: '/scripts',
            method: 'POST',
            script: Now.include('../server/handlers/submit-script.js'),
            version: 1,
            enforceAcl: [restExecuteAcl],
        },
        {
            $id: Now.ID['route-get'],
            name: 'Get Execution',
            path: '/scripts/{sys_id}',
            method: 'GET',
            script: Now.include('../server/handlers/get-execution.js'),
            version: 1,
            enforceAcl: [restExecuteAcl],
        },
        {
            $id: Now.ID['route-auth-context'],
            name: 'Auth Context',
            path: '/auth/context',
            method: 'GET',
            script: Now.include('../server/handlers/auth-context.js'),
            version: 1,
            enforceAcl: [restExecuteAcl],
        },
        {
            $id: Now.ID['route-save-virtual-key'],
            name: 'Save Virtual Key',
            path: '/settings/virtual_key',
            method: 'POST',
            script: Now.include('../server/handlers/save-virtual-key.js'),
            version: 1,
            enforceAcl: [restExecuteAcl],
        },
    ],
})
