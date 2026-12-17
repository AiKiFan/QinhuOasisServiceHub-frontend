/**
 * 用户相关接口
 * @author AiKiFan
 */
import { get, put, post } from '@/utils/request'

/**
 * 获取当前登录用户信息（需要 Token）
 * 接口：GET /api/users/me
 * @returns {Promise<{userId:number, username:string, nickname:string, role:number, avatar:string}>}
 */
export function getMyProfile() {
  return get('/users/me')
}

/**
 * 更新当前登录用户信息
 * 接口：PUT /api/users/me
 * @param {Object} data - 用户数据
 * @param {string} [data.nickname] - 昵称
 * @param {string} [data.email] - 邮箱
 * @param {string} [data.avatar] - 头像 URL
 * @returns {Promise<Object>}
 */
export function updateMyProfile(data) {
  return put('/users/me', data)
}

/**
 * 修改密码（需登录）
 * 接口：POST /api/users/me/password
 * 旧密码可留空——Token 有效期内也可能忘记密码，此时凭邮箱验证码证明归属
 * @param {Object} data
 * @param {string} [data.oldPassword] - 当前密码（选填）
 * @param {string} data.newPassword - 新密码
 * @param {string} data.email - 账号绑定邮箱
 * @param {string} data.verifyCode - 邮箱验证码
 * @returns {Promise<null>}
 */
export function changeMyPassword(data, options = {}) {
  return post('/users/me/password', data, options)
}

/**
 * 换绑手机号（需登录，凭邮箱验证码确认）
 * 接口：POST /api/users/me/contact
 * @param {Object} data
 * @param {string} data.phone - 新手机号
 * @param {string} data.email - 账号绑定邮箱
 * @param {string} data.verifyCode - 邮箱验证码
 * @returns {Promise<null>}
 */
export function bindMyContact(data, options = {}) {
  return post('/users/me/contact', data, options)
}
