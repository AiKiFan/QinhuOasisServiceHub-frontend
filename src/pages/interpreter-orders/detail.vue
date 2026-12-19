<!--
  译员订单详情页
  @author AiKiFan
-->
<script setup>
import { ref, computed, onMounted } from 'vue'
import {
  getInterpreterOrderDetail,
  cancelInterpreterOrder,
  confirmInterpreterPayment,
  acceptInterpreterOrder,
  rejectInterpreterOrder,
  completeInterpreterOrder,
} from '@/api/interpreter-order'
import { postComment, COMMENT_TARGET_TYPE } from '@/api/comment'
import { isLoggedIn, getUser } from '@/utils/auth'
import { t } from '@/utils/i18n'
import SafeImage from '@/components/SafeImage/index.vue'

/** 页面参数（订单 ID） */
const pageOptions = ref(uni.getStorageSync('pageOptions') || {})

/** 订单详情数据 */
const detail = ref(null)
/** 加载状态 */
const loading = ref(false)
/** 是否加载失败 */
const hasError = ref(false)

/** 评价弹窗状态 */
const reviewDialog = ref({
  visible: false,
  rating: 5,
  content: '',
  submitting: false,
})

/** 取消订单弹窗状态 */
const cancelDialog = ref({
  visible: false,
  reason: '',
  submitting: false,
})

/** 讲解员接单/拒单/完成服务弹窗状态 */
const acceptDialog = ref({ visible: false, submitting: false })
const rejectDialog = ref({ visible: false, reason: '', submitting: false })
const completeDialog = ref({ visible: false, submitting: false })

/** 订单状态映射 */
const getOrderStatus = () => ({
  0: { label: t('orders.status.pending'), color: '#FFB22C' },
  1: { label: t('orders.status.accepted'), color: '#2196F3' },
  2: { label: t('orders.status.inService'), color: '#4CAF50' },
  3: { label: t('orders.status.completed'), color: '#9BA3AF' },
  4: { label: t('orders.status.cancelled'), color: '#E05252' },
})

/** 服务类型映射 */
const getServiceTypeLabel = () => ({
  1: t('interpreter.booking.personal'),
  2: t('interpreter.booking.team'),
})

/**
 * 加载订单详情
 */
async function loadDetail() {
  const id = pageOptions.value.id
  if (!id) {
    hasError.value = true
    return
  }
  loading.value = true
  hasError.value = false
  try {
    detail.value = await getInterpreterOrderDetail(id)
  } catch {
    hasError.value = true
  } finally {
    loading.value = false
  }
}

/**
 * 跳转译员详情
 */
function goToInterpreter() {
  if (!detail.value?.profileId) return
  uni.navigateTo({ url: `/pages/interpreter/detail?id=${detail.value.profileId}` })
}

/** 当前登录用户是否为该订单的译员 */
const isOrderInterpreter = computed(() => {
  const me = getUser()
  return Boolean(me?.userId && detail.value?.interpreterId
    && String(me.userId) === String(detail.value.interpreterId))
})

/** 译员是否还能确认收款：自己接的单 + 已成交 + 尚未确认过 */
const canConfirmPayment = computed(() =>
  isOrderInterpreter.value
  && [1, 2, 3].includes(detail.value?.status)
  && !(Number(detail.value?.paidAmount) > 0)
)

/** 讲解员是否可标记服务完成：已接单或服务中 */
const canCompleteService = computed(() =>
  isOrderInterpreter.value && [1, 2].includes(detail.value?.status)
)

async function handleAcceptOrder() {
  if (!detail.value?.id || acceptDialog.value.submitting) return
  acceptDialog.value.submitting = true
  try {
    await acceptInterpreterOrder(detail.value.id)
    uni.showToast({ title: t('orders.acceptSuccess'), icon: 'success' })
    acceptDialog.value.visible = false
    loadDetail()
  } catch {
    // 错误已在 request.js 中处理
  } finally {
    acceptDialog.value.submitting = false
  }
}

async function handleRejectOrder() {
  if (!detail.value?.id || rejectDialog.value.submitting) return
  rejectDialog.value.submitting = true
  try {
    await rejectInterpreterOrder(detail.value.id, rejectDialog.value.reason.trim() || undefined)
    uni.showToast({ title: t('orders.rejectSuccess'), icon: 'success' })
    rejectDialog.value.visible = false
    loadDetail()
  } catch {
    // 错误已在 request.js 中处理
  } finally {
    rejectDialog.value.submitting = false
  }
}

async function handleCompleteOrder() {
  if (!detail.value?.id || completeDialog.value.submitting) return
  completeDialog.value.submitting = true
  try {
    await completeInterpreterOrder(detail.value.id)
    uni.showToast({ title: t('orders.completeSuccess'), icon: 'success' })
    completeDialog.value.visible = false
    loadDetail()
  } catch {
    // 错误已在 request.js 中处理
  } finally {
    completeDialog.value.submitting = false
  }
}

/** 确认收款弹窗 */
const paymentDialog = ref({ visible: false, submitting: false })

/**
 * 打开确认收款弹窗
 */
function openPaymentDialog() {
  if (!canConfirmPayment.value) return
  paymentDialog.value = { visible: true, submitting: false }
}

/**
 * 关闭确认收款弹窗
 */
function closePaymentDialog() {
  if (paymentDialog.value.submitting) return
  paymentDialog.value.visible = false
}

/**
 * 译员确认已收到线下转账
 */
async function handleConfirmPayment() {
  if (!detail.value?.id || paymentDialog.value.submitting) return
  paymentDialog.value.submitting = true
  try {
    await confirmInterpreterPayment(detail.value.id)
    uni.showToast({ title: t('orders.paymentConfirmedSuccess'), icon: 'success' })
    paymentDialog.value.visible = false
    loadDetail()
  } catch {
    // 错误已在 request.js 中处理
  } finally {
    paymentDialog.value.submitting = false
  }
}

/**
 * 拨打电话（H5 与小程序通用）
 */
function callPhone(phone) {
  if (!phone) return
  uni.makePhoneCall({ phoneNumber: phone })
}

/**
 * 复制微信号
 */
function copyWechat(wechat) {
  if (!wechat) return
  uni.setClipboardData({ data: wechat })
}

/**
 * 打开取消订单弹窗
 */
function openCancelDialog() {
  if (!detail.value?.id) return
  cancelDialog.value = {
    visible: true,
    reason: '',
    submitting: false,
  }
}

/**
 * 关闭取消订单弹窗
 */
function closeCancelDialog() {
  if (cancelDialog.value.submitting) return
  cancelDialog.value.visible = false
}

/**
 * 确认取消订单
 */
async function handleCancelOrder() {
  if (!detail.value?.id || cancelDialog.value.submitting) return
  cancelDialog.value.submitting = true
  try {
    await cancelInterpreterOrder(detail.value.id, cancelDialog.value.reason.trim() || undefined)
    uni.showToast({ title: t('orders.cancelled'), icon: 'success' })
    cancelDialog.value.visible = false
    loadDetail()
  } catch {
    // 错误已在 request.js 中处理
  } finally {
    cancelDialog.value.submitting = false
  }
}

/**
 * 打开评价弹窗
 */
function openReviewDialog() {
  reviewDialog.value = {
    visible: true,
    rating: 5,
    content: '',
    submitting: false,
  }
}

/**
 * 关闭评价弹窗
 */
function closeReviewDialog() {
  reviewDialog.value.visible = false
}

/**
 * 选择评分
 */
function selectRating(rating) {
  reviewDialog.value.rating = rating
}

/**
 * 提交评价
 */
async function submitReview() {
  if (!reviewDialog.value.content.trim()) {
    uni.showToast({ title: t('interpreter.commentPlaceholder'), icon: 'none' })
    return
  }
  reviewDialog.value.submitting = true
  try {
    await postComment({
      targetId: detail.value.interpreterId,
      targetType: COMMENT_TARGET_TYPE.INTERPRETER,
      orderId: detail.value.id,
      content: reviewDialog.value.content.trim(),
      rating: reviewDialog.value.rating,
    })
    uni.showToast({ title: t('interpreter.commentSuccess'), icon: 'success' })
    closeReviewDialog()
    loadDetail()
  } catch {
    // 错误已在 request.js 中处理
  } finally {
    reviewDialog.value.submitting = false
  }
}

/**
 * 格式化日期时间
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

/**
 * 计算服务时长（小时）
 */
function calculateDuration(startTime, endTime) {
  if (!startTime || !endTime) return 0
  const start = new Date(startTime)
  const end = new Date(endTime)
  const diff = (end - start) / 1000 / 60 / 60
  return diff.toFixed(1)
}

onMounted(() => {
  uni.setNavigationBarTitle({ title: t('page.orderDetail.title') })
  if (!isLoggedIn()) {
    uni.showModal({
      title: t('common.tip'),
      content: t('orders.loginRequired'),
      confirmText: t('interpreter.goLogin'),
      cancelText: t('common.cancel'),
      success(res) {
        if (res.confirm) {
          uni.navigateTo({ url: '/pages/login/index' })
        } else {
          uni.navigateBack()
        }
      },
    })
    return
  }
  // 获取页面参数
  const pages = getCurrentPages()
  const currentPage = pages[pages.length - 1]
  const options = currentPage.options || {}
  pageOptions.value = options
  uni.setStorageSync('pageOptions', options)
  loadDetail()
})
</script>

<template>
  <view class="order-detail-page">
    <!-- 加载中状态 -->
    <view v-if="loading" class="status">
      <text class="status__text">{{ t('common.loading') }}</text>
    </view>

    <!-- 加载失败状态 -->
    <view v-else-if="hasError" class="status">
      <text class="status__text">{{ t('common.loadFailed') }}</text>
      <button class="status__retry-btn" @tap="loadDetail">{{ t('common.retry') }}</button>
    </view>

    <!-- 详情内容 -->
    <view v-else-if="detail" class="detail-content">
      <!-- 状态卡片 -->
      <view class="status-card">
        <view
          class="status-badge-large"
          :style="{ backgroundColor: getOrderStatus()[detail.status]?.color || '#9BA3AF' }"
        >
          <text class="status-badge-large__text">
            {{ getOrderStatus()[detail.status]?.label || t('common.unknown') }}
          </text>
        </view>
        <text class="order-no">{{ t('orders.orderNo') }}：{{ detail.id }}</text>
      </view>

      <!-- 下单游客信息（讲解员视角） -->
      <view v-if="isOrderInterpreter" class="card-section">
        <text class="section-title">{{ t('orders.touristInfo') }}</text>
        <view class="interpreter-card">
          <SafeImage
            class="interpreter-avatar"
            :src="detail.userAvatar"
            mode="aspectFill"
          />
          <view class="interpreter-info">
            <text class="interpreter-name">{{ detail.userNickname || '-' }}</text>
            <text v-if="detail.userPhone || detail.userEmail" class="service-type">
              {{ detail.userPhone || detail.userEmail }}
            </text>
          </view>
        </view>
      </view>

      <!-- 译员信息（游客视角） -->
      <view v-else class="card-section">
        <text class="section-title">{{ t('orders.goToInterpreter') }}</text>
        <view class="interpreter-card" @tap="goToInterpreter">
          <SafeImage
            class="interpreter-avatar"
            :src="detail.interpreterAvatar"
            mode="aspectFill"
          />
          <view class="interpreter-info">
            <text class="interpreter-name">{{ detail.interpreterName || detail.interpreterNickname }}</text>
            <text class="service-type">{{ getServiceTypeLabel()[detail.serviceType] }}</text>
          </view>
          <text class="card-arrow">›</text>
        </view>
      </view>

      <!-- 服务信息 -->
      <view class="card-section">
        <text class="section-title">{{ t('interpreter.booking.timeLabel') }}</text>
        <view class="info-card">
          <view class="info-row">
            <text class="info-row__label">{{ t('interpreter.booking.startTime') }}</text>
            <text class="info-row__value">{{ formatDateTime(detail.startTime) }}</text>
          </view>
          <view class="info-row">
            <text class="info-row__label">{{ t('interpreter.booking.endTime') }}</text>
            <text class="info-row__value">{{ formatEndTime(detail.endTime, detail.startTime) }}</text>
          </view>
          <view class="info-row">
            <text class="info-row__label">{{ t('interpreter.booking.duration') }}</text>
            <text class="info-row__value">{{ calculateDuration(detail.startTime, detail.endTime) }} {{ t('interpreter.hour') }}</text>
          </view>
          <view v-if="detail.groupSize > 1" class="info-row">
            <text class="info-row__label">{{ t('interpreter.booking.teamCount') }}</text>
            <text class="info-row__value">{{ detail.groupSize }} {{ t('common.person') }}</text>
          </view>
        </view>
      </view>

      <!-- 费用信息 -->
      <view class="card-section">
        <text class="section-title">{{ t('interpreter.booking.costPreview') }}</text>
        <view class="info-card">
          <view class="info-row">
            <text class="info-row__label">{{ t('interpreter.booking.hourlyRate') }}</text>
            <text class="info-row__value price">¥{{ detail.hourlyRate?.toFixed(0) || 0 }}/{{ t('interpreter.hour') }}</text>
          </view>
          <view v-if="detail.groupSize > 1" class="info-row">
            <text class="info-row__label">{{ t('interpreter.booking.teamCount') }}</text>
            <text class="info-row__value">{{ detail.groupSize }} {{ t('common.person') }}</text>
          </view>
          <view class="info-row info-row--highlight">
            <text class="info-row__label">{{ t('interpreter.booking.totalCost') }}</text>
            <text class="info-row__value price price--large">¥{{ detail.totalFee?.toFixed(2) || '0.00' }}</text>
          </view>
        </view>
      </view>

      <!-- 译员联系方式（仅在译员接单后由后端下发，待接单时为 null） -->
      <view v-if="detail.interpreterContactPhone || detail.interpreterContactWechat" class="card-section">
        <text class="section-title">{{ t('orders.interpreterContact') }}</text>
        <view class="contact-card">
          <text class="contact-card__hint">{{ t('orders.interpreterContactHint') }}</text>
          <view
            v-if="detail.interpreterContactPhone"
            class="contact-row"
            @tap="callPhone(detail.interpreterContactPhone)"
          >
            <text class="contact-row__label">{{ t('orders.contactPhone') }}</text>
            <text class="contact-row__value contact-row__value--action">{{ detail.interpreterContactPhone }}</text>
          </view>
          <view
            v-if="detail.interpreterContactWechat"
            class="contact-row contact-row--last"
            @tap="copyWechat(detail.interpreterContactWechat)"
          >
            <text class="contact-row__label">{{ t('orders.contactWechat') }}</text>
            <text class="contact-row__value contact-row__value--action">{{ detail.interpreterContactWechat }}</text>
          </view>
        </view>
      </view>

      <!-- 备注信息 -->
      <view v-if="detail.remark || detail.orderPhone" class="card-section">
        <text class="section-title">{{ t('orders.remarkLabel') }}</text>
        <view class="remark-card">
          <text v-if="detail.orderPhone" class="remark-phone">📞 {{ detail.orderPhone }}</text>
          <text v-if="detail.remark" class="remark-text">{{ detail.remark }}</text>
        </view>
      </view>

      <!-- 取消/拒绝信息卡片 -->
      <view v-if="detail.status === 4" class="card-section">
        <text class="section-title">{{ t('orders.cancelInfo') }}</text>
        <view class="cancel-info-card">
          <!-- 取消方标识 -->
          <view class="cancel-header">
            <view
              class="cancel-badge"
              :style="{ backgroundColor: detail.cancelledBy === 'interpreter' ? '#E05252' : '#FFB22C' }"
            >
              <text class="cancel-badge__text">
                {{ detail.cancelledBy === 'interpreter' ? t('orders.cancelledByInterpreter') : t('orders.cancelledByUser') }}
              </text>
            </view>
          </view>
          <!-- 取消理由 -->
          <view v-if="detail.cancelReason" class="cancel-reason">
            <text class="cancel-reason__label">
              {{ detail.cancelledBy === 'interpreter' ? t('orders.rejectReasonLabel') : t('orders.cancelReasonLabel') }}：
            </text>
            <text class="cancel-reason__text">{{ detail.cancelReason }}</text>
          </view>
        </view>
      </view>

      <!-- 时间信息 -->
      <view class="card-section">
        <text class="section-title">{{ t('orders.createTime') }}</text>
        <view class="info-card">
          <view class="info-row info-row--last">
            <text class="info-row__label">{{ t('orders.createTime') }}</text>
            <text class="info-row__value">{{ formatDateTime(detail.createTime) }}</text>
          </view>
        </view>
      </view>

      <!-- 操作按钮 -->
      <view class="action-section">
        <!-- 讲解员视角：待接单可拒单/接单 -->
        <view v-if="isOrderInterpreter && detail.status === 0" class="action-row action-row--split">
          <button class="action-btn action-btn--reject" @tap="rejectDialog.visible = true">
            {{ t('orders.rejectBtn') }}
          </button>
          <button class="action-btn action-btn--accept" @tap="acceptDialog.visible = true">
            {{ t('orders.acceptBtn') }}
          </button>
        </view>

        <!-- 讲解员视角：已接单/服务中可完成服务 -->
        <view v-if="canCompleteService" class="action-row">
          <button class="action-btn action-btn--accept" @tap="completeDialog.visible = true">
            {{ t('orders.completeBtn') }}
          </button>
        </view>

        <!-- 游客视角：待接单状态可取消 -->
        <view v-if="!isOrderInterpreter && detail.status === 0" class="action-row">
          <button class="action-btn action-btn--cancel" @tap="openCancelDialog">
            {{ t('orders.cancelBtn') }}
          </button>
        </view>

        <!-- 游客视角：已完成状态可评价 -->
        <view v-if="!isOrderInterpreter && detail.status === 3" class="action-row">
          <button class="action-btn action-btn--review" @tap="openReviewDialog">
            {{ t('orders.reviewBtn') }}
          </button>
        </view>

        <!-- 译员侧：确认已收到线下转账 -->
        <view v-if="canConfirmPayment" class="action-row">
          <button class="action-btn action-btn--payment" @tap="openPaymentDialog">
            {{ t('orders.confirmPayment') }}
          </button>
        </view>

        <!-- 已确认收款：只读提示 -->
        <view v-if="isOrderInterpreter && Number(detail.paidAmount) > 0" class="payment-badge">
          <text class="payment-badge__text">
            {{ t('orders.paymentConfirmed') }} · ¥{{ detail.paidAmount?.toFixed(2) }}
          </text>
        </view>
      </view>
    </view>

    <!-- 确认收款弹窗 -->
    <view v-if="paymentDialog.visible" class="cancel-overlay" @tap.self="closePaymentDialog">
      <view class="cancel-dialog">
        <text class="cancel-dialog__title">{{ t('orders.confirmPayment') }}</text>
        <text class="cancel-dialog__hint">{{ t('orders.confirmPaymentTip') }}</text>
        <view class="payment-amount">
          <text class="payment-amount__label">{{ t('orders.paidAmount') }}</text>
          <text class="payment-amount__value">¥{{ detail.totalAmount?.toFixed(2) || '0.00' }}</text>
        </view>
        <view class="cancel-dialog__actions">
          <view class="cancel-dialog__btn cancel-dialog__btn--cancel" @tap="closePaymentDialog">
            <text>{{ t('common.cancel') }}</text>
          </view>
          <view
            class="cancel-dialog__btn cancel-dialog__btn--confirm"
            :class="{ 'cancel-dialog__btn--disabled': paymentDialog.submitting }"
            @tap="handleConfirmPayment"
          >
            <text>{{ paymentDialog.submitting ? t('common.submitting') : t('common.confirm') }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 接单确认弹窗 -->
    <view v-if="acceptDialog.visible" class="cancel-overlay" @tap.self="acceptDialog.visible = false">
      <view class="cancel-dialog">
        <text class="cancel-dialog__title">{{ t('orders.acceptBtn') }}</text>
        <text class="cancel-dialog__hint">{{ t('orders.acceptConfirmContent') }}</text>
        <view class="cancel-dialog__actions">
          <view class="cancel-dialog__btn cancel-dialog__btn--cancel" @tap="acceptDialog.visible = false">
            <text>{{ t('common.cancel') }}</text>
          </view>
          <view
            class="cancel-dialog__btn cancel-dialog__btn--primary"
            :class="{ 'cancel-dialog__btn--disabled': acceptDialog.submitting }"
            @tap="handleAcceptOrder"
          >
            <text>{{ acceptDialog.submitting ? t('common.submitting') : t('orders.acceptBtn') }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 拒单理由弹窗 -->
    <view v-if="rejectDialog.visible" class="cancel-overlay" @tap.self="rejectDialog.visible = false">
      <view class="cancel-dialog">
        <text class="cancel-dialog__title">{{ t('orders.rejectBtn') }}</text>
        <text class="cancel-dialog__hint">{{ t('orders.rejectReasonHint') }}</text>
        <textarea
          class="cancel-dialog__input"
          v-model="rejectDialog.reason"
          :placeholder="t('orders.rejectReasonPlaceholder')"
          :maxlength="200"
        />
        <view class="cancel-dialog__actions">
          <view class="cancel-dialog__btn cancel-dialog__btn--cancel" @tap="rejectDialog.visible = false">
            <text>{{ t('common.cancel') }}</text>
          </view>
          <view
            class="cancel-dialog__btn cancel-dialog__btn--confirm"
            :class="{ 'cancel-dialog__btn--disabled': rejectDialog.submitting }"
            @tap="handleRejectOrder"
          >
            <text>{{ rejectDialog.submitting ? t('common.submitting') : t('orders.rejectBtn') }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 完成服务确认弹窗 -->
    <view v-if="completeDialog.visible" class="cancel-overlay" @tap.self="completeDialog.visible = false">
      <view class="cancel-dialog">
        <text class="cancel-dialog__title">{{ t('orders.completeBtn') }}</text>
        <text class="cancel-dialog__hint">{{ t('orders.completeConfirmContent') }}</text>
        <view class="cancel-dialog__actions">
          <view class="cancel-dialog__btn cancel-dialog__btn--cancel" @tap="completeDialog.visible = false">
            <text>{{ t('common.cancel') }}</text>
          </view>
          <view
            class="cancel-dialog__btn cancel-dialog__btn--primary"
            :class="{ 'cancel-dialog__btn--disabled': completeDialog.submitting }"
            @tap="handleCompleteOrder"
          >
            <text>{{ completeDialog.submitting ? t('common.submitting') : t('common.confirm') }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 取消订单弹窗 -->
    <view v-if="cancelDialog.visible" class="cancel-overlay" @tap.self="closeCancelDialog">
      <view class="cancel-dialog">
        <text class="cancel-dialog__title">{{ t('orders.cancelConfirmTitle') }}</text>
        <text class="cancel-dialog__hint">{{ t('orders.cancelReasonHint') }}</text>
        <textarea
          class="cancel-dialog__input"
          v-model="cancelDialog.reason"
          :placeholder="t('orders.cancelReasonPlaceholder')"
          :maxlength="200"
        />
        <view class="cancel-dialog__actions">
          <view class="cancel-dialog__btn cancel-dialog__btn--cancel" @tap="closeCancelDialog">
            <text>{{ t('common.cancel') }}</text>
          </view>
          <view
            class="cancel-dialog__btn cancel-dialog__btn--confirm"
            :class="{ 'cancel-dialog__btn--disabled': cancelDialog.submitting }"
            @tap="handleCancelOrder"
          >
            <text>{{ cancelDialog.submitting ? t('common.submitting') : t('common.confirm') }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 评价弹窗 -->
    <view v-if="reviewDialog.visible" class="review-overlay" @tap="closeReviewDialog">
      <view class="review-dialog" @tap.stop>
        <text class="review-dialog__title">{{ t('orders.reviewTitle') }}</text>

        <!-- 评分选择 -->
        <view class="rating-selector">
          <text class="rating-selector__label">{{ t('interpreter.commentRating') }}</text>
          <view class="rating-selector__stars">
            <view
              v-for="i in 5"
              :key="i"
              class="star-option"
              :class="{ 'star-option--active': reviewDialog.rating >= i }"
              @tap="selectRating(i)"
            >
              <text class="star-option__icon">★</text>
            </view>
          </view>
        </view>

        <!-- 评论输入 -->
        <textarea
          class="review-input"
          v-model="reviewDialog.content"
          :placeholder="t('interpreter.commentPlaceholder')"
          placeholder-class="review-placeholder"
          maxlength="500"
        />
        <text class="char-count">{{ reviewDialog.content.length }}/500</text>

        <!-- 按钮 -->
        <view class="review-actions">
          <button class="review-btn review-btn--cancel" @tap="closeReviewDialog">
            {{ t('common.cancel') }}
          </button>
          <button
            class="review-btn review-btn--submit"
            :class="{ 'review-btn--disabled': reviewDialog.submitting }"
            :disabled="reviewDialog.submitting"
            @tap="submitReview"
          >
            {{ reviewDialog.submitting ? t('common.submitting') : t('common.submit') }}
          </button>
        </view>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
@import '@/uni.scss';

.order-detail-page {
  min-height: 100vh;
  background-color: $color-bg-page;
  padding: 24rpx;
  padding-bottom: 120rpx;
}

/* ── 状态占位 ── */
.status {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 120rpx;

  &__text {
    font-size: 28rpx;
    color: $color-text-hint;
    margin-bottom: 32rpx;
  }

  &__retry-btn {
    padding: 16rpx 48rpx;
    background-color: $color-primary;
    color: #ffffff;
    font-size: 28rpx;
    border-radius: 40rpx;
    border: none;
  }
}

/* ── 详情内容 ── */
.detail-content {
  padding-bottom: 24rpx;
}

/* ── 状态卡片 ── */
.status-card {
  background-color: $color-bg-card;
  border-radius: 20rpx;
  padding: 32rpx;
  margin-bottom: 20rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  box-shadow: 0 2rpx 16rpx rgba(232, 149, 109, 0.08);
}

.status-badge-large {
  padding: 16rpx 48rpx;
  border-radius: 24rpx;
  margin-bottom: 16rpx;

  &__text {
    font-size: 32rpx;
    color: #ffffff;
    font-weight: 700;
  }
}

.order-no {
  font-size: 24rpx;
  color: $color-text-hint;
}

/* ── 卡片区块 ── */
.card-section {
  margin-bottom: 20rpx;
}

.section-title {
  display: block;
  font-size: 26rpx;
  color: $color-text-hint;
  margin-bottom: 12rpx;
  font-weight: 500;
}

/* ── 译员卡片 ── */
.interpreter-card {
  display: flex;
  align-items: center;
  padding: 24rpx;
  background-color: $color-bg-card;
  border-radius: 20rpx;
  box-shadow: 0 2rpx 16rpx rgba(232, 149, 109, 0.08);
}

.interpreter-avatar {
  width: 96rpx;
  height: 96rpx;
  border-radius: 50%;
  margin-right: 20rpx;
}

.interpreter-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.interpreter-name {
  font-size: 32rpx;
  font-weight: 600;
  color: $color-text-primary;
}

.service-type {
  font-size: 24rpx;
  color: $color-text-secondary;
}

.card-arrow {
  font-size: 36rpx;
  color: $color-text-hint;
}

/* ── 信息卡片 ── */
.info-card {
  background-color: $color-bg-card;
  border-radius: 20rpx;
  padding: 0 32rpx;
  box-shadow: 0 2rpx 16rpx rgba(232, 149, 109, 0.08);
}

.info-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  height: 80rpx;
  border-bottom: 2rpx solid $color-divider;

  &--last {
    border-bottom: none;
  }

  &--highlight {
    background-color: rgba(232, 149, 109, 0.05);
    margin: 0 -32rpx;
    padding: 0 32rpx;
    border-radius: 0 0 20rpx 20rpx;
  }

  &__label {
    font-size: 28rpx;
    color: $color-text-secondary;
  }

  &__value {
    font-size: 28rpx;
    color: $color-text-primary;

    &.price {
      color: $color-primary;
      font-weight: 600;
    }

    &.price--large {
      font-size: 36rpx;
      font-weight: 700;
    }
  }
}

/* ── 备注卡片 ── */
.remark-card {
  background-color: $color-bg-card;
  border-radius: 20rpx;
  padding: 24rpx 32rpx;
  box-shadow: 0 2rpx 16rpx rgba(232, 149, 109, 0.08);
}

.remark-text {
  font-size: 28rpx;
  color: $color-text-secondary;
  line-height: 1.6;
}

.remark-phone {
  display: block;
  font-size: 28rpx;
  color: $color-primary;
  margin-bottom: 12rpx;
}

/* ── 取消信息卡片 ── */
.cancel-info-card {
  background-color: $color-bg-card;
  border-radius: 20rpx;
  padding: 24rpx 32rpx;
  box-shadow: 0 2rpx 16rpx rgba(232, 149, 109, 0.08);
}

.cancel-header {
  display: flex;
  align-items: center;
  margin-bottom: 16rpx;
}

.cancel-badge {
  padding: 8rpx 20rpx;
  border-radius: 24rpx;

  &__text {
    font-size: 26rpx;
    color: #ffffff;
    font-weight: 600;
  }
}

.cancel-reason {
  padding: 16rpx;
  background-color: $color-bg-page;
  border-radius: 12rpx;

  &__label {
    font-size: 26rpx;
    color: $color-text-secondary;
    margin-bottom: 8rpx;
    display: block;
  }

  &__text {
    font-size: 28rpx;
    color: $color-text-primary;
    line-height: 1.6;
  }
}

/* ── 操作按钮 ── */
.action-section {
  margin-top: 32rpx;
}

.action-row {
  margin-bottom: 16rpx;

  &--split {
    display: flex;
    gap: 16rpx;

    .action-btn {
      flex: 1;
    }
  }
}

.action-btn {
  width: 100%;
  height: 88rpx;
  border-radius: 44rpx;
  border: none;
  font-size: 30rpx;
  font-weight: 600;
  line-height: 88rpx;

  &--cancel {
    background-color: #E05252;
    color: #ffffff;
  }

  &--reject {
    background-color: #F5F5F5;
    color: #E05252;
    border: 2rpx solid #E05252;
  }

  &--accept {
    background: linear-gradient(135deg, $color-primary 0%, #D4784E 100%);
    color: #ffffff;
  }

  &--review {
    background: linear-gradient(135deg, $color-primary 0%, #D4784E 100%);
    color: #ffffff;
  }
}

/* ── 译员联系方式卡片 ── */
.contact-card {
  background-color: $color-bg-card;
  border-radius: 20rpx;
  padding: 24rpx 32rpx;
  box-shadow: 0 2rpx 16rpx rgba(232, 149, 109, 0.08);

  &__hint {
    display: block;
    font-size: 22rpx;
    color: $color-text-hint;
    line-height: 1.5;
    margin-bottom: 16rpx;
  }
}

.contact-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  height: 80rpx;
  border-bottom: 2rpx solid $color-divider;

  &--last {
    border-bottom: none;
  }

  &__label {
    font-size: 28rpx;
    color: $color-text-secondary;
  }

  &__value {
    font-size: 28rpx;
    color: $color-text-primary;

    /* 可点击操作（拨号 / 复制），用主题色提示可交互 */
    &--action {
      color: $color-primary;
      font-weight: 600;
    }
  }
}

/* ── 确认收款 ── */
.action-btn--payment {
  background: linear-gradient(135deg, $color-primary 0%, #D4784E 100%);
  color: #ffffff;
}

.payment-badge {
  margin-top: 16rpx;
  text-align: center;

  &__text {
    font-size: 26rpx;
    color: #4CAF50;
    font-weight: 600;
  }
}

.payment-amount {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 24rpx 32rpx;
  background-color: $color-bg-page;
  border-radius: 12rpx;
  margin: 0 32rpx;

  &__label {
    font-size: 28rpx;
    color: $color-text-secondary;
  }

  &__value {
    font-size: 36rpx;
    color: $color-primary;
    font-weight: 700;
  }
}

/* ── 取消订单弹窗 ── */
.cancel-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 999;
  padding: 32rpx;
}

.cancel-dialog {
  width: 100%;
  max-width: 600rpx;
  background-color: $color-bg-card;
  border-radius: 24rpx;
  padding: 40rpx 32rpx 0;
  box-shadow: 0 8rpx 32rpx rgba(0, 0, 0, 0.15);

  &__title {
    display: block;
    font-size: 32rpx;
    font-weight: 600;
    color: $color-text-primary;
    text-align: center;
    margin-bottom: 16rpx;
  }

  &__hint {
    display: block;
    font-size: 24rpx;
    color: $color-text-hint;
    text-align: center;
    margin-bottom: 24rpx;
  }

  &__input {
    width: 100%;
    height: 180rpx;
    padding: 16rpx;
    background-color: $color-bg-page;
    border-radius: 12rpx;
    font-size: 26rpx;
    color: $color-text-primary;
    line-height: 1.5;
    box-sizing: border-box;
  }

  &__actions {
    display: flex;
    margin: 32rpx -32rpx 0;
    border-top: 2rpx solid $color-divider;
  }

  &__btn {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    height: 96rpx;
    font-size: 30rpx;

    &--cancel {
      color: $color-text-secondary;
      border-right: 2rpx solid $color-divider;
    }

    &--confirm {
      color: #E05252;
      font-weight: 600;
    }

    &--primary {
      color: $color-primary;
      font-weight: 600;
    }

    &--disabled {
      opacity: 0.6;
    }
  }
}

/* ── 评价弹窗 ── */
.review-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 999;
  padding: 32rpx;
}

.review-dialog {
  width: 100%;
  max-width: 600rpx;
  background-color: $color-bg-card;
  border-radius: 24rpx;
  padding: 40rpx 32rpx;
  box-shadow: 0 8rpx 32rpx rgba(0, 0, 0, 0.15);
}

.review-dialog__title {
  display: block;
  font-size: 32rpx;
  font-weight: 600;
  color: $color-text-primary;
  text-align: center;
  margin-bottom: 32rpx;
}

.rating-selector {
  margin-bottom: 24rpx;

  &__label {
    display: block;
    font-size: 26rpx;
    color: $color-text-secondary;
    margin-bottom: 12rpx;
  }

  &__stars {
    display: flex;
    gap: 12rpx;
    justify-content: center;
  }
}

.star-option {
  width: 56rpx;
  height: 56rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.2s;

  &__icon {
    font-size: 40rpx;
    color: $color-divider;
    transition: color 0.2s;
  }

  &--active {
    transform: scale(1.1);

    .star-option__icon {
      color: $color-rank-gold;
    }
  }
}

.review-input {
  width: 100%;
  height: 200rpx;
  padding: 16rpx;
  background-color: $color-bg-page;
  border-radius: 12rpx;
  font-size: 26rpx;
  color: $color-text-primary;
  line-height: 1.5;
  box-sizing: border-box;
  margin-bottom: 12rpx;
}

.review-placeholder {
  color: $color-text-hint;
}

.char-count {
  display: block;
  text-align: right;
  font-size: 22rpx;
  color: $color-text-hint;
  margin-bottom: 24rpx;
}

.review-actions {
  display: flex;
  gap: 16rpx;
}

.review-btn {
  flex: 1;
  height: 80rpx;
  border-radius: 40rpx;
  border: none;
  font-size: 28rpx;
  font-weight: 600;
  line-height: 80rpx;

  &--cancel {
    background-color: $color-bg-page;
    color: $color-text-secondary;
  }

  &--submit {
    background: linear-gradient(135deg, $color-primary 0%, #D4784E 100%);
    color: #ffffff;
  }

  &--disabled {
    opacity: 0.6;
  }
}
</style>
