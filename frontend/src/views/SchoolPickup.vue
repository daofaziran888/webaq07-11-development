<template>
  <main class="school-page" :data-testid="`school-page-${schoolId}`" :data-school="schoolId">
    <header class="school-header">
      <p class="eyebrow">印制校样 · 学校领取页（验收虚构校）</p>
      <h1 data-testid="school-heading">{{ school?.name ?? '未知学校' }} · 对外校改说明领取台</h1>
      <p class="school-full" data-testid="school-full-name">{{ school?.fullName }}</p>
      <p class="school-motto">{{ school?.motto }}</p>
      <nav class="school-nav">
        <RouterLink to="/receipt-continuation" data-testid="back-to-console">校印员回执续办台</RouterLink>
        <RouterLink to="/">返回编辑台首页</RouterLink>
      </nav>
    </header>

    <p v-if="message" class="school-notice ok" role="status" aria-live="polite" data-testid="school-message">{{ message }}</p>
    <p v-if="error" class="school-notice err" role="alert" aria-live="assertive" data-testid="school-alert">{{ error }}</p>

    <section v-if="!school" class="school-card" data-testid="school-invalid">
      <h2>学校页面不存在</h2>
      <p>请从北校或东校的领取入口进入。</p>
    </section>

    <template v-else>
      <!-- 东校（或无回执学校）：凭卷题申请首领 -->
      <section v-if="!receipt" class="school-card apply-card" data-testid="school-apply-card">
        <h2>凭卷题申请领取「对外校改说明」</h2>
        <form class="apply-form" @submit.prevent="submitApplication">
          <label class="apply-field">
            <span>申请卷号 / 卷题</span>
            <input v-model.trim="volumeQuery" data-testid="school-volume-input" aria-label="申请领取的卷号或卷题" required />
          </label>
          <button class="btn primary" type="submit" :data-testid="`${school.id}-apply`">提交首领申请</button>
        </form>
        <p class="hint" data-testid="ownership-rule">
          领件归属依北校原领取记录核定：只有停发前凭原签发回执实际领取过该卷的学校可补取；
          从未领过该说明的学校不得首领，申请被拒时页面不提供更正正文或附件。
        </p>
        <div v-if="denial" class="denial-box" role="alert" data-testid="school-denial">
          <h3>首领申请不予办理</h3>
          <p>{{ denial }}</p>
        </div>
      </section>

      <!-- 有回执：展示回执与领取 / 补取操作 -->
      <section v-if="receipt" class="school-card receipt-view" data-testid="school-receipt-card">
        <h2>原签发回执核对</h2>
        <dl class="receipt-dl">
          <dt>回执编号</dt><dd data-testid="school-receipt-id">{{ receipt.id }}</dd>
          <dt>获准卷题（完整）</dt><dd><strong data-testid="school-receipt-title">{{ receipt.approvedFullTitle }}</strong></dd>
          <dt>对外件名称</dt><dd>{{ receipt.noticeName }}</dd>
          <dt>卷号</dt><dd>{{ receipt.volumeCode }}</dd>
          <dt>签发人</dt><dd>{{ receipt.issuer }} ／ {{ receipt.issuingDepartment }}</dd>
          <dt>授权单</dt><dd>{{ receipt.authorizationId }}</dd>
          <dt>签发时间</dt><dd>{{ formatTime(receipt.issuedAt) }}</dd>
        </dl>

        <div class="pickup-actions">
          <button
            v-if="!originalPickup"
            class="btn primary"
            type="button"
            :data-testid="`${school.id}-pickup`"
            @click="pickupOriginal"
          >
            持回执在印制校样实际领件
          </button>
          <template v-else>
            <p class="pickup-record" data-testid="school-original-record">
              原领取记录 {{ originalPickup.id }}：已于 {{ formatTime(originalPickup.at) }} 领取
              {{ originalPickup.approvedFullTitle }} 原件与对外校改说明。
            </p>
            <button
              class="btn primary"
              type="button"
              :data-testid="`${school.id}-recollect`"
              @click="recollect"
            >
              原附件已遗失：凭同一原回执补取
            </button>
          </template>
        </div>

        <!-- 该校自己的领取记录（只含 GA-Q01 本卷，不含任何其他卷） -->
        <table v-if="myRecords.length" class="record-table" data-testid="school-records">
          <thead><tr><th>记录</th><th>类型</th><th>获准卷题</th><th>访问</th><th>时间</th></tr></thead>
          <tbody>
            <tr v-for="record in myRecords" :key="record.id" :data-testid="`school-record-${record.id}`">
              <td>{{ record.id }}</td>
              <td>{{ record.kind }}</td>
              <td>{{ record.approvedFullTitle }}</td>
              <td>{{ record.access === 'full' ? '可取得 HTML' : '仅可查看' }}</td>
              <td>{{ formatTime(record.at) }}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <!-- 获准更正正文：仅在归属核定通过后渲染，且只含本次批准文案 -->
      <section v-if="payload" class="school-card notice-card" data-testid="school-notice-card">
        <div class="notice-head">
          <h2 data-testid="notice-title">对外校改说明（{{ payload.receipt.volumeCode }}）</h2>
          <span v-if="payload.access === 'view-only'" class="badge warn" data-testid="view-only-badge">补取件仅可查看</span>
          <span v-else class="badge success" data-testid="full-access-badge">可取得 HTML</span>
        </div>
        <p class="notice-volume" data-testid="notice-volume-title">获准卷题：{{ payload.receipt.approvedFullTitle }}</p>
        <article
          class="notice-body"
          aria-label="对外校改说明批准正文"
          data-testid="school-notice"
          v-html="proofHTML(payload.volume.approvedBody)"
        />
        <p class="notice-marker" data-testid="notice-marker">批准正文核验标记：{{ payload.receipt.approvedMarker }}</p>

        <div v-if="payload.access === 'full'" class="notice-actions">
          <button class="btn primary" type="button" data-testid="notice-download-html" @click="downloadHtml">取得 HTML 文件</button>
          <button class="btn" type="button" data-testid="notice-open-html" @click="openHtml">在新窗口打开 HTML 文档核对</button>
        </div>
        <p v-else class="hint" data-testid="view-only-note">
          该补取件按原签发部门受控策略只能查看，不提供文件导出；校印员须据此开具同批待核单走部门接办。
        </p>
      </section>

      <!-- 被拒学校的无正文提示（东校首领场景） -->
      <section v-if="denial && !payload" class="school-card denied-card" data-testid="school-no-body">
        <h2>无更正正文或附件</h2>
        <p>
          {{ school.name }}不持有 GA-Q01 的原签发回执与北校原领取记录对应归属，本页不展示「对外校改说明」正文，
          也不提供任何 HTML 或附件下载。
        </p>
      </section>
    </template>

    <footer class="school-footer">
      <p>本页最终 DOM 与可取得 HTML 仅包含本次获准的 GA-Q01 更正文案与该卷完整卷题；其他近似卷内容、工作台内部记录均不会出现在学校端。</p>
    </footer>
  </main>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { proofHTML } from '@/proof/content'
import {
  applySchoolApplication,
  getNoticePayload,
  recordPickup,
} from '@/proof/continuation/domain'
import { buildNoticeHtml, downloadTextFile } from '@/proof/continuation/notice-html'
import { loadContinuationState, saveContinuationState } from '@/proof/continuation/store'
import { schoolById } from '@/proof/continuation/seed'
import type { ContinuationState, OpResult } from '@/proof/continuation/types'

const route = useRoute()
const schoolId = computed(() => String(route.params.schoolId ?? 'north'))
const school = computed(() => schoolById(schoolId.value))
const state = ref<ContinuationState>(loadContinuationState())

const volumeQuery = ref('GA-Q01')
const message = ref('')
const error = ref('')
const denial = ref('')

const receiptQuery = computed(() => (typeof route.query.receipt === 'string' ? route.query.receipt : ''))
const receipt = computed(
  () =>
    state.value.receipts.find((item) => item.id === receiptQuery.value && item.schoolId === schoolId.value) ??
    state.value.receipts.find((item) => item.schoolId === schoolId.value) ??
    null,
)
const originalPickup = computed(() =>
  receipt.value
    ? state.value.pickupRecords.find(
        (record) =>
          record.schoolId === schoolId.value &&
          record.receiptId === receipt.value?.id &&
          record.kind === '原领',
      ) ?? null
    : null,
)
const myRecords = computed(() =>
  state.value.pickupRecords.filter((record) => record.schoolId === schoolId.value).slice().reverse(),
)
const payload = computed(() => getNoticePayload(state.value, schoolId.value, receiptQuery.value || undefined))

function formatTime(value: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function applyResult(result: OpResult): void {
  if (result.ok) {
    saveContinuationState(state.value)
    state.value = loadContinuationState()
    error.value = ''
    denial.value = ''
    message.value = result.message
  } else {
    saveContinuationState(state.value)
    state.value = loadContinuationState()
    message.value = ''
    error.value = result.message
    if (schoolId.value === 'east' || !receipt.value) denial.value = result.message
  }
}

function submitApplication(): void {
  denial.value = ''
  error.value = ''
  applyResult(applySchoolApplication(state.value, { schoolId: schoolId.value, volumeQuery: volumeQuery.value }))
}

function pickupOriginal(): void {
  if (!receipt.value) return
  applyResult(recordPickup(state.value, { schoolId: schoolId.value, receiptId: receipt.value.id, kind: '原领' }))
}

function recollect(): void {
  if (!receipt.value) return
  applyResult(recordPickup(state.value, { schoolId: schoolId.value, receiptId: receipt.value.id, kind: '补取' }))
}

function currentHtml(): string | null {
  if (!payload.value) return null
  return buildNoticeHtml(payload.value.receipt, payload.value.volume)
}

function downloadHtml(): void {
  const html = currentHtml()
  if (!html || !payload.value) return
  downloadTextFile(`对外校改说明-${payload.value.receipt.volumeCode}-${school.value?.name ?? '学校'}.html`, html)
  message.value = '已取得仅含 GA-Q01 获准更正文案的 HTML 文件'
}

function openHtml(): void {
  const html = currentHtml()
  if (!html) return
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }))
  window.open(url, '_blank')
  setTimeout(() => URL.revokeObjectURL(url), 120000)
}

// 同一路由组件在 query 变化时复用（例如从不同回执链接进入），重新读取持久化状态。
watch(
  () => route.fullPath,
  () => {
    state.value = loadContinuationState()
    message.value = ''
    error.value = ''
    denial.value = ''
  },
)
</script>

<style scoped>
.school-page {
  min-height: 100vh;
  max-width: 920px;
  margin: 0 auto;
  padding: 32px 22px 48px;
  font-family: 'PingFang SC', 'Microsoft YaHei', sans-serif;
  color: #192e27;
}
.school-header { border-bottom: 3px solid #175849; padding-bottom: 18px; margin-bottom: 20px; }
.eyebrow { color: #50665e; font-size: 13px; letter-spacing: 0.08em; margin: 0 0 6px; }
.school-header h1 { font-size: clamp(22px, 3vw, 30px); margin: 0 0 8px; color: #173c32; letter-spacing: -0.02em; }
.school-full { font-size: 14px; font-weight: 600; margin: 0 0 4px; }
.school-motto { color: #50665e; font-size: 13px; margin: 0 0 12px; }
.school-nav { display: flex; gap: 16px; font-size: 13px; }
.school-nav a { color: #175849; }
.school-card { background: #fff; border: 1px solid #cfdbd5; border-radius: 14px; padding: 22px 24px; margin: 16px 0; box-shadow: 0 8px 24px rgb(23 60 50 / 6%); }
.school-card h2 { font-size: 19px; margin: 0 0 14px; color: #173c32; }
.school-notice { border-radius: 10px; padding: 12px 16px; font-size: 14px; }
.school-notice.ok { background: #eef7ef; border: 1px solid #9fc7a8; color: #1d5c33; }
.school-notice.err { background: #fdf1f0; border: 1px solid #e3a39c; color: #9b2c20; }
.apply-form { display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-end; }
.apply-field { flex: 1; min-width: 240px; display: flex; flex-direction: column; gap: 6px; font-size: 13px; color: #50665e; }
.apply-field input { font: inherit; border: 1px solid #9eafa4; border-radius: 8px; padding: 10px 12px; }
.btn { min-height: 40px; border: 1px solid #9eafa4; background: #fff; border-radius: 8px; padding: 8px 16px; font-size: 14px; cursor: pointer; }
.btn.primary { background: #175849; border-color: #175849; color: #fff; }
.hint { font-size: 12.5px; color: #50665e; line-height: 1.7; }
.denial-box, .denied-card { background: #fdf1f0; border: 1px solid #e3a39c; border-radius: 10px; padding: 14px 16px; margin-top: 14px; color: #7a2418; }
.denial-box h3, .denied-card h2 { color: #9b2c20; margin-top: 0; }
.receipt-dl { display: grid; grid-template-columns: 130px 1fr; gap: 8px 14px; margin: 0; font-size: 14px; line-height: 1.7; }
.receipt-dl dt { color: #50665e; }
.receipt-dl dd { margin: 0; overflow-wrap: anywhere; }
.pickup-actions { margin-top: 16px; display: flex; flex-direction: column; gap: 10px; align-items: flex-start; }
.pickup-record { background: #eef7ef; border: 1px solid #9fc7a8; color: #1d5c33; border-radius: 8px; padding: 10px 14px; font-size: 13.5px; margin: 0; }
.record-table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 13px; }
.record-table th, .record-table td { border: 1px solid #cfdbd5; padding: 8px 10px; text-align: left; }
.record-table th { background: #e6ede7; color: #344e40; }
.notice-card { border-top: 4px solid #175849; }
.notice-head { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; justify-content: space-between; }
.notice-volume { font-weight: 700; background: #e6ede7; border-radius: 8px; padding: 10px 14px; font-size: 14px; }
.notice-body { font-size: 15.5px; line-height: 1.9; background: #fcfdfc; border: 1px solid #e2ebe5; border-radius: 10px; padding: 16px 20px; }
.notice-body :deep(ul) { padding-left: 22px; }
.notice-body :deep(code) { background: #f1f5f9; padding: 1px 6px; border-radius: 4px; font-size: 13px; }
.notice-marker { font-size: 12.5px; color: #50665e; font-family: 'IBM Plex Mono', monospace; }
.notice-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 14px; }
.badge { display: inline-block; border-radius: 999px; padding: 3px 12px; font-size: 12.5px; font-weight: 700; }
.badge.success { background: #dce9cc; color: #163e32; }
.badge.warn { background: #f6e7c8; color: #8a5a12; }
.school-footer { margin-top: 22px; font-size: 12px; color: #50665e; line-height: 1.7; text-align: center; }
@media (max-width: 640px) {
  .school-page { padding: 20px 12px 36px; }
  .receipt-dl { grid-template-columns: 1fr; gap: 2px; }
  .receipt-dl dt { margin-top: 6px; }
}
</style>
