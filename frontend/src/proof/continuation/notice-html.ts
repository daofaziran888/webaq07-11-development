import { proofHTML } from '@/proof/content'
import type { Receipt, Volume } from './types'

/**
 * 生成学校端「对外校改说明」独立 HTML 文档。
 *
 * 安全边界：
 * - 正文只来自回执签发时锁定的 GA-Q01 批准正文快照，经 proofHTML 白名单净化；
 * - 文档只写本卷完整卷题与回执元数据，绝不拼接 GA-Q010 卷内容或编辑内部备注；
 * - 学校端最终 DOM / 可取得 HTML 中都不会出现近似号其他卷文案。
 */
export function buildNoticeHtml(receipt: Receipt, volume: Volume): string {
  const document = window.document.implementation.createHTMLDocument(`对外校改说明 ${receipt.volumeCode}`)
  document.documentElement.lang = 'zh-CN'

  const style = document.createElement('style')
  style.textContent = [
    'body{font-family:"PingFang SC","Microsoft YaHei",sans-serif;max-width:760px;margin:32px auto;padding:0 20px;color:#1f2937;line-height:1.8}',
    'h1{font-size:24px;border-bottom:3px solid #175849;padding-bottom:10px}',
    '.volume-title{font-weight:700;background:#e6ede7;padding:10px 12px;border-radius:8px}',
    '.meta{color:#50665e;font-size:13px;border-top:1px solid #cfdbd5;margin-top:24px;padding-top:12px}',
    'ul{padding-left:22px}',
    'code{background:#f1f5f9;padding:1px 5px;border-radius:4px}',
  ].join('\n')
  document.head.append(style)

  const heading = document.createElement('h1')
  heading.textContent = '对外校改说明'
  document.body.append(heading)

  const title = document.createElement('p')
  title.className = 'volume-title'
  title.textContent = `获准卷题：${receipt.approvedFullTitle}`
  document.body.append(title)

  const notice = document.createElement('article')
  notice.setAttribute('aria-label', '对外校改说明批准正文')
  notice.innerHTML = proofHTML(volume.approvedBody)
  document.body.append(notice)

  const meta = document.createElement('div')
  meta.className = 'meta'
  const lines = [
    `签发回执：${receipt.id}`,
    `卷号：${receipt.volumeCode}`,
    `签发人：${receipt.issuer}（${receipt.issuingDepartment}）`,
    `授权单：${receipt.authorizationId}`,
    `印次：${receipt.edition}`,
    `领取学校：${receipt.schoolName}`,
  ]
  for (const line of lines) {
    const paragraph = document.createElement('p')
    paragraph.textContent = line
    meta.append(paragraph)
  }
  document.body.append(meta)

  return '<!doctype html>\n' + document.documentElement.outerHTML
}

/** 触发浏览器下载一个文本文件。 */
export function downloadTextFile(filename: string, content: string, mime = 'text/html;charset=utf-8'): void {
  const url = URL.createObjectURL(new Blob([content], { type: mime }))
  const anchor = window.document.createElement('a')
  anchor.href = url
  anchor.download = filename
  window.document.body.appendChild(anchor)
  anchor.click()
  window.document.body.removeChild(anchor)
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
