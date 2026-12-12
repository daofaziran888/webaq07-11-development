# 试卷审校编辑台

编辑试卷题目，标注审校意见与修改痕迹，保存后可按版本对比审校过程。

界面使用 Vue 3 + Vite + TypeScript。业务数据由
`frontend/src/data/` 下的本地数据层提供：首次打开用示例数据播种，之后的登记、筛选与状态流转
结果都持久化在浏览器 `localStorage` 里，刷新或重开浏览器都还在。dev server 已关掉自动打开页面，
启动后按终端打印的地址手工打开。

## 目录结构

```text
.
├── frontend/                 Vue 3 + Vite + TypeScript 前端（唯一运行单元）
│   ├── src/views/WorkbenchView.vue|tsx  全部模块共享工作台
│   ├── src/domain/           每个模块独立数据计算与状态逻辑
│   ├── src/api/local-service.ts   本地数据服务：列表、筛选、动作流转、导出
│   ├── src/data/             模块元数据 / 示例数据 / localStorage 持久化
│   └── vite.config.ts        dev server 配置（open: false，无 /api 代理）
├── .gitignore
└── docker-compose.yml
```

## 启动

```bash
cd frontend
npm ci
npm run dev
```

前端默认监听 `http://127.0.0.1:5173/`，dev server 不会自动打开浏览器，需要自己访问。

生产构建：

```bash
cd frontend
npm run build
```

## 业务模块

| 模块 | 目录 | 业务对象 | 主要字段 |
| --- | --- | --- | --- |
| 题目编辑 | `question` | 题目编辑 | 题目标题、题目正文、试卷编号 |
| 选项编排 | `option` | 选项编排 | 题目编号、选项编号、选项内容 |
| 答案设置 | `answer` | 答案设置 | 题目编号、正确答案、评分规则 |
| 审校意见 | `correction` | 审校意见 | 题目编号、意见类型、意见内容 |
| 知识点标注 | `knowledge` | 知识点标注 | 题目编号、知识点名称、认知层次 |
| 难度等级 | `difficulty` | 难度等级 | 题目编号、预估难度、区分度指标 |
| 试卷组合 | `paper` | 试卷组合 | 试卷编号、组卷方案、总分值 |
| 修改痕迹 | `trace` | 修改痕迹 | 题目编号、修改前文本、修改后文本 |
| 题目来源 | `origin` | 题目来源 | 题目编号、来源年份、原始出处 |
| 复核记录 | `review` | 复核记录 | 题目编号、复核结论、复核日期 |
| 题型分类 | `type` | 题型分类 | 分类名称、答题方式、计分规则 |
| 版面排布 | `layout` | 版面排布 | 试卷编号、题目顺序、页面对应 |
| 密封信息 | `seal` | 密封信息 | 试卷编号、密级标签、启用时间 |
| 印制登记 | `print` | 印制登记 | 试卷编号、印刷数量、领用单位 |
| 回收记录 | `recall` | 回收记录 | 试卷编号、回收数量、销毁日期 |
| 审校交接 | `handover` | 审校交接 | 试卷编号、交出审校员、接手审校员 |
| 统计报表 | `report` | 统计报表 | 试卷编号、审校通过率、平均难度 |
| 质量稽核 | `audit` | 质量稽核 | 试卷编号、稽核结论、稽核日期 |

## 约定

- 所有模块共享 `frontend/src/views/WorkbenchView.vue|tsx`，读写统一走
  `frontend/src/api/local-service.ts`。
- 字段、状态、动作与流转目标集中在 `frontend/src/data/modules.ts`；示例数据在
  `frontend/src/data/seed.ts`。
- 状态流转由 `local-service.ts` 统一落盘，模块级字段校验和动作规则在
  `frontend/src/domain/<模块>.ts`，共享页面不写业务判断。
- 想回到初始数据：清掉浏览器里 `exam-proof-desk:entries` 这一项，或调用 `resetModule(模块)`。

## 印制校样与构建交付

在「印制校样」登记试卷号、题号、正文和用途。校样预览保留段落、强调和列表，按题准印或退回。选择签发试卷后，下载的考生校样只包含该卷用途为考生且已准印的题目，内部备注保留在本地工作台。

维护人员在 `frontend` 目录执行 `INTERNAL_DEBUG=1 npm run build`，然后执行 `npm run publish-proof -- EDITION-01` 生成一次印次交付。部署只使用 `proof-releases/EDITION-01/public`。同一印次的 `private` 保存构建调试资料和签发回执，应留在维护端。已签发印次目录不会被同名指令覆盖。维护人员可以执行 `npm run locate-proof -- proof-releases/EDITION-01 assets/<脚本名>.js <行号> <列号>`，按签发回执核对脚本和调试资料并定位源码。

## 存量印制任务回执续办（GA-Q01 / 北校 / 东校验收场景）

`/receipt-continuation`（侧边栏「回执续办」，或在「印制登记」GA-Q01/GA-Q010 行点「回执续办」进入）实现了存量印制任务的回执续办闭环，业务代码在 `frontend/src/proof/continuation/`（`types.ts` 模型、`seed.ts` 虚构场景、`domain.ts` 状态规则、`store.ts` localStorage 持久化、`notice-html.ts` 学校端 HTML 生成），界面为 `src/views/ReceiptContinuation.vue` 与学校端 `src/views/SchoolPickup.vue`（路由 `/school/north`、`/school/east`，不带编辑台侧边栏）。

虚构验收数据：GA-Q01《高一数学期中试卷（2026年春季·第3题更正版）》是获授权发布的「对外校改说明」；近似号 GA-Q010 为另一卷（含「苍梧双塔」文案与编辑内部备注）。按 `GA-Q01` 做包含检索/导出会同时命中两笔，签发必须用 GA-Q01 本卷校对单精确核验，并在回执 `RCPT-NORTH-GAQ01-2026-001` 写明完整获准卷题。

两条合法查办路径（控制台顶部「验收场景切换」或 `/receipt-continuation?mode=receipt-basis|view-only` 重置）：

- 场景 A（`receipt-basis`，默认）：完成检索双命中 → 本卷核验 → 按授权单签发北校回执 → 北校在学校领取页实际领件并下载/打开仅含批准正文的 HTML → 「停止新发」「撤回授权」后，北校凭同一原回执补取、东校凭同卷题首领被拒 → 当班校印员核回回执，下一班校印员「凭同一回执提交并当次办结 20 份」。
- 场景 B（`view-only`）：补取件只能查看，直接办结被规则拒绝；校印员开具 `DHC-GAQ01-2026-001` 同批待核单（原签发部门·签发科受控接办），待核期间 20 份在原登记保持「待校改」；原签发部门确认「停发只限新发、原件适用本批 20 份存量」后，下一班校印员「从待核原单续办 20 份」。

两条路径都由领域规则保证：原件/原签发人/原授权范围保留，同批 20 份只记一次（批次号固定 `CXB-GAQ01-2026-001`，重复提交被拒），印制登记 GA-Q01 印刷数量始终为 120，续办不新增签发记录（全程只有阶段一 1 条）。学校端 DOM 与下载/弹出的 HTML 经白名单净化，只含 GA-Q01 获准更正文案；`GA-Q010`、「苍梧双塔」、其他卷标记与编辑内部备注不会出现在北校/东校页面或其 HTML 中。

数据键：续办场景独立持久化在浏览器 `exam-proof-desk:receipt-continuation-v1`；原印制登记 GA-Q01/GA-Q010 行同时播种在通用键 `exam-proof-desk:entries` 的 `print` 模块（id 4/5）。清空这两个键或点「重置验收场景」可回到初始状态。

自动化验收：`/workspace/verify/e2e_continuation.py` 用 Playwright + 系统 Chromium 对 dev server（默认 `http://127.0.0.1:5173`，可用 `APP_BASE` 指向 `vite preview`）跑两条路径共 192 项断言（含 CSV/HTML 下载、弹窗 HTML、可访问名称、DOM 禁词扫描、刷新持久化与不变量）；`/workspace/verify/screenshots.py` 产出关键页面截图。领域规则另有 `src/proof/continuation/__tests__/continuation.test.ts`（随 `npm test` 运行）。
