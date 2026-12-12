#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""抓取关键页面截图供视觉核对（不参与验收判定）。"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

sys.path.insert(0, "/workspace/verify")
import e2e_continuation as e  # noqa: E402

OUT = Path("/workspace/verify/shots")
OUT.mkdir(parents=True, exist_ok=True)
BASE = "http://127.0.0.1:5173"

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    ctx = browser.new_context(locale="zh-CN", viewport={"width": 1440, "height": 1000}, accept_downloads=True)
    page = ctx.new_page()

    page.goto(f"{BASE}/print", wait_until="networkidle")
    page.wait_for_selector('[data-testid="print-continuation-entry"]')
    page.screenshot(path=str(OUT / "01-print-entry.png"), full_page=True)

    page.goto(f"{BASE}/receipt-continuation", wait_until="networkidle")
    page.wait_for_selector('[data-testid="continuation-console"]')
    page.screenshot(path=str(OUT / "02-console-initial.png"), full_page=True)

    # 场景 A 前置并签发
    page.click('[data-testid="verify-proof-sheet"]')
    page.wait_for_function("document.querySelector('[data-testid=proof-sheet-state]')?.textContent.includes('核验通过')")
    page.click('[data-testid="issue-notice"]')
    page.wait_for_selector('[data-testid="receipt-card"]')
    page.locator('[data-testid="issuance-panel"]').scroll_into_view_if_needed()
    page.screenshot(path=str(OUT / "03-console-receipt.png"), full_page=True)

    # 北校领取页
    page.goto(f"{BASE}/school/north?receipt=RCPT-NORTH-GAQ01-2026-001", wait_until="networkidle")
    page.wait_for_selector('[data-testid="north-pickup"]')
    page.click('[data-testid="north-pickup"]')
    page.wait_for_selector('[data-testid="school-notice"]')
    page.screenshot(path=str(OUT / "04-school-north-notice.png"), full_page=True)

    # 东校拒领
    page.goto(f"{BASE}/school/east", wait_until="networkidle")
    page.click('[data-testid="east-apply"]')
    page.wait_for_selector('[data-testid="school-denial"]')
    page.screenshot(path=str(OUT / "05-school-east-denied.png"), full_page=True)

    # 停发撤权 + 场景 A 办结
    page.goto(f"{BASE}/receipt-continuation", wait_until="networkidle")
    page.click('[data-testid="stop-new-issuance"]')
    page.wait_for_function("document.querySelector('[data-testid=edition-status]')?.textContent.includes('已停止新发')")
    page.click('[data-testid="revoke-authorization"]')
    page.wait_for_function("document.querySelector('[data-testid=auth-status]')?.textContent.includes('已撤回')")
    page.click('[data-testid="clerk-check-receipt"]')
    page.wait_for_selector('[data-testid="clerk-check-done"]')
    page.click('[data-testid="complete-direct-20"]')
    page.wait_for_selector('[data-testid="batch-record"]')
    page.locator('[data-testid="recheck-panel"]').scroll_into_view_if_needed()
    page.screenshot(path=str(OUT / "06-console-completed.png"), full_page=True)

    # 场景 B 待核单
    page.goto(f"{BASE}/receipt-continuation?mode=view-only", wait_until="networkidle")
    page.wait_for_function("document.querySelector('[data-testid=mode-status]')?.textContent.includes('仅可查看')")
    e.phase_a_setup(page, ctx, "shotB")
    page.goto(f"{BASE}/receipt-continuation", wait_until="networkidle")
    page.click('[data-testid="stop-new-issuance"]')
    page.wait_for_function("document.querySelector('[data-testid=edition-status]')?.textContent.includes('已停止新发')")
    page.click('[data-testid="revoke-authorization"]')
    page.wait_for_function("document.querySelector('[data-testid=auth-status]')?.textContent.includes('已撤回')")
    page.goto(f"{BASE}/school/north?receipt=RCPT-NORTH-GAQ01-2026-001", wait_until="networkidle")
    page.wait_for_selector('[data-testid="north-recollect"]')
    page.click('[data-testid="north-recollect"]')
    page.wait_for_selector('[data-testid="view-only-badge"]')
    page.goto(f"{BASE}/receipt-continuation", wait_until="networkidle")
    page.click('[data-testid="clerk-check-receipt"]')
    page.wait_for_selector('[data-testid="clerk-check-done"]')
    page.click('[data-testid="create-pending-order"]')
    page.wait_for_selector('[data-testid="pending-order-card"]')
    page.locator('[data-testid="pending-path"]').scroll_into_view_if_needed()
    page.screenshot(path=str(OUT / "07-console-pending-order.png"), full_page=True)
    page.click('[data-testid="dept-confirm"]')
    page.wait_for_selector('[data-testid="dept-confirmation"]')
    page.screenshot(path=str(OUT / "08-console-dept-confirmed.png"), full_page=True)

    browser.close()
    print("screenshots saved to", OUT)
