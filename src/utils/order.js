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

const STATUS_KEYS = {
  0: 'orders.status.pending',
  1: 'orders.status.upcoming',
  2: 'orders.status.inService',
  3: 'orders.status.completed',
  4: 'orders.status.cancelled',
  7: 'orders.status.cancelPending',
}
export function orderStatusKey(status) {
  return STATUS_KEYS[status] || 'common.unknown'
}

export function isOrderTourist(user, order) {
  const uid = getUserId(user)
  return uid != null && order?.userId != null && String(uid) === String(order.userId)
}

export function canTouristConfirmComplete(user, order) {
  return isOrderTourist(user, order) && [1, 2].includes(Number(order?.status))
}

export function canReviewOrder(user, order) {
  return isOrderTourist(user, order) && Number(order?.status) === 3
    && Number(order?.isCommented) === 0 && order?.profileId != null
    && Number(order?.paidAmount) > 0
}

/** 译员是否可确认收款：本人订单、已接单或服务中/已完成、尚未确认收款 */
export function canConfirmInterpreterPayment(user, order) {
  return isOrderInterpreter(user, order) && [1, 2, 3].includes(Number(order?.status))
    && !(Number(order?.paidAmount) > 0)
}

/** 前端仅决定按钮文案；最终距开始 12 小时边界和权限由后端 SQL 重新判定。 */
export function resolveCancelAction(user, order, now = new Date()) {
  const tourist = isOrderTourist(user, order)
  const interpreter = isOrderInterpreter(user, order)
  if (!tourist && !interpreter) return 'NONE'
  const status = Number(order?.status)
  if (status === 7) {
    if (!['user', 'interpreter'].includes(order?.cancelRequestBy)) return 'NONE'
    return (tourist && order.cancelRequestBy === 'user')
      || (interpreter && order.cancelRequestBy === 'interpreter')
      ? 'WITHDRAW_CANCEL' : 'RESPOND_CANCEL'
  }
  if (status === 0) return tourist ? 'DIRECT_CANCEL' : 'NONE'
  if (status === 1) {
    const start = new Date(String(order?.startTime || '').replace(' ', 'T')).getTime()
    const time = now instanceof Date ? now.getTime() : new Date(now).getTime()
    return Number.isFinite(start) && Number.isFinite(time) && start - time >= 12 * 60 * 60 * 1000
      ? 'DIRECT_CANCEL' : 'REQUEST_CANCEL'
  }
  return status === 2 ? 'REQUEST_CANCEL' : 'NONE'
}
