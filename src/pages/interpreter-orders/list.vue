<!--
  我的译员订单列表页
  @author AiKiFan
-->
<script setup>
import { ref, onMounted } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { getMyInterpreterOrders, cancelInterpreterOrder, completeInterpreterOrder,
  respondOrderCancelRequest, withdrawOrderCancelRequest } from '@/api/interpreter-order'
import { isLoggedIn, getUser, navigateToLogin } from '@/utils/auth'
import { canReviewOrder, canTouristConfirmComplete, isOrderTourist, resolveCancelAction } from '@/utils/order'
import { t } from '@/utils/i18n'
import SafeImage from '@/components/SafeImage/index.vue'

/** 订单状态枚举及显示映射（支持国际化） */
const getOrderStatus = () => ({
  0: { label: t('orders.status.pending'), color: '#9A5B00', bg: '#FFF1CC', dot: '#F59E0B' },
  1: { label: t('orders.status.upcoming'), color: '#1D5FA8', bg: '#E3EFFC', dot: '#3B82F6' },
  2: { label: t('orders.status.inService'), color: '#166B43', bg: '#DDF3E5', dot: '#22A35A' },
  3: { label: t('orders.status.completed'), color: '#53645C', bg: '#EBF0ED', dot: '#8A9992' },
  4: { label: t('orders.status.cancelled'), color: '#B83E37', bg: '#FBE7E5', dot: '#E05D55' },
  7: { label: t('orders.status.cancelPending'), color: '#7652A0', bg: '#F0E9FA', dot: '#9B78C3' },
})

/** 服务类型映射（支持国际化） */
const getServiceTypeLabel = () => ({
  1: t('interpreter.booking.personal'),
  2: t('interpreter.booking.team'),
})

/** 订单列表数据 */
const orderList = ref([])
/** 总数 */
const total = ref(0)
/** 加载状态 */
const loading = ref(false)
/** 是否加载失败 */
const hasError = ref(false)
/** 当前页码 */
const currentPage = ref(1)
/** 每页条数 */
const pageSize = 10

/** 取消弹窗 */
const showCancelDialog = ref(false)
const cancelReason = ref('')
const cancellingOrderId = ref(null)

/**
 * 加载订单列表
 * @param {boolean} refresh - 是否刷新（重置页码）
 */
async function loadList(refresh = false) {
  if (!isLoggedIn()) {
    hasError.value = true
    return
  }
  
  loading.value = true
  hasError.value = false
  try {
    if (refresh) {
      currentPage.value = 1
    }
    const result = await getMyInterpreterOrders(currentPage.value, pageSize)
    total.value = result.total
    if (refresh) {
      orderList.value = result.list
    } else {
      orderList.value = [...orderList.value, ...result.list]
    }
  } catch {
    if (!refresh || orderList.value.length === 0) hasError.value = true
  } finally {
    loading.value = false
  }
}

/** 首次加载完成标记：避免首次 onShow 与 onMounted 重复请求 */
let hasLoaded = false

/** 页面重新可见时刷新订单，保留当前列表避免返回瞬间闪空 */
onShow(() => {
  if (!hasLoaded || !isLoggedIn()) return
  loadList(true)
})

/**
 * 加载更多
 */
function loadMore() {
  if (loading.value || orderList.value.length >= total.value) return
  currentPage.value++
  loadList()
}

/**
 * 打开取消弹窗
 */
function cancelAction(item) {
  return resolveCancelAction(getUser(), item)
}

/** 已完成但译员尚未确认收款：展示等待提示而非评价按钮 */
function awaitingPaymentForReview(item) {
  return isOrderTourist(getUser(), item) && Number(item?.status) === 3
    && Number(item?.isCommented) === 0 && item?.profileId != null
    && !(Number(item?.paidAmount) > 0)
}

function openCancelDialog(item) {
  cancellingOrderId.value = item.id
  cancelReason.value = ''
  showCancelDialog.value = true
}

/**
 * 确认取消订单
 */
async function handleConfirmCancel() {
  try {
    const item = orderList.value.find(order => order.id === cancellingOrderId.value)
    const action = cancelAction(item)
    if (!['DIRECT_CANCEL', 'REQUEST_CANCEL'].includes(action)) return
    const result = await cancelInterpreterOrder(cancellingOrderId.value, cancelReason.value.trim() || undefined)
    const requested = result?.action ? result.action === 'cancelRequested' : action === 'REQUEST_CANCEL'
    uni.showToast({ title: t(requested ? 'orders.cancelRequestSent' : 'orders.cancelled'), icon: 'success' })
    showCancelDialog.value = false
    loadList(true)
  } catch {
    // 错误已在 request.js 中处理
  }
}

/** 确认完成弹窗（页面内主题弹窗，与全局 UI 一致） */
const completeDialog = ref({ visible: false, orderId: null, submitting: false })

function confirmTouristComplete(item) {
  if (!canTouristConfirmComplete(getUser(), item)) return
  completeDialog.value = { visible: true, orderId: item.id, submitting: false }
}

async function handleConfirmComplete() {
  if (!completeDialog.value.orderId || completeDialog.value.submitting) return
  completeDialog.value.submitting = true
  try {
    await completeInterpreterOrder(completeDialog.value.orderId)
    uni.showToast({ title: t('orders.completeSuccess'), icon: 'success' })
    completeDialog.value.visible = false
    loadList(true)
  } catch {
    // 错误已在 request.js 中处理
  } finally {
    completeDialog.value.submitting = false
  }
}

/** 取消申请同意/拒绝确认弹窗（页面内主题弹窗） */
const cancelResponseDialog = ref({ visible: false, orderId: null, approve: false, submitting: false })
/** 撤回取消申请确认弹窗（页面内主题弹窗） */
const withdrawDialog = ref({ visible: false, orderId: null, submitting: false })
/** 未登录提示弹窗（页面内主题弹窗） */
const loginDialog = ref({ visible: false })

function goLogin() {
  loginDialog.value.visible = false
  navigateToLogin()
}

function dismissLoginDialog() {
  loginDialog.value.visible = false
  uni.navigateBack()
}

function openCancelResponseDialog(item, approve) {
  if (!item?.id || cancelAction(item) !== 'RESPOND_CANCEL' || cancelResponseDialog.value.submitting) return
  cancelResponseDialog.value = { visible: true, orderId: item.id, approve, submitting: false }
}

function closeCancelResponseDialog() {
  if (cancelResponseDialog.value.submitting) return
  cancelResponseDialog.value.visible = false
}

function openWithdrawDialog(item) {
  if (!item?.id || cancelAction(item) !== 'WITHDRAW_CANCEL' || withdrawDialog.value.submitting) return
  withdrawDialog.value = { visible: true, orderId: item.id, submitting: false }
}

function closeWithdrawDialog() {
  if (withdrawDialog.value.submitting) return
  withdrawDialog.value.visible = false
}

async function handleCancelRequest() {
  const dialog = cancelResponseDialog.value
  if (!dialog.visible || dialog.submitting || !dialog.orderId) return
  const item = orderList.value.find(order => order.id === dialog.orderId)
  if (!item || cancelAction(item) !== 'RESPOND_CANCEL') {
    dialog.visible = false
    return
  }
  dialog.submitting = true
  try {
    await respondOrderCancelRequest(dialog.orderId, dialog.approve)
    uni.showToast({ title: t(dialog.approve ? 'orders.cancelled' : 'orders.cancelRequestRejected'), icon: 'success' })
    dialog.visible = false
    await loadList(true)
  } catch { /* request.js 已提示 */ }
  finally { dialog.submitting = false }
}

async function handleConfirmWithdraw() {
  const dialog = withdrawDialog.value
  if (!dialog.visible || dialog.submitting || !dialog.orderId) return
  dialog.submitting = true
  try {
    await withdrawOrderCancelRequest(dialog.orderId)
    uni.showToast({ title: t('orders.cancelRequestWithdrawn'), icon: 'success' })
    dialog.visible = false
    await loadList(true)
  } catch { /* request.js 已提示 */ }
  finally { dialog.submitting = false }
}

/**
 * 查看订单详情
 * @param {number} orderId
 */
function goToDetail(orderId) {
  uni.navigateTo({ url: `/pages/interpreter-orders/detail?id=${orderId}` })
}

/**
 * 跳转译员详情
 * @param {number} profileId - 译员档案ID
 */
function goToInterpreter(profileId) {
  uni.navigateTo({ url: `/pages/interpreter/detail?id=${profileId}` })
}

/** 下拉刷新 */
function onPullDownRefresh() {
  loadList(true).finally(() => uni.stopPullDownRefresh())
}

onMounted(() => {
  uni.setNavigationBarTitle({ title: t('page.ordersList.title') })
  if (!isLoggedIn()) {
    loginDialog.value.visible = true
    return
  }
  loadList().finally(() => { hasLoaded = true })
})
</script>

<template>
  <view class="orders-list-page">
    <!-- 未登录状态 -->
    <view v-if="hasError" class="status">
      <text class="status__text">{{ t('orders.loginRequired') }}</text>
      <button class="status__retry-btn" @tap="goLogin">
        {{ t('interpreter.goLogin') }}
      </button>
    </view>

    <!-- 加载中状态 -->
    <view v-else-if="loading && orderList.length === 0" class="status">
      <text class="status__text">{{ t('common.loading') }}</text>
    </view>

    <!-- 订单列表 -->
    <view v-else>
      <view v-if="orderList.length === 0" class="empty">
        <text class="empty__text">{{ t('orders.noData') }}</text>
      </view>

      <view class="list">
        <view
          v-for="item in orderList"
          :key="item.id"
          class="order-card"
          @tap="goToDetail(item.id)"
        >
          <!-- 头部：订单号 + 状态 -->
          <view class="card-header">
            <text class="order-no">{{ t('orders.orderNo') }}：{{ item.id }}</text>
            <view
              class="status-badge"
              :style="{
                color: getOrderStatus()[item.status]?.color || '#53645C',
                backgroundColor: getOrderStatus()[item.status]?.bg || '#EBF0ED'
              }"
            >
              <view
                class="status-badge__dot"
                :style="{ backgroundColor: getOrderStatus()[item.status]?.dot || '#8A9992' }"
              />
              <text class="status-badge__text">
                {{ getOrderStatus()[item.status]?.label || t('common.unknown') }}
              </text>
            </view>
          </view>

          <!-- 译员信息 -->
          <view class="interpreter-info" @tap.stop="goToInterpreter(item.profileId)">
            <SafeImage
              class="interpreter-avatar"
              :src="item.interpreterAvatar"
              mode="aspectFill"
            />
            <view class="interpreter-detail">
              <text class="interpreter-name">{{ item.interpreterNickname }}</text>
              <text class="service-type">{{ getServiceTypeLabel()[item.serviceType] }}</text>
            </view>
            <text class="card-arrow">›</text>
          </view>

          <!-- 订单信息 -->
          <view class="order-info">
            <view class="info-row">
              <text class="info-row__label">{{ t('orders.serviceTime') }}</text>
              <text class="info-row__value">
                {{ formatDateTime(item.startTime) }} - {{ formatEndTime(item.endTime, item.startTime) }}
              </text>
            </view>
            <view v-if="item.groupSize > 1" class="info-row">
              <text class="info-row__label">{{ t('interpreter.booking.teamCount') }}</text>
              <text class="info-row__value">{{ item.groupSize }} {{ t('common.person') }}</text>
            </view>
            <view class="info-row info-row--last">
              <text class="info-row__label">{{ t('interpreter.booking.paymentAmount') }}</text>
              <text class="info-row__value price">¥{{ item.totalAmount?.toFixed(2) || '0.00' }}</text>
            </view>
            <view v-if="item.remark" class="remark-section">
              <text class="remark-label">{{ t('orders.remarkLabel') }}：</text>
              <text class="remark-text">{{ item.remark }}</text>
            </view>
          </view>

          <!-- 底部操作按钮 -->
          <view v-if="item.status === 7" class="cancel-pending-card" @tap.stop>
            <text>{{ t('orders.cancelRequestInfo') }}：{{ item.cancelRequestBy === 'user' ? t('orders.cancelRequestByUser') : t('orders.cancelRequestByInterpreter') }}</text>
            <text v-if="item.cancelRequestReason">{{ item.cancelRequestReason }}</text>
            <text v-if="item.cancelRequestTime">{{ t('orders.cancelRequestTime') }}：{{ formatDateTime(item.cancelRequestTime) }}</text>
          </view>
          <view v-if="canTouristConfirmComplete(getUser(), item)" class="card-actions" @tap.stop>
            <button class="action-btn action-btn--review" @tap.stop="confirmTouristComplete(item)">{{ t('orders.confirmCompleteBtn') }}</button>
          </view>
          <view v-if="['DIRECT_CANCEL', 'REQUEST_CANCEL'].includes(cancelAction(item))" class="card-actions" @tap.stop>
            <button class="action-btn action-btn--cancel" @tap.stop="openCancelDialog(item)">
              {{ t(cancelAction(item) === 'REQUEST_CANCEL' ? 'orders.requestCancelBtn' : 'orders.cancelBtn') }}
            </button>
          </view>
          <view v-if="cancelAction(item) === 'WITHDRAW_CANCEL'" class="card-actions" @tap.stop>
            <button class="action-btn action-btn--cancel" @tap.stop="openWithdrawDialog(item)">{{ t('orders.withdrawCancel') }}</button>
          </view>
          <view v-if="cancelAction(item) === 'RESPOND_CANCEL'" class="card-actions" @tap.stop>
            <button class="action-btn action-btn--review" @tap.stop="openCancelResponseDialog(item, true)">{{ t('orders.approveCancel') }}</button>
            <button class="action-btn action-btn--cancel" @tap.stop="openCancelResponseDialog(item, false)">{{ t('orders.rejectCancel') }}</button>
          </view>
          <view v-if="canReviewOrder(getUser(), item) || (item.status === 3 && Number(item.isCommented) === 1 && item.reviewEditable)" class="card-actions" @tap.stop>
            <button class="action-btn action-btn--review" @tap.stop="goToDetail(item.id)">
              {{ t(Number(item.isCommented) === 1 ? 'orders.editReview' : 'orders.reviewBtn') }}
            </button>
          </view>
          <view v-if="awaitingPaymentForReview(item)" class="card-actions">
            <text class="review-payment-hint">{{ t('orders.reviewNeedPayment') }}</text>
          </view>
          <view class="card-time">
            <text class="card-time__text">{{ t('orders.createTime') }}：{{ formatDateTime(item.createTime) }}</text>
          </view>
        </view>
      </view>

      <!-- 加载更多 -->
      <view v-if="orderList.length < total && !loading" class="load-more" @tap="loadMore">
        <text class="load-more__text">{{ t('common.loadMore') }}</text>
      </view>
      <view v-if="loading && orderList.length > 0" class="loading-more">
        <text class="loading-more__text">{{ t('common.loading') }}</text>
      </view>
      <view v-if="orderList.length >= total && orderList.length > 0" class="no-more">
        <text class="no-more__text">{{ t('common.noMore') }}</text>
      </view>
    </view>

    <!-- 取消弹窗 -->
    <view v-if="showCancelDialog" class="confirm-mask" @tap.self="showCancelDialog = false">
      <view class="cancel-dialog">
        <text class="cancel-dialog__title">{{ t(cancelAction(orderList.find(item => item.id === cancellingOrderId)) === 'REQUEST_CANCEL' ? 'orders.requestCancelBtn' : 'orders.cancelBtn') }}</text>
        <text class="cancel-dialog__hint">{{ t(cancelAction(orderList.find(item => item.id === cancellingOrderId)) === 'REQUEST_CANCEL' ? 'orders.requestCancelHint' : 'orders.cancelReasonHint') }}</text>
        <textarea
          class="cancel-dialog__input"
          v-model="cancelReason"
          :placeholder="t('orders.cancelReasonPlaceholder')"
          maxlength="200"
        />
        <view class="cancel-dialog__actions">
          <view class="cancel-dialog__btn cancel-dialog__btn--cancel" @tap="showCancelDialog = false">
            <text>{{ t('common.cancel') }}</text>
          </view>
          <view class="cancel-dialog__btn cancel-dialog__btn--confirm" @tap="handleConfirmCancel">
            <text>{{ t('common.confirm') }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 确认完成弹窗 -->
    <view v-if="completeDialog.visible" class="confirm-mask" @tap.self="completeDialog.visible = false">
      <view class="cancel-dialog">
        <text class="cancel-dialog__title">{{ t('orders.confirmCompleteBtn') }}</text>
        <text class="cancel-dialog__hint">{{ t('orders.confirmCompleteHint') }}</text>
        <view class="cancel-dialog__actions">
          <view class="cancel-dialog__btn cancel-dialog__btn--cancel" @tap="completeDialog.visible = false">
            <text>{{ t('common.cancel') }}</text>
          </view>
          <view
            class="cancel-dialog__btn cancel-dialog__btn--primary"
            :class="{ 'cancel-dialog__btn--disabled': completeDialog.submitting }"
            @tap="handleConfirmComplete"
          >
            <text>{{ completeDialog.submitting ? t('common.submitting') : t('common.confirm') }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 同意/拒绝取消申请确认弹窗 -->
    <view v-if="cancelResponseDialog.visible" class="confirm-mask" @tap.self="closeCancelResponseDialog">
      <view class="cancel-dialog">
        <text class="cancel-dialog__title">{{ t(cancelResponseDialog.approve ? 'orders.approveCancel' : 'orders.rejectCancel') }}</text>
        <text class="cancel-dialog__hint">{{ t(cancelResponseDialog.approve ? 'orders.approveCancelHint' : 'orders.rejectCancelHint') }}</text>
        <view class="cancel-dialog__actions">
          <view class="cancel-dialog__btn cancel-dialog__btn--cancel"
            :class="{ 'cancel-dialog__btn--disabled': cancelResponseDialog.submitting }"
            @tap="closeCancelResponseDialog">
            <text>{{ t('common.cancel') }}</text>
          </view>
          <view class="cancel-dialog__btn"
            :class="[cancelResponseDialog.approve ? 'cancel-dialog__btn--confirm' : 'cancel-dialog__btn--primary',
              { 'cancel-dialog__btn--disabled': cancelResponseDialog.submitting }]"
            @tap="handleCancelRequest">
            <text>{{ cancelResponseDialog.submitting ? t('common.submitting') : t(cancelResponseDialog.approve ? 'orders.approveCancel' : 'orders.rejectCancel') }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 撤回取消申请确认弹窗 -->
    <view v-if="withdrawDialog.visible" class="confirm-mask" @tap.self="closeWithdrawDialog">
      <view class="cancel-dialog">
        <text class="cancel-dialog__title">{{ t('orders.withdrawCancel') }}</text>
        <text class="cancel-dialog__hint">{{ t('orders.withdrawCancelHint') }}</text>
        <view class="cancel-dialog__actions">
          <view class="cancel-dialog__btn cancel-dialog__btn--cancel" @tap="closeWithdrawDialog">
            <text>{{ t('common.cancel') }}</text>
          </view>
          <view class="cancel-dialog__btn cancel-dialog__btn--primary"
            :class="{ 'cancel-dialog__btn--disabled': withdrawDialog.submitting }"
            @tap="handleConfirmWithdraw">
            <text>{{ withdrawDialog.submitting ? t('common.submitting') : t('common.confirm') }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 未登录提示弹窗 -->
    <view v-if="loginDialog.visible" class="confirm-mask" @tap.self="dismissLoginDialog">
      <view class="cancel-dialog">
        <text class="cancel-dialog__title">{{ t('common.tip') }}</text>
        <text class="cancel-dialog__hint">{{ t('orders.loginRequired') }}</text>
        <view class="cancel-dialog__actions">
          <view class="cancel-dialog__btn cancel-dialog__btn--cancel" @tap="dismissLoginDialog">
            <text>{{ t('common.cancel') }}</text>
          </view>
          <view class="cancel-dialog__btn cancel-dialog__btn--primary" @tap="goLogin">
            <text>{{ t('interpreter.goLogin') }}</text>
          </view>
        </view>
      </view>
    </view>

  </view>
</template>

<script>
/**
 * 格式化日期时间
 * @param {string} isoString
 * @returns {string}
 */
function formatDateTime(isoString) {
  if (!isoString) return '-'
  const date = new Date(isoString)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hour = String(date.getHours()).padStart(2, '0')
  const minute = String(date.getMinutes()).padStart(2, '0')
  return `${year}-${month}-${day} ${hour}:${minute}`
}

/**
 * 格式化结束时间（跨日期显示完整日期，同一天仅显示时分）
 * @param {string} endIsoString - 结束时间
 * @param {string} startIsoString - 开始时间（用于判断是否跨日期）
 * @returns {string}
 */
function formatEndTime(endIsoString, startIsoString) {
  if (!endIsoString) return '-'
  const endDate = new Date(endIsoString)
  const startDate = startIsoString ? new Date(startIsoString) : null

  // 如果有开始时间，判断是否跨日期
  if (startDate && endDate.toDateString() !== startDate.toDateString()) {
    // 跨日期：显示完整日期时间
    const year = endDate.getFullYear()
    const month = String(endDate.getMonth() + 1).padStart(2, '0')
    const day = String(endDate.getDate()).padStart(2, '0')
    const hour = String(endDate.getHours()).padStart(2, '0')
    const minute = String(endDate.getMinutes()).padStart(2, '0')
    return `${year}-${month}-${day} ${hour}:${minute}`
  }

  // 同一天：仅显示时分
  const hour = String(endDate.getHours()).padStart(2, '0')
  const minute = String(endDate.getMinutes()).padStart(2, '0')
  return `${hour}:${minute}`
}
</script>

<style lang="scss" scoped>
@import '@/uni.scss';

.orders-list-page {
  min-height: 100vh;
  background-color: $outdoor-bg;
  padding: $space-3;
  padding-bottom: $space-8;
  color: $outdoor-ink;
  font-family: $outdoor-font;
}

/* ── 状态占位 ── */
.status {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: $space-8 * 2;

  &__text {
    font-size: 28rpx;
    color: $outdoor-muted;
    line-height: 1.5;
    margin-bottom: $space-4;
  }

  &__retry-btn {
    padding: 0 $space-6;
    height: 80rpx;
    line-height: 80rpx;
    background-color: $outdoor-primary;
    color: #ffffff;
    font-size: 28rpx;
    font-weight: 500;
    border-radius: $radius-control;
    border: none;
    transition: opacity $duration-fast ease;
  }
}

.empty {
  display: flex;
  justify-content: center;
  padding-top: $space-8 * 2;

  &__text {
    font-size: 28rpx;
    color: $outdoor-muted;
    line-height: 1.5;
  }
}

/* ── 列表容器 ── */
.list {
  padding-bottom: $space-3;
}

/* ── 订单卡片 ── */
.order-card {
  background-color: $outdoor-card;
  border-radius: $radius-card;
  padding: $space-3;
  margin-bottom: $space-3;
  box-shadow: $shadow-card;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: $space-3;
}

.order-no {
  font-size: 24rpx;
  color: $outdoor-muted;
  line-height: 1.5;
}

.status-badge {
  display: flex;
  align-items: center;
  gap: $space-1;
  padding: $space-1 $space-3;
  border-radius: $radius-pill;

  &__dot {
    width: 12rpx;
    height: 12rpx;
    border-radius: 50%;
    flex-shrink: 0;
  }

  &__text {
    font-size: 24rpx;
    font-weight: 700;
    line-height: 1.5;
  }
}

/* ── 译员信息 ── */
.interpreter-info {
  display: flex;
  align-items: center;
  padding: $space-3;
  background-color: $outdoor-bg;
  border-radius: $radius-control;
  margin-bottom: $space-3;
}

.interpreter-avatar {
  width: 80rpx;
  height: 80rpx;
  border-radius: 50%;
  margin-right: $space-2;
}

.interpreter-detail {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: $space-1;
}

.interpreter-name {
  font-size: 28rpx;
  font-weight: 700;
  color: $outdoor-ink;
  line-height: 1.5;
}

.service-type {
  font-size: 24rpx;
  color: $outdoor-text;
  line-height: 1.5;
}

.card-arrow {
  font-size: 32rpx;
  color: $outdoor-muted;
}

/* ── 订单信息 ── */
.order-info {
  margin-bottom: $space-3;
}

.info-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  min-height: 56rpx;

  &--last {
    margin-bottom: $space-2;
  }

  &__label {
    font-size: 26rpx;
    color: $outdoor-text;
    line-height: 1.5;
  }

  &__value {
    font-size: 26rpx;
    font-weight: 500;
    color: $outdoor-ink;
    line-height: 1.5;
    text-align: right;

    &.price {
      font-size: 30rpx;
      font-weight: 700;
      color: $outdoor-primary;
    }
  }
}

.remark-section {
  padding: $space-2 $space-3;
  background-color: $outdoor-bg;
  border-radius: $radius-control;
  margin-bottom: $space-2;
}

.remark-label {
  display: block;
  font-size: 24rpx;
  color: $outdoor-text;
  line-height: 1.5;
  margin-bottom: $space-1;
}

.remark-text {
  display: block;
  font-size: 26rpx;
  color: $outdoor-ink;
  line-height: 1.5;
}

/* ── 操作按钮 ── */
.card-actions {
  display: flex;
  gap: $space-2;
  margin-bottom: $space-2;
}

.action-btn {
  flex: 1;
  height: 72rpx;
  border-radius: $radius-control;
  border: none;
  font-size: 26rpx;
  font-weight: 500;
  line-height: 72rpx;
  margin: 0;
  padding: 0;
  transition: opacity $duration-fast ease;

  &::after {
    border: none;
  }

  &--cancel {
    background-color: #fbefee;
    color: #c75450;
  }

  &--review {
    background-color: $outdoor-primary;
    color: #ffffff;
  }
}

.card-time {
  text-align: center;

  &__text {
    font-size: 24rpx;
    color: $outdoor-muted;
    line-height: 1.5;
  }
}

/* ── 加载更多 ── */
.load-more,
.loading-more,
.no-more {
  text-align: center;
  padding: $space-4 0;
}

.load-more__text {
  font-size: 26rpx;
  color: $outdoor-primary;
  line-height: 1.5;
}

.loading-more__text,
.no-more__text {
  font-size: 26rpx;
  color: $outdoor-muted;
  line-height: 1.5;
}

/* ── 弹窗通用遮罩 ── */
.confirm-mask,
.review-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(32, 51, 43, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 999;
  padding: $space-4;
  box-sizing: border-box;
}

/* ── 取消弹窗 ── */
.cancel-dialog {
  width: 100%;
  max-width: 600rpx;
  background-color: $outdoor-card;
  border-radius: $radius-card;
  padding: $space-4;
  box-sizing: border-box;
  box-shadow: 0 16rpx 48rpx rgba(32, 51, 43, 0.14);

  &__title {
    display: block;
    text-align: center;
    font-size: 32rpx;
    font-weight: 700;
    color: $outdoor-ink;
    line-height: 1.5;
    margin-bottom: $space-2;
  }

  &__hint {
    display: block;
    text-align: center;
    font-size: 26rpx;
    color: $outdoor-text;
    line-height: 1.5;
    margin-bottom: $space-3;
  }

  &__input {
    width: 100%;
    height: 176rpx;
    padding: $space-3;
    background-color: $outdoor-bg;
    border: 2rpx solid $color-divider;
    border-radius: $radius-control;
    font-size: 28rpx;
    font-weight: 400;
    color: $outdoor-ink;
    line-height: 1.5;
    box-sizing: border-box;
  }

  &__actions {
    display: flex;
    gap: $space-2;
    margin-top: $space-4;
  }

  &__btn {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    height: 80rpx;
    border-radius: $radius-control;
    font-size: 28rpx;
    font-weight: 500;
    line-height: 1.5;

    &--cancel {
      background-color: $outdoor-bg;
      color: $outdoor-text;
      border: 2rpx solid $color-divider;
    }

    &--confirm {
      background-color: #c75450;
      color: #ffffff;
    }

    &--primary {
      background-color: $outdoor-primary;
      color: #ffffff;
    }

    &--disabled {
      opacity: 0.5;
    }
  }
}

/* ── 评价弹窗 ── */
.review-dialog {
  width: 100%;
  max-width: 600rpx;
  background-color: $outdoor-card;
  border-radius: $radius-card;
  padding: $space-4;
  box-sizing: border-box;
  box-shadow: 0 16rpx 48rpx rgba(32, 51, 43, 0.14);
}

.review-dialog__title {
  display: block;
  font-size: 32rpx;
  font-weight: 700;
  color: $outdoor-ink;
  text-align: center;
  line-height: 1.5;
  margin-bottom: $space-4;
}

.rating-selector {
  margin-bottom: $space-3;

  &__label {
    display: block;
    font-size: 26rpx;
    color: $outdoor-text;
    line-height: 1.5;
    margin-bottom: $space-2;
  }

  &__stars {
    display: flex;
    gap: $space-2;
    justify-content: center;
  }
}

.star-option {
  width: 56rpx;
  height: 56rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform $duration-fast ease;

  &__icon {
    font-size: 44rpx;
    color: $color-divider;
    transition: color $duration-fast ease;
  }

  &--active {
    transform: scale(1.1);

    .star-option__icon {
      color: $outdoor-cta;
    }
  }
}

.review-input {
  width: 100%;
  height: 192rpx;
  padding: $space-3;
  background-color: $outdoor-bg;
  border: 2rpx solid $color-divider;
  border-radius: $radius-control;
  font-size: 28rpx;
  font-weight: 400;
  color: $outdoor-ink;
  line-height: 1.5;
  box-sizing: border-box;
  margin-bottom: $space-1;
}

.review-placeholder {
  color: $outdoor-muted;
}

.char-count {
  display: block;
  text-align: right;
  font-size: 24rpx;
  color: $outdoor-muted;
  line-height: 1.5;
  margin-bottom: $space-3;
}

.review-actions {
  display: flex;
  gap: $space-2;
}

.review-btn {
  flex: 1;
  height: 80rpx;
  border-radius: $radius-control;
  border: none;
  font-size: 28rpx;
  font-weight: 500;
  line-height: 80rpx;
  margin: 0;
  padding: 0;
  transition: opacity $duration-fast ease;

  &::after {
    border: none;
  }

  &--cancel {
    background-color: $outdoor-bg;
    color: $outdoor-text;
    border: 2rpx solid $color-divider;
  }

  &--submit {
    background-color: $outdoor-primary;
    color: #ffffff;
  }

  &--disabled {
    opacity: 0.5;
  }
}
.cancel-pending-card {
  display: flex; flex-direction: column; gap: $space-1;
  background: #F0E9FA; border-radius: $radius-control;
  color: #7652A0; font-size: 24rpx; padding: $space-2 $space-3;
  margin-bottom: $space-2; overflow-wrap: anywhere;
}
.review-payment-hint {
  flex: 1;
  text-align: center;
  font-size: 24rpx;
  line-height: 1.5;
  color: $outdoor-muted;
  padding: $space-2 0;
}
</style>