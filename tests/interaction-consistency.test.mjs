import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import {
  buildLoginUrl,
  isValidRedirect,
  normalizeLoginRedirect,
  hasRole,
} from '../src/utils/auth.js'
import { canConfirmInterpreterPayment } from '../src/utils/order.js'

const root = fileURLToPath(new URL('..', import.meta.url))

function collectVueFiles(dir) {
  const result = []
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) {
      result.push(...collectVueFiles(full))
    } else if (name.endsWith('.vue')) {
      result.push(full)
    }
  }
  return result
}

test('buildLoginUrl 构造并校验登录回跳地址', () => {
  assert.equal(buildLoginUrl(''), '/pages/login/index')
  assert.equal(buildLoginUrl('/pages/profile/index'), '/pages/login/index?redirect=%2Fpages%2Fprofile%2Findex')
  assert.equal(
    buildLoginUrl('/pages/interpreter/booking?profileId=18&hourlyRate=120'),
    '/pages/login/index?redirect=%2Fpages%2Finterpreter%2Fbooking%3FprofileId%3D18%26hourlyRate%3D120'
  )
  assert.equal(buildLoginUrl('/pages/login/index'), '/pages/login/index')
})

test('登录回跳地址拒绝站外路径与非法格式', () => {
  assert.equal(isValidRedirect('/pages/scenic/detail?id=2'), true)
  assert.equal(isValidRedirect('https://evil.example.com'), false)
  assert.equal(isValidRedirect('//evil.example.com/pages/x'), false)
  assert.equal(isValidRedirect('/pages/../secret'), false)
  assert.equal(isValidRedirect('/pages/a?x=1#hash'), false)
  assert.equal(normalizeLoginRedirect(encodeURIComponent('/pages/interpreter/booking?profileId=18')),
    '/pages/interpreter/booking?profileId=18')
  assert.equal(normalizeLoginRedirect('https://evil.example.com'), '')
  assert.equal(normalizeLoginRedirect('%E0%A4%A'), '')
})

test('hasRole("interpreter") 仅认可译员角色，不再把管理员当作译员', () => {
  const storage = {}
  globalThis.uni = {
    getStorageSync: key => storage[key],
    setStorageSync: (key, value) => { storage[key] = value },
  }
  uni.setStorageSync('user', JSON.stringify({ id: 1, role: 2 }))
  assert.equal(hasRole('interpreter'), false)
  assert.equal(hasRole('admin'), true)
  uni.setStorageSync('user', JSON.stringify({ id: 2, role: 1 }))
  assert.equal(hasRole('interpreter'), true)
  assert.equal(hasRole('admin'), false)
  delete globalThis.uni
})

test('页面不再调用原生 uni.showModal', () => {
  const files = collectVueFiles(join(root, 'src/pages'))
  assert.ok(files.length > 0)
  for (const file of files) {
    const source = readFileSync(file, 'utf8')
    assert.doesNotMatch(source, /uni\.showModal\s*\(/, `${file} 不应再调用 uni.showModal`)
  }
})

test('需要登录的页面跳转登录时携带当前页面回跳参数', () => {
  const pages = [
    'favorites/index.vue',
    'guide/list.vue',
    'profile/index.vue',
    'interpreter-orders/list.vue',
    'interpreter-orders/received.vue',
    'interpreter-orders/detail.vue',
    'scenic/detail.vue',
    'restaurant/detail.vue',
    'parking/detail.vue',
    'feedback/submit.vue',
    'interpreter/apply.vue',
    'interpreter/booking.vue',
    'interpreter/detail.vue',
  ]
  for (const page of pages) {
    const source = readFileSync(join(root, 'src/pages', page), 'utf8')
    assert.match(source, /navigateToLogin|buildLoginUrl/, `${page} 应通过统一登录地址跳转`)
    assert.doesNotMatch(source, /navigateTo\(\{\s*url:\s*'\/pages\/login\/index'/, `${page} 不应直接跳登录页丢失回跳`)
  }
})

test('译员确认收款条件统一由 order.js 判断', () => {
  const interpreter = { userId: 26 }
  const base = { userId: 42, interpreterId: 26, status: 2, paidAmount: 0 }
  assert.equal(canConfirmInterpreterPayment(interpreter, base), true)
  assert.equal(canConfirmInterpreterPayment(interpreter, { ...base, status: 1 }), true)
  assert.equal(canConfirmInterpreterPayment(interpreter, { ...base, status: 3 }), true)
  assert.equal(canConfirmInterpreterPayment(interpreter, { ...base, status: 0 }), false)
  assert.equal(canConfirmInterpreterPayment(interpreter, { ...base, status: 4 }), false)
  assert.equal(canConfirmInterpreterPayment(interpreter, { ...base, paidAmount: 100 }), false)
  assert.equal(canConfirmInterpreterPayment({ userId: 42 }, base), false)

  const received = readFileSync(join(root, 'src/pages/interpreter-orders/received.vue'), 'utf8')
  const detail = readFileSync(join(root, 'src/pages/interpreter-orders/detail.vue'), 'utf8')
  assert.match(received, /canConfirmInterpreterPayment/)
  assert.match(detail, /canConfirmInterpreterPayment/)
  assert.match(received, /confirmInterpreterPayment\(dialog\.order\.id\)/)
  assert.match(received, /orders\.confirmPaymentTip/)
})

test('订单列表从详情返回时通过 onShow 刷新并保留已有列表', () => {
  for (const page of ['list.vue', 'received.vue']) {
    const source = readFileSync(join(root, 'src/pages/interpreter-orders', page), 'utf8')
    assert.match(source, /onShow\(\(\) => \{/, `${page} 应监听 onShow`)
    assert.match(source, /hasLoaded/, `${page} 应避免首次加载重复请求`)
    assert.match(source, /loadList\(true\)/, `${page} 返回后刷新第一页`)
    assert.match(source, /orderList\.value\.length === 0\) hasError/, `${page} 刷新失败不应覆盖已有列表`)
  }
})

test('搜索页失败展示错误态与重试，不再吞错成空结果', () => {
  const source = readFileSync(join(root, 'src/pages/search/index.vue'), 'utf8')
  assert.doesNotMatch(source, /\.catch\(\(\)\s*=>\s*\(\{\s*list:\s*\[\]\s*\}\)\)/)
  assert.match(source, /hasError\.value = true/)
  assert.match(source, /v-else-if="hasError"/)
  assert.match(source, /common\.retry/)
})

test('登录成功只保存后端 LoginVO 实际返回的 userId，不再写入不存在的 id', () => {
  const source = readFileSync(join(root, 'src/pages/login/index.vue'), 'utf8')
  assert.doesNotMatch(source, /id:\s*res\.id/)
  assert.match(source, /userId:\s*res\.userId/)
})

test('首页 Hero 兼容景点分页返回结构并读取首条景点封面', () => {
  const source = readFileSync(join(root, 'src/components/HomeHero/index.vue'), 'utf8')
  assert.match(source, /result\?\.\s*list|result\.list/)
  assert.match(source, /scenic\.value\s*=\s*list\.length\s*>\s*0\s*\?\s*list\[0\]/)
})

test('请求失败后页面不再重复弹 loadFailed toast', () => {
  const files = collectVueFiles(join(root, 'src/pages'))
  const allowed = new Set([
    'scenic\\detail.vue',
    'scenic/detail.vue',
    'admin\\interpreter-edit.vue',
    'admin/interpreter-edit.vue',
  ])
  for (const file of files) {
    if ([...allowed].some(suffix => file.endsWith(suffix))) continue
    const source = readFileSync(file, 'utf8')
    assert.doesNotMatch(source, /uni\.showToast\(\{\s*title:\s*t\('common\.loadFailed'\)/, `${file} 不应重复提示加载失败`)
  }
})