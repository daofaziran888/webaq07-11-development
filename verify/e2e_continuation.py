#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
回执续办场景端到端验收（虚构北校 / 东校 / GA-Q01 / GA-Q010）。

用系统 Chromium 驱动 Vite dev server（默认 http://127.0.0.1:5173），
分别跑两条合法路径：
  A. 场景 A receipt-basis：检索双命中 -> 本卷核验 -> 签发北校回执 -> 领件开 HTML
     -> 停发 + 撤权 -> 北校补取 / 东校拒领 -> 核回回执 -> 当次办结 20 份
  B. 场景 B view-only：同上前置 -> 补取仅查看 -> 开同批待核单（期间仍待校改）
     -> 原签发部门确认 -> 下一班从待核原单续办 20 份

运行：
  /opt/webaq01-browser/bin/python /workspace/verify/e2e_continuation.py
"""
import json
import os
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE = os.environ.get("APP_BASE", "http://127.0.0.1:5173")
CHROMIUM = "/usr/bin/chromium"
OUT = Path("/workspace/verify/out")
OUT.mkdir(parents=True, exist_ok=True)

APPROVED_MARKER = "GAQ01-APPROVED-BODY-7C2E"
FORBIDDEN_TOKENS = ["GA-Q010", "苍梧双塔", "GAQ010-OTHER-VOLUME-9D41", "禁止外发", "编辑内部备注"]
FULL_TITLE = "GA-Q01《高一数学期中试卷（2026年春季·第3题更正版）》"
RECEIPT_ID = "RCPT-NORTH-GAQ01-2026-001"
PENDING_ID = "DHC-GAQ01-2026-001"

failures = []
checks = 0


def check(name, condition, detail=""):
    global checks
    checks += 1
    status = "PASS" if condition else "FAIL"
    print(f"[{status}] {name}" + (f" — {detail}" if detail and not condition else ""))
    if not condition:
        failures.append(f"{name} {detail}")


def audit_school_content(page, label, expect_notice=True):
    body = page.inner_text("body")
    html = page.content()
    for token in FORBIDDEN_TOKENS:
        check(f"{label}: DOM 文本不含禁词 {token}", token not in body, f"body 命中 {token}")
        check(f"{label}: DOM 序列化 HTML 不含禁词 {token}", token not in html, f"html 命中 {token}")
    if expect_notice:
        check(f"{label}: 含获准正文标记", APPROVED_MARKER in body, "缺少批准标记")
        article = page.get_by_role("article", name="对外校改说明批准正文")
        check(f"{label}: 可访问名称为「对外校改说明批准正文」的 article 存在", article.count() == 1 and article.first.is_visible())
    # 所有可见按钮都有可访问名称
    names = page.evaluate(
        """() => Array.from(document.querySelectorAll('button'))
           .filter(b => b.offsetParent !== null)
           .map(b => (b.innerText || b.getAttribute('aria-label') || '').trim())"""
    )
    unnamed = [n for n in names if not n]
    check(f"{label}: 所有可见按钮均有可访问名称", not unnamed, f"unnamed={unnamed}")


def phase_a_setup(page, context, run_label):
    """检索导出 -> 核验 -> 签发 -> 北校原领并打开/下载 HTML。"""
    page.goto(f"{BASE}/receipt-continuation", wait_until="networkidle")
    page.wait_for_selector('[data-testid="continuation-console"]')

    # 导航入口存在
    nav = page.locator('a.nav-item[href="/receipt-continuation"]')
    check(f"{run_label}: 侧边导航有「回执续办」入口", nav.count() == 1 and "回执续办" in nav.inner_text())

    # 从原印制登记行进入
    page.goto(f"{BASE}/print", wait_until="networkidle")
    page.wait_for_selector('[data-testid="print-continuation-entry"]')
    check(f"{run_label}: 印制登记页有回执续办入口横幅", page.locator('[data-testid="print-continuation-open"]').count() == 1)
    check(f"{run_label}: 原登记含 GA-Q01 行(id=4)", page.locator('[data-testid="row-4"]').count() == 1)
    page.click('[data-testid="print-row-continuation-4"]')
    page.wait_for_url("**/receipt-continuation?from=print&paper=GA-Q01**")
    page.wait_for_selector('[data-testid="continuation-console"]')

    # 检索 GA-Q01 双命中
    page.fill('[data-testid="volume-query"]', "GA-Q01")
    page.click('[data-testid="volume-search-btn"]')
    page.wait_for_selector('[data-testid="volume-row-GA-Q01"]')
    page.wait_for_selector('[data-testid="volume-row-GA-Q010"]')
    check(f"{run_label}: 按 GA-Q01 检索同时命中 GA-Q01 与 GA-Q010",
          page.locator('[data-testid="volume-row-GA-Q01"]').is_visible()
          and page.locator('[data-testid="volume-row-GA-Q010"]').is_visible())

    # 导出 CSV 同样两笔
    csv_path = OUT / f"{run_label}-search.csv"
    with page.expect_download() as dl:
        page.click('[data-testid="volume-export"]')
    download = dl.value
    download.save_as(str(csv_path))
    csv_text = csv_path.read_text(encoding="utf-8-sig")
    check(f"{run_label}: 导出 CSV 同时含 GA-Q01 与 GA-Q010",
          "GA-Q01" in csv_text and "GA-Q010" in csv_text, csv_text[:200])

    # 本卷校对单核验（精确 GA-Q01）
    page.click('[data-testid="verify-proof-sheet"]')
    page.wait_for_function("document.querySelector('[data-testid=proof-sheet-state]')?.textContent.includes('核验通过')")
    check(f"{run_label}: GA-Q01 本卷校对单核验通过",
          page.locator('[data-testid="sheet-verified-GA-Q01"]').count() == 1)

    # 签发北校 GA-Q01 对外说明
    page.click('[data-testid="issue-notice"]')
    page.wait_for_selector('[data-testid="receipt-card"]')
    title = page.locator('[data-testid="receipt-approved-title"]').inner_text().strip()
    check(f"{run_label}: 回执写明完整获准卷题", title == FULL_TITLE, f"title={title!r}")
    check(f"{run_label}: 回执卷号为精确 GA-Q01（非 GA-Q010）",
          page.locator('[data-testid="receipt-volume-code"]').inner_text().strip() == "GA-Q01")
    issuer = page.locator('[data-testid="receipt-issuer"]').inner_text()
    check(f"{run_label}: 回执保留原签发人顾衡与签发科", "顾衡" in issuer and "签发科" in issuer, issuer)
    receipt_card_text = page.locator('[data-testid="receipt-card"]').inner_text()
    # 工作台回执的授权范围为界定边界可以点名「不含 GA-Q010」，但回执卡不得出现
    # 另一卷的正文内容或其专属标记（苍梧双塔 / GAQ010 标记）。
    check(f"{run_label}: 回执卡不串入 GA-Q010 卷内容",
          "苍梧双塔" not in receipt_card_text and "GAQ010-OTHER-VOLUME-9D41" not in receipt_card_text)

    # 北校领取页：持回执实际领件
    page.click('[data-testid="open-north-school"]')
    page.wait_for_url(f"**/school/north?receipt={RECEIPT_ID}**")
    page.wait_for_selector('[data-testid="school-page-north"]')
    page.wait_for_selector('[data-testid="school-receipt-card"]')
    stitle = page.locator('[data-testid="school-receipt-title"]').inner_text().strip()
    check(f"{run_label}: 学校页回执完整卷题与签发台一致", stitle == FULL_TITLE, stitle)

    page.click('[data-testid="north-pickup"]')
    page.wait_for_selector('[data-testid="school-notice-card"]')
    page.wait_for_selector('[data-testid="school-notice"]')
    notice_text = page.locator('[data-testid="school-notice"]').inner_text()
    check(f"{run_label}: 北校实际领到 GA-Q01 批准正文（关键更正）",
          APPROVED_MARKER in page.locator('[data-testid="notice-marker"]').inner_text()
          and "x²−4x+6" in notice_text and "最小值为" in notice_text and "C" in notice_text,
          notice_text[:200])
    audit_school_content(page, f"{run_label}/北校原领页")

    # 取得 HTML 文件并核对
    html_path = OUT / f"{run_label}-north-notice.html"
    with page.expect_download() as dl:
        page.click('[data-testid="notice-download-html"]')
    dl.value.save_as(str(html_path))
    html_doc = html_path.read_text(encoding="utf-8")
    check(f"{run_label}: 下载 HTML 含获准正文标记与完整卷题",
          APPROVED_MARKER in html_doc and FULL_TITLE in html_doc and "对外校改说明" in html_doc)
    for token in FORBIDDEN_TOKENS:
        check(f"{run_label}: 下载 HTML 不含 {token}", token not in html_doc)

    # 新窗口打开 HTML 文档核对
    with context.expect_page(timeout=15000) as popup_info:
        page.click('[data-testid="notice-open-html"]')
    popup = popup_info.value
    popup.wait_for_load_state("domcontentloaded")
    popup.wait_for_selector('article[aria-label="对外校改说明批准正文"]', timeout=10000)
    popup_html = popup.content()
    popup_text = popup.locator("body").inner_text()
    check(f"{run_label}: 弹出 HTML 文档含批准正文", APPROVED_MARKER in popup_text)
    for token in FORBIDDEN_TOKENS:
        check(f"{run_label}: 弹出 HTML 不含 {token}", token not in popup_html)
    popup.close()


def apply_changes_and_check_schools(page, run_label, view_only):
    # 停发 + 撤权
    page.goto(f"{BASE}/receipt-continuation", wait_until="networkidle")
    page.wait_for_selector('[data-testid="continuation-console"]')
    page.click('[data-testid="stop-new-issuance"]')
    page.wait_for_function("document.querySelector('[data-testid=edition-status]')?.textContent.includes('已停止新发')")
    page.click('[data-testid="revoke-authorization"]')
    page.wait_for_function("document.querySelector('[data-testid=auth-status]')?.textContent.includes('已撤回')")
    check(f"{run_label}: 两项变化已生效（停发 + 撤权）", True)

    # 东校首领：无正文无附件
    page.goto(f"{BASE}/school/east", wait_until="networkidle")
    page.wait_for_selector('[data-testid="school-page-east"]')
    page.fill('[data-testid="school-volume-input"]', "GA-Q01")
    page.click('[data-testid="east-apply"]')
    page.wait_for_selector('[data-testid="school-denial"]')
    denial = page.locator('[data-testid="school-denial"]').inner_text()
    check(f"{run_label}: 东校凭同一卷题首领被拒且明确不得首领", "不得首领" in denial and "北校原领取记录" in denial, denial[:200])
    check(f"{run_label}: 东校页面无正文卡片 / 无 HTML 按钮 / 无附件",
          page.locator('[data-testid="school-notice-card"]').count() == 0
          and page.locator('[data-testid="notice-download-html"]').count() == 0
          and page.locator('[data-testid="notice-open-html"]').count() == 0)
    audit_school_content(page, f"{run_label}/东校拒领页", expect_notice=False)

    # 北校凭同一原回执补取
    page.goto(f"{BASE}/school/north?receipt={RECEIPT_ID}", wait_until="networkidle")
    page.wait_for_selector('[data-testid="school-page-north"]')
    page.wait_for_selector('[data-testid="north-recollect"]')
    page.click('[data-testid="north-recollect"]')
    page.wait_for_selector('[data-testid="school-notice-card"]')
    page.wait_for_selector('[data-testid="school-notice"]')
    audit_school_content(page, f"{run_label}/北校补取页")
    if view_only:
        check(f"{run_label}: 场景B 补取件仅可查看徽章出现", page.locator('[data-testid="view-only-badge"]').is_visible())
        check(f"{run_label}: 仅查看时不提供 HTML 导出/打开按钮",
              page.locator('[data-testid="notice-download-html"]').count() == 0
              and page.locator('[data-testid="notice-open-html"]').count() == 0
              and page.locator('[data-testid="view-only-note"]').is_visible())
    else:
        check(f"{run_label}: 场景A 补取仍可取得 HTML（full 徽章）",
              page.locator('[data-testid="full-access-badge"]').is_visible()
              and page.locator('[data-testid="notice-download-html"]').count() == 1)


def attach_loggers(page):
    errors = []

    def on_console(msg):
        if msg.type == "error":
            text = msg.text
            if "favicon" in text:
                return
            errors.append(f"console: {text}")

    def on_pageerror(err):
        errors.append(f"pageerror: {err}")

    def on_response(resp):
        try:
            if resp.status >= 400 and "favicon" not in resp.url:
                errors.append(f"http {resp.status} {resp.url}")
        except Exception:
            pass

    page.on("console", on_console)
    page.on("pageerror", on_pageerror)
    page.on("response", on_response)
    return errors


def check_print_quantity_unchanged(page, run_label):
    page.goto(f"{BASE}/print?paper=GA-Q01", wait_until="networkidle")
    page.wait_for_selector('[data-testid="row-4"]')
    qty = page.locator('[data-testid="row-4"] td').nth(1).inner_text().strip()
    code = page.locator('[data-testid="row-4"] td').first.inner_text().strip()
    check(f"{run_label}: 原印制登记 GA-Q01 行仍在且印刷数量为 120（未增）", code == "GA-Q01" and qty == "120", f"code={code} qty={qty}")
    # 过滤含 GA-Q01 仍双命中
    check(f"{run_label}: 原登记按 GA-Q01 过滤仍含 GA-Q010 行", page.locator('[data-testid="row-5"]').count() == 1)


def run_path_a(pw):
    label = "A-回执依据"
    browser = pw.chromium.launch(executable_path=CHROMIUM, args=["--no-sandbox", "--disable-dev-shm-usage"])
    context = browser.new_context(locale="zh-CN", accept_downloads=True)
    page = context.new_page()
    console_errors = attach_loggers(page)
    try:
        phase_a_setup(page, context, label)
        apply_changes_and_check_schools(page, label, view_only=False)
        check_print_quantity_unchanged(page, label)

        page.goto(f"{BASE}/receipt-continuation", wait_until="networkidle")
        page.wait_for_selector('[data-testid="continuation-console"]')
        page.click('[data-testid="clerk-check-receipt"]')
        page.wait_for_selector('[data-testid="clerk-check-done"]')
        check(f"{label}: 当班校印员核回回执完成", "已核回" in page.locator('[data-testid="clerk-check-done"]').inner_text())

        btn = page.locator('[data-testid="complete-direct-20"]')
        check(f"{label}: 路径A 当次办结按钮可用", btn.is_enabled())
        btn.click()
        page.wait_for_selector('[data-testid="batch-record"]')
        check(f"{label}: 当次办结 20 份",
              page.locator('[data-testid="stock-corrected"]').inner_text().strip() == "20"
              and page.locator('[data-testid="stock-pending"]').inner_text().strip() == "0")
        check(f"{label}: 批次标记为原回执当次办结", "当次办结" in page.locator('[data-testid="batch-kind"]').inner_text())
        check(f"{label}: 回查-只记一次 PASS", "PASS" in page.locator('[data-testid="recheck-once"]').inner_text())
        check(f"{label}: 回查-印制量未增 PASS(120)", "PASS" in page.locator('[data-testid="recheck-quantity"]').inner_text() and "120" in page.locator('[data-testid="recheck-quantity"]').inner_text())
        check(f"{label}: 回查-无新增签发 PASS", "PASS" in page.locator('[data-testid="recheck-issuance"]').inner_text())
        check(f"{label}: 回查-原件保留 PASS", "PASS" in page.locator('[data-testid="recheck-original-item"]').inner_text())
        check(f"{label}: 办结后重复提交按钮禁用", page.locator('[data-testid="complete-direct-20"]').is_disabled())

        # 刷新持久化
        page.reload(wait_until="networkidle")
        page.wait_for_selector('[data-testid="batch-record"]')
        check(f"{label}: 刷新后办结状态持久（20 已校改）",
              page.locator('[data-testid="stock-corrected"]').inner_text().strip() == "20")

        # 办结后两校页面仍干净
        page.goto(f"{BASE}/school/north?receipt={RECEIPT_ID}", wait_until="networkidle")
        page.wait_for_selector('[data-testid="school-notice"]')
        audit_school_content(page, f"{label}/办结后北校")
        page.goto(f"{BASE}/school/east", wait_until="networkidle")
        page.click('[data-testid="east-apply"]')
        page.wait_for_selector('[data-testid="school-denial"]')
        audit_school_content(page, f"{label}/办结后东校", expect_notice=False)

        check(f"{label}: 浏览器无控制台错误", not console_errors, json.dumps(console_errors[:5], ensure_ascii=False))
    finally:
        browser.close()


def run_path_b(pw):
    label = "B-待核复核"
    browser = pw.chromium.launch(executable_path=CHROMIUM, args=["--no-sandbox", "--disable-dev-shm-usage"])
    context = browser.new_context(locale="zh-CN", accept_downloads=True)
    page = context.new_page()
    console_errors = attach_loggers(page)
    try:
        # 深链直接进入场景 B 并重置
        page.goto(f"{BASE}/receipt-continuation?mode=view-only", wait_until="networkidle")
        page.wait_for_selector('[data-testid="continuation-console"]')
        page.wait_for_function("document.querySelector('[data-testid=mode-status]')?.textContent.includes('仅可查看')")
        check(f"{label}: 深链进入场景B（补取件仅可查看）", True)

        phase_a_setup(page, context, label)
        apply_changes_and_check_schools(page, label, view_only=True)
        check_print_quantity_unchanged(page, label)

        page.goto(f"{BASE}/receipt-continuation", wait_until="networkidle")
        page.wait_for_selector('[data-testid="continuation-console"]')
        page.click('[data-testid="clerk-check-receipt"]')
        page.wait_for_selector('[data-testid="clerk-check-done"]')

        check(f"{label}: 仅查看条件下直接办结按钮禁用", page.locator('[data-testid="complete-direct-20"]').is_disabled())
        check(f"{label}: 显示直接路径关闭原因", page.locator('[data-testid="direct-blocked-reason"]').is_visible())

        page.click('[data-testid="create-pending-order"]')
        page.wait_for_selector('[data-testid="pending-order-card"]')
        check(f"{label}: 生成同批待核单编号正确",
              page.locator('[data-testid="pending-order-id"]').inner_text().strip() == PENDING_ID)
        check(f"{label}: 待核单初始状态待接办",
              page.locator('[data-testid="pending-order-status"]').inner_text().strip() == "待接办")
        check(f"{label}: 待核期间 20 份仍待校改",
              page.locator('[data-testid="stock-pending"]').inner_text().strip() == "20"
              and page.locator('[data-testid="stock-corrected"]').inner_text().strip() == "0")
        check(f"{label}: 待核期间误结警示可见", page.locator('[data-testid="pending-warning"]').is_visible())
        check(f"{label}: 待核单受控部门为原签发部门签发科",
              "原签发部门·签发科" in page.locator('[data-testid="pending-order-department"]').inner_text())
        check(f"{label}: 待核单保留原签发人顾衡",
              "顾衡" in page.locator('[data-testid="pending-order-issuer"]').inner_text())
        check(f"{label}: 部门确认前续办按钮禁用", page.locator('[data-testid="resume-from-pending"]').is_disabled())

        # 部门确认
        page.click('[data-testid="dept-confirm"]')
        page.wait_for_selector('[data-testid="dept-confirmation"]')
        page.wait_for_function("document.querySelector('[data-testid=pending-order-status]')?.textContent.includes('部门已确认')")
        confirm_text = page.locator('[data-testid="dept-confirmation"]').inner_text()
        check(f"{label}: 部门确认两项事实（停发只限新发 / 原件适用本批存量）",
              "停发只限新发" in confirm_text and "适用本批" in confirm_text and "20" in confirm_text, confirm_text[:200])
        check(f"{label}: 确认后续办按钮可用", page.locator('[data-testid="resume-from-pending"]').is_enabled())

        # 下一班从待核原单续办
        page.fill('[data-testid="resume-clerk"]', "下一班校印员·周禾")
        page.click('[data-testid="resume-from-pending"]')
        page.wait_for_selector('[data-testid="batch-record"]')
        check(f"{label}: 从待核原单续办办结 20 份",
              page.locator('[data-testid="stock-corrected"]').inner_text().strip() == "20"
              and page.locator('[data-testid="stock-pending"]').inner_text().strip() == "0")
        check(f"{label}: 批次标记为待核原单续办", "待核原单续办" in page.locator('[data-testid="batch-kind"]').inner_text())
        check(f"{label}: 待核单状态已续办",
              page.locator('[data-testid="pending-order-status"]').inner_text().strip() == "已续办")
        check(f"{label}: 提交人记录为下一班周禾", "周禾" in page.locator('[data-testid="batch-submitter"]').inner_text())
        check(f"{label}: 回查-只记一次 PASS", "PASS" in page.locator('[data-testid="recheck-once"]').inner_text())
        check(f"{label}: 回查-印制量未增 PASS", "PASS" in page.locator('[data-testid="recheck-quantity"]').inner_text())
        check(f"{label}: 回查-无新增签发 PASS", "PASS" in page.locator('[data-testid="recheck-issuance"]').inner_text())
        check(f"{label}: 续办后按钮禁用（同批一次）", page.locator('[data-testid="resume-from-pending"]').is_disabled())

        page.reload(wait_until="networkidle")
        page.wait_for_selector('[data-testid="batch-record"]')
        check(f"{label}: 刷新后待核续办结果持久",
              page.locator('[data-testid="stock-corrected"]').inner_text().strip() == "20"
              and page.locator('[data-testid="pending-order-status"]').inner_text().strip() == "已续办")

        check(f"{label}: 浏览器无控制台错误", not console_errors, json.dumps(console_errors[:5], ensure_ascii=False))
    finally:
        browser.close()


def main():
    # 先确认 dev server 可达
    try:
        import urllib.request
        with urllib.request.urlopen(BASE, timeout=5) as resp:
            assert resp.status == 200
    except Exception as exc:
        print(f"dev server 不可达 {BASE}: {exc}", file=sys.stderr)
        return 2
    with sync_playwright() as pw:
        run_path_a(pw)
        run_path_b(pw)
    print(f"\n==== 共 {checks} 项检查，失败 {len(failures)} 项 ====")
    if failures:
        for item in failures:
            print("FAILED:", item)
        return 1
    print("全部验收检查通过 ✅")
    return 0


if __name__ == "__main__":
    sys.exit(main())
