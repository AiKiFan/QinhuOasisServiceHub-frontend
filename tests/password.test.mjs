import test from 'node:test'
import assert from 'node:assert/strict'
import {
  validatePassword,
  validateConfirmPassword,
  createDebouncer,
} from '../src/utils/password.js'

test('空密码返回必填错误', () => {
  const result = validatePassword('')
  assert.equal(result.valid, false)
  assert.equal(result.errorKey, 'auth.passwordRequired')
})

test('密码不足 8 位返回长度错误', () => {
  const result = validatePassword('abc123')
  assert.equal(result.valid, false)
  assert.equal(result.errorKey, 'auth.passwordTooShort')
  assert.deepEqual(result.checks, { minLength: false, maxLength: true, hasLetter: true, hasDigit: true })
})

test('密码超过 50 位返回超长错误', () => {
  const result = validatePassword(`a1${'x'.repeat(49)}`)
  assert.equal(result.valid, false)
  assert.equal(result.errorKey, 'auth.passwordTooLong')
})

test('纯字母或纯数字不满足复杂度要求', () => {
  assert.equal(validatePassword('abcdefgh').errorKey, 'auth.passwordComplexity')
  assert.equal(validatePassword('12345678').errorKey, 'auth.passwordComplexity')
})

test('8~50 位且同时含字母和数字时校验通过', () => {
  const result = validatePassword('abc12345!')
  assert.equal(result.valid, true)
  assert.equal(result.errorKey, null)
  assert.deepEqual(result.checks, { minLength: true, maxLength: true, hasLetter: true, hasDigit: true })
})

test('支持通过 options 指定必填与过短提示键以复用于新密码场景', () => {
  const opts = { requiredKey: 'auth.newPasswordRequired', tooShortKey: 'auth.newPasswordTooShort' }
  assert.equal(validatePassword('', opts).errorKey, 'auth.newPasswordRequired')
  assert.equal(validatePassword('abc1', opts).errorKey, 'auth.newPasswordTooShort')
})

test('确认密码为空或不一致时返回对应错误', () => {
  assert.equal(validateConfirmPassword('abc12345', '').errorKey, 'auth.confirmPasswordRequired')
  assert.equal(validateConfirmPassword('abc12345', 'abc12346').errorKey, 'auth.passwordMismatch')
  assert.equal(validateConfirmPassword('abc12345', 'abc12345').valid, true)
})

test('防抖仅在停止输入 300ms 后执行最后一次', async () => {
  const debouncer = createDebouncer(30)
  const calls = []
  debouncer.run(() => calls.push(1))
  debouncer.run(() => calls.push(2))
  await new Promise((r) => setTimeout(r, 10))
  assert.deepEqual(calls, [])
  await new Promise((r) => setTimeout(r, 40))
  assert.deepEqual(calls, [2])
})

test('取消防抖后不再执行挂起任务', async () => {
  const debouncer = createDebouncer(20)
  let called = false
  debouncer.run(() => { called = true })
  debouncer.cancel()
  await new Promise((r) => setTimeout(r, 35))
  assert.equal(called, false)
})
