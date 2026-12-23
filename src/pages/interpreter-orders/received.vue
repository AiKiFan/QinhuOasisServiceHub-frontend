<!--
  译员端：收到的订单列表页
  @author AiKiFan
-->
<script setup>
import { ref, onMounted, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { getReceivedOrders, acceptInterpreterOrder, rejectInterpreterOrder, completeInterpreterOrder,
  confirmInterpreterPayment, cancelInterpreterOrder, respondOrderCancelRequest, withdrawOrderCancelRequest } from '@/api/interpreter-order'
import { resolveCancelAction, canConfirmInterpreterPayment } from '@/utils/order'
import { isLoggedIn, getUser, navigateToLogin } from '@/utils/auth'
import { t } from '@/utils/i18n'
import SafeImage from '@/components/SafeImage/index.vue'

/** 订单状态映射 */
const getOrderStatus = () => ({
  0: { label: t('orders.status.pending'), color: '#9A5B00', bg: '#FFF1CC', dot: '#F59E0B' },
  1: { label: t('orders.status.upcoming'), color: '#1D5FA8', bg: '#E3EFFC', dot: '#3B82F6' },
  2: { label: t('orders.status.inService'), color: '#166B43', bg: '#DDF3E5', dot: '#22A35A' },
  3: { label: t('orders.status.completed'), color: '#53645C', bg: '#EBF0ED', dot: '#8A9992' },
  4: { label: t('orders.status.cancelled'), color: '#B83E37', bg: '#FBE7E5', dot: '#E05D55' },
  7: { label: t('orders.status.cancelPending'), color: '#7652A0', bg: '#F0E9FA', dot: '#9B78C3' },
})

/** 服务类型映射 */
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
/** 当前用户 */
const currentUser = ref(getUser())
/** 当前选中的状态筛选 */
const activeStatusFilter = ref('')

/** 拒绝弹窗 */
const showRejectDialog = ref(false)
const rejectReason = ref('')
const rejectingOrderId = ref(null)

/** 接单确认弹窗 */
const showAcceptConfirm = ref(false)
const acceptingOrderId = ref(null)

/** 完成服务确认弹窗 */
const showCompleteConfirm = ref(false)
const completingOrderId = ref(null)

const showCancelDialog = ref(false)
const cancelReason = ref('')
const cancellingOrder = ref(null)
const cancelAction = (item) => resolveCancelAction(currentUser.value, item)
/** 取消申请的同意/拒绝确认，复用本页暖色主题弹窗。 */
const cancelResponseDialog = ref({ visible: false, order: null, approve: false, submitting: false })
/** 撤回取消申请确认，复用本页暖色主题弹窗。 */
const withdrawDialog = ref({ visible: false, order: null, submitting: false })

function openCancelResponseDialog(item, approve) {
  if (cancelAction(item) !== 'RESPOND_CANCEL' || cancelResponseDialog.value.submitting) return
  cancelResponseDialog.value = { visible: true, order: item, approve, submitting: false }
}

function closeCancelResponseDialog() {
  if (cancelResponseDialog.value.submitting) return
  cancelResponseDialog.value.visible = false
}

function openCancelDialog(item) {
  cancellingOrder.value = item
  cancelReason.value = ''
  showCancelDialog.value = true
}

async function handleConfirmCancel() {
  const item = cancellingOrder.value
  const action = cancelAction(item)
  if (!['DIRECT_CANCEL', 'REQUEST_CANCEL'].includes(action)) return
  try {
    const result = await cancelInterpreterOrder(item.id, cancelReason.value.trim() || undefined)
    const requested = result?.action ? result.action === 'cancelRequested' : action === 'REQUEST_CANCEL'
    uni.showToast({ title: t(requested ? 'orders.cancelRequestSent' : 'orders.cancelled'), icon: 'success' })
    showCancelDialog.value = false
    loadList(true)
  } catch { /* request.js 已提示 */ }
}

async function handleCancelRequest() {
  const dialog = cancelResponseDialog.value
  if (!dialog.visible || dialog.submitting || cancelAction(dialog.order) !== 'RESPOND_CANCEL') return
  dialog.submitting = true
  try {
    await respondOrderCancelRequest(dialog.order.id, dialog.approve)
    uni.showToast({ title: t(dialog.approve ? 'orders.cancelled' : 'orders.cancelRequestRejected'), icon: 'success' })
    dialog.visible = false
    await loadList(true)
  } catch { /* request.js 已提示 */ }
  finally { dialog.submitting = false }
}

async function handleWithdrawRequest(item) {
  if (cancelAction(item) !== 'WITHDRAW_CANCEL' || withdrawDialog.value.submitting) return
  withdrawDialog.value = { visible: true, order: item, submitting: false }
}

function closeWithdrawDialog() {
  if (withdrawDialog.value.submitting) return
  withdrawDialog.value.visible = false
}

/** 确认撤回取消申请 */
async function handleConfirmWithdraw() {
  const dialog = withdrawDialog.value
  if (!dialog.visible || dialog.submitting || !dialog.order) return
  dialog.submitting = true
  try {
    await withdrawOrderCancelRequest(dialog.order.id)
    uni.showToast({ title: t('orders.cancelRequestWithdrawn'), icon: 'success' })
    dialog.visible = false
    await loadList(true)
  } catch { /* request.js 已提示 */ }
  finally { dialog.submitting = false }
}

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

/**
 * 加载订单列表
 * @param {boolean} refresh - 是否刷新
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
    const params = { page: currentPage.value, size: pageSize }
    if (activeStatusFilter.value !== '') {
      params.status = parseInt(activeStatusFilter.value, 10)
    }
    const result = await getReceivedOrders(params)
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

/** 页面重新可见时刷新订单，保留当前筛选条件与已有列表避免闪空 */
onShow(() => {
  if (!hasLoaded || !isLoggedIn()) return
  currentUser.value = getUser()
  loadList(true)
})

/** 确认收款弹窗状态 */
const paymentDialog = ref({ visible: false, order: null, submitting: false })

function canConfirmPayment(item) {
  return canConfirmInterpreterPayment(currentUser.value, item)
}

function openPaymentDialog(item) {
  if (!canConfirmPayment(item)) return
  paymentDialog.value = { visible: true, order: item, submitting: false }
}

function closePaymentDialog() {
  if (paymentDialog.value.submitting) return
  paymentDialog.value.visible = false
}

async function handleConfirmPayment() {
  const dialog = paymentDialog.value
  if (!dialog.visible || dialog.submitting || !dialog.order) return
  dialog.submitting = true
  try {
    await confirmInterpreterPayment(dialog.order.id)
    uni.showToast({ title: t('orders.paymentConfirmedSuccess'), icon: 'success' })
    dialog.order.paidAmount = Number(dialog.order.totalAmount) || 0
    dialog.visible = false
    await loadList(true)
  } catch {
    // 错误已在 request.js 中处理
  } finally {
    dialog.submitting = false
  }
}

/**
 * 加载更多
 */
function loadMore() {
  if (loading.value || orderList.value.length >= total.value) return
  currentPage.value++
  loadList()
}

/**
 * 切换状态筛选
 */
function switchStatusFilter(status) {
  activeStatusFilter.value = status
  loadList(true)
}

/**
 * 打开接单确认弹窗
 */
function openAcceptConfirm(orderId) {
  acceptingOrderId.value = orderId
  showAcceptConfirm.value = true
}

/**
 * 确认接单
 */
async function handleConfirmAccept() {
  try {
    await acceptInterpreterOrder(acceptingOrderId.value)
    uni.showToast({ title: t('orders.acceptSuccess'), icon: 'success' })
    showAcceptConfirm.value = false
    loadList(true)
  } catch {
    // 错误已在 request.js 中处理
  }
}

/**
 * 打开完成确认弹窗
 */
function openCompleteConfirm(orderId) {
  completingOrderId.value = orderId
  showCompleteConfirm.value = true
}

/**
 * 确认完成服务
 */
async function handleConfirmComplete() {
  try {
    await completeInterpreterOrder(completingOrderId.value)
    uni.showToast({ title: t('orders.completeSuccess'), icon: 'success' })
    showCompleteConfirm.value = false
    loadList(true)
  } catch {
    // 错误已在 request.js 中处理
  }
}

/**
 * 打开拒绝弹窗
 */
function openRejectDialog(orderId) {
  rejectingOrderId.value = orderId
  rejectReason.value = ''
  showRejectDialog.value = true
}

/**
 * 确认拒绝订单
 */
async function handleConfirmReject() {
  try {
    await rejectInterpreterOrder(rejectingOrderId.value, rejectReason.value.trim() || undefined)
    uni.showToast({ title: t('orders.rejectSuccess'), icon: 'success' })
    showRejectDialog.value = false
    loadList(true)
  } catch {
    // 错误已在 request.js 中处理
  }
}

/**
 * 完成服务
 */
function handleComplete(orderId) {
  openCompleteConfirm(orderId)
}

/**
 * 跳转订单详情
 */
function goToDetail(orderId) {
  uni.navigateTo({ url: `/pages/interpreter-orders/detail?id=${orderId}` })
}

/** 下拉刷新 */
function onPullDownRefresh() {
  loadList(true).finally(() => uni.stopPullDownRefresh())
}

/** 格式化日期时间 */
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

/** 格式化结束时间（跨日期显示完整日期，同一天仅显示时分） */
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

/** 状态筛选选项 */
const statusFilters = computed(() => [
  { value: '', label: t('common.all') },
  { value: '0', label: t('orders.status.pending') },
  { value: '1', label: t('orders.status.upcoming') },
  { value: '2', label: t('orders.status.inService') },
  { value: '3', label: t('orders.status.completed') },
  { value: '4', label: t('orders.status.cancelled') },
  { value: '7', label: t('orders.status.cancelPending') },
])

onMounted(() => {
  uni.setNavigationBarTitle({ title: t('page.ordersReceived.title') })
  if (!isLoggedIn()) {
    loginDialog.value.visible = true
    return
  }
  // 检查是否是译员
  if (currentUser.value?.role !== 1) {
    uni.showToast({ title: t('orders.interpreterOnly'), icon: 'none' })
    setTimeout(() => uni.navigateBack(), 1500)
    return
  }
  loadList().finally(() => { hasLoaded = true })
})
</script>

<template>
  <view class="received-orders-page">
    <!-- 状态筛选栏 -->
    <view class="status-filter">
      <scroll-view class="status-filter__scroll" scroll-x>
        <view class="status-filter__inner">
          <view
            v-for="filter in statusFilters"
            :key="filter.value"
            class="status-filter__tag"
            :class="{ 'status-filter__tag--active': activeStatusFilter === filter.value }"
            @tap="switchStatusFilter(filter.value)"
          >
            {{ filter.label }}
          </view>
        </view>
      </scroll-view>
    </view>

    <!-- 未登录或无权限状态 -->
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

          <!-- 用户信息 -->
          <view class="user-info">
            <SafeImage
              class="user-avatar"
              :src="item.userAvatar"
              mode="aspectFill"
            />
            <view class="user-detail">
              <text class="user-name">{{ item.userNickname }}</text>
              <text class="user-contact">{{ item.userPhone || item.userEmail || t('common.noContact') }}</text>
              <text v-if="item.orderPhone" class="user-order-phone">
                📞 {{ item.orderPhone }}
              </text>
            </view>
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
              <text class="info-row__label">{{ t('interpreter.booking.expectedEarning') }}</text>
              <text class="info-row__value price">¥{{ item.totalAmount?.toFixed(2) || '0.00' }}</text>
            </view>
            <view v-if="item.remark" class="remark-section">
              <text class="remark-label">{{ t('orders.remarkLabel') }}：</text>
              <text class="remark-text">{{ item.remark.length > 30 ? item.remark.substring(0, 30) + '...' : item.remark }}</text>
            </view>
          </view>

          <!-- 操作按钮 -->
          <view class="card-actions">
            <!-- 待接单状态 -->
            <view v-if="item.status === 0" class="action-row">
              <button class="action-btn action-btn--reject" @tap.stop="openRejectDialog(item.id)">
                {{ t('orders.rejectBtn') }}
              </button>
              <button class="action-btn action-btn--accept" @tap.stop="openAcceptConfirm(item.id)">
                {{ t('orders.acceptBtn') }}
              </button>
            </view>
            <view v-if="[1, 2].includes(item.status)" class="action-row">
              <button class="action-btn action-btn--complete" @tap.stop="handleComplete(item.id)">{{ t('orders.completeBtn') }}</button>
            </view>
            <view v-if="canConfirmPayment(item)" class="action-row">
              <button class="action-btn action-btn--accept" @tap.stop="openPaymentDialog(item)">{{ t('orders.confirmPayment') }}</button>
            </view>
            <view v-if="['DIRECT_CANCEL', 'REQUEST_CANCEL'].includes(cancelAction(item))" class="action-row">
              <button class="action-btn action-btn--reject" @tap.stop="openCancelDialog(item)">
                {{ t(cancelAction(item) === 'REQUEST_CANCEL' ? 'orders.requestCancelBtn' : 'orders.cancelBtn') }}
              </button>
            </view>
            <view v-if="cancelAction(item) === 'WITHDRAW_CANCEL'" class="action-row">
              <button class="action-btn action-btn--reject" @tap.stop="handleWithdrawRequest(item)">{{ t('orders.withdrawCancel') }}</button>
            </view>
            <view v-if="cancelAction(item) === 'RESPOND_CANCEL'" class="action-row">
              <button class="action-btn action-btn--accept" @tap.stop="openCancelResponseDialog(item, true)">{{ t('orders.approveCancel') }}</button>
              <button class="action-btn action-btn--reject" @tap.stop="openCancelResponseDialog(item, false)">{{ t('orders.rejectCancel') }}</button>
            </view>
          </view>
          <view v-if="[1, 2, 3].includes(item.status) && !(Number(item.paidAmount) > 0)" class="payment-reminder-card">
            <text>{{ t('orders.confirmPaymentReminder') }}</text>
          </view>
          <view v-if="item.status === 7" class="cancel-pending-card" @tap.stop>
            <text>{{ t('orders.cancelRequestInfo') }}：{{ item.cancelRequestBy === 'user' ? t('orders.cancelRequestByUser') : t('orders.cancelRequestByInterpreter') }}</text>
            <text v-if="item.cancelRequestReason">{{ item.cancelRequestReason }}</text>
            <text v-if="item.cancelRequestTime">{{ t('orders.cancelRequestTime') }}：{{ formatDateTime(item.cancelRequestTime) }}</text>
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

    <!-- 取消申请处理：与本页接单/完成弹窗保持相同卡片、按钮和遮罩样式 -->
    <view v-if="cancelResponseDialog.visible" class="confirm-mask" @tap.self="closeCancelResponseDialog">
      <view class="confirm-dialog">
        <text class="confirm-dialog__title">{{ t(cancelResponseDialog.approve ? 'orders.approveCancel' : 'orders.rejectCancel') }}</text>
        <text class="confirm-dialog__content">{{ t(cancelResponseDialog.approve ? 'orders.approveCancelHint' : 'orders.rejectCancelHint') }}</text>
        <view class="confirm-dialog__actions">
          <view class="confirm-dialog__btn confirm-dialog__btn--cancel"
            :class="{ 'confirm-dialog__btn--disabled': cancelResponseDialog.submitting }"
            @tap="closeCancelResponseDialog"><text>{{ t('common.cancel') }}</text></view>
          <view class="confirm-dialog__btn"
            :class="[cancelResponseDialog.approve ? 'confirm-dialog__btn--danger' : 'confirm-dialog__btn--confirm',
              { 'confirm-dialog__btn--disabled': cancelResponseDialog.submitting }]"
            @tap="handleCancelRequest">
            <text>{{ cancelResponseDialog.submitting ? t('common.submitting') : t(cancelResponseDialog.approve ? 'orders.approveCancel' : 'orders.rejectCancel') }}</text>
          </view>
        </view>
      </view>
    </view>

    <view v-if="showCancelDialog" class="confirm-mask" @tap.self="showCancelDialog = false">
      <view class="reject-dialog">
        <text class="reject-dialog__title">{{ t(cancelAction(cancellingOrder) === 'REQUEST_CANCEL' ? 'orders.requestCancelBtn' : 'orders.cancelBtn') }}</text>
        <text class="reject-dialog__hint">{{ t(cancelAction(cancellingOrder) === 'REQUEST_CANCEL' ? 'orders.requestCancelHint' : 'orders.cancelReasonHint') }}</text>
        <textarea class="reject-dialog__input" v-model="cancelReason" :placeholder="t('orders.cancelReasonPlaceholder')" maxlength="200" />
        <view class="reject-dialog__actions">
          <view class="reject-dialog__btn reject-dialog__btn--cancel" @tap="showCancelDialog = false"><text>{{ t('common.cancel') }}</text></view>
          <view class="reject-dialog__btn reject-dialog__btn--confirm" @tap="handleConfirmCancel"><text>{{ t('common.confirm') }}</text></view>
        </view>
      </view>
    </view>

    <!-- 撤回取消申请确认弹窗 -->
    <view v-if="withdrawDialog.visible" class="confirm-mask" @tap.self="closeWithdrawDialog">
      <view class="confirm-dialog">
        <text class="confirm-dialog__title">{{ t('orders.withdrawCancel') }}</text>
        <text class="confirm-dialog__content">{{ t('orders.withdrawCancelHint') }}</text>
        <view class="confirm-dialog__actions">
          <view class="confirm-dialog__btn confirm-dialog__btn--cancel" @tap="closeWithdrawDialog">
            <text>{{ t('common.cancel') }}</text>
          </view>
          <view
            class="confirm-dialog__btn confirm-dialog__btn--confirm"
            :class="{ 'confirm-dialog__btn--disabled': withdrawDialog.submitting }"
            @tap="handleConfirmWithdraw"
          >
            <text>{{ withdrawDialog.submitting ? t('common.submitting') : t('common.confirm') }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 未登录提示弹窗 -->
    <view v-if="loginDialog.visible" class="confirm-mask" @tap.self="dismissLoginDialog">
      <view class="confirm-dialog">
        <text class="confirm-dialog__title">{{ t('common.tip') }}</text>
        <text class="confirm-dialog__content">{{ t('orders.loginRequired') }}</text>
        <view class="confirm-dialog__actions">
          <view class="confirm-dialog__btn confirm-dialog__btn--cancel" @tap="dismissLoginDialog">
            <text>{{ t('common.cancel') }}</text>
          </view>
          <view class="confirm-dialog__btn confirm-dialog__btn--confirm" @tap="goLogin">
            <text>{{ t('interpreter.goLogin') }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 拒绝弹窗 -->
    <view v-if="showRejectDialog" class="confirm-mask" @tap.self="showRejectDialog = false">
      <view class="reject-dialog">
        <text class="reject-dialog__title">{{ t('orders.rejectBtn') }}</text>
        <text class="reject-dialog__hint">{{ t('orders.rejectReasonHint') }}</text>
        <textarea
          class="reject-dialog__input"
          v-model="rejectReason"
          :placeholder="t('orders.rejectReasonPlaceholder')"
          maxlength="200"
        />
        <view class="reject-dialog__actions">
          <view class="reject-dialog__btn reject-dialog__btn--cancel" @tap="showRejectDialog = false">
            <text>{{ t('common.cancel') }}</text>
          </view>
          <view class="reject-dialog__btn reject-dialog__btn--confirm" @tap="handleConfirmReject">
            <text>{{ t('common.confirm') }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 确认收款弹窗 -->
    <view v-if="paymentDialog.visible" class="confirm-mask" @tap.self="closePaymentDialog">
      <view class="confirm-dialog">
        <text class="confirm-dialog__title">{{ t('orders.confirmPayment') }}</text>
        <text class="confirm-dialog__content">{{ t('orders.confirmPaymentTip') }}</text>
        <view class="confirm-dialog__actions">
          <view class="confirm-dialog__btn confirm-dialog__btn--cancel" @tap="closePaymentDialog">
            <text>{{ t('common.cancel') }}</text>
          </view>
          <view
            class="confirm-dialog__btn confirm-dialog__btn--confirm"
            :class="{ 'confirm-dialog__btn--disabled': paymentDialog.submitting }"
            @tap="handleConfirmPayment"
          >
            <text>{{ paymentDialog.submitting ? t('common.submitting') : t('orders.confirmPayment') }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 接单确认弹窗 -->
    <view v-if="showAcceptConfirm" class="confirm-mask" @tap.self="showAcceptConfirm = false">
      <view class="confirm-dialog">
        <text class="confirm-dialog__title">{{ t('common.confirm') }}</text>
        <text class="confirm-dialog__content">{{ t('orders.acceptConfirmContent') }}</text>
        <view class="confirm-dialog__actions">
          <view class="confirm-dialog__btn confirm-dialog__btn--cancel" @tap="showAcceptConfirm = false">
            <text>{{ t('common.cancel') }}</text>
          </view>
          <view class="confirm-dialog__btn confirm-dialog__btn--confirm" @tap="handleConfirmAccept">
            <text>{{ t('orders.acceptBtn') }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 完成确认弹窗 -->
    <view v-if="showCompleteConfirm" class="confirm-mask" @tap.self="showCompleteConfirm = false">
      <view class="confirm-dialog">
        <text class="confirm-dialog__title">{{ t('common.confirm') }}</text>
        <text class="confirm-dialog__content">{{ t('orders.completeConfirmContent') }}</text>
        <view class="confirm-dialog__actions">
          <view class="confirm-dialog__btn confirm-dialog__btn--cancel" @tap="showCompleteConfirm = false">
            <text>{{ t('common.cancel') }}</text>
          </view>
          <view class="confirm-dialog__btn confirm-dialog__btn--confirm" @tap="handleConfirmComplete">
            <text>{{ t('orders.completeBtn') }}</text>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
@import '@/uni.scss';

.received-orders-page {
  min-height: 100vh;
  background-color: $outdoor-bg;
  padding-bottom: $space-8;
  color: $outdoor-ink;
  font-family: $outdoor-font;
}

/* ── 状态筛选栏 ── */
.status-filter {
  position: sticky;
  top: 0;
  z-index: 10;
  background-color: $outdoor-card;
  border-bottom: 2rpx solid $color-divider;

  &__scroll {
    white-space: nowrap;
  }

  &__inner {
    display: inline-flex;
    padding: $space-2 $space-3;
    gap: $space-2;
  }

  &__tag {
    display: inline-flex;
    align-items: center;
    height: 56rpx;
    padding: 0 $space-3;
    border-radius: $radius-pill;
    background-color: $outdoor-bg;
    font-size: 26rpx;
    font-weight: 400;
    color: $outdoor-text;
    line-height: 1.5;
    white-space: nowrap;
    transition: background-color $duration-fast ease, color $duration-fast ease;

    &--active {
      background-color: $outdoor-primary;
      color: #ffffff;
      font-weight: 500;
    }
  }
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
  padding: $space-3 $space-3 0;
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

/* ── 用户信息 ── */
.user-info {
  display: flex;
  align-items: center;
  padding: $space-3;
  background-color: $outdoor-bg;
  border-radius: $radius-control;
  margin-bottom: $space-3;
}

.user-avatar {
  width: 80rpx;
  height: 80rpx;
  border-radius: 50%;
  margin-right: $space-2;
}

.user-detail {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: $space-1;
}

.user-name {
  font-size: 28rpx;
  font-weight: 700;
  color: $outdoor-ink;
  line-height: 1.5;
}

.user-contact {
  font-size: 24rpx;
  color: $outdoor-text;
  line-height: 1.5;
}

.user-order-phone {
  font-size: 24rpx;
  color: $outdoor-primary;
  line-height: 1.5;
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
  margin-bottom: $space-2;
}

.action-row {
  display: flex;
  gap: $space-2;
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

  &--accept,
  &--complete {
    background-color: $outdoor-primary;
    color: #ffffff;
  }

  &--reject {
    background-color: #fbefee;
    color: #c75450;
  }
}

/* ── 查看详情 ── */
.view-detail {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: $space-2;
  margin-bottom: $space-2;
  gap: $space-1;

  &__text {
    font-size: 24rpx;
    color: $outdoor-primary;
    line-height: 1.5;
  }

  &__arrow {
    font-size: 28rpx;
    color: $outdoor-primary;
    line-height: 1.5;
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
.confirm-mask {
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

/* ── 拒绝弹窗 ── */
.reject-dialog {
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
  }
}

/* ── 通用确认弹窗 ── */
.confirm-dialog {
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

  &__content {
    display: block;
    text-align: center;
    font-size: 28rpx;
    color: $outdoor-text;
    line-height: 1.5;
    margin-bottom: $space-4;
  }

  &__actions {
    display: flex;
    gap: $space-2;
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
      background-color: $outdoor-primary;
      color: #ffffff;
    }

    &--danger {
      background-color: #c75450;
      color: #ffffff;
    }

    &--disabled { opacity: 0.5; }
  }
}
.cancel-pending-card {
  display: flex; flex-direction: column; gap: $space-1;
  background: #F0E9FA; border-radius: $radius-control;
  color: #7652A0; font-size: 24rpx; padding: $space-2 $space-3;
  margin-bottom: $space-2; overflow-wrap: anywhere;
}
.payment-reminder-card {
  background: #FFF1CC;
  border-radius: $radius-control;
  color: #9A5B00;
  font-size: 24rpx;
  line-height: 1.5;
  padding: $space-2 $space-3;
  margin-bottom: $space-2;
}
</style>