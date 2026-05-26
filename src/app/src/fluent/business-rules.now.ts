import { BusinessRule } from '@servicenow/sdk/core'

BusinessRule({
    $id: Now.ID['br-run-script-async'],
    name: 'Run Script Async',
    table: 'x_tmr_dev_assist_script_execution',
    when: 'async',
    action: ['insert'],
    order: 100,
    active: true,
    script: Now.include('../server/BusinessRules/run-script-async.js'),
    description: 'Picks up newly inserted execution requests and runs them.',
})
