// @ts-nocheck
import { describe, it, expect, vi } from 'vitest'
import type { EntryRow } from '@/data/types'

// 使用 vi.hoisted 确保 mock 数据在 vi.mock 提升前可用
const { mockData } = vi.hoisted(() => {
  const data: Record<string, EntryRow[]> = {
    question: [
      { id: 1, status: '已核准', pending: false, abnormal: false, '题目标题': 'Q1', '题目正文': '正文1', '试卷编号': 'P001', '题目标识': 'Q001', '题目编号': 'Q001', '经手审校员': '张三', '登记日期': '2026-01-01', '备注': '' },
      { id: 2, status: '已核准', pending: false, abnormal: false, '题目标题': 'Q2', '题目正文': '正文2', '试卷编号': 'P001', '题目标识': 'Q002', '题目编号': 'Q002', '经手审校员': '张三', '登记日期': '2026-01-01', '备注': '' },
      { id: 3, status: '已核准', pending: false, abnormal: false, '题目标题': 'Q3', '题目正文': '正文3', '试卷编号': 'P002', '题目标识': 'Q003', '题目编号': 'Q003', '经手审校员': '李四', '登记日期': '2026-01-02', '备注': '' },
    ],
    option: [
      { id: 1, status: '已核准', pending: false, abnormal: false, '题目编号': 'Q001', '选项编号': 'A', '选项内容': 'A', '试卷编号': 'P001', '选项标识': 'OPT-A', '经手审校员': '张三', '登记日期': '2026-01-01', '备注': '' },
      { id: 2, status: '已核准', pending: false, abnormal: false, '题目编号': 'Q001', '选项编号': 'B', '选项内容': 'B', '试卷编号': 'P001', '选项标识': 'OPT-B', '经手审校员': '张三', '登记日期': '2026-01-01', '备注': '' },
      { id: 3, status: '已核准', pending: false, abnormal: false, '题目编号': 'Q001', '选项编号': 'C', '选项内容': 'C', '试卷编号': 'P001', '选项标识': 'OPT-C', '经手审校员': '张三', '登记日期': '2026-01-01', '备注': '' },
      { id: 4, status: '已核准', pending: false, abnormal: false, '题目编号': 'Q001', '选项编号': 'D', '选项内容': 'D', '试卷编号': 'P001', '选项标识': 'OPT-D', '经手审校员': '张三', '登记日期': '2026-01-01', '备注': '' },
    ],
    answer: [
      { id: 1, status: '已核准', pending: false, abnormal: false, '题目编号': 'Q001', '正确答案': 'B', '评分规则': '每题2分', '答案标识': 'ANS-001', '经手审校员': '张三', '登记日期': '2026-01-01', '备注': '' },
      { id: 2, status: '已核准', pending: false, abnormal: false, '题目编号': 'Q002', '正确答案': 'X', '评分规则': '每题1分', '答案标识': 'ANS-002', '经手审校员': '张三', '登记日期': '2026-01-01', '备注': '' },
    ],
    correction: [
      { id: 1, status: '已核准', pending: false, abnormal: false, '题目编号': 'Q001', '意见类型': '文字错误', '意见内容': '原文→修改后文本', '意见标识': 'COR-001', '经手审校员': '张三', '登记日期': '2026-01-02', '备注': '' },
      { id: 2, status: '已核准', pending: false, abnormal: false, '题目编号': 'Q002', '意见类型': '知识错误', '意见内容': '错误描述', '意见标识': 'COR-002', '经手审校员': '李四', '登记日期': '2026-01-02', '备注': '' },
      { id: 3, status: '已核准', pending: false, abnormal: false, '题目编号': 'Q003', '意见类型': '格式错误', '意见内容': '需调整格式', '意见标识': 'COR-003', '经手审校员': '王五', '登记日期': '2026-01-03', '备注': '' },
    ],
    knowledge: [
      { id: 1, status: '已核准', pending: false, abnormal: false, '题目编号': 'Q001', '知识点名称': '二次函数', '认知层次': '理解', '标注标识': 'KW-001', '经手审校员': '张三', '登记日期': '2026-01-01', '备注': '' },
      { id: 2, status: '已核准', pending: false, abnormal: false, '题目编号': 'Q002', '知识点名称': '二次函数', '认知层次': '理解', '标注标识': 'KW-002', '经手审校员': '张三', '登记日期': '2026-01-01', '备注': '' },
      { id: 3, status: '已核准', pending: false, abnormal: false, '题目编号': 'Q003', '知识点名称': '二次函数', '认知层次': '应用', '标注标识': 'KW-003', '经手审校员': '李四', '登记日期': '2026-01-02', '备注': '' },
    ],
    difficulty: [
      { id: 1, status: '已核准', pending: false, abnormal: false, '题目编号': 'Q001', '预估难度': '易', '区分度指标': '0.45', '难度标识': 'DIF-001', '经手审校员': '张三', '登记日期': '2026-01-01', '备注': '' },
      { id: 2, status: '已核准', pending: false, abnormal: false, '题目编号': 'Q002', '预估难度': '中', '区分度指标': '0.35', '难度标识': 'DIF-002', '经手审校员': '张三', '登记日期': '2026-01-01', '备注': '' },
      { id: 3, status: '已核准', pending: false, abnormal: false, '题目编号': 'Q003', '预估难度': '难', '区分度指标': '0.40', '难度标识': 'DIF-003', '经手审校员': '李四', '登记日期': '2026-01-02', '备注': '' },
    ],
    paper: [
      { id: 1, status: '已核准', pending: false, abnormal: false, '试卷编号': 'P001', '组卷方案': '高考标准', '总分值': '100', '试卷标识': 'PAP-001', '经手审校员': '张三', '登记日期': '2026-01-03', '备注': '' },
      { id: 2, status: '拟稿', pending: true, abnormal: false, '试卷编号': 'P002', '组卷方案': '月考标准', '总分值': '60', '试卷标识': 'PAP-002', '经手审校员': '李四', '登记日期': '2026-01-04', '备注': '' },
    ],
    trace: [
      { id: 1, status: '已核准', pending: false, abnormal: false, '题目编号': 'Q001', '修改前文本': '原文本', '修改后文本': '新文本', '痕迹标识': 'TRC-001', '经手审校员': '张三', '登记日期': '2026-01-02', '备注': '' },
      { id: 2, status: '拟稿', pending: true, abnormal: false, '题目编号': 'Q002', '修改前文本': '原文本2', '修改后文本': '新文本2', '痕迹标识': 'TRC-002', '经手审校员': '李四', '登记日期': '2026-01-02', '备注': '' },
      { id: 3, status: '已核准', pending: false, abnormal: false, '题目编号': 'Q003', '修改前文本': '旧', '修改后文本': '', '痕迹标识': 'TRC-003', '经手审校员': '王五', '登记日期': '2026-01-03', '备注': '' },
    ],
    review: [
      { id: 1, status: '已核准', pending: false, abnormal: false, '题目编号': 'Q001', '复核结论': '通过', '复核日期': '2026-01-03', '复核标识': 'REV-001', '经手审校员': '张三', '登记日期': '2026-01-03', '备注': '' },
      { id: 2, status: '已核准', pending: false, abnormal: false, '题目编号': 'Q002', '复核结论': '不通过', '复核日期': '2026-01-03', '复核标识': 'REV-002', '经手审校员': '李四', '登记日期': '2026-01-03', '备注': '' },
    ],
    origin: [
      { id: 1, status: '已核准', pending: false, abnormal: false, '题目编号': 'Q001', '来源年份': '2024', '原始出处': '高考真题', '来源标识': 'ORG-001', '经手审校员': '张三', '登记日期': '2026-01-01', '备注': '' },
      { id: 2, status: '已核准', pending: false, abnormal: false, '题目编号': 'Q002', '来源年份': '2015', '原始出处': '教材习题', '来源标识': 'ORG-002', '经手审校员': '张三', '登记日期': '2026-01-01', '备注': '' },
    ],
    seal: [
      { id: 1, status: '已核准', pending: false, abnormal: false, '试卷编号': 'P001', '密级标签': '机密', '启用时间': '2026-01-01', '密封标识': 'SEAL-001', '经手审校员': '张三', '登记日期': '2026-01-01', '备注': '' },
    ],
    print: [
      { id: 1, status: '已核准', pending: false, abnormal: false, '试卷编号': 'P001', '印刷数量': '400', '领用单位': '教务处', '印制标识': 'PRT-001', '经手审校员': '张三', '登记日期': '2026-01-03', '备注': '' },
    ],
    recall: [
      { id: 1, status: '已核准', pending: false, abnormal: false, '试卷编号': 'P001', '回收数量': '300', '销毁日期': '2026-06-01', '回收标识': 'RCL-001', '经手审校员': '张三', '登记日期': '2026-06-01', '备注': '' },
    ],
    type: [
      { id: 1, status: '已核准', pending: false, abnormal: false, '分类名称': '单选题', '答题方式': '选择', '计分规则': '每题2分', '分类标识': 'TYP-001', '经手审校员': '张三', '登记日期': '2026-01-01', '备注': '' },
      { id: 2, status: '已核准', pending: false, abnormal: false, '分类名称': '多选题', '答题方式': '多选', '计分规则': '每题4分', '分类标识': 'TYP-002', '经手审校员': '张三', '登记日期': '2026-01-01', '备注': '' },
      { id: 3, status: '已核准', pending: false, abnormal: false, '分类名称': '解答题', '答题方式': '书写', '计分规则': '每题10分', '分类标识': 'TYP-003', '经手审校员': '李四', '登记日期': '2026-01-02', '备注': '' },
    ],
    layout: [
      { id: 1, status: '已核准', pending: false, abnormal: false, '试卷编号': 'P001', '题目顺序': 'Q001,Q002', '页面对应': '第一页', '排布标识': 'LAY-001', '经手审校员': '张三', '登记日期': '2026-01-03', '备注': '' },
    ],
    handover: [
      { id: 1, status: '已核准', pending: false, abnormal: false, '试卷编号': 'P001', '交出审校员': '张三', '接手审校员': '李四', '交接标识': 'HOV-001', '经手审校员': '张三', '登记日期': '2026-01-04', '备注': '' },
    ],
    report: [
      { id: 1, status: '已核准', pending: false, abnormal: false, '试卷编号': 'P001', '审校通过率': '85%', '平均难度': '中等', '报表标识': 'RPT-001', '经手审校员': '张三', '登记日期': '2026-01-04', '备注': '' },
    ],
    audit: [
      { id: 1, status: '已核准', pending: false, abnormal: false, '试卷编号': 'P001', '稽核结论': '通过', '稽核日期': '2026-01-04', '稽核标识': 'ADT-001', '经手审校员': '李四', '登记日期': '2026-01-04', '备注': '' },
    ],
  }
  return { mockData: data }
})

// Mock local-store — vi.mock is hoisted, uses vi.hoisted data
vi.mock('@/data/local-store', () => ({
  allRows: () => mockData,
  listRows: (key: string) => mockData[key] ?? [],
  saveRows: vi.fn(),
  resetRows: vi.fn(),
  storageKey: () => 'exam-proof-desk:entries',
}))

import {
  checkAnswerOptionMatch,
  buildCorrectionTrace,
  checkKnowledgeConsistency,
  validatePaperDifficulty,
  getTypeOptionConstraint,
  mapPaperToLayout,
  generateTraceReview,
  validateSealPrintRelation,
  checkPrintRecall,
  checkOriginKnowledgeTimeliness,
  handleReviewRejection,
  computeAuditReportImpact,
  buildHandoverSummary,
  auditChainCheck,
  versionDiffCheck,
  runAllComplianceChecks,
  buildCrossModuleLinkGraph,
  COMPLIANCE_RULES,
} from '@/domain/cross-module'

import * as question from '@/domain/question'
import * as option from '@/domain/option'
import * as answer from '@/domain/answer'
import * as correction from '@/domain/correction'
import * as knowledge from '@/domain/knowledge'
import * as difficulty from '@/domain/difficulty'
import * as paper from '@/domain/paper'
import * as trace from '@/domain/trace'
import * as origin from '@/domain/origin'
import * as review from '@/domain/review'
import * as type from '@/domain/type'
import * as layout from '@/domain/layout'
import * as seal from '@/domain/seal'
import * as print from '@/domain/print'
import * as recall from '@/domain/recall'
import * as handover from '@/domain/handover'
import * as report from '@/domain/report'
import * as aud from '@/domain/audit'
import { domainFor } from '@/domain'

// ============================================================
// Part 1: 领域模块基础测试
// ============================================================
describe('领域模块基础测试', () => {
  describe('question', () => {
    it('validate 缺少题目标题', () => {
      expect(question.validate({})).toContain('题目标题')
    })
    it('validate 全部填满返回空', () => {
      expect(question.validate({ '题目标题': 't', '题目正文': 't', '试卷编号': 'p' })).toEqual([])
    })
    it('actionTarget 核准题目→已核准', () => {
      expect(question.actionTarget('核准题目')).toBe('已核准')
    })
    it('actionTarget 未知动作→undefined', () => {
      expect(question.actionTarget('未知')).toBeUndefined()
    })
  })

  describe('option', () => {
    it('validate 缺少题目编号', () => {
      expect(option.validate({})).toContain('题目编号')
    })
    it('actionTarget 确认选项→已核准', () => {
      expect(option.actionTarget('确认选项')).toBe('已核准')
    })
  })

  describe('answer', () => {
    it('validate 缺少正确答案', () => {
      expect(answer.validate({})).toContain('正确答案')
    })
  })

  describe('correction', () => {
    it('validate 缺少意见内容', () => {
      expect(correction.validate({})).toContain('意见内容')
    })
  })

  describe('knowledge', () => {
    it('validate 缺少认知层次', () => {
      expect(knowledge.validate({})).toContain('认知层次')
    })
  })

  describe('difficulty', () => {
    it('validate 缺少预估难度', () => {
      expect(difficulty.validate({})).toContain('预估难度')
    })
  })

  describe('paper', () => {
    it('validate 缺少组卷方案', () => {
      expect(paper.validate({})).toContain('组卷方案')
    })
  })

  describe('trace', () => {
    it('validate 缺少修改前文本', () => {
      expect(trace.validate({})).toContain('修改前文本')
    })
  })

  describe('origin', () => {
    it('validate 缺少来源年份', () => {
      expect(origin.validate({})).toContain('来源年份')
    })
  })

  describe('review', () => {
    it('validate 缺少复核结论', () => {
      expect(review.validate({})).toContain('复核结论')
    })
  })

  describe('type', () => {
    it('validate 缺少分类名称', () => {
      expect(type.validate({})).toContain('分类名称')
    })
  })

  describe('layout', () => {
    it('validate 缺少试卷编号', () => {
      expect(layout.validate({})).toContain('试卷编号')
    })
  })

  describe('seal', () => {
    it('validate 缺少密级标签', () => {
      expect(seal.validate({})).toContain('密级标签')
    })
  })

  describe('print', () => {
    it('validate 缺少印刷数量', () => {
      expect(print.validate({})).toContain('印刷数量')
    })
  })

  describe('recall', () => {
    it('validate 缺少回收数量', () => {
      expect(recall.validate({})).toContain('回收数量')
    })
  })

  describe('handover', () => {
    it('validate 缺少交出审校员', () => {
      expect(handover.validate({})).toContain('交出审校员')
    })
  })

  describe('report', () => {
    it('validate 缺少审校通过率', () => {
      expect(report.validate({})).toContain('审校通过率')
    })
  })

  describe('audit', () => {
    it('validate 缺少稽核结论', () => {
      expect(aud.validate({})).toContain('稽核结论')
    })
  })

  describe('domainFor', () => {
    it('返回正确模块', () => {
      expect(domainFor('question').MODULE).toBe('question')
    })
    it('不存在模块抛异常', () => {
      expect(() => domainFor('nonexistent')).toThrow()
    })
  })
})

// ============================================================
// Part 2: 跨模块数据流测试
// ============================================================
describe('跨模块数据流测试', () => {
  describe('T1: checkAnswerOptionMatch', () => {
    it('答案B匹配已编排选项', () => {
      const r = checkAnswerOptionMatch('Q001', 'B')
      expect(r.matchedOption).toBe(true)
      expect(r.availableOptions).toContain('B')
    })
    it('答案E不匹配', () => {
      const r = checkAnswerOptionMatch('Q001', 'E')
      expect(r.matchedOption).toBe(false)
    })
    it('边界：无选项编排', () => {
      const r = checkAnswerOptionMatch('Q999', 'A')
      expect(r.matchedOption).toBe(false)
      expect(r.availableOptions).toEqual([])
    })
  })

  describe('T2: buildCorrectionTrace', () => {
    it('含→分隔符正确解析', () => {
      const r = buildCorrectionTrace(mockData.correction[0])
      expect(r.traceBefore).toBe('原文')
      expect(r.traceAfter).toBe('修改后文本')
    })
    it('无分隔符前后一致', () => {
      const r = buildCorrectionTrace(mockData.correction[1])
      expect(r.traceBefore).toBe('错误描述')
      expect(r.traceAfter).toBe('错误描述')
    })
  })

  describe('T3: checkKnowledgeConsistency', () => {
    it('Q001/Q002同为理解，Q003为应用→不一致', () => {
      const r = checkKnowledgeConsistency('二次函数')
      expect(r.isConsistent).toBe(false)
      expect(r.questionIds).toHaveLength(3)
    })
    it('不存在的知识点→isConsistent=true', () => {
      const r = checkKnowledgeConsistency('不存在')
      expect(r.questionIds).toEqual([])
      expect(r.isConsistent).toBe(true)
    })
  })

  describe('T4: validatePaperDifficulty', () => {
    it('P001 2题易+中区分度>0.3', () => {
      const r = validatePaperDifficulty('P001', ['Q001', 'Q002'])
      expect(r.easy).toBe(1)
      expect(r.medium).toBe(1)
    })
  })

  describe('T5: getTypeOptionConstraint', () => {
    it('单选题 requiresOptions=true maxOptions=4', () => {
      const r = getTypeOptionConstraint('单选题')
      expect(r.requiresOptions).toBe(true)
      expect(r.maxOptions).toBe(4)
    })
    it('多选题 maxOptions=8', () => {
      const r = getTypeOptionConstraint('多选题')
      expect(r.requiresOptions).toBe(true)
      expect(r.maxOptions).toBe(8)
    })
    it('解答题 requiresOptions=false', () => {
      const r = getTypeOptionConstraint('解答题')
      expect(r.requiresOptions).toBe(false)
      expect(r.maxOptions).toBe(0)
    })
    it('未知题型默认值', () => {
      const r = getTypeOptionConstraint('填空题')
      expect(r.requiresOptions).toBe(false)
      expect(r.answerMethod).toBe('unknown')
    })
  })

  describe('T6: mapPaperToLayout', () => {
    it('P001有排布记录', () => {
      const r = mapPaperToLayout('P001')
      expect(r.questionOrder).toBe('Q001,Q002')
      expect(r.pageMapping).toBe('第一页')
    })
  })

  describe('T7: generateTraceReview', () => {
    it('已核准痕迹需要复核', () => {
      const r = generateTraceReview(mockData.trace[0])
      expect(r.needReview).toBe(true)
      expect(r.reviewConclusion).toBe('待复核')
    })
    it('拟稿痕迹不需要复核', () => {
      const r = generateTraceReview(mockData.trace[1])
      expect(r.needReview).toBe(false)
    })
  })

  describe('T8: validateSealPrintRelation', () => {
    it('机密级印刷400合规', () => {
      const r = validateSealPrintRelation('P001')
      expect(r.secretLevel).toBe('机密')
      expect(r.allowedMax).toBe(500)
      expect(r.isCompliant).toBe(true)
    })
    it('无密封allowedMax很大', () => {
      const r = validateSealPrintRelation('P002')
      expect(r.allowedMax).toBeGreaterThan(10000)
    })
  })

  describe('T9: checkPrintRecall', () => {
    it('印400回300剩余100需要回收', () => {
      const r = checkPrintRecall('P001')
      expect(r.printQuantity).toBe(400)
      expect(r.recallQuantity).toBe(300)
      expect(r.remaining).toBe(100)
      expect(r.needRecall).toBe(true)
    })
  })

  describe('T10: checkOriginKnowledgeTimeliness', () => {
    it('Q001来源2024年时效满足', () => {
      const r = checkOriginKnowledgeTimeliness('Q001')
      expect(r.sourceYear).toBe('2024')
      expect(r.isTimely).toBe(true)
    })
    it('Q002来源2015年时效不满足', () => {
      const r = checkOriginKnowledgeTimeliness('Q002')
      expect(r.sourceYear).toBe('2015')
      expect(r.isTimely).toBe(false)
    })
  })

  describe('T11: handleReviewRejection', () => {
    it('通过不需要重新审校', () => {
      const r = handleReviewRejection(mockData.review[0])
      expect(r.correctionNeeded).toBe(false)
    })
    it('不通过需要重新审校', () => {
      const r = handleReviewRejection(mockData.review[1])
      expect(r.correctionNeeded).toBe(true)
    })
  })

  describe('T12: computeAuditReportImpact', () => {
    it('稽核通过无负面影响', () => {
      const r = computeAuditReportImpact('P001')
      expect(r.conclusion).toBe('通过')
      expect(r.impactSummary).toContain('负面影响')
    })
  })

  describe('T13: buildHandoverSummary', () => {
    it('P001标注2题，均已审校', () => {
      const r = buildHandoverSummary('P001')
      expect(r.knowledgeAnnotatedCount).toBe(2)
      expect(r.unreviewedCount).toBe(0)
    })
  })
})

// ============================================================
// Part 3: 安全要素测试
// ============================================================
describe('Editorial 安全要素测试', () => {
  describe('S1: auditChainCheck', () => {
    it('Q001审校链完整', () => {
      const r = auditChainCheck('Q001')
      expect(r.hasCorrection).toBe(true)
      expect(r.hasTrace).toBe(true)
      expect(r.hasReview).toBe(true)
      expect(r.chainComplete).toBe(true)
    })
    it('不存在的题目链不完整', () => {
      const r = auditChainCheck('Q999')
      expect(r.chainComplete).toBe(false)
      expect(r.missingSteps).toHaveLength(3)
      expect(r.missingSteps).toContain('审校意见')
    })
  })

  describe('S2: versionDiffCheck', () => {
    it('修改前后非空→modify合规', () => {
      const r = versionDiffCheck(mockData.trace[0])
      expect(r.diffType).toBe('modify')
      expect(r.isCompliant).toBe(true)
    })
    it('修改后为空不合规', () => {
      const r = versionDiffCheck(mockData.trace[2])
      expect(r.isCompliant).toBe(false)
      expect(r.complianceIssue).toBeTruthy()
    })
    it('修改前为空→add', () => {
      const row: EntryRow = { id: 999, status: '已核准', pending: false, abnormal: false, '题目编号': 'Q999', '修改前文本': '', '修改后文本': '新增', '痕迹标识': '', '经手审校员': '', '登记日期': '', '备注': '' }
      expect(versionDiffCheck(row).diffType).toBe('add')
    })
    it('修改后为空→delete', () => {
      const row: EntryRow = { id: 998, status: '已核准', pending: false, abnormal: false, '题目编号': 'Q998', '修改前文本': '删', '修改后文本': '', '痕迹标识': '', '经手审校员': '', '登记日期': '', '备注': '' }
      expect(versionDiffCheck(row).diffType).toBe('delete')
    })
  })

  describe('S3: COMPLIANCE_RULES', () => {
    it('共7条规则', () => {
      expect(COMPLIANCE_RULES).toHaveLength(7)
    })
    const ruleNames = ['审校链完整性', '答案选项匹配', '难度分布合规', '密封印刷合规', '来源时效性', '版本差异合规', '印制回收闭环']
    ruleNames.forEach(name => {
      it(`包含规则: ${name}`, () => {
        expect(COMPLIANCE_RULES.some(r => r.ruleName === name)).toBe(true)
      })
    })
    it('每条check返回布尔值', () => {
      COMPLIANCE_RULES.forEach(r => {
        expect(typeof r.check(mockData)).toBe('boolean')
      })
    })
  })

  describe('runAllComplianceChecks', () => {
    it('返回7条检查结果', () => {
      const results = runAllComplianceChecks()
      expect(results).toHaveLength(7)
      results.forEach(r => {
        expect(r).toHaveProperty('ruleName')
        expect(r).toHaveProperty('passed')
        expect(r).toHaveProperty('description')
      })
    })
  })
})

// ============================================================
// Part 4: 跨模块链接图测试
// ============================================================
describe('buildCrossModuleLinkGraph', () => {
  it('返回15条关系', () => {
    expect(buildCrossModuleLinkGraph()).toHaveLength(15)
  })
  it('每条有四个属性', () => {
    buildCrossModuleLinkGraph().forEach(link => {
      expect(link).toHaveProperty('source_module')
      expect(link).toHaveProperty('target_module')
      expect(link).toHaveProperty('relation')
      expect(link).toHaveProperty('constraint')
    })
  })
  it('包含question→option', () => {
    const links = buildCrossModuleLinkGraph()
    expect(links.some(l => l.source_module === 'question' && l.target_module === 'option')).toBe(true)
  })
  it('包含correction→trace', () => {
    const links = buildCrossModuleLinkGraph()
    expect(links.some(l => l.source_module === 'correction' && l.target_module === 'trace')).toBe(true)
  })
  it('包含seal→print', () => {
    const links = buildCrossModuleLinkGraph()
    expect(links.some(l => l.source_module === 'seal' && l.target_module === 'print')).toBe(true)
  })
})

// ============================================================
// Part 5: domainSnapshot 测试
// ============================================================
describe('domainSnapshot', () => {
  it('question snapshot 正确统计', () => {
    const snap = question.domainSnapshot(mockData.question)
    expect(snap.module).toBe('question')
    expect(snap.count).toBe(3)
    expect(snap.byStatus['已核准']).toBe(3)
  })
  it('option snapshot 正确统计', () => {
    const snap = option.domainSnapshot(mockData.option)
    expect(snap.module).toBe('option')
    expect(snap.count).toBe(4)
  })
})