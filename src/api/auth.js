/**
 * 认证相关接口
 * @author AiKiFan
 */
import { post } from '@/utils/request'

/**
 * 用户登录
 * 接口：POST /api/auth/login
 * @param {string} username
 * @param {string} password
 * @returns {Promise<{token:string, userId:number, username:string, nickname:string, role:number, avatar:string, expiresIn:number}>}
 */
export function login(username, password) {
  return post('/auth/login', { username, password })
}

/**
 * 用户注册
 * 接口：POST /api/auth/register
 * @param {object} payload - 注册参数
 * @param {string} payload.username
 * @param {string} payload.password
 * @param {string} [payload.nickname='']
 * @param {string} payload.phone - 手机号（必填，唯一）
 * @param {string} payload.email - 邮箱（必填，唯一，用于找回密码）
 * @param {object} [options={}]
 * @param {boolean} [options.silent=false] - 静默模式，不弹出错误提示
 * @returns {Promise<null>}
 */
export function register(payload, options = {}) {
  return post('/auth/register', payload, options)
}

/** 验证码场景：忘记密码 */
export const SCENE_RESET_PASSWORD = 'reset-password'
/** 验证码场景：已登录改密 */
export const SCENE_CHANGE_PASSWORD = 'change-password'
/** 验证码场景：换绑手机号 */
export const SCENE_BIND_CONTACT = 'bind-contact'

/**
 * 发送邮箱验证码
 * 接口：POST /api/auth/verify-code
 * @param {string} email - 接收验证码的邮箱
 * @param {string} scene - 场景，见 SCENE_* 常量
 * @returns {Promise<null>}
 */
export function sendVerifyCode(email, scene) {
  return post('/auth/verify-code', { email, scene })
}

/**
 * 忘记密码 - 重置密码
 * 接口：POST /api/auth/reset-password
 * @param {object} payload
 * @param {string} payload.account - 用户名或手机号
 * @param {string} payload.email - 绑定邮箱
 * @param {string} payload.verifyCode - 邮箱验证码
 * @param {string} payload.newPassword - 新密码
 * @returns {Promise<null>}
 */
export function resetPassword(payload) {
  return post('/auth/reset-password', payload)
}
