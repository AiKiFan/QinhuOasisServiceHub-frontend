/**
 * HTTP 请求封装工具
 * 统一处理 baseUrl、请求头及响应格式 { code, message, data }
 * @author AiKiFan
 */

import { getToken } from '@/utils/auth'
import { getLanguage } from '@/utils/i18n'

/** API 基础路径 - 自动识别当前访问的 host（电脑用 localhost，手机用局域网 IP） */
// #ifdef H5
const BASE_URL = `${location.protocol}//${location.hostname}:8080/api`
// #endif
// #ifndef H5
const BASE_URL = 'http://localhost:8080/api'
// #endif

/** 业务成功状态码 */
const HTTP_SUCCESS_CODE = 200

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
        } else {
          const msg = (body && body.message) || '请求失败'
          if (!silent) {
            uni.showToast({ title: msg, icon: 'none' })
          }
          reject(new Error(msg))
        }
      },
      fail(err) {
        if (!silent) {
          uni.showToast({ title: '网络异常，请稍后重试', icon: 'none' })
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
