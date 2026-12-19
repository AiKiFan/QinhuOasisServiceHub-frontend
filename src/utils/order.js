import { getUserId } from './auth.js'

/**
 * 订单展示辅助函数
 */

/**
 * 判断当前登录用户是否为订单指定的译员。
 */
export function isOrderInterpreter(user, order) {
  const uid = getUserId(user)
  return uid != null && order?.interpreterId != null
    && String(uid) === String(order.interpreterId)
}

/**
 * 读取订单应付总额（后端字段为 totalAmount）
 */
export function resolveOrderTotal(order) {
  const amount = Number(order?.totalAmount)
  return Number.isFinite(amount) && amount >= 0 ? amount : 0
}
