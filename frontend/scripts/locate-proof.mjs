import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { SourceMap } from 'node:module'
import { join, resolve } from 'node:path'

const [releaseDirectory, file, lineText, columnText] = process.argv.slice(2)
const line = Number(lineText)
const column = Number(columnText)
if (!releaseDirectory || !file || !Number.isSafeInteger(line) || line < 1 || !Number.isSafeInteger(column) || column < 1) {
  throw new Error('用法：npm run locate-proof -- <印次目录> <发布脚本相对路径> <行> <列>')
}
const root = resolve(releaseDirectory)
const receipt = JSON.parse(await readFile(join(root, 'private', 'receipt.json'), 'utf8'))
if (file.includes('..') || !/^assets\/[A-Za-z0-9_.-]+\.js$/.test(file)) throw new Error('无效的发布脚本路径')
const deployed = receipt.deployed.find(entry => entry.path === file)
const mapping = receipt.maps.find(entry => entry.path === `${file}.map`)
if (!deployed || !mapping) throw new Error('这次签发没有该脚本或其调试资料')
const hash = data => createHash('sha256').update(data).digest('hex')
const script = await readFile(join(root, 'public', deployed.path))
const map = await readFile(join(root, 'private', mapping.path))
if (hash(script) !== deployed.sha256 || hash(map) !== mapping.sha256) throw new Error('印制产物或私有调试资料与签发回执不符')
const located = new SourceMap(JSON.parse(map.toString('utf8'))).findEntry(line - 1, column - 1)
if (!located.originalSource) throw new Error('这处位置没有对应源文件')
console.log(JSON.stringify({ edition: receipt.edition, source: located.originalSource, line: located.originalLine + 1, column: located.originalColumn + 1 }))
