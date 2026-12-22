/**
 * 译员订单相关接口
 * @author AiKiFan
 */
import { get, post } from '@/utils/request'

/**
 * 预约译员服务
 * 接口：POST /api/interpreter-orders
 * @param {Object} data - 订单数据
 * @param {number} data.profileId - 译员档案 ID
 * @param {number} data.serviceType - 服务类型：1=个人 2=团队
 * @param {number} data.groupSize - 团队人数（个人填 1）
 * @param {string} data.startTime - 开始时间（ISO 格式）
 * @param {string} data.endTime - 结束时间（ISO 格式）
 * @param {string} [data.remark] - 备注
 * @param {string} [idempotencyKey] - 幂等键，同一次提交重试须传同一个值
 * @returns {Promise<Object>}
 */
export function createInterpreterOrder(data, idempotencyKey) {
  return post('/interpreter-orders', data, { idempotencyKey })
}

/**
 * 获取我的翻译订单列表
 * 接口：GET /api/interpreter-orders/mine?page=1&size=10
 * @param {number} [page=1] - 页码
 * @param {number} [size=10] - 每页条数
 * @returns {Promise<{total:number, list:Array}>}
 */
export function getMyInterpreterOrders(page = 1, size = 10) {
  return get('/interpreter-orders/mine', { page, size })
}

/**
 * 译员接单
 * 接口：POST /api/interpreter-orders/{id}/accept
 * @param {number|string} id - 订单 ID
 * @returns {Promise<null>}
 */
export function acceptInterpreterOrder(id) {
  return post(`/interpreter-orders/${id}/accept`)
}

/**
 * 取消翻译订单
 * 接口：POST /api/interpreter-orders/{id}/cancel
 * @param {number|string} id - 订单 ID
 * @param {string} [reason] - 取消理由（可选）
 * @returns {Promise<{action:string}>} 实际动作：cancelled 直接取消 / cancelRequested 已发起申请
 */
export function cancelInterpreterOrder(id, reason) {
  return post(`/interpreter-orders/${id}/cancel`, { reason })
}

/** 对方同意或拒绝取消申请。 */
export function respondOrderCancelRequest(id, approve) {
  return post(`/interpreter-orders/${id}/cancel-request/respond`, { approve })
}

/** 申请人撤回取消申请。 */
export function withdrawOrderCancelRequest(id) {
  return post(`/interpreter-orders/${id}/cancel-request/withdraw`)
}

/**
 * 获取翻译订单详情
 * 接口：GET /api/interpreter-orders/{id}
 * @param {number|string} id - 订单 ID
 * @returns {Promise<Object>}
 */
export function getInterpreterOrderDetail(id) {
  return get(`/interpreter-orders/${id}`)
}

/**
 * 获取译员收到的订单列表（译员端）
 * 接口：GET /api/interpreter-orders/received?status=&page=1&size=10
 * @param {Object} [params={}] - 查询参数
 * @param {number} [params.status] - 状态筛选：0=待接单 1=待服务 2=服务中 3=已完成 4=已取消 7=取消待确认
 * @param {number} [params.page=1] - 页码
 * @param {number} [params.size=10] - 每页条数
 * @returns {Promise<{total:number, list:Array}>}
 */
export function getReceivedOrders(params = {}) {
  return get('/interpreter-orders/received', params)
}

/**
 * 译员拒绝订单
 * 接口：POST /api/interpreter-orders/{id}/reject
 * @param {number|string} id - 订单 ID
 * @param {string} [reason] - 拒绝理由（可选）
 * @returns {Promise<null>}
 */
export function rejectInterpreterOrder(id, reason) {
  return post(`/interpreter-orders/${id}/reject`, { reason })
}

/**
 * 译员完成服务
 * 接口：POST /api/interpreter-orders/{id}/complete
 * @param {number|string} id - 订单 ID
 * @returns {Promise<null>}
 */
export function completeInterpreterOrder(id) {
  return post(`/interpreter-orders/${id}/complete`)
}

/**
 * 译员确认已收到线下转账
 * 接口：POST /api/interpreter-orders/{id}/confirm-payment
 * 项目未接入微信支付，双方线下转账后由译员确认收款
 * @param {number|string} id - 订单 ID
 * @returns {Promise<null>}
 */
export function confirmInterpreterPayment(id) {
  return post(`/interpreter-orders/${id}/confirm-payment`)
}
