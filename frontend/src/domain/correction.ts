import type { EntryRow } from '@/data/types'

export const MODULE = 'correction'
export const ENTITY = '审校意见'
export const NAME = '审校意见'
export const OPERATION_TERM = "提交意见"
export const FIELDS = ["题目编号", "意见类型", "意见内容", "意见标识", "经手审校员", "登记日期", "备注"]
export const REQUIRED_FIELDS = ["题目编号", "意见类型", "意见内容"]
export const STATUS_ORDER = ["拟稿", "待审读", "已核准", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"提交意见": "已核准", "送交审读": "待审读", "申请撤回": "已撤回"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function domainSnapshot(rows: EntryRow[]) {
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((row) => row.abnormal).length,
    byStatus: Object.fromEntries(
      STATUS_ORDER.map((status) => [status, rows.filter((row) => row.status === status).length]),
    ),
  }
}
