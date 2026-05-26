import { Role, Acl } from '@servicenow/sdk/core'

export const userRole = Role({
    $id: Now.ID['role-user'],
    name: 'x_tmr_dev_assist.user',
    description: 'Can submit and read script_execution requests via REST.',
})

export const restExecuteAcl = Acl({
    $id: Now.ID['acl-rest-execute'],
    name: 'tmr_dev_assist_script_runner_execute',
    type: 'rest_endpoint',
    operation: 'execute',
    roles: [userRole],
    active: true,
    adminOverrides: true,
})
