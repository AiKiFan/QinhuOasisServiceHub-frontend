import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { isOrderInterpreter, resolveOrderTotal } from '../src/utils/order.js'

test('登录缓存含 userId 时识别当前用户为订单译员', () => {
  const order = { interpreterId: 26 }
  assert.equal(isOrderInterpreter({ userId: 26 }, order), true)
})

test('个人中心刷新后缓存只有 id 时仍能识别当前用户为订单译员', () => {
  const order = { interpreterId: 26 }
  assert.equal(isOrderInterpreter({ id: 26 }, order), true)
})

test('游客或其他用户不被误判为订单译员', () => {
  const order = { interpreterId: 26 }
  assert.equal(isOrderInterpreter({ userId: 42 }, order), false)
  assert.equal(isOrderInterpreter({ id: 42 }, order), false)
  assert.equal(isOrderInterpreter(null, order), false)
  assert.equal(isOrderInterpreter({ id: 26 }, { interpreterId: null }), false)
  assert.equal(isOrderInterpreter({ id: 26 }, null), false)
})

test('订单金额读取后端 totalAmount 字段', () => {
  assert.equal(resolveOrderTotal({ totalAmount: 660 }), 660)
  assert.equal(resolveOrderTotal({ totalAmount: '16500.00' }), 16500)
  assert.equal(resolveOrderTotal({ totalAmount: null }), 0)
  assert.equal(resolveOrderTotal(null), 0)
})

test('订单详情页费用卡片绑定 totalAmount 且不展示易过期的档案时薪', () => {
  const vuePath = fileURLToPath(new URL('../src/pages/interpreter-orders/detail.vue', import.meta.url))
  const source = readFileSync(vuePath, 'utf8')
  assert.equal(source.includes('detail.totalFee'), false)
  assert.equal(source.includes('detail.hourlyRate'), false)
  assert.match(source, /detail\.totalAmount/)
})
