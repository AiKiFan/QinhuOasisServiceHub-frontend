import test from 'node:test'
import assert from 'node:assert/strict'
import {
  appendUnique,
  appendUniqueById,
  hasMorePages,
  normalizePageResult,
} from '../src/utils/pagination.js'

test('hasMorePages 按累计条数和后端总数判断是否还有下一页', () => {
  assert.equal(hasMorePages(25, 10), true)
  assert.equal(hasMorePages(20, 20), false)
  assert.equal(hasMorePages(15, 20), false)
  assert.equal(hasMorePages(0, 0), false)
  assert.equal(hasMorePages(undefined, 10), false)
})

test('normalizePageResult 兼容空结果与缺省 total', () => {
  assert.deepEqual(normalizePageResult({ total: 12, list: [{ id: 1 }] }), {
    total: 12,
    list: [{ id: 1 }],
  })
  assert.deepEqual(normalizePageResult({ list: [{ id: 1 }, { id: 2 }] }), {
    total: 2,
    list: [{ id: 1 }, { id: 2 }],
  })
  assert.deepEqual(normalizePageResult(null), { total: 0, list: [] })
})

test('appendUniqueById 追加时按 id 去重并保持原顺序', () => {
  const first = [{ id: 1, name: 'a' }, { id: 2, name: 'b' }]
  const second = [{ id: 2, name: 'b2' }, { id: 3, name: 'c' }]
  assert.deepEqual(appendUniqueById(first, second).map(item => item.id), [1, 2, 3])
  assert.equal(appendUniqueById(first, second)[1].name, 'b')
})

test('appendUnique 支持组合键去重', () => {
  const first = [{ type: 'restaurant', id: 1 }]
  const second = [
    { type: 'restaurant', id: 1 },
    { type: 'scenic', id: 1 },
  ]
  const merged = appendUnique(first, second, item => `${item.type}-${item.id}`)
  assert.deepEqual(merged, [
    { type: 'restaurant', id: 1 },
    { type: 'scenic', id: 1 },
  ])
})