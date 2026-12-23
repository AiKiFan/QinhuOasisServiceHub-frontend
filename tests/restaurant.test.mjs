import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { translateRestaurantCategory, translateRestaurantTag } from '../src/utils/restaurant.js'

test('餐厅分类支持单个词和组合词翻译', () => {
  const identity = key => key
  assert.equal(translateRestaurantCategory('中餐', identity), 'restaurant.category.chinese')
  assert.equal(translateRestaurantCategory('咖啡', identity), 'restaurant.category.coffee')
  assert.equal(
    translateRestaurantCategory('咖啡 甜品', identity),
    'restaurant.category.coffee restaurant.category.dessert',
  )
  assert.equal(translateRestaurantCategory('咖啡', key => 'Coffee'), 'Coffee')
  assert.equal(translateRestaurantCategory('未收录分类', identity), '未收录分类')
  assert.equal(translateRestaurantCategory('', identity), '')
})

test('餐厅标签支持中英文映射与未知标签兜底', () => {
  const identity = key => key
  assert.equal(translateRestaurantTag('特色', identity), 'restaurant.tag.featured')
  assert.equal(translateRestaurantTag('Coffee', identity), 'restaurant.category.coffee')
  assert.equal(translateRestaurantTag('特色', key => 'Specialty'), 'Specialty')
  assert.equal(translateRestaurantTag('未收录标签', identity), '未收录标签')
  assert.equal(translateRestaurantTag('', identity), '')
})

test('餐厅分类与标签使用的文案键在中文和英文字典中均存在', () => {
  const i18nSource = readFileSync(new URL('../src/utils/i18n.js', import.meta.url), 'utf8')
  const zhStart = i18nSource.indexOf('const ZH = {')
  const enStart = i18nSource.indexOf('const EN = {')
  const tStart = i18nSource.indexOf('export function t(')
  const keysOf = part => new Set([...part.matchAll(/'([^']+)'\s*:/g)].map(m => m[1]))
  const zh = keysOf(i18nSource.slice(zhStart, enStart))
  const en = keysOf(i18nSource.slice(enStart, tStart))

  const helperSource = readFileSync(new URL('../src/utils/restaurant.js', import.meta.url), 'utf8')
  const keys = [...helperSource.matchAll(/'(restaurant\.(?:category|tag)\.[^']+)'/g)].map(m => m[1])
  assert.ok(keys.length > 0, '未扫描到餐厅文案键')
  const missingZh = [...new Set(keys)].filter(key => !zh.has(key))
  const missingEn = [...new Set(keys)].filter(key => !en.has(key))
  assert.deepEqual(missingZh, [], `中文字典缺少文案键: ${missingZh.join(', ')}`)
  assert.deepEqual(missingEn, [], `英文字典缺少文案键: ${missingEn.join(', ')}`)
})