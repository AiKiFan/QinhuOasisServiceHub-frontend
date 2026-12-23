/**
 * HTTP 请求封装工具
 * 统一处理 baseUrl、请求头及响应格式 { code, message, data }
 * @author AiKiFan
 */

import { getToken, logout, buildLoginUrl, getCurrentPageUrl } from '@/utils/auth'
import { getLanguage, t } from '@/utils/i18n'

/**
 * API 基础路径
 *
 * 默认走同源相对路径 /api，由 Nginx 反代到后端，部署时无需改代码。
 * 开发环境由 vite 的 devServer.proxy 转发；
 * 若需指向独立后端，构建时设置 VITE_API_BASE_URL。
 */
const BASE_URL = (() => {
  const configured = import.meta.env?.VITE_API_BASE_URL
  if (configured) return configured.replace(/\/+$/, '')
  return '/api'
})()

/** 供上传接口等需要自行拼 URL 的场景复用 */
export function getApiBaseUrl() {
  return BASE_URL
}

/** 业务成功状态码 */
const HTTP_SUCCESS_CODE = 200

/**
 * 表示「当前登录态已失效」的业务码
 *
 * <p>过期或损坏的 Token 在后端按未登录处理，需要登录的接口会返回 401；
 * 改密/禁用导致的令牌版本失效则返回 1005。两者都必须清掉本地 Token，
 * 否则每次请求都会带着这条废 Token，连登录接口都可能受牵连。</p>
 */
const SESSION_INVALID_CODES = [401, 1005]

/** 避免多个并发请求各自弹一次登录提示 */
let redirectingToLogin = false

/** 清理本地登录态并跳转登录页 */
export function handleSessionInvalid() {
  logout()
  if (redirectingToLogin) return
  redirectingToLogin = true
  const loginUrl = buildLoginUrl(getCurrentPageUrl())
  uni.reLaunch({
    url: loginUrl,
    complete: () => {
      redirectingToLogin = false
    },
  })
}

/**
 * 生成幂等键
 *
 * 进入页面或开始一次提交时生成一次，重试沿用同一个键，服务端据此识别重复提交。
 * 优先用 crypto.randomUUID（H5 现代浏览器），退化为「时间戳+随机数」组合，
 * 保证小程序端也可用。
 *
 * @returns {string} 幂等键
 */
export function generateIdempotencyKey() {
  // #ifdef H5
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  // #endif
  return `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`
}

/**
 * 发起统一请求
 * @param {string} url - 接口路径（相对于 BASE_URL）
 * @param {'GET'|'POST'|'PUT'|'DELETE'} method - HTTP 方法
 * @param {object} data - 请求参数或请求体
 * @param {object} [header={}] - 自定义请求头
 * @param {object} [options={}] - 额外选项
 * @param {boolean} [options.silent=false] - 是否静默失败（不显示错误提示）
 * @param {number} [options.timeout=30000] - 请求超时时间（毫秒）
 * @param {string} [options.idempotencyKey] - 幂等键，同一键的重复提交会被服务端拒绝
 * @returns {Promise<any>} 解析后的 data 字段
 */
function request(url, method = 'GET', data = {}, header = {}, options = {}) {
  const { silent = false, timeout = 30000, idempotencyKey } = options

  return new Promise((resolve, reject) => {
    uni.request({
      url: BASE_URL + url,
      method,
      data,
      timeout,
      header: {
        'Content-Type': 'application/json',
        'Accept-Language': getLanguage(),
        ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
        ...header,
      },
      success(res) {
        const body = res.data
        if (body && body.code === HTTP_SUCCESS_CODE) {
          resolve(body.data)
          return
        }
        // 登录态失效：清 Token 并回登录页，避免一直带着废 Token 发请求
        if (body && SESSION_INVALID_CODES.includes(body.code)) {
          handleSessionInvalid()
          reject(new Error((body && body.message) || t('common.sessionExpired')))
          return
        }
        const msg = (body && body.message) || t('common.requestFailed')
        if (!silent) {
          uni.showToast({ title: msg, icon: 'none' })
        }
        reject(new Error(msg))
      },
      fail(err) {
        if (!silent) {
          uni.showToast({ title: t('common.networkError'), icon: 'none' })
        }
        reject(err)
      },
    })
  })
}

/**
 * GET 请求简写
 * @param {string} url
 * @param {object} [params={}]
 * @returns {Promise<any>}
 */
export function get(url, params = {}, options = {}) {
  return request(url, 'GET', params, {}, options)
}

/**
 * POST 请求简写
 * @param {string} url
 * @param {object} [body={}]
 * @param {object} [options={}]
 * @returns {Promise<any>}
 */
export function post(url, body = {}, options = {}) {
  return request(url, 'POST', body, {}, options)
}

/**
 * PUT 请求简写
 * @param {string} url
 * @param {object} [body={}]
 * @param {object} [options={}]
 * @returns {Promise<any>}
 */
export function put(url, body = {}, options = {}) {
  return request(url, 'PUT', body, {}, options)
}

/**
 * DELETE 请求简写
 * @param {string} url
 * @param {object} [params={}]
 * @returns {Promise<any>}
 */
export function del(url, params = {}) {
  return request(url, 'DELETE', params)
}
