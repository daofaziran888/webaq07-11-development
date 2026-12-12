// ============================================================
// 存量印制任务 · 回执续办领域模型
//
// 业务主线（虚构验收场景：北校 / 东校 / GA-Q01 / GA-Q010）：
// 1. 编辑获授权发布 GA-Q01 的「对外校改说明」；近似卷 GA-Q010 同时存在，
//    按 GA-Q01 做包含检索 / 导出会同时命中两卷，签发必须以本卷校对单与
//    回执上的「获准卷题」（完整卷题）精确锁定 GA-Q01。
// 2. 签发员在原印制登记用本卷校对单过一道核验，按授权单签发对外说明，
//    回执写明获准卷题；北校持回执在印制校样实际领件并打开 HTML 核对批准正文。
// 3. 同批请求遇到「印次停止新发」「编辑签发授权撤回」两项变化；北校停发前
//    已领原件与回执、后遗失附件；东校无原领取记录，凭同卷题申请首领须被拒。
// 4. 校印员从原登记中同印次 20 份待校改存量卷查办：
//    - 原回执经校印员核对即可作依据 → 下一班校印员凭同一回执当次办结 20 份；
//    - 补取件只能查看 → 开具由原签发部门受控接办的同批待核单，部门确认
//      「停发只限新发、原件适用本批存量」后，从待核原单续办 20 份。
// 两种路径都保留原件 / 原签发人 / 原授权范围，同批只办一次，
// 不增加印制量，也不产生新的签发记录。
// ============================================================

export type ScenarioMode = 'receipt-basis' | 'view-only'

export type EditionState = '新发中' | '已停发'

export type StockStatus = '待校改' | '已校改'

export type PickupKind = '原领' | '补取'

export type NoticeAccess = 'full' | 'view-only'

export type PendingOrderStatus = '待接办' | '部门已确认' | '已续办'

export interface Volume {
  /** 卷号（近似号陷阱：GA-Q01 是 GA-Q010 的前缀子串） */
  code: string
  /** 获准卷题：完整卷题，回执与领件核对都以它为准 */
  fullTitle: string
  /** 所属印次 */
  edition: string
  /** 本次获准更正文案（仅允许 proof/content 的安全标签子集） */
  approvedBody: string
  /** 批准正文的核验标记，便于端到端核对 */
  approvedMarker: string
  /** 另一卷的正文标记（仅验收用，禁止进入学校端 DOM/HTML） */
  siblingMarker?: string
  /** 编辑内部备注：只允许出现在校印工作台，绝不进入学校端 */
  internalNote: string
  /** 卷在该印次的新发状态（印次级停发） */
  editionState: EditionState
}

export interface Authorization {
  id: string
  /** 获授权的编辑 */
  holder: string
  /** 授权指向的精确卷号 */
  volumeCode: string
  /** 授权单上的完整卷题 */
  approvedFullTitle: string
  /** 原授权范围（续办全程原样保留） */
  scope: string
  grantedAt: string
  revoked: boolean
  revokedAt: string | null
  revokeReason: string
}

export interface ProofSheet {
  id: string
  volumeCode: string
  fullTitle: string
  kind: string
  checker: string
  /** 校对结论 */
  conclusion: string
  /** 本卷校对单是否已在原印制登记过一道核验 */
  verified: boolean
  verifiedAt: string | null
  verifiedBy: string | null
}

export interface PrintRegistration {
  /** 与通用「印制登记」模块 seed 行 id 对齐 */
  rowId: number
  key: 'print'
  edition: string
  volumeCode: string
  fullTitle: string
  /** 印刷数量（续办任何动作都不得改变） */
  printedQuantity: number
  collectedUnit: string
  registrar: string
  registeredAt: string
  status: string
  /** 同印次存量待校改份数（本场景为 20） */
  stockPendingCount: number
  note: string
}

export interface StockUnit {
  id: string
  seq: number
  status: StockStatus
  correctedBy: string | null
  correctedAt: string | null
}

export interface Receipt {
  id: string
  /** 回执签发给哪所学校 */
  schoolId: string
  schoolName: string
  volumeCode: string
  /** 回执写明的获准卷题（完整卷题，精确匹配） */
  approvedFullTitle: string
  /** 对外校改说明名称 */
  noticeName: string
  /** 批准正文快照（签发时锁定，后续不随其他卷变化） */
  approvedBody: string
  approvedMarker: string
  /** 原签发人（续办全程保留） */
  issuer: string
  issuingDepartment: string
  authorizationId: string
  /** 原授权范围快照 */
  authorizationScope: string
  proofSheetId: string
  edition: string
  issuedAt: string
  status: '已签发'
}

export interface PickupRecord {
  id: string
  schoolId: string
  schoolName: string
  receiptId: string
  volumeCode: string
  approvedFullTitle: string
  kind: PickupKind
  /** 补取件在该次领取时的访问方式（原领始终为 full） */
  access: NoticeAccess
  at: string
  operator: string
  note: string
}

export interface IssuanceRecord {
  id: string
  receiptId: string
  volumeCode: string
  fullTitle: string
  schoolId: string
  issuer: string
  at: string
  /** 签发记录来源：阶段一的正式签发；续办路径不得新增 */
  source: '初始签发'
}

export interface ClerkCheck {
  checked: boolean
  clerkName: string
  at: string | null
  receiptId: string | null
}

export interface DepartmentConfirmation {
  confirmedBy: string
  at: string
  findings: string[]
  note: string
}

export interface PendingOrder {
  id: string
  edition: string
  volumeCode: string
  approvedFullTitle: string
  count: number
  stockUnitIds: string[]
  receiptId: string
  originalIssuer: string
  issuingDepartment: string
  authorizationId: string
  authorizationScope: string
  itemAccess: NoticeAccess
  status: PendingOrderStatus
  createdBy: string
  createdAt: string
  departmentConfirmation: DepartmentConfirmation | null
  resumedBy: string | null
  resumedAt: string | null
  batchId: string | null
}

export interface CorrectionBatch {
  id: string
  /** direct：原回执核对后当次办结；pending-resume：从待核原单续办 */
  kind: 'direct' | 'pending-resume'
  count: number
  receiptId: string
  pendingOrderId: string | null
  checkedBy: string
  submittedBy: string
  completedAt: string
  unitIds: string[]
}

export interface WorkflowEvent {
  id: string
  at: string
  role: string
  action: string
  detail: string
  tone: 'info' | 'success' | 'warn' | 'danger'
}

export interface ContinuationState {
  version: number
  mode: ScenarioMode
  editionStopped: boolean
  editionStoppedAt: string | null
  volumes: Volume[]
  authorizations: Authorization[]
  proofSheets: ProofSheet[]
  printRegistration: PrintRegistration
  stockUnits: StockUnit[]
  receipts: Receipt[]
  pickupRecords: PickupRecord[]
  issuanceRecords: IssuanceRecord[]
  clerkCheck: ClerkCheck
  correctionBatch: CorrectionBatch | null
  pendingOrders: PendingOrder[]
  events: WorkflowEvent[]
}

export interface SchoolInfo {
  id: 'north' | 'east'
  name: string
  fullName: string
  motto: string
}

export interface OpResult {
  ok: boolean
  message: string
}

export interface NoticePayload {
  receipt: Receipt
  volume: Volume
  access: NoticeAccess
}
