// @ts-nocheck
import { describe, expect, it } from 'vitest'

import {
  AUTH_SCOPE,
  BATCH_ID,
  GAQ01_BODY,
  ISSUER_NAME,
  NEXT_SHIFT_CLERK,
  PENDING_ORDER_ID,
  PRINTED_QUANTITY,
  RECEIPT_NORTH_ID,
  STOCK_COUNT,
  VOLUME_GAQ01,
  VOLUME_GAQ010,
  createInitialState,
} from '../seed'
import {
  applySchoolApplication,
  assertSchoolContentSafe,
  batchCounts,
  buildRecheckReport,
  clerkVerifyReceipt,
  completeBatchFromReceipt,
  confirmDepartmentOrder,
  createPendingOrder,
  getNoticePayload,
  issueExternalNotice,
  recordPickup,
  resumeBatchFromOrder,
  revokeAuthorization,
  searchVolumes,
  stopNewIssuance,
  verifyProofSheet,
  volumesCsv,
} from '../domain'
import type { ContinuationState, ScenarioMode } from '../types'

function fresh(mode: ScenarioMode = 'receipt-basis'): ContinuationState {
  return createInitialState(mode)
}

/** 走完整阶段一：检索 → 核验 → 签发北校回执 → 北校原领。 */
function setupPhaseA(mode: ScenarioMode = 'receipt-basis'): ContinuationState {
  const state = fresh(mode)
  expect(searchVolumes(state, 'GA-Q01').map((v) => v.code).sort()).toEqual([VOLUME_GAQ01, VOLUME_GAQ010])
  expect(verifyProofSheet(state, { volumeCode: VOLUME_GAQ01 }).ok).toBe(true)
  const issued = issueExternalNotice(state, { schoolId: 'north' })
  expect(issued.ok).toBe(true)
  expect(issued.receipt?.id).toBe(RECEIPT_NORTH_ID)
  expect(recordPickup(state, { schoolId: 'north', receiptId: RECEIPT_NORTH_ID, kind: '原领' }).ok).toBe(true)
  return state
}

describe('卷题检索与导出的近似号命中', () => {
  it('按 GA-Q01 包含检索同时得到 GA-Q01 与 GA-Q010', () => {
    const state = fresh()
    const hits = searchVolumes(state, 'GA-Q01')
    expect(hits.map((v) => v.code)).toEqual([VOLUME_GAQ01, VOLUME_GAQ010])
    expect(searchVolumes(state, 'GA-Q010').map((v) => v.code)).toEqual([VOLUME_GAQ010])
  })

  it('CSV 导出与检索同口径，包含两笔且带 BOM 与内部备注列', () => {
    const state = fresh()
    const csv = volumesCsv(searchVolumes(state, 'GA-Q01'))
    expect(csv.startsWith('﻿')).toBe(true)
    expect(csv).toContain('GA-Q01')
    expect(csv).toContain('GA-Q010')
    expect(csv).toContain('编辑内部备注')
    expect(csv.split('\n')).toHaveLength(3)
  })
})

describe('本卷校对单核验与按授权单签发', () => {
  it('未核验校对单不能签发；核验后回执写明完整获准卷题与批准正文快照', () => {
    const state = fresh()
    expect(issueExternalNotice(state, { schoolId: 'north' }).ok).toBe(false)
    expect(verifyProofSheet(state, { volumeCode: VOLUME_GAQ01 }).ok).toBe(true)
    const result = issueExternalNotice(state, { schoolId: 'north' })
    expect(result.ok).toBe(true)
    const receipt = result.receipt!
    expect(receipt.approvedFullTitle).toContain('GA-Q01《')
    expect(receipt.approvedFullTitle).not.toContain('GA-Q010')
    expect(receipt.approvedBody).toBe(GAQ01_BODY)
    expect(receipt.issuer).toBe(ISSUER_NAME)
    expect(receipt.authorizationScope).toBe(AUTH_SCOPE)
    expect(state.issuanceRecords).toHaveLength(1)
    // 同一卷不得重复签发新记录
    expect(issueExternalNotice(state, { schoolId: 'north' }).ok).toBe(false)
    expect(state.issuanceRecords).toHaveLength(1)
  })

  it('印次停发或授权撤回后，新发被阻断，但原回执不受影响', () => {
    const stopped = fresh()
    verifyProofSheet(stopped, { volumeCode: VOLUME_GAQ01 })
    expect(stopNewIssuance(stopped).ok).toBe(true)
    expect(issueExternalNotice(stopped, { schoolId: 'north' }).ok).toBe(false)

    const revoked = fresh()
    verifyProofSheet(revoked, { volumeCode: VOLUME_GAQ01 })
    expect(revokeAuthorization(revoked).ok).toBe(true)
    expect(issueExternalNotice(revoked, { schoolId: 'north' }).ok).toBe(false)

    const done = setupPhaseA()
    expect(stopNewIssuance(done).ok).toBe(true)
    expect(revokeAuthorization(done).ok).toBe(true)
    expect(done.receipts[0]?.id).toBe(RECEIPT_NORTH_ID)
    const payload = getNoticePayload(done, 'north')
    expect(payload).not.toBeNull()
    expect(payload?.access).toBe('full')
  })
})

describe('学校领取归属核定', () => {
  it('东校无原领取记录，凭同一卷题首领被拒且拿不到正文载荷', () => {
    const state = setupPhaseA()
    const application = applySchoolApplication(state, { schoolId: 'east', volumeQuery: 'GA-Q01' })
    expect(application.ok).toBe(false)
    expect(application.message).toContain('东校')
    expect(application.message).toContain('不得首领')
    expect(getNoticePayload(state, 'east')).toBeNull()
    // 东校不能凭北校回执领件
    expect(recordPickup(state, { schoolId: 'east', receiptId: RECEIPT_NORTH_ID, kind: '原领' }).ok).toBe(false)
  })

  it('北校停发前原领在案，停发撤权后可凭同一原回执补取；场景二补取件仅可查看', () => {
    const basis = setupPhaseA('receipt-basis')
    stopNewIssuance(basis)
    revokeAuthorization(basis)
    const recollectBasis = recordPickup(basis, { schoolId: 'north', receiptId: RECEIPT_NORTH_ID, kind: '补取' })
    expect(recollectBasis.ok).toBe(true)
    expect(getNoticePayload(basis, 'north')?.access).toBe('full')

    const viewOnly = setupPhaseA('view-only')
    stopNewIssuance(viewOnly)
    revokeAuthorization(viewOnly)
    const recollectView = recordPickup(viewOnly, { schoolId: 'north', receiptId: RECEIPT_NORTH_ID, kind: '补取' })
    expect(recollectView.ok).toBe(true)
    expect(getNoticePayload(viewOnly, 'north')?.access).toBe('view-only')
  })
})

describe('路径 A：原回执可作依据，当次办结 20 份', () => {
  it('核回回执后由下一班凭同一回执一次办结，且只记一次、量不增、无新签发', () => {
    const state = setupPhaseA()
    stopNewIssuance(state)
    revokeAuthorization(state)
    recordPickup(state, { schoolId: 'north', receiptId: RECEIPT_NORTH_ID, kind: '补取' })

    expect(completeBatchFromReceipt(state, { clerkName: NEXT_SHIFT_CLERK }).ok).toBe(false)
    expect(clerkVerifyReceipt(state, { clerkName: '校印员·卢磐（当班）' }).ok).toBe(true)

    const result = completeBatchFromReceipt(state, { clerkName: NEXT_SHIFT_CLERK })
    expect(result.ok).toBe(true)
    expect(result.batchId).toBe(BATCH_ID)
    const counts = batchCounts(state)
    expect(counts).toEqual({ total: STOCK_COUNT, pending: 0, corrected: STOCK_COUNT })
    expect(state.correctionBatch?.kind).toBe('direct')
    expect(state.correctionBatch?.receiptId).toBe(RECEIPT_NORTH_ID)
    expect(state.correctionBatch?.submittedBy).toBe(NEXT_SHIFT_CLERK)
    expect(state.stockUnits.every((u) => u.status === '已校改')).toBe(true)

    const report = buildRecheckReport(state)
    expect(report.recordedOnce).toBe(true)
    expect(report.printedQuantity).toBe(PRINTED_QUANTITY)
    expect(report.printedQuantityUnchanged).toBe(true)
    expect(report.issuanceRecordCount).toBe(1)
    expect(report.newIssuanceDuringContinuation).toBe(false)
    expect(report.originalItemPreserved).toBe(true)
    expect(report.issuer).toBe(ISSUER_NAME)
    expect(report.authorizationScope).toBe(AUTH_SCOPE)

    // 同批只办一次
    expect(completeBatchFromReceipt(state, { clerkName: NEXT_SHIFT_CLERK }).ok).toBe(false)
    expect(createPendingOrder(state, {}).ok).toBe(false)
    expect(buildRecheckReport(state).batchRecordCount).toBe(1)
  })
})

describe('路径 B：仅查看 → 同批待核单 → 部门确认 → 从待核原单续办', () => {
  it('待核期间保持待校改；确认前不能续办；确认后从原单办结且不变量成立', () => {
    const state = setupPhaseA('view-only')
    stopNewIssuance(state)
    revokeAuthorization(state)
    recordPickup(state, { schoolId: 'north', receiptId: RECEIPT_NORTH_ID, kind: '补取' })
    clerkVerifyReceipt(state, { clerkName: '校印员·卢磐（当班）' })

    // 仅查看条件下直接办结被拒
    const direct = completeBatchFromReceipt(state, { clerkName: NEXT_SHIFT_CLERK })
    expect(direct.ok).toBe(false)
    expect(direct.message).toContain('只能查看')

    const orderResult = createPendingOrder(state, { clerkName: '校印员·卢磐（当班）' })
    expect(orderResult.ok).toBe(true)
    expect(orderResult.orderId).toBe(PENDING_ORDER_ID)

    // 待核期间 20 份仍为待校改，原登记数量不变
    expect(batchCounts(state).pending).toBe(STOCK_COUNT)
    expect(batchCounts(state).corrected).toBe(0)
    let report = buildRecheckReport(state)
    expect(report.activePendingOrder?.status).toBe('待接办')
    expect(report.printedQuantity).toBe(PRINTED_QUANTITY)
    expect(report.issuanceRecordCount).toBe(1)

    const order = state.pendingOrders[0]
    expect(order.issuingDepartment).toBe('原签发部门·签发科')
    expect(order.originalIssuer).toBe(ISSUER_NAME)
    expect(order.authorizationScope).toBe(AUTH_SCOPE)
    expect(order.receiptId).toBe(RECEIPT_NORTH_ID)
    expect(order.count).toBe(20)

    // 部门确认前续办被锁
    expect(resumeBatchFromOrder(state, { clerkName: NEXT_SHIFT_CLERK }).ok).toBe(false)

    const confirm = confirmDepartmentOrder(state, { confirmer: '原签发部门·签发科值班主管·裴昭' })
    expect(confirm.ok).toBe(true)
    expect(state.pendingOrders[0].status).toBe('部门已确认')
    expect(state.pendingOrders[0].departmentConfirmation?.findings).toHaveLength(2)
    // 确认动作幂等
    expect(confirmDepartmentOrder(state, {}).ok).toBe(true)

    const resume = resumeBatchFromOrder(state, { clerkName: NEXT_SHIFT_CLERK })
    expect(resume.ok).toBe(true)
    expect(resume.batchId).toBe(BATCH_ID)
    expect(batchCounts(state)).toEqual({ total: 20, pending: 0, corrected: 20 })
    expect(state.correctionBatch?.kind).toBe('pending-resume')
    expect(state.correctionBatch?.pendingOrderId).toBe(PENDING_ORDER_ID)
    expect(state.pendingOrders[0].status).toBe('已续办')
    expect(state.pendingOrders[0].batchId).toBe(BATCH_ID)

    report = buildRecheckReport(state)
    expect(report.recordedOnce).toBe(true)
    expect(report.correctedCount).toBe(20)
    expect(report.pendingCount).toBe(0)
    expect(report.printedQuantityUnchanged).toBe(true)
    expect(report.issuanceRecordCount).toBe(1)
    expect(report.newIssuanceDuringContinuation).toBe(false)
    expect(report.activePendingOrder).toBeNull()

    // 重复续办 / 重复办结均被拒，同批只办一次
    expect(resumeBatchFromOrder(state, { clerkName: NEXT_SHIFT_CLERK }).ok).toBe(false)
    expect(completeBatchFromReceipt(state, { clerkName: NEXT_SHIFT_CLERK }).ok).toBe(false)
    expect(createPendingOrder(state, {}).ok).toBe(false)
  })

  it('场景 A 下不应开具待核单（条件不成立）', () => {
    const state = setupPhaseA()
    clerkVerifyReceipt(state, {})
    expect(createPendingOrder(state, {}).ok).toBe(false)
  })
})

describe('学校端内容边界', () => {
  it('GA-Q01 批准正文载荷不含 GA-Q010、苍梧双塔或内部备注', () => {
    const state = setupPhaseA()
    const receipt = state.receipts[0]!
    const safe = assertSchoolContentSafe(state, receipt, `${receipt.approvedFullTitle}\n${receipt.approvedBody}`)
    expect(safe.safe).toBe(true)
    expect(safe.leaks).toEqual([])

    const sibling = state.volumes.find((v) => v.code === VOLUME_GAQ010)!
    const poisoned = assertSchoolContentSafe(state, receipt, `${receipt.approvedBody} ${sibling.approvedBody} ${state.volumes[0].internalNote}`)
    expect(poisoned.safe).toBe(false)
    expect(poisoned.leaks.some((token) => token.includes('GA-Q010'))).toBe(true)
    expect(poisoned.leaks.some((token) => token.includes('苍梧双塔'))).toBe(true)
    expect(poisoned.leaks.some((token) => token.includes('内部备注'))).toBe(true)
  })
})
