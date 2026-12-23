/**
 * 权限拦截工具
 * 处理登录态验证、路由拦截、权限校验
 * @author AiKiFan
 */

const TOKEN_KEY = 'token'
const USER_KEY = 'user'

/**
 * 获取 token
 */
function getToken() {
  return uni.getStorageSync(TOKEN_KEY)
}

/**
 * 获取当前用户信息
 */
function getUser() {
  try {
    const u = uni.getStorageSync(USER_KEY)
    return u ? JSON.parse(u) : null
  } catch {
    return null
  }
}

/**
 * 获取用户 ID（兼容旧缓存中只有 id 的情况）
 */
function getUserId(user = getUser()) {
  return user?.userId ?? user?.id ?? null
}

/**
 * 检查用户登录状态
 * @returns {boolean}
 */
function isLoggedIn() {
  return !!getToken()
}

/**
 * 登出 - 清除本地存储
 */
function logout() {
  uni.removeStorageSync(TOKEN_KEY)
  uni.removeStorageSync(USER_KEY)
}

/**
 * 保存 token（单独保存）
 * @param {string} token
 */
function saveToken(token) {
  uni.setStorageSync(TOKEN_KEY, token)
}

/**
 * 保存登录信息
 * @param {string} token
 * @param {Object} user
 */
function saveLogin(token, user) {
  uni.setStorageSync(TOKEN_KEY, token)
  uni.setStorageSync(USER_KEY, JSON.stringify(user))
}

/**
 * 保存用户信息（不更新 token）
 * @param {Object} user
 */
function saveUser(user) {
  uni.setStorageSync(USER_KEY, JSON.stringify(user))
}

/**
 * 检查用户角色
 * 后端 role 字段：0=普通用户 1=译员 2=管理员（数字）
 * @param {string} role - admin | interpreter
 * @returns {boolean}
 */
function hasRole(role) {
  const user = getUser()
  if (!user) return false
  const userRole = user.role
  // 兼容数字（后端）与字符串两种格式
  if (role === 'admin') return userRole === 'admin' || userRole === 2
  if (role === 'interpreter') return userRole === 'interpreter' || userRole === 1
  return false
}

/**
 * 是否是认证讲解员（role=1）
 */
function isInterpreter() {
  const user = getUser()
  return user?.role === 1 || user?.role === 'interpreter'
}

/**
 * 是否是管理员（role=2）
 */
function isAdmin() {
  const user = getUser()
  return user?.role === 2 || user?.role === 'admin'
}

/**
 * 校验登录后的回跳地址是否为合法站内页面路径，防止跳转外链
 * @param {string} redirect
 * @returns {boolean}
 */
function isValidRedirect(redirect) {
  if (!redirect || typeof redirect !== 'string') return false
  if (!redirect.startsWith('/pages/')) return false
  if (redirect.startsWith('//') || redirect.includes('://') || redirect.includes('\\')) return false
  if (redirect.startsWith('/pages/login/index')) return false
  return /^\/pages\/[A-Za-z0-9_\-/]+(\?[^#\s]*)?$/.test(redirect)
}

/**
 * 规范化登录页收到的 redirect 参数（兼容未解码/已解码形式）
 * @param {string} raw
 * @returns {string} 合法站内路径或空字符串
 */
function normalizeLoginRedirect(raw) {
  if (!raw || typeof raw !== 'string') return ''
  let value = raw.trim()
  if (!value) return ''
  try {
    if (value.includes('%')) value = decodeURIComponent(value)
  } catch {
    return ''
  }
  return isValidRedirect(value) ? value : ''
}

/**
 * 构造登录页地址并附带回跳地址
 * @param {string} [redirect] 登录成功后返回的站内完整路径（含参数）
 * @returns {string}
 */
function buildLoginUrl(redirect = '') {
  const normalized = normalizeLoginRedirect(redirect)
  if (!normalized) return '/pages/login/index'
  return `/pages/login/index?redirect=${encodeURIComponent(normalized)}`
}

/**
 * 获取当前页面完整路径（含 query 参数）
 * @returns {string}
 */
function getCurrentPageUrl() {
  if (typeof getCurrentPages !== 'function') return ''
  const pages = getCurrentPages()
  const current = pages && pages[pages.length - 1]
  if (!current) return ''
  const fullPath = current.$page?.fullPath
  if (fullPath) return fullPath.startsWith('/') ? fullPath : `/${fullPath}`
  let route = current.route || ''
  if (!route) return ''
  if (!route.startsWith('/')) route = `/${route}`
  const options = current.options || {}
  const query = Object.keys(options)
    .filter(key => options[key] !== undefined && options[key] !== null && options[key] !== '')
    .map(key => `${key}=${encodeURIComponent(options[key])}`)
    .join('&')
  return query ? `${route}?${query}` : route
}

/**
 * 跳转登录页并记录当前页面作为登录后的回跳地址
 * @param {string} [redirect] 指定回跳地址，默认当前页面
 */
function navigateToLogin(redirect) {
  const target = redirect || getCurrentPageUrl()
  uni.navigateTo({ url: buildLoginUrl(target) })
}

/**
 * 检查登录状态，未登录由页面展示主题确认弹窗引导登录
 */
function requireLogin() {
  return isLoggedIn()
}

export {
  isValidRedirect,
  normalizeLoginRedirect,
  buildLoginUrl,
  getCurrentPageUrl,
  navigateToLogin,
  getToken,
  getUser,
  getUserId,
  isLoggedIn,
  logout,
  saveToken,
  saveLogin,
  saveUser,
  hasRole,
  isInterpreter,
  isAdmin,
  requireLogin
}

export default {
  getToken,
  getUser,
  getUserId,
  isLoggedIn,
  logout,
  saveToken,
  saveLogin,
  saveUser,
  hasRole,
  isInterpreter,
  isAdmin,
  isValidRedirect,
  normalizeLoginRedirect,
  buildLoginUrl,
  getCurrentPageUrl,
  navigateToLogin,
  requireLogin
}
