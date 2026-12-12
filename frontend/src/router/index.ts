import { createRouter, createWebHistory } from 'vue-router'

import PrintProofs from '@/views/PrintProofs.vue'
import ReceiptContinuation from '@/views/ReceiptContinuation.vue'
import SchoolPickup from '@/views/SchoolPickup.vue'
import Overview from '@/views/Overview.vue'
import WorkbenchView from '@/views/WorkbenchView.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'overview', component: Overview },
    { path: '/print-proofs', name: 'print-proofs', component: PrintProofs },
    // 存量印制任务的回执续办入口（校印员工作台）
    { path: '/receipt-continuation', name: 'receipt-continuation', component: ReceiptContinuation },
    // 学校端领取页：不带编辑台侧边栏，仅呈现该校归属内的获准更正文案
    {
      path: '/school/:schoolId',
      name: 'school-pickup',
      component: SchoolPickup,
      meta: { public: true },
    },
    { path: '/school', redirect: '/school/north' },
    { path: '/:moduleKey', name: 'module', component: WorkbenchView, props: true },
  ],
  scrollBehavior() {
    return { top: 0 }
  },
})

export default router
