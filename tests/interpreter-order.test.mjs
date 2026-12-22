import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { isOrderInterpreter, resolveOrderTotal, canTouristConfirmComplete, canReviewOrder, resolveCancelAction, orderStatusKey } from '../src/utils/order.js'
import { parseReviewImages, findReviewForOrder } from '../src/utils/review.js'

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

test('状态映射包含待服务、服务中、取消待确认', () => {
  assert.equal(orderStatusKey(1), 'orders.status.upcoming')
  assert.equal(orderStatusKey(2), 'orders.status.inService')
  assert.equal(orderStatusKey(7), 'orders.status.cancelPending')
})

test('只有订单游客可确认完成、已完成未评且已确认收款可评价', () => {
  const tourist = { userId: 42 }, interpreter = { userId: 26 }
  const order = { userId: 42, interpreterId: 26, profileId: 18, status: 1, isCommented: 0, paidAmount: 100 }
  assert.equal(canTouristConfirmComplete(tourist, order), true)
  assert.equal(canTouristConfirmComplete(interpreter, order), false)
  assert.equal(canTouristConfirmComplete(tourist, { ...order, status: 2 }), true)
  assert.equal(canTouristConfirmComplete(tourist, { ...order, status: 7 }), false)
  assert.equal(canReviewOrder(tourist, { ...order, status: 3 }), true)
  assert.equal(canReviewOrder(tourist, { ...order, status: 3, isCommented: 1 }), false)
  assert.equal(canReviewOrder(tourist, { ...order, status: 3, paidAmount: 0 }), false)
  assert.equal(canReviewOrder(tourist, { ...order, status: 3, paidAmount: null }), false)
  assert.equal(canReviewOrder(tourist, { ...order, status: 3, paidAmount: undefined }), false)
  assert.equal(canReviewOrder(interpreter, { ...order, status: 3 }), false)
})

test('已完成未确认收款的订单展示等待提示，译员侧展示确认收款提醒', () => {
  const list = readFileSync(fileURLToPath(new URL('../src/pages/interpreter-orders/list.vue', import.meta.url)), 'utf8')
  const detail = readFileSync(fileURLToPath(new URL('../src/pages/interpreter-orders/detail.vue', import.meta.url)), 'utf8')
  const received = readFileSync(fileURLToPath(new URL('../src/pages/interpreter-orders/received.vue', import.meta.url)), 'utf8')
  assert.match(list, /awaitingPaymentForReview\(item\)/)
  assert.match(list, /orders\.reviewNeedPayment/)
  assert.match(detail, /awaitingPaymentForReview/)
  assert.match(detail, /orders\.reviewNeedPayment/)
  assert.match(detail, /orders\.confirmPaymentReminder/)
  assert.match(received, /orders\.confirmPaymentReminder/)
})

test('取消阶段、双方权限和距服务开始 12 小时边界', () => {
  const start = '2026-12-21T22:00:00', now = new Date('2026-12-21T10:00:00')
  const order = { userId: 42, interpreterId: 26, status: 1, startTime: start, createTime: '2026-12-19T10:00:00' }
  assert.equal(resolveCancelAction({ id: 42 }, { ...order, status: 0 }, now), 'DIRECT_CANCEL')
  assert.equal(resolveCancelAction({ id: 26 }, { ...order, status: 0 }, now), 'NONE')
  assert.equal(resolveCancelAction({ id: 42 }, order, now), 'DIRECT_CANCEL')
  assert.equal(resolveCancelAction({ id: 26 }, order, now), 'DIRECT_CANCEL')
  assert.equal(resolveCancelAction({ id: 42 }, order, new Date('2026-12-21T10:00:01')), 'REQUEST_CANCEL')
  assert.equal(resolveCancelAction({ id: 42 }, { ...order, startTime: '' }, now), 'REQUEST_CANCEL')
  assert.equal(resolveCancelAction({ id: 42 }, { ...order, status: 2 }, now), 'REQUEST_CANCEL')
  assert.equal(resolveCancelAction({ id: 42 }, { ...order, status: 3 }, now), 'NONE')
  assert.equal(resolveCancelAction({ id: 26 }, { ...order, status: 3 }, now), 'NONE')
  assert.equal(resolveCancelAction({ id: 42 }, { ...order, status: 7, cancelRequestBy: 'user' }, now), 'WITHDRAW_CANCEL')
  assert.equal(resolveCancelAction({ id: 26 }, { ...order, status: 7, cancelRequestBy: 'user' }, now), 'RESPOND_CANCEL')
  assert.equal(resolveCancelAction({ id: 99 }, order, now), 'NONE')
  assert.equal(resolveCancelAction({ id: 42 }, { ...order, status: 4 }, now), 'NONE')
})

test('评价图片解析及按订单定位评价（跨页）', async () => {
  assert.deepEqual(parseReviewImages('["/a.jpg","/b.jpg"]'), ['/a.jpg', '/b.jpg'])
  assert.deepEqual(parseReviewImages(['/a.jpg']), ['/a.jpg'])
  assert.deepEqual(parseReviewImages('{invalid'), [])
  const result = await findReviewForOrder(126, async page => page === 1
    ? { total: 3, list: [{ orderId: 125 }, { orderId: 124 }] }
    : { total: 3, list: [{ orderId: 126, rating: 5 }] }, 2)
  assert.equal(result.rating, 5)
  assert.equal(await findReviewForOrder(999, async () => ({ total: 0, list: [] })), null)
})

test('订单评价必须用档案ID，译员详情页不允许无订单直接评分', () => {
  const detail = readFileSync(fileURLToPath(new URL('../src/pages/interpreter-orders/detail.vue', import.meta.url)), 'utf8')
  const profile = readFileSync(fileURLToPath(new URL('../src/pages/interpreter/detail.vue', import.meta.url)), 'utf8')
  assert.match(detail, /targetId:\s*detail\.value\.profileId/)
  assert.doesNotMatch(profile, /class="post-comment-card"/)
  assert.doesNotMatch(detail, /targetId:\s*detail\.value\.interpreterId/)
})

test('译员取消申请同意与拒绝使用页面主题确认弹窗，不调用系统原生确认框', () => {
  for (const page of ['received', 'detail']) {
    const source = readFileSync(fileURLToPath(new URL(`../src/pages/interpreter-orders/${page}.vue`, import.meta.url)), 'utf8')
    const handler = source.match(/async function handle(?:CancelRequest|RespondCancel)\([^)]*\)\s*\{([\s\S]*?)\n\}/)?.[1] || ''
    assert.doesNotMatch(handler, /uni\.showModal/)
    assert.match(source, /cancelResponseDialog\.visible/)
    assert.match(source, /cancelResponseDialog\.approve/)
    assert.match(source, /cancelResponseDialog\.submitting/)
    assert.match(source, /orders\.approveCancelHint/)
    assert.match(source, /orders\.rejectCancelHint/)
    assert.match(source, /@tap="handle(?:CancelRequest|RespondCancel)"/)
  }
})

test('撤回取消申请与未登录提示均使用页面主题弹窗，接单管理页与详情页不再残留系统原生确认框', () => {
  for (const page of ['received', 'detail']) {
    const source = readFileSync(fileURLToPath(new URL(`../src/pages/interpreter-orders/${page}.vue`, import.meta.url)), 'utf8')
    assert.doesNotMatch(source, /uni\.showModal/, `${page}.vue 不应再调用 uni.showModal`)
    assert.match(source, /withdrawDialog\.visible/)
    assert.match(source, /@tap="handleConfirmWithdraw"/)
    assert.match(source, /orders\.withdrawCancelHint/)
    assert.match(source, /loginDialog\.visible/)
    assert.match(source, /@tap="goLogin"/)
    assert.match(source, /orders\.loginRequired/)
  }
})

test('订单列表页游客确认完成使用页面主题确认弹窗，不调用系统原生确认框', () => {
  const source = readFileSync(fileURLToPath(new URL('../src/pages/interpreter-orders/list.vue', import.meta.url)), 'utf8')
  const handler = source.match(/async function confirmTouristComplete\([^)]*\)\s*\{([\s\S]*?)\n\}/)?.[1] || ''
  assert.doesNotMatch(handler, /uni\.showModal/)
  assert.match(source, /completeDialog\.visible/)
  assert.match(source, /completeDialog\.submitting/)
  assert.match(source, /orders\.confirmCompleteHint/)
  assert.match(source, /@tap="handleConfirmComplete"/)
  assert.match(source, /cancel-dialog__btn--primary/)
})

test('我的订单列表页取消申请处理、撤回与未登录提示全部使用页面主题弹窗', () => {
  const source = readFileSync(fileURLToPath(new URL('../src/pages/interpreter-orders/list.vue', import.meta.url)), 'utf8')
  assert.doesNotMatch(source, /uni\.showModal/, 'list.vue 不应再调用 uni.showModal')
  assert.match(source, /cancelResponseDialog\.visible/)
  assert.match(source, /cancelResponseDialog\.approve/)
  assert.match(source, /cancelResponseDialog\.submitting/)
  assert.match(source, /orders\.approveCancelHint/)
  assert.match(source, /orders\.rejectCancelHint/)
  assert.match(source, /@tap="handleCancelRequest"/)
  assert.match(source, /@tap\.stop="openCancelResponseDialog\(item, true\)"/)
  assert.match(source, /@tap\.stop="openCancelResponseDialog\(item, false\)"/)
  assert.match(source, /withdrawDialog\.visible/)
  assert.match(source, /@tap="handleConfirmWithdraw"/)
  assert.match(source, /@tap\.stop="openWithdrawDialog\(item\)"/)
  assert.match(source, /orders\.withdrawCancelHint/)
  assert.match(source, /loginDialog\.visible/)
  assert.match(source, /@tap="goLogin"/)
  assert.match(source, /@tap="dismissLoginDialog"/)
  assert.match(source, /orders\.loginRequired/)
})

test('译员详情页已回复的评价不再展示回复输入框，且重复回复被兜底拦截', () => {
  const source = readFileSync(fileURLToPath(new URL('../src/pages/interpreter/detail.vue', import.meta.url)), 'utf8')
  assert.match(source, /v-if="isSelf && !\(item\.replies && item\.replies\.length\)" class="review-reply-form"/)
  const handler = source.match(/async function submitInterpreterReply\([^)]*\)\s*\{([\s\S]*?)\n\}/)?.[1] || ''
  assert.match(handler, /\(item\.replies \|\| \[\]\)\.length > 0\) return/)
})

test('评价提交成功后必须直接关闭弹窗，不得经 submitting 守卫的 closeReviewDialog', () => {
  const source = readFileSync(fileURLToPath(new URL('../src/pages/interpreter-orders/detail.vue', import.meta.url)), 'utf8')
  const handler = source.match(/async function submitReview\([^)]*\)\s*\{([\s\S]*?)\n\}/)?.[1] || ''
  assert.doesNotMatch(handler, /closeReviewDialog\(\)/)
  assert.match(handler, /reviewDialog\.value\.visible = false/)
})

test('订单详情页费用卡片绑定 totalAmount 且不展示易过期的档案时薪', () => {  const vuePath = fileURLToPath(new URL('../src/pages/interpreter-orders/detail.vue', import.meta.url))
  const source = readFileSync(vuePath, 'utf8')
  assert.equal(source.includes('detail.totalFee'), false)
  assert.equal(source.includes('detail.hourlyRate'), false)
  assert.match(source, /detail\.totalAmount/)
})
