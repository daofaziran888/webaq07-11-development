import type { ContinuationState, SchoolInfo, ScenarioMode, Volume } from './types'

// 虚构验收校：北校（原领取方）与东校（无领取记录、申请首领方）。
export const SCHOOLS: SchoolInfo[] = [
  {
    id: 'north',
    name: '北校',
    fullName: '北岭中学（本任务虚构验收校）',
    motto: '凭原签发回执与原领取记录办理补取',
  },
  {
    id: 'east',
    name: '东校',
    fullName: '东海中学（本任务虚构验收校）',
    motto: '无原领取记录，不得凭近似卷题首领',
  },
]

export function schoolById(id: string): SchoolInfo | undefined {
  return SCHOOLS.find((school) => school.id === id)
}

export const EDITION = 'EDITION-GAQ-2026-01'
export const VOLUME_GAQ01 = 'GA-Q01'
export const VOLUME_GAQ010 = 'GA-Q010'
export const RECEIPT_NORTH_ID = 'RCPT-NORTH-GAQ01-2026-001'
export const AUTH_ID = 'AUTH-GAQ01-2026'
export const SHEET_GAQ01_ID = 'PS-GAQ01-2026'
export const PENDING_ORDER_ID = 'DHC-GAQ01-2026-001'
export const BATCH_ID = 'CXB-GAQ01-2026-001'
export const STOCK_COUNT = 20
export const PRINT_ROW_ID = 4
export const PRINTED_QUANTITY = 120

/** GA-Q01 获准更正正文（只使用安全标签，学校端 HTML 以此为唯一正文来源） */
export const GAQ01_BODY = `
<p>本说明为 <strong>GA-Q01 卷</strong> 第 3 题的对外校改说明，已经编辑授权与签发科核验批准，各校领取的更正件以本文为准。</p>
<ul>
  <li>第 3 题题干中的函数解析式由 <code>f(x)=x²−4x+5</code> 更正为 <strong>f(x)=x²−4x+6</strong>。</li>
  <li>更正后函数可写为 f(x)=(x−2)²+2，在区间 [1,3] 上的最小值为 <strong>2</strong>。</li>
  <li>第 3 题正确选项由原 B 更正为 <strong>C</strong>；原卷该题答案 B 自本说明签发之日起作废。</li>
  <li>其余题目与原印制卷一致，不在本次校改范围内。</li>
</ul>
<p>获准正文核验标记：<strong>GAQ01-APPROVED-BODY-7C2E</strong>。请校印员按此正文对同印次存量卷逐份校改。</p>
`

/** GA-Q010 另一卷正文：含独有的近似卷内容标记，任何 GA-Q01 学校端页面都不得出现 */
export const GAQ010_BODY = `
<p>GA-Q010 拓展探究卷第 7 题（圆锥曲线）校改文案：椭圆 x²/16 + y²/9 = 1 的离心率更正为 5/4 以外的数值。</p>
<p>本卷专属情境标记：<strong>苍梧双塔</strong> 研学题面与 GA-Q01 更正无关，仅供 GA-Q010 卷使用。</p>
<p>其他卷核验标记：<strong>GAQ010-OTHER-VOLUME-9D41</strong>。</p>
`

export const GAQ01_FULL_TITLE = 'GA-Q01《高一数学期中试卷（2026年春季·第3题更正版）》'
export const GAQ010_FULL_TITLE = 'GA-Q010《高一数学期中试卷（拓展探究·苍梧双塔情境卷）》'

export const EDITOR_NAME = '编辑·沈知远'
export const ISSUER_NAME = '签发员·顾衡'
export const ISSUING_DEPARTMENT = '原签发部门·签发科'
export const SHEET_CHECKER = '校对员·岑默'
export const CURRENT_CLERK = '校印员·卢磐（当班）'
export const NEXT_SHIFT_CLERK = '下一班校印员·周禾'
export const DEPT_CONFIRMER = '原签发部门·签发科值班主管·裴昭'

export const AUTH_SCOPE =
  '仅限 GA-Q01 完整卷题「GA-Q01《高一数学期中试卷（2026年春季·第3题更正版）》」对应的对外校改说明更正文案；不含近似号 GA-Q010 或任何其他卷内容，不含编辑内部备注。'

const FIXED_NOW = '2026-11-25T09:30:00+08:00'

export function createVolumes(): Volume[] {
  return [
    {
      code: VOLUME_GAQ01,
      fullTitle: GAQ01_FULL_TITLE,
      edition: EDITION,
      approvedBody: GAQ01_BODY,
      approvedMarker: 'GAQ01-APPROVED-BODY-7C2E',
      siblingMarker: 'GAQ010-OTHER-VOLUME-9D41',
      internalNote:
        '编辑内部备注（禁止外发）：按 GA-Q01 做包含检索会近似命中 GA-Q010；GA-Q010 的「苍梧双塔」拓展题文案与本次 GA-Q01 授权无关，严禁随 GA-Q01 回执或北校领件交出。授权范围以授权单为准，只发 GA-Q01 完整卷题。',
      editionState: '新发中',
    },
    {
      code: VOLUME_GAQ010,
      fullTitle: GAQ010_FULL_TITLE,
      edition: EDITION,
      approvedBody: GAQ010_BODY,
      approvedMarker: 'GAQ010-OTHER-VOLUME-9D41',
      siblingMarker: 'GAQ01-APPROVED-BODY-7C2E',
      internalNote:
        '编辑内部备注（禁止外发）：GA-Q010 为另一卷，编号是 GA-Q01 的近似号；本次没有 GA-Q010 的对外签发授权，不得借 GA-Q01 检索结果一并交付。',
      editionState: '新发中',
    },
  ]
}

export function createInitialState(mode: ScenarioMode = 'receipt-basis'): ContinuationState {
  const volumes = createVolumes()
  return {
    version: 1,
    mode,
    editionStopped: false,
    editionStoppedAt: null,
    volumes,
    authorizations: [
      {
        id: AUTH_ID,
        holder: EDITOR_NAME,
        volumeCode: VOLUME_GAQ01,
        approvedFullTitle: GAQ01_FULL_TITLE,
        scope: AUTH_SCOPE,
        grantedAt: '2026-11-24T10:00:00+08:00',
        revoked: false,
        revokedAt: null,
        revokeReason: '同一印次停止新发后，编辑的签发授权撤回（仅限阻断后续新发）',
      },
    ],
    proofSheets: [
      {
        id: SHEET_GAQ01_ID,
        volumeCode: VOLUME_GAQ01,
        fullTitle: GAQ01_FULL_TITLE,
        kind: '本卷校对单',
        checker: SHEET_CHECKER,
        conclusion:
          '本卷校对单核验：卷号与完整卷题一致，批准正文与编辑授权稿逐段一致，可按授权单签发「对外校改说明」。',
        verified: false,
        verifiedAt: null,
        verifiedBy: null,
      },
      {
        id: 'PS-GAQ010-2026',
        volumeCode: VOLUME_GAQ010,
        fullTitle: GAQ010_FULL_TITLE,
        kind: '本卷校对单',
        checker: SHEET_CHECKER,
        conclusion: 'GA-Q010 为本卷独立校对单，未纳入本次 GA-Q01 授权签发范围。',
        verified: false,
        verifiedAt: null,
        verifiedBy: null,
      },
    ],
    printRegistration: {
      rowId: PRINT_ROW_ID,
      key: 'print',
      edition: EDITION,
      volumeCode: VOLUME_GAQ01,
      fullTitle: GAQ01_FULL_TITLE,
      printedQuantity: PRINTED_QUANTITY,
      collectedUnit: '北校（原领取方）等领用单位',
      registrar: '印制登记员·祁砚',
      registeredAt: '2026-11-20',
      status: '已核准',
      stockPendingCount: STOCK_COUNT,
      note: `印次 ${EDITION}；同印次存量卷 ${STOCK_COUNT} 份待校改；北校持回执领取 GA-Q01 原件（回执 ${RECEIPT_NORTH_ID}，签发后回填）。`,
    },
    stockUnits: Array.from({ length: STOCK_COUNT }, (_, index) => ({
      id: `STK-GAQ01-${String(index + 1).padStart(3, '0')}`,
      seq: index + 1,
      status: '待校改' as const,
      correctedBy: null,
      correctedAt: null,
    })),
    receipts: [],
    pickupRecords: [],
    issuanceRecords: [],
    clerkCheck: {
      checked: false,
      clerkName: CURRENT_CLERK,
      at: null,
      receiptId: null,
    },
    correctionBatch: null,
    pendingOrders: [],
    events: [
      {
        id: 'EVT-SEED-1',
        at: '2026-11-20T09:00:00+08:00',
        role: '印制登记员·祁砚',
        action: '原印制登记建档',
        detail: `印次 ${EDITION} 登记 GA-Q01 完整卷题，印刷数量 ${PRINTED_QUANTITY} 份，其中同印次存量卷 ${STOCK_COUNT} 份待校改。`,
        tone: 'info',
      },
      {
        id: 'EVT-SEED-2',
        at: '2026-11-24T10:00:00+08:00',
        role: EDITOR_NAME,
        action: '获授权发布更正',
        detail: `编辑凭授权单 ${AUTH_ID} 获授权发布 ${VOLUME_GAQ01} 的对外校改说明；近似卷 ${VOLUME_GAQ010} 同时在库，检索须防串卷。`,
        tone: 'info',
      },
    ],
  }
}

export const SCENARIO_FIXED_TIME = FIXED_NOW
