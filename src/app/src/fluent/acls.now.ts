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

// Table-level ACLs. Without these any user with default table access could read
// other users' submitted scripts + results via /api/now/table/<table>. Gate every
// operation on the same role that gates the REST surface.
const SCRIPT_EXECUTION_TABLE = 'x_tmr_dev_assist_script_execution'

export const tableReadAcl = Acl({
    $id: Now.ID['acl-table-read'],
    type: 'record',
    operation: 'read',
    table: SCRIPT_EXECUTION_TABLE,
    roles: [userRole],
    active: true,
    adminOverrides: true,
})

export const tableWriteAcl = Acl({
    $id: Now.ID['acl-table-write'],
    type: 'record',
    operation: 'write',
    table: SCRIPT_EXECUTION_TABLE,
    roles: [userRole],
    active: true,
    adminOverrides: true,
})

export const tableCreateAcl = Acl({
    $id: Now.ID['acl-table-create'],
    type: 'record',
    operation: 'create',
    table: SCRIPT_EXECUTION_TABLE,
    roles: [userRole],
    active: true,
    adminOverrides: true,
})

export const tableDeleteAcl = Acl({
    $id: Now.ID['acl-table-delete'],
    type: 'record',
    operation: 'delete',
    table: SCRIPT_EXECUTION_TABLE,
    roles: [userRole],
    active: true,
    adminOverrides: true,
})
