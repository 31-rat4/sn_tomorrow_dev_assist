import { ScriptInclude } from '@servicenow/sdk/core'

ScriptInclude({
    $id: Now.ID['script-executor'],
    name: 'ScriptExecutor',
    apiName: 'x_tmr_dev_assist.ScriptExecutor',
    description: 'Runs a queued script_execution record via the global bridge.',
    script: Now.include('../server/ScriptExecutor.server.js'),
    accessibleFrom: 'package_private',
    active: true,
})
