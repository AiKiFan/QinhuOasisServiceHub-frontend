import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const srcRoot = fileURLToPath(new URL('../src', import.meta.url))
const i18nPath = join(srcRoot, 'utils', 'i18n.js')

/** 从 i18n.js 源码中按字典边界解析 ZH / EN 的键集合 */
function loadDictionaryKeys() {
  const source = readFileSync(i18nPath, 'utf8')
  const zhStart = source.indexOf('const ZH = {')
  const enStart = source.indexOf('const EN = {')
  const tStart = source.indexOf('export function t(')
  assert.ok(zhStart >= 0 && enStart > zhStart && tStart > enStart, '无法定位 i18n.js 中的 ZH / EN 字典')
  const keysOf = part => new Set([...part.matchAll(/'([^']+)'\s*:/g)].map(m => m[1]))
  return {
    zh: keysOf(source.slice(zhStart, enStart)),
    en: keysOf(source.slice(enStart, tStart)),
  }
}

function collectSourceFiles(dir) {
  let files = []
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) {
      files = files.concat(collectSourceFiles(full))
    } else if (/\.(vue|js)$/.test(name) && full !== i18nPath) {
      files.push(full)
    }
  }
  return files
}

test('页面与工具中通过 t(\'...\') 引用的字面量文案键在中文和英文字典中均存在', () => {
  const { zh, en } = loadDictionaryKeys()
  const files = ['pages', 'utils', 'components'].flatMap(dir => collectSourceFiles(join(srcRoot, dir)))
  const used = new Map()
  for (const file of files) {
    const source = readFileSync(file, 'utf8')
    for (const match of source.matchAll(/\bt\(\s*'([^']+)'/g)) {
      if (!used.has(match[1])) used.set(match[1], file.slice(srcRoot.length + 1))
    }
  }
  assert.ok(used.size > 0, '未扫描到任何 t(\'...\') 调用')
  const missingZh = [...used].filter(([key]) => !zh.has(key)).map(([key, file]) => `${key} (${file})`)
  const missingEn = [...used].filter(([key]) => !en.has(key)).map(([key, file]) => `${key} (${file})`)
  assert.deepEqual(missingZh, [], `中文字典缺少文案键: ${missingZh.join(', ')}`)
  assert.deepEqual(missingEn, [], `英文字典缺少文案键: ${missingEn.join(', ')}`)
})

test('订单取消提示与译员端无联系方式兜底文案已补齐中英文', () => {
  const { zh, en } = loadDictionaryKeys()
  for (const key of ['common.noContact', 'orders.cancelRequestHint']) {
    assert.equal(zh.has(key), true, `缺少中文文案 ${key}`)
    assert.equal(en.has(key), true, `缺少英文文案 ${key}`)
  }
})