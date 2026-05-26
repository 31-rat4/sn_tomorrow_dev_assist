import {
    Table,
    StringColumn,
    ChoiceColumn,
    JsonColumn,
    MultiLineTextColumn,
    DateTimeColumn,
    IntegerColumn,
    ReferenceColumn,
} from '@servicenow/sdk/core'

export const x_tmr_dev_assist_script_execution = Table({
    name: 'x_tmr_dev_assist_script_execution',
    label: 'Script Execution',
    schema: {
        script: MultiLineTextColumn({
            label: 'Script',
            mandatory: true,
        }),
        target_scope: StringColumn({
            label: 'Target Scope',
            maxLength: 40,
            default: 'global',
        }),
        status: ChoiceColumn({
            label: 'Status',
            default: 'pending',
            dropdown: 'dropdown_without_none',
            choices: {
                pending: { label: 'Pending', sequence: 0 },
                running: { label: 'Running', sequence: 1 },
                success: { label: 'Success', sequence: 2 },
                error: { label: 'Error', sequence: 3 },
            },
        }),
        result: JsonColumn({ label: 'Result' }),
        error_message: MultiLineTextColumn({ label: 'Error Message' }),
        started_at: DateTimeColumn({ label: 'Started At' }),
        finished_at: DateTimeColumn({ label: 'Finished At' }),
        duration_ms: IntegerColumn({ label: 'Duration (ms)' }),
        requested_by: ReferenceColumn({
            label: 'Requested By',
            referenceTable: 'sys_user',
        }),
    },
    allowWebServiceAccess: true,
    audit: true,
    index: [{ name: 'idx_status', unique: false, element: 'status' }],
})
