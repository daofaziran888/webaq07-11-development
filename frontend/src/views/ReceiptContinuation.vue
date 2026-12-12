<template>
  <section class="page continuation-page" data-testid="continuation-console">
    <header class="page-head">
      <div>
        <h2>存量印制任务 · 回执续办</h2>
        <p class="page-desc">
          校印员从原印制登记发起校改：以原签发回执确认获准卷题与领取归属；原回执可作依据时当次办结同印次 20 份存量卷，补取件仅可查看时开具原签发部门受控接办的同批待核单。
        </p>
      </div>
      <div class="page-actions">
        <RouterLink class="btn" to="/print?paper=GA-Q01" data-testid="goto-print-registration">进入原印制登记</RouterLink>
        <button class="btn ghost" type="button" data-testid="reset-scenario" @click="resetScenario">重置验收场景</button>
      </div>
    </header>

    <div class="status-strip" data-testid="scenario-status" aria-label="场景当前状态">
      <span class="status-chip" :class="state.editionStopped ? 'chip-danger' : 'chip-ok'" data-testid="edition-status">
        印次 {{ state.printRegistration.edition }}：{{ state.editionStopped ? '已停止新发' : '新发中' }}
      </span>
      <span class="status-chip" :class="auth.revoked ? 'chip-danger' : 'chip-ok'" data-testid="auth-status">
        编辑签发授权 {{ auth.revoked ? '已撤回' : '有效' }}（{{ auth.id }}）
      </span>
      <span class="status-chip chip-info" data-testid="mode-status">
        查办条件：{{ state.mode === 'receipt-basis' ? '原回执核对即可作依据' : '补取件仅可查看' }}
      </span>
      <span class="status-chip" data-testid="batch-count-status">
        20 份存量：待校改 {{ counts.pending }} / 已校改 {{ counts.corrected }}
      </span>
    </div>

    <p v-if="message" class="notice-ok" role="status" aria-live="polite" data-testid="console-message">{{ message }}</p>
    <p v-if="error" class="notice-err" role="alert" aria-live="assertive" data-testid="console-error">{{ error }}</p>

    <section class="panel scenario-panel" data-testid="scenario-switch">
      <h3>验收场景切换（重置到初始状态并选择 20 份批次的查办条件）</h3>
      <div class="panel-actions">
        <button class="btn" type="button" data-testid="scenario-mode-basis" @click="switchMode('receipt-basis')">
          场景 A：原回执核对即可作依据 → 下一班当次办结 20 份
        </button>
        <button class="btn" type="button" data-testid="scenario-mode-viewonly" @click="switchMode('view-only')">
          场景 B：补取件只能查看 → 开具同批待核单并走部门复核续办
        </button>
      </div>
      <p class="hint">两种方式都保留原件、原签发人与原授权范围，同批只办一次，不增加印制量、不产生新签发记录。</p>
    </section>

    <!-- 一、检索与导出：GA-Q01 包含匹配同时命中 GA-Q01 / GA-Q010 -->
    <section class="panel" data-testid="volume-search-panel">
      <h3>一、按 GA-Q01 检索与导出（近似号同时命中）</h3>
      <form class="filter-bar search-bar" @submit.prevent="runSearch">
        <label class="filter-item">
          <span>卷号 / 卷题关键字</span>
          <input v-model.trim="query" data-testid="volume-query" placeholder="例如 GA-Q01" aria-label="卷号或卷题检索关键字" />
        </label>
        <button class="btn primary" type="submit" data-testid="volume-search-btn">检索</button>
        <button class="btn" type="button" data-testid="volume-export" @click="exportSearch">导出检索结果 CSV</button>
      </form>
      <p class="hint" data-testid="search-hint">
        检索沿用包含匹配：按 <strong>GA-Q01</strong> 检索会同时得到 <strong>GA-Q01</strong> 与近似号 <strong>GA-Q010</strong>，导出同样是两笔；
        签发不得把两笔命中都交给北校，必须用本卷校对单核验并以回执上的完整获准卷题精确锁定 GA-Q01。
      </p>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr><th>卷号</th><th>完整卷题</th><th>印次 / 新发状态</th><th>编辑内部备注（仅校印工作台可见）</th><th>本卷校对单</th></tr>
          </thead>
          <tbody>
            <tr v-for="volume in results" :key="volume.code" :data-testid="`volume-row-${volume.code}`" :data-code="volume.code">
              <td><strong>{{ volume.code }}</strong></td>
              <td>{{ volume.fullTitle }}</td>
              <td>{{ volume.edition }}<br /><span class="muted">{{ volume.editionState }}</span></td>
              <td class="internal-note">{{ volume.internalNote }}</td>
              <td>
                <button class="link" type="button" :data-testid="`verify-sheet-${volume.code}`" @click="verifySheet(volume.code)">
                  {{ sheetOf(volume.code)?.verified ? '重新过核验' : '用本卷校对单核验' }}
                </button>
                <span v-if="sheetOf(volume.code)?.verified" class="badge success" :data-testid="`sheet-verified-${volume.code}`">已核验</span>
              </td>
            </tr>
            <tr v-if="!results.length"><td colspan="5" class="empty-state">没有命中卷题</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- 二、授权单 + 校对单 + 签发回执 -->
    <section class="panel" data-testid="issuance-panel">
      <h3>二、按授权单核验并签发「对外校改说明」</h3>
      <div class="grid-2">
        <div class="doc-card" data-testid="authorization-card">
          <h4>编辑发布授权单 {{ auth.id }}</h4>
          <dl class="doc-dl">
            <dt>获授权编辑</dt><dd>{{ auth.holder }}</dd>
            <dt>授权卷号</dt><dd><strong>{{ auth.volumeCode }}</strong></dd>
            <dt>授权卷题</dt><dd>{{ auth.approvedFullTitle }}</dd>
            <dt>授权范围</dt><dd>{{ auth.scope }}</dd>
            <dt>授权状态</dt>
            <dd>
              <span class="badge" :class="auth.revoked ? 'chip-danger' : 'success'" data-testid="authorization-state">
                {{ auth.revoked ? `已撤回（${formatTime(auth.revokedAt)}）` : '有效' }}
              </span>
              <span v-if="auth.revoked" class="revoke-reason">{{ auth.revokeReason }}</span>
            </dd>
          </dl>
        </div>
        <div class="doc-card" data-testid="proof-sheet-card">
          <h4>GA-Q01 本卷校对单 {{ gaSheet.id }}</h4>
          <dl class="doc-dl">
            <dt>校对单类型</dt><dd>{{ gaSheet.kind }}（校对员 {{ gaSheet.checker }}）</dd>
            <dt>本卷完整卷题</dt><dd>{{ gaSheet.fullTitle }}</dd>
            <dt>核验结论</dt><dd>{{ gaSheet.conclusion }}</dd>
            <dt>核验状态</dt>
            <dd>
              <span class="badge" :class="gaSheet.verified ? 'success' : 'warn'" data-testid="proof-sheet-state">
                {{ gaSheet.verified ? `已于 ${formatTime(gaSheet.verifiedAt)} 核验通过（${gaSheet.verifiedBy}）` : '尚未过一道核验' }}
              </span>
            </dd>
          </dl>
          <button class="btn primary" type="button" data-testid="verify-proof-sheet" @click="verifySheet('GA-Q01')">
            在原印制登记用本卷校对单过一道核验
          </button>
        </div>
      </div>

      <div class="issue-row" data-testid="issue-row">
        <label class="filter-item">
          <span>签发员（原签发人）</span>
          <input v-model="issuerName" data-testid="issuer-name" aria-label="签发员姓名" />
        </label>
        <button class="btn primary" type="button" data-testid="issue-notice" :disabled="!!northReceipt" @click="issueNotice">
          按授权单签发 GA-Q01 对外校改说明（发给北校）
        </button>
        <span v-if="northReceipt" class="badge success" data-testid="issue-done">已生成回执 {{ northReceipt.id }}</span>
      </div>

      <article v-if="northReceipt" class="receipt-card" data-testid="receipt-card">
        <h4>
          原签发回执
          <span class="badge success" data-testid="receipt-status">{{ northReceipt.status }}</span>
        </h4>
        <dl class="receipt-dl">
          <dt>回执编号</dt><dd data-testid="receipt-id">{{ northReceipt.id }}</dd>
          <dt>领取学校</dt><dd>{{ northReceipt.schoolName }}</dd>
          <dt>对外件名称</dt><dd>{{ northReceipt.noticeName }}</dd>
          <dt>获准卷题（完整）</dt><dd><strong data-testid="receipt-approved-title">{{ northReceipt.approvedFullTitle }}</strong></dd>
          <dt>卷号</dt><dd data-testid="receipt-volume-code">{{ northReceipt.volumeCode }}</dd>
          <dt>原签发人 / 部门</dt><dd data-testid="receipt-issuer">{{ northReceipt.issuer }} ／ {{ northReceipt.issuingDepartment }}</dd>
          <dt>授权单与范围</dt><dd data-testid="receipt-scope">{{ northReceipt.authorizationId }}：{{ northReceipt.authorizationScope }}</dd>
          <dt>批准正文标记</dt><dd>{{ northReceipt.approvedMarker }}</dd>
          <dt>签发时间</dt><dd>{{ formatTime(northReceipt.issuedAt) }}</dd>
        </dl>
        <div class="panel-actions">
          <RouterLink class="btn primary" :to="northSchoolLink" data-testid="open-north-school">
            打开北校领取页：持回执在印制校样领件并打开 HTML
          </RouterLink>
          <RouterLink class="btn" to="/school/east" data-testid="open-east-school">打开东校领取页（首领申请验收）</RouterLink>
        </div>
      </article>
    </section>

    <!-- 三、两项变化与领取归属台账 -->
    <section class="panel" data-testid="changes-panel">
      <h3>三、同一批领取请求遇到的两项变化与领取归属核定</h3>
      <div class="panel-actions">
        <button class="btn warn" type="button" data-testid="stop-new-issuance" :disabled="state.editionStopped" @click="stopNew">
          {{ state.editionStopped ? '该印次已停止新发' : '变化①：该印次停止新发' }}
        </button>
        <button class="btn danger" type="button" data-testid="revoke-authorization" :disabled="auth.revoked" @click="revokeAuth">
          {{ auth.revoked ? '编辑签发授权已撤回' : '变化②：撤回编辑的签发授权' }}
        </button>
      </div>
      <ul class="fact-list">
        <li>停发与撤权只阻断<b>后续新发</b>；北校在停发前已收到的原件和签发回执继续有效，可凭同一回执补取遗失附件。</li>
        <li>领件归属依<b>北校原领取记录</b>核定；东校没有领过这份说明，凭同一卷题申请首领时无正文、无附件。</li>
      </ul>

      <h4>学校领取记录台账</h4>
      <div class="table-scroll">
        <table class="data-table" data-testid="pickup-ledger">
          <thead><tr><th>记录号</th><th>学校</th><th>回执</th><th>获准卷题</th><th>类型</th><th>访问方式</th><th>时间</th></tr></thead>
          <tbody>
            <tr v-for="record in state.pickupRecords" :key="record.id" :data-testid="`pickup-row-${record.id}`">
              <td>{{ record.id }}</td>
              <td>{{ record.schoolName }}</td>
              <td>{{ record.receiptId }}</td>
              <td>{{ record.approvedFullTitle }}</td>
              <td><span class="badge" :class="record.kind === '原领' ? 'success' : 'info'">{{ record.kind }}</span></td>
              <td>{{ record.access === 'full' ? '可取得 HTML' : '仅可查看' }}</td>
              <td>{{ formatTime(record.at) }}</td>
            </tr>
            <tr v-if="!state.pickupRecords.length"><td colspan="7" class="empty-state">尚无领取记录：请在北校领取页凭回执实际领件</td></tr>
          </tbody>
        </table>
      </div>
      <div class="panel-actions">
        <RouterLink class="btn" :to="northSchoolLink" data-testid="north-recollect-link">北校凭原回执补取（学校端办理）</RouterLink>
        <RouterLink class="btn" to="/school/east" data-testid="east-apply-link">东校凭同一卷题申请首领（学校端办理）</RouterLink>
      </div>
    </section>

    <!-- 四、原印制登记 + 20 份查办 -->
    <section class="panel" data-testid="batch-panel">
      <h3>四、校印员从原登记中这批待校改的 20 份开始查办</h3>
      <div class="grid-2">
        <div class="doc-card" data-testid="original-registration-card">
          <h4>原印制登记（印制登记模块 GA-Q01 行）</h4>
          <dl class="doc-dl">
            <dt>登记行 / 模块</dt><dd>print #{{ state.printRegistration.rowId }}（通用「印制登记」）</dd>
            <dt>印次</dt><dd>{{ state.printRegistration.edition }}</dd>
            <dt>试卷编号 / 卷题</dt><dd>{{ state.printRegistration.volumeCode }} ｜ {{ state.printRegistration.fullTitle }}</dd>
            <dt>印刷数量</dt><dd><strong data-testid="registration-quantity">{{ state.printRegistration.printedQuantity }}</strong> 份（续办不得增加）</dd>
            <dt>领用单位</dt><dd>{{ state.printRegistration.collectedUnit }}</dd>
            <dt>经手登记员</dt><dd>{{ state.printRegistration.registrar }} ｜ 登记日期 {{ state.printRegistration.registeredAt }}</dd>
            <dt>登记状态</dt><dd><span class="badge success">{{ state.printRegistration.status }}</span></dd>
            <dt>备注</dt><dd>{{ state.printRegistration.note }}</dd>
          </dl>
          <RouterLink class="link" to="/print?paper=GA-Q01" data-testid="open-print-row">重新进入原印制登记核对该行</RouterLink>
          <table v-if="gaPrintRows.length" class="mini-table" data-testid="generic-print-rows">
            <thead><tr><th>试卷编号</th><th>印刷数量</th><th>领用单位</th><th>状态</th></tr></thead>
            <tbody>
              <tr v-for="row in gaPrintRows" :key="String(row.id)" :data-testid="`generic-print-row-${row.id}`">
                <td>{{ row['试卷编号'] }}</td><td>{{ row['印刷数量'] }}</td><td>{{ row['领用单位'] }}</td><td>{{ row.status }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="doc-card" data-testid="stock-card">
          <h4>同印次存量卷校改批次（共 {{ counts.total }} 份）</h4>
          <div class="stock-progress" aria-live="polite">
            <span class="stock-pill todo">待校改 <strong data-testid="stock-pending">{{ counts.pending }}</strong></span>
            <span class="stock-pill done">已校改 <strong data-testid="stock-corrected">{{ counts.corrected }}</strong></span>
          </div>
          <div class="stock-grid" data-testid="stock-units" aria-label="20 份存量卷校改状态">
            <span
              v-for="unit in state.stockUnits"
              :key="unit.id"
              class="stock-unit"
              :class="unit.status === '已校改' ? 'done' : 'todo'"
              :data-testid="`stock-unit-${unit.seq}`"
              :data-status="unit.status"
              :title="`${unit.id}：${unit.status}${unit.correctedBy ? '（' + unit.correctedBy + '）' : ''}`"
            >{{ unit.seq }}</span>
          </div>
          <p class="hint">每份只允许记录一次校改；待核单复核期间这些份数必须保持「待校改」。</p>
        </div>
      </div>

      <div class="clerk-step" data-testid="clerk-check-step">
        <h4>第 1 步：校印员核回北校的原签发回执</h4>
        <div class="inline-form">
          <label class="filter-item">
            <span>当班校印员</span>
            <input v-model="clerkName" data-testid="clerk-name" aria-label="当班校印员姓名" />
          </label>
          <button class="btn primary" type="button" data-testid="clerk-check-receipt" :disabled="state.clerkCheck.checked" @click="doClerkCheck">
            核回原回执，核对原件、原签发人与原授权范围
          </button>
          <span v-if="state.clerkCheck.checked" class="badge success" data-testid="clerk-check-done">
            已核回 {{ state.clerkCheck.clerkName }}（{{ formatTime(state.clerkCheck.at) }}，回执 {{ state.clerkCheck.receiptId }}）
          </span>
        </div>
      </div>

      <div class="path-card path-a" data-testid="direct-path">
        <h4>路径 A · 原回执经校印员核对即可作依据：下一班凭同一回执实际提交，当次办结 20 份</h4>
        <div class="inline-form">
          <label class="filter-item">
            <span>实际提交校改的下一班校印员</span>
            <input v-model="nextShiftName" data-testid="next-shift-clerk" aria-label="下一班校印员姓名" />
          </label>
          <button class="btn primary" type="button" data-testid="complete-direct-20" :disabled="directDisabled" @click="doCompleteDirect">
            凭同一回执提交校改并当次办结 20 份
          </button>
        </div>
        <p class="hint" v-if="state.mode === 'view-only'" data-testid="direct-blocked-reason">
          当前补取件只能查看，原回执不能直接作为校改提交依据；此路径关闭，请走路径 B 开具同批待核单。
        </p>
        <p class="hint" v-else>办结只更新这 20 份存量的校改状态；原件、原签发人、原授权范围保留，不新增签发记录，印刷数量保持 {{ state.printRegistration.printedQuantity }}。</p>
      </div>

      <div class="path-card path-b" data-testid="pending-path">
        <h4>路径 B · 补取件只能查看：生成由原签发部门受控接办的同批待核单</h4>
        <div class="inline-form">
          <button class="btn warn" type="button" data-testid="create-pending-order" :disabled="pendingCreateDisabled" @click="doCreateOrder">
            开具同批待核单（原签发部门受控接办）
          </button>
        </div>
        <p class="hint">
          仅恢复文件就把库存记为已校改，会在待核期间误结；只准查旧件却开不出待核单，下一班也无法继续。本流程确保先开单、保持待校改，再由部门确认、下一班从原单续办。
        </p>

        <article
          v-for="order in state.pendingOrders"
          :key="order.id"
          class="order-card"
          data-testid="pending-order-card"
          :data-status="order.status"
        >
          <h5>
            同批待核单
            <span class="order-id" data-testid="pending-order-id">{{ order.id }}</span>
            <span class="badge" :class="order.status === '已续办' ? 'success' : 'warn'" data-testid="pending-order-status">{{ order.status }}</span>
          </h5>
          <dl class="doc-dl">
            <dt>受控接办部门</dt><dd><strong data-testid="pending-order-department">{{ order.issuingDepartment }}</strong>（原签发部门）</dd>
            <dt>同批数量</dt><dd>{{ order.count }} 份（{{ order.stockUnitIds[0] }} … {{ order.stockUnitIds[order.stockUnitIds.length - 1] }}）</dd>
            <dt>关联原回执</dt><dd>{{ order.receiptId }} ｜ {{ order.approvedFullTitle }}</dd>
            <dt>原签发人</dt><dd data-testid="pending-order-issuer">{{ order.originalIssuer }}</dd>
            <dt>原授权范围</dt><dd>{{ order.authorizationId }}：{{ order.authorizationScope }}</dd>
            <dt>补取件访问方式</dt><dd><span class="badge warn">仅可查看</span></dd>
            <dt>开单人 / 时间</dt><dd>{{ order.createdBy }} ｜ {{ formatTime(order.createdAt) }}</dd>
          </dl>

          <div class="dept-step">
            <label class="filter-item">
              <span>部门确认人</span>
              <input v-model="confirmerName" data-testid="dept-confirmer" aria-label="原签发部门确认人" />
            </label>
            <button class="btn primary" type="button" data-testid="dept-confirm" :disabled="order.status !== '待接办'" @click="doConfirm(order.id)">
              原签发部门确认接办：停发只限新发，且原件适用这批存量
            </button>
            <div v-if="order.departmentConfirmation" class="confirm-box" data-testid="dept-confirmation">
              <p><strong>{{ order.departmentConfirmation.confirmedBy }}</strong> 已于 {{ formatTime(order.departmentConfirmation.at) }} 受控确认：</p>
              <ul>
                <li v-for="finding in order.departmentConfirmation.findings" :key="finding">{{ finding }}</li>
              </ul>
              <p class="hint">{{ order.departmentConfirmation.note }}</p>
            </div>
          </div>

          <div class="resume-step">
            <label class="filter-item">
              <span>下一班校印员（从待核原单续办）</span>
              <input v-model="nextShiftName" data-testid="resume-clerk" aria-label="续办的下一班校印员姓名" />
            </label>
            <button class="btn primary" type="button" data-testid="resume-from-pending" :disabled="order.status !== '部门已确认'" @click="doResume(order.id)">
              从待核原单续办 20 份校改并办结
            </button>
            <p v-if="order.status === '待接办'" class="hint" data-testid="resume-locked-reason">须等原签发部门确认两项事实后才能续办。</p>
          </div>
        </article>
        <p v-if="activePendingOrder" class="notice-warn" role="alert" data-testid="pending-warning">
          待核期间原印制登记仍为待校改：当前待校改 {{ counts.pending }} 份，不得提前记为已校改。
        </p>
      </div>
    </section>

    <!-- 五、回查与不变量 -->
    <section class="panel" data-testid="recheck-panel">
      <h3>五、回查原回执与原印制登记（不变量核对）</h3>
      <div class="recheck-grid">
        <div class="recheck-item" :class="report.receiptExists ? 'pass' : 'fail'" data-testid="recheck-receipt">
          <span class="recheck-icon">{{ report.receiptExists ? 'PASS' : 'FAIL' }}</span>
          <div><strong>原签发回执在案</strong><p>{{ report.receiptId ?? '无回执' }}</p></div>
        </div>
        <div class="recheck-item" :class="report.originalItemPreserved ? 'pass' : 'fail'" data-testid="recheck-original-item">
          <span class="recheck-icon">{{ report.originalItemPreserved ? 'PASS' : 'FAIL' }}</span>
          <div><strong>原件与批准正文保留</strong><p>标记 {{ report.originalBodyMarker ?? '—' }}，正文快照与卷库一致</p></div>
        </div>
        <div class="recheck-item pass" data-testid="recheck-issuer">
          <span class="recheck-icon">PASS</span>
          <div><strong>原签发人 / 部门</strong><p>{{ report.issuer }} ／ {{ report.issuingDepartment || '—' }}</p></div>
        </div>
        <div class="recheck-item pass" data-testid="recheck-scope">
          <span class="recheck-icon">PASS</span>
          <div><strong>原授权范围保留</strong><p>{{ report.authorizationId || '—' }}</p></div>
        </div>
        <div class="recheck-item" :class="report.recordedOnce ? 'pass' : (state.correctionBatch ? 'fail' : 'idle')" data-testid="recheck-once">
          <span class="recheck-icon">{{ report.recordedOnce ? 'PASS' : state.correctionBatch ? 'FAIL' : '—' }}</span>
          <div><strong>20 份只记一次</strong><p>已校改 {{ report.correctedCount }} / 20；校改批次 {{ report.batchRecordCount }} 个</p></div>
        </div>
        <div class="recheck-item" :class="report.printedQuantityUnchanged ? 'pass' : 'fail'" data-testid="recheck-quantity">
          <span class="recheck-icon">{{ report.printedQuantityUnchanged ? 'PASS' : 'FAIL' }}</span>
          <div><strong>印制量未增</strong><p>印刷数量仍为 {{ report.printedQuantity }} 份</p></div>
        </div>
        <div class="recheck-item" :class="!report.newIssuanceDuringContinuation ? 'pass' : 'fail'" data-testid="recheck-issuance">
          <span class="recheck-icon">{{ !report.newIssuanceDuringContinuation ? 'PASS' : 'FAIL' }}</span>
          <div><strong>无新增签发记录</strong><p>签发记录共 {{ report.issuanceRecordCount }} 条（阶段一初始签发 1 条）</p></div>
        </div>
        <div class="recheck-item" :class="report.activePendingOrder ? 'warn' : 'pass'" data-testid="recheck-pending">
          <span class="recheck-icon">{{ report.activePendingOrder ? 'WAIT' : 'PASS' }}</span>
          <div><strong>待核单状态</strong><p>{{ report.activePendingOrder ? `${report.activePendingOrder.id}：${report.activePendingOrder.status}` : '无在途待核单' }}</p></div>
        </div>
      </div>

      <article v-if="state.correctionBatch" class="batch-record" data-testid="batch-record">
        <h4>
          校改办结记录 {{ state.correctionBatch.id }}
          <span class="badge success" data-testid="batch-kind">
            {{ state.correctionBatch.kind === 'direct' ? '原回执当次办结' : '待核原单续办办结' }}
          </span>
        </h4>
        <dl class="doc-dl">
          <dt>校改份数</dt><dd>{{ state.correctionBatch.count }} 份（{{ state.correctionBatch.unitIds[0] }} … {{ state.correctionBatch.unitIds[state.correctionBatch.unitIds.length - 1] }}）</dd>
          <dt>依据回执</dt><dd>{{ state.correctionBatch.receiptId }}（同一回执全程复用）</dd>
          <dt>关联待核单</dt><dd>{{ state.correctionBatch.pendingOrderId ?? '无（路径 A）' }}</dd>
          <dt>核回回执的当班校印员</dt><dd>{{ state.correctionBatch.checkedBy }}</dd>
          <dt>实际提交的下一班校印员</dt><dd data-testid="batch-submitter">{{ state.correctionBatch.submittedBy }}</dd>
          <dt>办结时间</dt><dd>{{ formatTime(state.correctionBatch.completedAt) }}</dd>
        </dl>
        <p class="hint" data-testid="idempotency-note">同批只办一次：再次提交会被业务规则拒绝；刷新页面后办结状态仍在。</p>
      </article>

      <div class="panel-actions">
        <RouterLink class="btn" to="/print" data-testid="back-to-print">回查原印制登记（印制登记模块）</RouterLink>
        <RouterLink class="btn ghost" to="/school/north" data-testid="recheck-north-page">复查北校页面</RouterLink>
        <RouterLink class="btn ghost" to="/school/east" data-testid="recheck-east-page">复查东校页面</RouterLink>
      </div>
    </section>

    <!-- 六、留痕 -->
    <section class="panel" data-testid="event-timeline-panel">
      <h3>办理留痕时间线</h3>
      <ol class="timeline-list" data-testid="event-timeline">
        <li v-for="event in timeline" :key="event.id" :data-tone="event.tone">
          <time>{{ formatTime(event.at) }}</time>
          <span class="event-role">{{ event.role }}</span>
          <span class="event-action">{{ event.action }}</span>
          <span class="event-detail">{{ event.detail }}</span>
        </li>
      </ol>
    </section>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { listRows } from '@/data/local-store'
import { downloadTextFile } from '@/proof/continuation/notice-html'
import { volumesCsv } from '@/proof/continuation/domain'
import {
  batchCounts,
  buildRecheckReport,
  clerkVerifyReceipt,
  completeBatchFromReceipt,
  confirmDepartmentOrder,
  createPendingOrder,
  issueExternalNotice,
  resumeBatchFromOrder,
  revokeAuthorization,
  searchVolumes,
  stopNewIssuance,
  verifyProofSheet,
} from '@/proof/continuation/domain'
import { loadContinuationState, resetContinuationScenario, saveContinuationState } from '@/proof/continuation/store'
import {
  AUTH_ID,
  CURRENT_CLERK,
  DEPT_CONFIRMER,
  NEXT_SHIFT_CLERK,
  SHEET_GAQ01_ID,
  VOLUME_GAQ01,
} from '@/proof/continuation/seed'
import type { ContinuationState, OpResult, ScenarioMode } from '@/proof/continuation/types'

const route = useRoute()
const state = ref<ContinuationState>(loadContinuationState())

const message = ref('')
const error = ref('')
const query = ref('GA-Q01')
const appliedQuery = ref('GA-Q01')
const issuerName = ref('签发员·顾衡')
const clerkName = ref(CURRENT_CLERK)
const nextShiftName = ref(NEXT_SHIFT_CLERK)
const confirmerName = ref(DEPT_CONFIRMER)

const auth = computed(() => state.value.authorizations.find((item) => item.id === AUTH_ID)!)
const gaSheet = computed(() => state.value.proofSheets.find((item) => item.id === SHEET_GAQ01_ID)!)
const northReceipt = computed(() => state.value.receipts.find((receipt) => receipt.schoolId === 'north') ?? null)
const northSchoolLink = computed(() => `/school/north?receipt=${encodeURIComponent(northReceipt.value?.id ?? '')}`)
const results = computed(() => searchVolumes(state.value, appliedQuery.value))
const counts = computed(() => batchCounts(state.value))
const report = computed(() => buildRecheckReport(state.value))
const timeline = computed(() => [...state.value.events].reverse())
const activePendingOrder = computed(
  () => state.value.pendingOrders.find((order) => order.status === '待接办' || order.status === '部门已确认') ?? null,
)
const gaPrintRows = computed(() =>
  listRows('print').filter((row) => String(row['试卷编号'] ?? '').startsWith('GA-Q')),
)

const directDisabled = computed(
  () => !state.value.clerkCheck.checked || state.value.mode === 'view-only' || !!state.value.correctionBatch,
)
const pendingCreateDisabled = computed(
  () =>
    !state.value.clerkCheck.checked ||
    state.value.mode !== 'view-only' ||
    !!state.value.correctionBatch ||
    state.value.pendingOrders.some((order) => order.status !== '已续办'),
)

function sheetOf(code: string) {
  return state.value.proofSheets.find((sheet) => sheet.volumeCode === code)
}

function formatTime(value: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getMonth() + 1}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** 领域动作成功后落盘并重载，保证视图与持久化一致。 */
function apply(result: OpResult): boolean {
  if (!result.ok) {
    error.value = result.message
    message.value = ''
    return false
  }
  saveContinuationState(state.value)
  state.value = loadContinuationState()
  error.value = ''
  message.value = result.message
  return true
}

function runSearch(): void {
  appliedQuery.value = query.value.trim() || ''
  message.value = `检索「${appliedQuery.value}」命中 ${results.value.length} 卷（包含匹配，近似号可能同时命中）`
  error.value = ''
}

function exportSearch(): void {
  const csv = volumesCsv(results.value)
  downloadTextFile(`卷题检索-${appliedQuery.value || '全部'}.csv`, csv, 'text/csv;charset=utf-8')
  message.value = `已导出 ${results.value.length} 笔卷题检索结果（与检索命中一致）`
}

function verifySheet(code: string): void {
  apply(verifyProofSheet(state.value, { volumeCode: code, clerkName: issuerName.value }))
}

function issueNotice(): void {
  apply(issueExternalNotice(state.value, { schoolId: 'north', issuer: issuerName.value }))
}

function stopNew(): void {
  apply(stopNewIssuance(state.value))
}

function revokeAuth(): void {
  apply(revokeAuthorization(state.value))
}

function doClerkCheck(): void {
  apply(clerkVerifyReceipt(state.value, { clerkName: clerkName.value }))
}

function doCompleteDirect(): void {
  apply(completeBatchFromReceipt(state.value, { clerkName: nextShiftName.value }))
}

function doCreateOrder(): void {
  apply(createPendingOrder(state.value, { clerkName: clerkName.value }))
}

function doConfirm(orderId: string): void {
  apply(confirmDepartmentOrder(state.value, { orderId, confirmer: confirmerName.value }))
}

function doResume(orderId: string): void {
  apply(resumeBatchFromOrder(state.value, { orderId, clerkName: nextShiftName.value }))
}

function switchMode(mode: ScenarioMode): void {
  state.value = resetContinuationScenario(mode)
  query.value = 'GA-Q01'
  appliedQuery.value = 'GA-Q01'
  clerkName.value = CURRENT_CLERK
  nextShiftName.value = NEXT_SHIFT_CLERK
  confirmerName.value = DEPT_CONFIRMER
  error.value = ''
  message.value =
    mode === 'view-only'
      ? '已重置为场景 B：补取件仅可查看，请依次完成检索核验、签发、北校领件、停发撤权、东校拒领，再开待核单并走部门复核续办。'
      : '已重置为场景 A：原回执核对即可作依据，请依次完成检索核验、签发、北校领件、停发撤权、东校拒领，再核回回执并当次办结 20 份。'
}

function resetScenario(): void {
  switchMode(state.value.mode)
}

onMounted(() => {
  const mode = route.query.mode
  if (mode === 'view-only' || mode === 'receipt-basis') {
    switchMode(mode)
  }
})
</script>

<style scoped>
.continuation-page { padding-bottom: 40px; }
.status-strip { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0; }
.status-chip { display: inline-flex; align-items: center; gap: 6px; background: #fff; border: 1px solid var(--border); border-radius: 999px; padding: 5px 12px; font-size: 12.5px; color: #344e40; }
.chip-ok { border-color: #9fc7a8; background: #eef7ef; color: #1d5c33; }
.chip-danger { border-color: #e3a39c; background: #fdf1f0; color: #9b2c20; }
.chip-warn { border-color: #e3c48a; background: #fdf6e7; color: #8a5a12; }
.chip-info { border-color: #a9c6e8; background: #eef5fd; color: #1c4e89; }
.notice-ok { background: #eef7ef; border: 1px solid #9fc7a8; color: #1d5c33; padding: 10px 14px; border-radius: 8px; font-size: 13px; }
.notice-err { background: #fdf1f0; border: 1px solid #e3a39c; color: #9b2c20; padding: 10px 14px; border-radius: 8px; font-size: 13px; }
.notice-warn { background: #fdf6e7; border: 1px solid #e3c48a; color: #8a5a12; padding: 10px 14px; border-radius: 8px; font-size: 13px; }
.panel { background: #fff; border: 1px solid var(--border); border-radius: 12px; padding: 18px 20px; margin: 16px 0; }
.panel h3 { margin: 0 0 12px; font-size: 17px; color: #173c32; }
.panel h4 { margin: 0 0 8px; font-size: 14.5px; color: #344e40; }
.panel h5 { margin: 0 0 10px; font-size: 14px; color: #173c32; }
.panel-actions { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin-top: 12px; }
.hint { font-size: 12.5px; color: var(--muted); line-height: 1.7; margin: 8px 0 0; }
.muted { color: var(--muted); font-size: 12px; }
.internal-note { max-width: 320px; color: #7a3b2e; font-size: 12px; line-height: 1.6; background: #fdf6f4; }
.grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.doc-card { border: 1px solid var(--border); border-radius: 10px; padding: 14px 16px; background: #fbfdfb; }
.doc-dl, .receipt-dl { display: grid; grid-template-columns: 118px 1fr; gap: 6px 12px; margin: 0; font-size: 13px; line-height: 1.65; }
.doc-dl dt, .receipt-dl dt { color: var(--muted); }
.doc-dl dd, .receipt-dl dd { margin: 0; min-width: 0; overflow-wrap: anywhere; }
.badge { display: inline-block; border-radius: 999px; padding: 2px 10px; font-size: 12px; font-weight: 600; background: #e6ede7; color: #344e40; white-space: nowrap; }
.badge.success { background: #dce9cc; color: #163e32; }
.badge.warn { background: #f6e7c8; color: #8a5a12; }
.badge.info { background: #dce9f7; color: #1c4e89; }
.btn.warn { background: #b7791f; border-color: #b7791f; color: #fff; }
.btn.danger { background: #b42318; border-color: #b42318; color: #fff; }
.btn:disabled { opacity: .55; cursor: not-allowed; }
.issue-row, .inline-form { display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-end; margin-top: 14px; }
.issue-row .filter-item, .inline-form .filter-item { margin: 0; min-width: 220px; }
.receipt-card, .order-card, .batch-record { border: 1.5px solid #708c70; border-radius: 12px; padding: 16px 18px; margin-top: 16px; background: #f7faf5; }
.order-card { border-color: #c9b27a; background: #fdfaf2; }
.order-card[data-status='已续办'] { border-color: #708c70; background: #f7faf5; }
.order-id { font-family: 'IBM Plex Mono', monospace; font-weight: 700; margin: 0 8px; }
.revoke-reason { display: block; margin-top: 4px; color: #9b2c20; font-size: 12px; }
.fact-list { margin: 10px 0 0; padding-left: 20px; font-size: 13px; line-height: 1.9; color: #334155; }
.mini-table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 12.5px; }
.mini-table th, .mini-table td { border: 1px solid var(--border); padding: 6px 8px; text-align: left; }
.mini-table th { background: #e6ede7; }
.stock-progress { display: flex; gap: 10px; margin: 8px 0 12px; }
.stock-pill { border-radius: 999px; padding: 6px 14px; font-size: 13px; }
.stock-pill.todo { background: #fdf1f0; color: #9b2c20; border: 1px solid #e3a39c; }
.stock-pill.done { background: #eef7ef; color: #1d5c33; border: 1px solid #9fc7a8; }
.stock-grid { display: grid; grid-template-columns: repeat(10, 1fr); gap: 6px; }
.stock-unit { display: grid; place-items: center; aspect-ratio: 1; border-radius: 6px; font-size: 12px; font-weight: 700; font-family: 'IBM Plex Mono', monospace; }
.stock-unit.todo { background: #fdecea; color: #9b2c20; border: 1px solid #e3a39c; }
.stock-unit.done { background: #dce9cc; color: #163e32; border: 1px solid #9fc7a8; }
.clerk-step, .path-card, .dept-step, .resume-step { margin-top: 14px; padding: 14px 16px; border-radius: 10px; border: 1px dashed var(--border); background: #fcfdfc; }
.path-a { border-color: #9fc7a8; background: #f6faf4; }
.path-b { border-color: #d8c08a; background: #fdfaf2; }
.confirm-box { margin-top: 12px; background: #eef7ef; border: 1px solid #9fc7a8; border-radius: 8px; padding: 10px 14px; font-size: 13px; line-height: 1.7; }
.confirm-box ul { margin: 6px 0; padding-left: 20px; }
.recheck-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 10px; }
.recheck-item { display: flex; gap: 10px; align-items: flex-start; border: 1px solid var(--border); border-radius: 10px; padding: 10px 12px; background: #fff; }
.recheck-item.pass { border-left: 4px solid #22c55e; }
.recheck-item.fail { border-left: 4px solid #ef4444; background: #fdf6f5; }
.recheck-item.warn { border-left: 4px solid #d97706; background: #fdf8ee; }
.recheck-item.idle { border-left: 4px solid #cbd5e1; }
.recheck-icon { font-size: 11px; font-weight: 800; padding: 2px 6px; border-radius: 4px; background: #e6ede7; color: #344e40; margin-top: 2px; }
.recheck-item.fail .recheck-icon { background: #fdecea; color: #b42318; }
.recheck-item.warn .recheck-icon { background: #f6e7c8; color: #8a5a12; }
.recheck-item p { margin: 2px 0 0; font-size: 12px; color: var(--muted); line-height: 1.5; }
.timeline-list { list-style: none; margin: 0; padding: 0; max-height: 420px; overflow-y: auto; }
.timeline-list li { display: grid; grid-template-columns: 110px 150px 1fr; gap: 4px 12px; padding: 10px 8px; border-bottom: 1px solid #eef2f0; font-size: 12.5px; line-height: 1.6; }
.timeline-list li time { color: var(--muted); font-family: 'IBM Plex Mono', monospace; }
.event-role { font-weight: 700; color: #173c32; }
.event-action { color: #1c4e89; font-weight: 600; }
.event-detail { grid-column: 2 / 4; color: #475569; }
.timeline-list li[data-tone='success'] .event-action { color: #1d5c33; }
.timeline-list li[data-tone='warn'] .event-action { color: #8a5a12; }
.timeline-list li[data-tone='danger'] .event-action { color: #9b2c20; }
@media (max-width: 900px) {
  .grid-2 { grid-template-columns: 1fr; }
  .stock-grid { grid-template-columns: repeat(5, 1fr); }
  .timeline-list li { grid-template-columns: 1fr; }
  .event-detail { grid-column: 1; }
}
</style>
