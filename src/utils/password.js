/**
 * 密码与确认密码校验工具（与后端 RegisterReq 规则保持一致）
 *
 * @author AiKiFan
 */

export const PASSWORD_MIN_LEN = 8
export const PASSWORD_MAX_LEN = 50
const PASSWORD_COMPLEXITY_RE = /^(?=.*[A-Za-z])(?=.*\d).+$/

/**
 * 校验密码长度与复杂度
 * @param {string} password
 * @param {{requiredKey?: string, tooShortKey?: string}} [options]
 * @returns {{valid: boolean, errorKey: string|null, checks: {minLength: boolean, maxLength: boolean, hasLetter: boolean, hasDigit: boolean}}}
 */
export function validatePassword(password, options = {}) {
  const {
    requiredKey = 'auth.passwordRequired',
    tooShortKey = 'auth.passwordTooShort',
  } = options
  const value = typeof password === 'string' ? password : ''
  const checks = {
    minLength: value.length >= PASSWORD_MIN_LEN,
    maxLength: value.length <= PASSWORD_MAX_LEN,
    hasLetter: /[A-Za-z]/.test(value),
    hasDigit: /\d/.test(value),
  }

  if (!value) {
    return { valid: false, errorKey: requiredKey, checks }
  }
  if (!checks.minLength) {
    return { valid: false, errorKey: tooShortKey, checks }
  }
  if (!checks.maxLength) {
    return { valid: false, errorKey: 'auth.passwordTooLong', checks }
  }
  if (!PASSWORD_COMPLEXITY_RE.test(value)) {
    return { valid: false, errorKey: 'auth.passwordComplexity', checks }
  }
  return { valid: true, errorKey: null, checks }
}

/**
 * 校验确认密码是否与密码一致
 * @param {string} password
 * @param {string} confirmPwd
 * @returns {{valid: boolean, errorKey: string|null}}
 */
export function validateConfirmPassword(password, confirmPwd) {
  const confirm = typeof confirmPwd === 'string' ? confirmPwd : ''
  if (!confirm) {
    return { valid: false, errorKey: 'auth.confirmPasswordRequired' }
  }
  if (confirm !== password) {
    return { valid: false, errorKey: 'auth.passwordMismatch' }
  }
  return { valid: true, errorKey: null }
}

/**
 * 尾部防抖：停止触发 delay 毫秒后执行最后一次任务
 * @param {number} [delay=300]
 */
export function createDebouncer(delay = 300) {
  let timer = null

  function cancel() {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
  }

  function run(fn) {
    cancel()
    timer = setTimeout(() => {
      timer = null
      fn()
    }, delay)
  }

  return { run, cancel }
}
