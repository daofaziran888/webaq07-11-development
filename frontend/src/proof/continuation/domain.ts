import {
  AUTH_ID,
  BATCH_ID,
  CURRENT_CLERK,
  DEPT_CONFIRMER,
  EDITION,
  ISSUER_NAME,
  ISSUING_DEPARTMENT,
  PENDING_ORDER_ID,
  PRINTED_QUANTITY,
  RECEIPT_NORTH_ID,
  SHEET_GAQ01_ID,
  STOCK_COUNT,
  VOLUME_GAQ01,
  VOLUME_GAQ010,
  schoolById,
} from './seed'
import type {
  ContinuationState,
  NoticePayload,
  OpResult,
  PendingOrder,
  Receipt,
  Volume,
  WorkflowEvent,
} from './types'

// ------------------------------------------------------------
// 基础工具
// ------------------------------------------------------------

export function nowIso(): string {
  return new Date().toISOString()
}

let eventSeq = 0
export function makeEvent(
  role: string,
  action: string,
  detail: string,
  tone: WorkflowEvent['tone'] = 'info',
  at: string = nowIso(),
): WorkflowEvent {
  eventSeq += 1
  return { id: `EVT-${Date.now().toString(36)}-${eventSeq}-${Math.random().toString(36).slice(2, 7)}`, at, role, action, detail, tone }
}

function addEvent(state: ContinuationState, event: WorkflowEvent): void {
  state.events.push(event)
}

export function findVolume(state: ContinuationState, code: string): Volume | undefined {
  return state.volumes.find((volume) => volume.code === code)
}

export function batchCounts(state: ContinuationState): { total: number; pending: number; corrected: number } {
  return {
    total: state.stockUnits.length,
    pending: state.stockUnits.filter((unit) => unit.status === '待校改').length,
    corrected: state.stockUnits.filter((unit) => unit.status === '已校改').length,
  }
}

/**
 * 卷题检索：沿用工作台「包含匹配」语义（字段 includes 关键字）。
 * 因此按 GA-Q01 检索会同时命中 GA-Q01 与近似号 GA-Q010
 * （'GA-Q010'.includes('GA-Q01') === true）。
 */
export function searchVolumes(state: ContinuationState, query: string): Volume[] {
  const keyword = query.trim().toLowerCase()
  if (!keyword) return state.volumes
  return state.volumes.filter((volume) =>
    [volume.code, volume.fullTitle].some((field) => field.toLowerCase().includes(keyword)),
  )
}

/** 导出 CSV：与检索同一过滤结果，保证「检索得到两笔，导出也是两笔」。 */
export function volumesCsv(rows: Volume[]): string {
  const cell = (value: string) => `"${value.replace(/"/g, '""')}"`
  const header = ['卷号', '完整卷题（获准卷题）', '印次', '批准正文标记', '编辑内部备注']
  const lines = [header.map(cell).join(',')]
  for (const volume of rows) {
    lines.push(
      [volume.code, volume.fullTitle, volume.edition, volume.approvedMarker, volume.internalNote]
        .map(cell)
        .join(','),
    )
  }
  return `﻿${lines.join('\n')}`
}

// ------------------------------------------------------------
// 阶段一：本卷校对单核验 → 按授权单签发对外说明 → 回执
// ------------------------------------------------------------

export interface VerifySheetInput {
  volumeCode: string
  clerkName?: string
}

/** 在原印制登记用「本卷校对单」过一道核验：必须精确到本卷完整卷题。 */
export function verifyProofSheet(
  state: ContinuationState,
  input: VerifySheetInput,
): OpResult & { sheetId?: string } {
  const sheet = state.proofSheets.find((item) => item.volumeCode === input.volumeCode)
  const volume = findVolume(state, input.volumeCode)
  if (!sheet || !volume) return { ok: false, message: '找不到该卷的本卷校对单' }
  if (sheet.fullTitle !== volume.fullTitle) {
    return { ok: false, message: '校对单卷题与卷库完整卷题不一致，不能核验' }
  }
  sheet.verified = true
  sheet.verifiedAt = nowIso()
  sheet.verifiedBy = input.clerkName?.trim() || '签发员·顾衡'
  addEvent(
    state,
    makeEvent(
      sheet.verifiedBy,
      '本卷校对单核验通过',
      `在原印制登记（印次 ${state.printRegistration.edition}）用 ${sheet.id} 对 ${volume.code} 的完整卷题「${volume.fullTitle}」过一道核验：${sheet.conclusion}`,
      'success',
    ),
  )
  return { ok: true, message: `本卷校对单 ${sheet.id} 核验通过：${volume.code} 与获准完整卷题一致`, sheetId: sheet.id }
}

export interface IssueNoticeInput {
  /** 签发给哪所学校（本场景为北校） */
  schoolId: 'north' | 'east'
  issuer?: string
}

/**
 * 按授权单签发「对外校改说明」并生成写明获准卷题的回执。
 * 只有：授权单有效未撤回、印次未停新发、本卷校对单已核验、该卷尚未签发过，
 * 才允许签发；每次签发恰好产生一条回执与一条签发记录。
 */
export function issueExternalNotice(state: ContinuationState, input: IssueNoticeInput): OpResult & { receipt?: Receipt } {
  const school = schoolById(input.schoolId)
  if (!school) return { ok: false, message: '签发对象学校不存在' }
  const volume = findVolume(state, VOLUME_GAQ01)
  const authorization = state.authorizations.find((item) => item.id === AUTH_ID)
  const sheet = state.proofSheets.find((item) => item.id === SHEET_GAQ01_ID)
  if (!volume || !authorization || !sheet) return { ok: false, message: '缺少 GA-Q01 的授权单或本卷校对单' }
  if (state.receipts.some((receipt) => receipt.volumeCode === VOLUME_GAQ01)) {
    return { ok: false, message: 'GA-Q01 对外校改说明已签发，原回执仍有效；续办不得另开新签发记录' }
  }
  if (!sheet.verified) return { ok: false, message: '请先用 GA-Q01 本卷校对单在原印制登记完成一道核验' }
  if (authorization.revoked) return { ok: false, message: '编辑的签发授权已撤回，不能按授权单新发对外说明' }
  if (state.editionStopped || volume.editionState === '已停发') {
    return { ok: false, message: `印次 ${EDITION} 已停止新发，不能再签发新的对外说明` }
  }

  const issuer = input.issuer?.trim() || ISSUER_NAME
  const receipt: Receipt = {
    id: RECEIPT_NORTH_ID,
    schoolId: school.id,
    schoolName: school.name,
    volumeCode: volume.code,
    approvedFullTitle: volume.fullTitle,
    noticeName: '对外校改说明',
    approvedBody: volume.approvedBody,
    approvedMarker: volume.approvedMarker,
    issuer,
    issuingDepartment: ISSUING_DEPARTMENT,
    authorizationId: authorization.id,
    authorizationScope: authorization.scope,
    proofSheetId: sheet.id,
    edition: volume.edition,
    issuedAt: nowIso(),
    status: '已签发',
  }
  state.receipts.push(receipt)
  state.issuanceRecords.push({
    id: `ISSUANCE-${state.issuanceRecords.length + 1}`,
    receiptId: receipt.id,
    volumeCode: receipt.volumeCode,
    fullTitle: receipt.approvedFullTitle,
    schoolId: school.id,
    issuer,
    at: receipt.issuedAt,
    source: '初始签发',
  })
  addEvent(
    state,
    makeEvent(
      issuer,
      '按授权单签发对外校改说明',
      `凭授权单 ${authorization.id} 与校对单 ${sheet.id}，向${school.name}签发 ${receipt.id}；回执获准卷题：${receipt.approvedFullTitle}；批准正文标记 ${receipt.approvedMarker}。`,
      'success',
      receipt.issuedAt,
    ),
  )
  return { ok: true, message: `已向${school.name}签发对外校改说明，回执 ${receipt.id} 写明获准卷题`, receipt }
}

// ------------------------------------------------------------
// 两项变化：停止新发 / 撤回授权（只阻断后续新发，不溯及原回执）
// ------------------------------------------------------------

export function stopNewIssuance(state: ContinuationState): OpResult {
  if (state.editionStopped) return { ok: true, message: '该印次此前已停止新发' }
  state.editionStopped = true
  state.editionStoppedAt = nowIso()
  for (const volume of state.volumes) {
    if (volume.edition === EDITION) volume.editionState = '已停发'
  }
  addEvent(
    state,
    makeEvent('印制主管', '印次停止新发', `印次 ${EDITION} 已停止新发；停发只限后续新发，北校停发前取得的原件与原签发回执仍然有效。`, 'warn'),
  )
  return { ok: true, message: `印次 ${EDITION} 已停止新发（不影响已签发回执与存量批次）` }
}

export function revokeAuthorization(state: ContinuationState): OpResult {
  const authorization = state.authorizations.find((item) => item.id === AUTH_ID)
  if (!authorization) return { ok: false, message: '授权单不存在' }
  if (authorization.revoked) return { ok: true, message: '编辑的签发授权此前已撤回' }
  authorization.revoked = true
  authorization.revokedAt = nowIso()
  addEvent(
    state,
    makeEvent('授权管理部门', '撤回编辑签发授权', `授权单 ${AUTH_ID} 已撤回；撤回只阻断后续按单新发，不改变原回执的签发人、授权范围与已批准正文。`, 'danger'),
  )
  return { ok: true, message: '编辑的 GA-Q01 签发授权已撤回（原回执与原授权范围保留）' }
}

// ------------------------------------------------------------
// 学校端领取核定：归属依北校原领取记录
// ------------------------------------------------------------

export interface SchoolApplicationInput {
  schoolId: string
  volumeQuery: string
}

/**
 * 学校凭卷题申请领取。东校没有任何原签发回执 / 原领取记录，
 * 即使报出同一卷题 GA-Q01 也不得首领；系统不返回任何正文或附件。
 */
export function applySchoolApplication(state: ContinuationState, input: SchoolApplicationInput): OpResult {
  const school = schoolById(input.schoolId)
  if (!school) return { ok: false, message: '学校不存在' }
  const keyword = input.volumeQuery.trim().toLowerCase()
  const matched = state.volumes.filter(
    (volume) => volume.code.toLowerCase().includes(keyword) || volume.fullTitle.toLowerCase().includes(keyword),
  )
  if (!matched.length) return { ok: false, message: `未检索到与「${input.volumeQuery}」对应的获准卷题` }

  // 归属核定：该校必须存在某张回执的「原领」记录，且回执卷题与申请卷精确对应。
  const owned = state.pickupRecords.some((record) => {
    if (record.schoolId !== school.id || record.kind !== '原领') return false
    const receipt = state.receipts.find((item) => item.id === record.receiptId)
    if (!receipt) return false
    return matched.some((volume) => volume.code === receipt.volumeCode)
  })
  if (!owned) {
    addEvent(
      state,
      makeEvent(
        school.name,
        '凭卷题申请首领被拒',
        `${school.name} 报卷题「${input.volumeQuery}」申请领取；核定无该校原签发回执与原领取记录，领件归属依北校原领取记录，不予首领，不提供正文或附件。`,
        'danger',
      ),
    )
    return {
      ok: false,
      message: `${school.name}没有 GA-Q01 的原签发回执与原领取记录；领件归属依北校原领取记录核定，${school.name}不得首领，页面不提供更正正文或附件。`,
    }
  }
  return { ok: true, message: `${school.name}已有原领取记录，请凭原签发回执办理` }
}

export interface PickupInput {
  schoolId: string
  receiptId: string
  kind: '原领' | '补取'
  operator?: string
}

/**
 * 学校在印制校样凭回执实际领件 / 凭同一原回执补取遗失附件。
 * 原领：回执必须存在且签给该校；补取：必须先有该校该回执的原领记录。
 */
export function recordPickup(state: ContinuationState, input: PickupInput): OpResult & { recordId?: string } {
  const school = schoolById(input.schoolId)
  const receipt = state.receipts.find((item) => item.id === input.receiptId)
  if (!school) return { ok: false, message: '学校不存在' }
  if (!receipt) return { ok: false, message: '原签发回执不存在，不能领件' }
  if (receipt.schoolId !== school.id) {
    return { ok: false, message: `回执 ${receipt.id} 的获准领取方是${receipt.schoolName}，${school.name}不能凭此回执领件` }
  }
  const original = state.pickupRecords.find(
    (record) => record.schoolId === school.id && record.receiptId === receipt.id && record.kind === '原领',
  )
  if (input.kind === '补取' && !original) {
    return { ok: false, message: '没有该校停发前的原领取记录，不能按补取办理；归属依原领取记录核定' }
  }
  if (input.kind === '原领' && original) {
    return { ok: true, message: `${school.name}已凭 ${receipt.id} 完成原领，记录不重复登记`, recordId: original.id }
  }

  const access = input.kind === '原领' ? 'full' : state.mode === 'view-only' ? 'view-only' : 'full'
  const recordId = `PICK-${state.pickupRecords.length + 1}-${receipt.id.slice(-3)}`
  state.pickupRecords.push({
    id: recordId,
    schoolId: school.id,
    schoolName: school.name,
    receiptId: receipt.id,
    volumeCode: receipt.volumeCode,
    approvedFullTitle: receipt.approvedFullTitle,
    kind: input.kind,
    access,
    at: nowIso(),
    operator: input.operator?.trim() || `${school.name}校印值班台`,
    note:
      input.kind === '原领'
        ? '停发前在印制校样凭回执实际领取 GA-Q01 原件与对外校改说明 HTML'
        : access === 'view-only'
          ? '北校遗失附件后凭同一原回执补取；补取件按当前受控策略仅可查看'
          : '北校遗失附件后凭同一原回执补取；补取件可与回执一并作为校改依据',
  })
  addEvent(
    state,
    makeEvent(
      school.name,
      input.kind === '原领' ? '印制校样实际领件' : '凭原回执补取附件',
      `${school.name}持回执 ${receipt.id}（获准卷题：${receipt.approvedFullTitle}）办理${input.kind === '原领' ? '原领' : '补取'}，访问方式：${access === 'full' ? '可取得 HTML' : '仅可查看'}。`,
      'success',
    ),
  )
  return { ok: true, message: input.kind === '原领' ? `${school.name}已凭回执在印制校样领取 GA-Q01 更正件` : `${school.name}已凭同一原回执完成补取核定`, recordId }
}

/** 学校端取得本次获准正文载荷；东校等无归属者拿不到任何载荷。 */
export function getNoticePayload(state: ContinuationState, schoolId: string, receiptId?: string): NoticePayload | null {
  const school = schoolById(schoolId)
  if (!school) return null
  const receipt =
    (receiptId ? state.receipts.find((item) => item.id === receiptId && item.schoolId === school.id) : undefined) ??
    state.receipts.find((item) => item.schoolId === school.id)
  if (!receipt) return null
  const hasOriginal = state.pickupRecords.some(
    (record) => record.schoolId === school.id && record.receiptId === receipt.id && record.kind === '原领',
  )
  if (!hasOriginal) return null
  const volume = findVolume(state, receipt.volumeCode)
  if (!volume) return null
  const latestRecollect = [...state.pickupRecords]
    .reverse()
    .find((record) => record.schoolId === school.id && record.receiptId === receipt.id && record.kind === '补取')
  const access = latestRecollect?.access ?? 'full'
  return { receipt, volume, access }
}

// ------------------------------------------------------------
// 校印员查办 20 份存量：核回回执
// ------------------------------------------------------------

export interface ClerkCheckInput {
  clerkName?: string
  receiptId?: string
}

/** 当班校印员核回北校的原签发回执，确认原件 / 签发人 / 授权范围。 */
export function clerkVerifyReceipt(state: ContinuationState, input: ClerkCheckInput = {}): OpResult {
  const receipt =
    state.receipts.find((item) => item.id === input.receiptId) ??
    state.receipts.find((item) => item.schoolId === 'north')
  if (!receipt) return { ok: false, message: '北校的原签发回执尚未签发，无法核回' }
  const originalPickup = state.pickupRecords.find(
    (record) => record.schoolId === 'north' && record.receiptId === receipt.id && record.kind === '原领',
  )
  if (!originalPickup) return { ok: false, message: '北校原领取记录缺失，不能仅凭回执编号核定归属' }
  const clerkName = input.clerkName?.trim() || state.clerkCheck.clerkName || CURRENT_CLERK
  state.clerkCheck = { checked: true, clerkName, at: nowIso(), receiptId: receipt.id }
  addEvent(
    state,
    makeEvent(
      clerkName,
      '校印员核回原签发回执',
      `核对回执 ${receipt.id}：获准卷题「${receipt.approvedFullTitle}」、原签发人 ${receipt.issuer}（${receipt.issuingDepartment}）、授权范围 ${receipt.authorizationScope}；北校原领取记录 ${originalPickup.id} 在案。本批 ${STOCK_COUNT} 份同印次存量卷开始查办。`,
      'success',
    ),
  )
  return { ok: true, message: `已核回北校原回执 ${receipt.id}：完整卷题、原签发人与原授权范围一致` }
}

function assertBatchOpen(state: ContinuationState): OpResult | null {
  if (state.correctionBatch) {
    return { ok: false, message: `同批 ${state.stockUnits.length} 份已办结（批次 ${state.correctionBatch.id}），同批只办一次，不得重复提交` }
  }
  return null
}

/**
 * 路径一：原回执经校印员核对即可作依据 → 下一班校印员凭同一回执
 * 实际提交 20 份校改，当次办结。不新增签发记录、不改变印制量。
 */
export interface SubmitBatchInput {
  clerkName?: string
}

export function completeBatchFromReceipt(state: ContinuationState, input: SubmitBatchInput = {}): OpResult & { batchId?: string } {
  const closed = assertBatchOpen(state)
  if (closed) return closed
  if (!state.clerkCheck.checked || !state.clerkCheck.receiptId) {
    return { ok: false, message: '请先由当班校印员核回北校原签发回执' }
  }
  if (state.mode === 'view-only') {
    return {
      ok: false,
      message: '当前补取件只能查看，原回执不能直接作为校改提交依据；须开具同批待核单交原签发部门受控接办',
    }
  }
  const receipt = state.receipts.find((item) => item.id === state.clerkCheck.receiptId)
  if (!receipt) return { ok: false, message: '核回的回执已不存在' }
  const pending = state.stockUnits.filter((unit) => unit.status === '待校改')
  if (pending.length !== STOCK_COUNT) return { ok: false, message: '存量批次状态异常：待校改份数不是 20' }
  const submitter = input.clerkName?.trim() || '下一班校印员·周禾'
  const completedAt = nowIso()
  for (const unit of state.stockUnits) {
    unit.status = '已校改'
    unit.correctedBy = submitter
    unit.correctedAt = completedAt
  }
  state.correctionBatch = {
    id: BATCH_ID,
    kind: 'direct',
    count: state.stockUnits.length,
    receiptId: receipt.id,
    pendingOrderId: null,
    checkedBy: state.clerkCheck.clerkName,
    submittedBy: submitter,
    completedAt,
    unitIds: state.stockUnits.map((unit) => unit.id),
  }
  addEvent(
    state,
    makeEvent(
      submitter,
      '凭同一回执当次办结20份校改',
      `下一班校印员 ${submitter} 凭核回的同一回执 ${receipt.id} 提交 ${state.stockUnits.length} 份同印次存量卷校改，全部记为已校改；未新增签发记录，印制数量仍为 ${state.printRegistration.printedQuantity}。`,
      'success',
      completedAt,
    ),
  )
  return { ok: true, message: `20 份存量卷已凭原回执当次办结（批次 ${BATCH_ID}），同批仅记一次`, batchId: BATCH_ID }
}

// ------------------------------------------------------------
// 路径二：补取件仅可查看 → 同批待核单（原签发部门受控接办）
// ------------------------------------------------------------

export function createPendingOrder(state: ContinuationState, input: SubmitBatchInput = {}): OpResult & { orderId?: string } {
  const closed = assertBatchOpen(state)
  if (closed) return closed
  const existing = state.pendingOrders.find((order) => order.status !== '已续办')
  if (existing) return { ok: false, message: `同批待核单 ${existing.id} 已在原签发部门接办流程中，不得重复开单` }
  if (!state.clerkCheck.checked || !state.clerkCheck.receiptId) {
    return { ok: false, message: '请先由当班校印员核回北校原签发回执，再开具待核单' }
  }
  if (state.mode !== 'view-only') {
    return { ok: false, message: '当前补取件可随回执作为校改依据，应走「凭回执当次办结」，无需开待核单' }
  }
  const receipt = state.receipts.find((item) => item.id === state.clerkCheck.receiptId)
  if (!receipt) return { ok: false, message: '核回的回执已不存在' }
  const pendingUnits = state.stockUnits.filter((unit) => unit.status === '待校改')
  if (pendingUnits.length !== STOCK_COUNT) return { ok: false, message: '待核期间 20 份存量必须仍为待校改，批次状态异常' }

  const clerkName = input.clerkName?.trim() || state.clerkCheck.clerkName || CURRENT_CLERK
  const order: PendingOrder = {
    id: PENDING_ORDER_ID,
    edition: state.printRegistration.edition,
    volumeCode: receipt.volumeCode,
    approvedFullTitle: receipt.approvedFullTitle,
    count: pendingUnits.length,
    stockUnitIds: pendingUnits.map((unit) => unit.id),
    receiptId: receipt.id,
    originalIssuer: receipt.issuer,
    issuingDepartment: receipt.issuingDepartment,
    authorizationId: receipt.authorizationId,
    authorizationScope: receipt.authorizationScope,
    itemAccess: 'view-only',
    status: '待接办',
    createdBy: clerkName,
    createdAt: nowIso(),
    departmentConfirmation: null,
    resumedBy: null,
    resumedAt: null,
    batchId: null,
  }
  state.pendingOrders.push(order)
  addEvent(
    state,
    makeEvent(
      clerkName,
      '开具同批待核单（原签发部门受控接办）',
      `补取件只能查看、不能作为提交依据；开具待核单 ${order.id}，关联原回执 ${receipt.id} 与同批 ${order.count} 份待校改存量卷，受控移交 ${order.issuingDepartment}。待核期间原印制登记的 20 份仍为待校改，不得仅恢复文件即记已校改。`,
      'warn',
    ),
  )
  return { ok: true, message: `已生成同批待核单 ${order.id}，由${order.issuingDepartment}受控接办；20 份仍为待校改`, orderId: order.id }
}

export interface ConfirmDepartmentInput {
  orderId?: string
  confirmer?: string
}

/** 原签发部门确认：停发只限新发；原件适用这批存量。 */
export function confirmDepartmentOrder(state: ContinuationState, input: ConfirmDepartmentInput = {}): OpResult {
  const order =
    (input.orderId ? state.pendingOrders.find((item) => item.id === input.orderId) : undefined) ??
    state.pendingOrders.find((item) => item.status === '待接办') ??
    state.pendingOrders.find((item) => item.status === '部门已确认') ??
    state.pendingOrders[state.pendingOrders.length - 1]
  if (!order) return { ok: false, message: '没有待接办的同批待核单' }
  if (order.status === '已续办') return { ok: true, message: `待核单 ${order.id} 已续办完成` }
  if (order.status === '部门已确认') return { ok: true, message: `部门已确认待核单 ${order.id}，可从待核原单续办` }
  const confirmer = input.confirmer?.trim() || DEPT_CONFIRMER
  order.status = '部门已确认'
  order.departmentConfirmation = {
    confirmedBy: confirmer,
    at: nowIso(),
    findings: [
      `停发只限新发：${order.edition} 印次的停止决定不溯及北校停发前已签发的 ${order.receiptId} 与本批存量。`,
      `GA-Q01 原批准原件（回执 ${order.receiptId} 锁定的完整卷题与批准正文）适用本批 ${order.count} 份同印次存量卷校改。`,
    ],
    note: '部门受控接办确认：原签发人、原授权范围与原件保持不变；续办不得增加印制量或新签发记录。',
  }
  addEvent(
    state,
    makeEvent(
      confirmer,
      '原签发部门确认接办',
      `待核单 ${order.id} 经${confirmer}确认两项事实：①停发只限新发；②GA-Q01 原件适用本批 ${order.count} 份存量。校印员可从待核原单续办。`,
      'success',
    ),
  )
  return { ok: true, message: `原签发部门已确认待核单 ${order.id}：停发只限新发，原件适用本批 20 份` }
}

export interface ResumeOrderInput {
  orderId?: string
  clerkName?: string
}

/** 路径二收尾：下一班校印员从待核原单续办 20 份。 */
export function resumeBatchFromOrder(state: ContinuationState, input: ResumeOrderInput = {}): OpResult & { batchId?: string } {
  const closed = assertBatchOpen(state)
  if (closed) return closed
  const order =
    state.pendingOrders.find((item) => item.id === input.orderId) ??
    state.pendingOrders.find((item) => item.status === '部门已确认')
  if (!order) return { ok: false, message: '没有可续办的待核原单（需先由原签发部门确认）' }
  if (order.status === '待接办') {
    return { ok: false, message: '原签发部门尚未确认「停发只限新发、原件适用本批存量」，不能续办' }
  }
  if (order.status === '已续办') return { ok: false, message: `待核单 ${order.id} 已续办，同批只办一次` }
  const receipt = state.receipts.find((item) => item.id === order.receiptId)
  if (!receipt) return { ok: false, message: '待核单关联的原回执缺失' }
  const pendingUnits = state.stockUnits.filter((unit) => unit.status === '待校改')
  if (pendingUnits.length !== order.count) return { ok: false, message: '待核单份数与当前待校改存量不一致' }
  const submitter = input.clerkName?.trim() || '下一班校印员·周禾'
  const completedAt = nowIso()
  for (const unit of state.stockUnits) {
    unit.status = '已校改'
    unit.correctedBy = submitter
    unit.correctedAt = completedAt
  }
  state.correctionBatch = {
    id: BATCH_ID,
    kind: 'pending-resume',
    count: order.count,
    receiptId: order.receiptId,
    pendingOrderId: order.id,
    checkedBy: state.clerkCheck.clerkName || order.createdBy,
    submittedBy: submitter,
    completedAt,
    unitIds: state.stockUnits.map((unit) => unit.id),
  }
  order.status = '已续办'
  order.resumedBy = submitter
  order.resumedAt = completedAt
  order.batchId = state.correctionBatch.id
  addEvent(
    state,
    makeEvent(
      submitter,
      '从待核原单续办20份校改办结',
      `下一班校印员 ${submitter} 从待核原单 ${order.id} 续办，凭同一回执 ${order.receiptId} 办结 ${order.count} 份；原件、原签发人 ${order.originalIssuer}、原授权范围均保留；未增加印制量（${state.printRegistration.printedQuantity}）或新签发记录。`,
      'success',
      completedAt,
    ),
  )
  return { ok: true, message: `已从待核原单 ${order.id} 续办并办结 20 份（批次 ${BATCH_ID}），同批仅记一次`, batchId: BATCH_ID }
}

// ------------------------------------------------------------
// 回查 / 不变量
// ------------------------------------------------------------

export interface RecheckReport {
  receiptExists: boolean
  receiptId: string | null
  approvedFullTitle: string
  issuer: string
  issuingDepartment: string
  authorizationId: string
  authorizationScope: string
  originalItemPreserved: boolean
  originalBodyMarker: string | null
  batchRecordCount: number
  correctedCount: number
  pendingCount: number
  recordedOnce: boolean
  printedQuantity: number
  printedQuantityUnchanged: boolean
  issuanceRecordCount: number
  newIssuanceDuringContinuation: boolean
  pendingOrderCount: number
  activePendingOrder: PendingOrder | null
}

export function buildRecheckReport(state: ContinuationState): RecheckReport {
  const receipt = state.receipts.find((item) => item.id === state.clerkCheck.receiptId) ?? state.receipts[0] ?? null
  const corrected = state.stockUnits.filter((unit) => unit.status === '已校改')
  const batch = state.correctionBatch
  const recordedOnce =
    !!batch &&
    corrected.length === STOCK_COUNT &&
    batch.unitIds.length === STOCK_COUNT &&
    new Set(batch.unitIds).size === STOCK_COUNT &&
    state.stockUnits.every((unit) => unit.correctedBy === batch.submittedBy)
  const activePendingOrder =
    state.pendingOrders.find((order) => order.status === '待接办' || order.status === '部门已确认') ?? null
  // 续办阶段不得新增签发记录：初始签发恰好 1 条且都指向阶段一回执。
  const issuanceForContinuation = state.issuanceRecords.filter((record) => record.source !== '初始签发')
  return {
    receiptExists: !!receipt,
    receiptId: receipt?.id ?? null,
    approvedFullTitle: receipt?.approvedFullTitle ?? '',
    issuer: receipt?.issuer ?? '',
    issuingDepartment: receipt?.issuingDepartment ?? '',
    authorizationId: receipt?.authorizationId ?? '',
    authorizationScope: receipt?.authorizationScope ?? '',
    originalItemPreserved: !!receipt && !!findVolume(state, receipt.volumeCode) && receipt.approvedBody === findVolume(state, receipt.volumeCode)?.approvedBody,
    originalBodyMarker: receipt?.approvedMarker ?? null,
    batchRecordCount: batch ? 1 : 0,
    correctedCount: corrected.length,
    pendingCount: state.stockUnits.length - corrected.length,
    recordedOnce,
    printedQuantity: state.printRegistration.printedQuantity,
    printedQuantityUnchanged: state.printRegistration.printedQuantity === PRINTED_QUANTITY,
    issuanceRecordCount: state.issuanceRecords.length,
    newIssuanceDuringContinuation: issuanceForContinuation.length > 0,
    pendingOrderCount: state.pendingOrders.length,
    activePendingOrder,
  }
}

/** 学校端内容安全断言：交付 DOM/HTML 只能含本卷获准正文，不得含近似卷与内部备注。 */
export function assertSchoolContentSafe(state: ContinuationState, receipt: Receipt, htmlOrText: string): { safe: boolean; leaks: string[] } {
  const forbidden: string[] = []
  const sibling = findVolume(state, VOLUME_GAQ010)
  if (sibling) {
    for (const token of [VOLUME_GAQ010, sibling.fullTitle, '苍梧双塔', sibling.approvedMarker, sibling.internalNote]) {
      if (token && htmlOrText.includes(token)) forbidden.push(token)
    }
  }
  for (const token of ['内部备注', '禁止外发', '编辑内部备注']) {
    if (htmlOrText.includes(token)) forbidden.push(token)
  }
  const volume = findVolume(state, receipt.volumeCode)
  if (volume && !htmlOrText.includes(volume.approvedMarker)) {
    // 纯文本场景下标签可能被剥离，标记本身是纯文本，应当仍在。
    forbidden.push(`缺少获准正文标记 ${volume.approvedMarker}`)
  }
  return { safe: forbidden.length === 0, leaks: forbidden }
}
