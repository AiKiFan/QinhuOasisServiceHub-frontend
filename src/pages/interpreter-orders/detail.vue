<!--
  译员订单详情页
  @author AiKiFan
-->
<script setup>
import { ref, computed, onMounted } from 'vue'
import {
  getInterpreterOrderDetail,
  cancelInterpreterOrder,
  respondOrderCancelRequest,
  withdrawOrderCancelRequest,
  confirmInterpreterPayment,
  acceptInterpreterOrder,
  rejectInterpreterOrder,
  completeInterpreterOrder,
} from '@/api/interpreter-order'
import { postComment, getCommentList, COMMENT_TARGET_TYPE } from '@/api/comment'
import { uploadImage } from '@/utils/upload'
import { parseReviewImages, findReviewForOrder } from '@/utils/review'
import { isLoggedIn, getUser } from '@/utils/auth'
import { isOrderInterpreter as checkOrderInterpreter, isOrderTourist, canTouristConfirmComplete,
  canReviewOrder, resolveCancelAction, resolveOrderTotal } from '@/utils/order'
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
  images: [],
  uploading: false,
  submitting: false,
  loading: false,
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
/** 取消申请处理与页面其他订单确认弹窗共用暖色主题。 */
const cancelResponseDialog = ref({ visible: false, approve: false, orderId: null, submitting: false })
/** 撤回取消申请确认，复用本页暖色主题弹窗。 */
const withdrawDialog = ref({ visible: false, submitting: false })
/** 未登录提示弹窗（页面内主题弹窗） */
const loginDialog = ref({ visible: false })

function goLogin() {
  loginDialog.value.visible = false
  uni.navigateTo({ url: '/pages/login/index' })
}

function dismissLoginDialog() {
  loginDialog.value.visible = false
  uni.navigateBack()
}

function openCancelResponseDialog(approve) {
  if (!detail.value?.id || cancelAction.value !== 'RESPOND_CANCEL' || cancelResponseDialog.value.submitting) return
  cancelResponseDialog.value = { visible: true, approve, orderId: detail.value.id, submitting: false }
}

function closeCancelResponseDialog() {
  if (cancelResponseDialog.value.submitting) return
  cancelResponseDialog.value.visible = false
}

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
const isOrderInterpreter = computed(() => checkOrderInterpreter(getUser(), detail.value))
const isTourist = computed(() => isOrderTourist(getUser(), detail.value))
const cancelAction = computed(() => resolveCancelAction(getUser(), detail.value))
const canTouristComplete = computed(() => canTouristConfirmComplete(getUser(), detail.value))
const canCreateReview = computed(() => canReviewOrder(getUser(), detail.value))
/** 游客侧已完成但译员尚未确认收款：展示等待提示，不展示可点击评价按钮 */
const awaitingPaymentForReview = computed(() =>
  isTourist.value && Number(detail.value?.status) === 3
  && Number(detail.value?.isCommented) === 0 && detail.value?.profileId != null
  && !(Number(detail.value?.paidAmount) > 0)
)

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
    if (!['DIRECT_CANCEL', 'REQUEST_CANCEL'].includes(cancelAction.value)) return
    const result = await cancelInterpreterOrder(detail.value.id, cancelDialog.value.reason.trim() || undefined)
    const requested = result?.action ? result.action === 'cancelRequested' : cancelAction.value === 'REQUEST_CANCEL'
    uni.showToast({ title: t(requested ? 'orders.cancelRequestSent' : 'orders.cancelled'), icon: 'success' })
    cancelDialog.value.visible = false
    loadDetail()
  } catch {
    // 错误已在 request.js 中处理
  } finally {
    cancelDialog.value.submitting = false
  }
}

async function handleRespondCancel() {
  const dialog = cancelResponseDialog.value
  if (!dialog.visible || dialog.submitting || dialog.orderId !== detail.value?.id
      || cancelAction.value !== 'RESPOND_CANCEL') return
  dialog.submitting = true
  try {
    await respondOrderCancelRequest(dialog.orderId, dialog.approve)
    uni.showToast({ title: t(dialog.approve ? 'orders.cancelled' : 'orders.cancelRequestRejected'), icon: 'success' })
    dialog.visible = false
    await loadDetail()
  } catch { /* request.js 已提示 */ }
  finally { dialog.submitting = false }
}

async function handleWithdrawCancel() {
  if (!detail.value?.id || cancelAction.value !== 'WITHDRAW_CANCEL' || withdrawDialog.value.submitting) return
  withdrawDialog.value = { visible: true, submitting: false }
}

function closeWithdrawDialog() {
  if (withdrawDialog.value.submitting) return
  withdrawDialog.value.visible = false
}

/** 确认撤回取消申请 */
async function handleConfirmWithdraw() {
  if (!detail.value?.id || withdrawDialog.value.submitting) return
  withdrawDialog.value.submitting = true
  try {
    await withdrawOrderCancelRequest(detail.value.id)
    uni.showToast({ title: t('orders.cancelRequestWithdrawn'), icon: 'success' })
    withdrawDialog.value.visible = false
    loadDetail()
  } catch { /* request.js 已提示 */ }
  finally { withdrawDialog.value.submitting = false }
}

/**
 * 打开评价弹窗
 */
async function openReviewDialog() {
  if (reviewDialog.value.loading || reviewDialog.value.visible) return
  if (!canCreateReview.value && !(isTourist.value && detail.value?.status === 3
      && Number(detail.value?.isCommented) === 1 && detail.value?.reviewEditable)) return
  reviewDialog.value = { visible: false, rating: 5, content: '', images: [], uploading: false, submitting: false, loading: true }
  if (Number(detail.value.isCommented) === 1) {
    try {
      const review = await findReviewForOrder(detail.value.id, (page, size) => getCommentList({
        targetId: detail.value.profileId, targetType: COMMENT_TARGET_TYPE.INTERPRETER, page, size,
      }))
      if (!review) {
        uni.showToast({ title: t('orders.reviewNotFound'), icon: 'none' })
        reviewDialog.value.loading = false
        return
      }
      reviewDialog.value.rating = Number(review.rating) || 5
      reviewDialog.value.content = review.content || ''
      reviewDialog.value.images = parseReviewImages(review.images)
    } catch {
      reviewDialog.value.loading = false
      return
    }
  }
  reviewDialog.value.loading = false
  reviewDialog.value.visible = true
}

/**
 * 关闭评价弹窗
 */
function closeReviewDialog() {
  if (reviewDialog.value.submitting || reviewDialog.value.uploading) return
  reviewDialog.value.visible = false
}

/**
 * 选择评分
 */
function selectRating(rating) {
  reviewDialog.value.rating = rating
}

function chooseReviewImages() {
  if (reviewDialog.value.uploading || reviewDialog.value.submitting) return
  const remain = 3 - reviewDialog.value.images.length
  if (remain <= 0) return
  uni.chooseImage({
    count: remain, sizeType: ['compressed'], sourceType: ['album', 'camera'],
    success: async result => {
      reviewDialog.value.uploading = true
      try {
        for (const path of result.tempFilePaths || []) {
          const uploaded = await uploadImage(path)
          if (uploaded?.url && reviewDialog.value.images.length < 3) reviewDialog.value.images.push(uploaded.url)
        }
      } catch (error) {
        uni.showToast({ title: error.message || t('common.uploadFailed'), icon: 'none' })
      } finally { reviewDialog.value.uploading = false }
    },
  })
}

function removeReviewImage(index) {
  if (!reviewDialog.value.submitting && !reviewDialog.value.uploading) reviewDialog.value.images.splice(index, 1)
}

/**
 * 提交评价
 */
async function submitReview() {
  if (reviewDialog.value.uploading || reviewDialog.value.submitting || !detail.value?.profileId) return
  if (!reviewDialog.value.content.trim()) {
    uni.showToast({ title: t('interpreter.commentPlaceholder'), icon: 'none' })
    return
  }
  reviewDialog.value.submitting = true
  try {
    await postComment({
      targetId: detail.value.profileId,
      targetType: COMMENT_TARGET_TYPE.INTERPRETER,
      orderId: detail.value.id,
      content: reviewDialog.value.content.trim(),
      rating: reviewDialog.value.rating,
      images: reviewDialog.value.images,
    })
    uni.showToast({ title: t('interpreter.commentSuccess'), icon: 'success' })
    // 提交成功后立即关闭弹窗：此时 submitting 仍为 true，不能走 closeReviewDialog 的防误触守卫
    reviewDialog.value.visible = false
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
    loginDialog.value.visible = true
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
          :style="{
            color: getOrderStatus()[detail.status]?.color || '#53645C',
            backgroundColor: getOrderStatus()[detail.status]?.bg || '#EBF0ED',
          }"
        >
          <view
            class="status-badge-large__dot"
            :style="{ backgroundColor: getOrderStatus()[detail.status]?.dot || '#8A9992' }"
          />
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
          <view v-if="detail.groupSize > 1" class="info-row">
            <text class="info-row__label">{{ t('interpreter.booking.teamCount') }}</text>
            <text class="info-row__value">{{ detail.groupSize }} {{ t('common.person') }}</text>
          </view>
          <view class="info-row info-row--highlight">
            <text class="info-row__label">{{ t('interpreter.booking.totalCost') }}</text>
            <text class="info-row__value price price--large">¥{{ resolveOrderTotal(detail).toFixed(2) }}</text>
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
              :class="detail.cancelledBy === 'interpreter' ? 'cancel-badge--interpreter' : 'cancel-badge--user'"
            >
              <text class="cancel-badge__text">
                {{ detail.cancelledBy === 'system' ? t('orders.cancelledBySystem') : detail.cancelledBy === 'interpreter' ? t('orders.cancelledByInterpreter') : t('orders.cancelledByUser') }}
              </text>
            </view>
          </view>
          <!-- 取消理由 -->
          <view v-if="detail.cancelReason" class="cancel-reason">
            <text class="cancel-reason__label">
              {{ detail.cancelledBy === 'interpreter' ? t('orders.rejectReasonLabel') : t('orders.cancelReasonLabel') }}：
            </text>
            <text class="cancel-reason__text">{{ detail.cancelReason === 'pending_timeout' ? t('orders.cancelledBySystem') : detail.cancelReason }}</text>
          </view>
        </view>
      </view>

      <view v-if="detail.status === 7" class="card-section">
        <text class="section-title">{{ t('orders.cancelRequestInfo') }}</text>
        <view class="cancel-info-card">
          <text>{{ detail.cancelRequestBy === 'user' ? t('orders.cancelRequestByUser') : t('orders.cancelRequestByInterpreter') }}</text>
          <text v-if="detail.cancelRequestReason">{{ t('orders.cancelRequestReason') }}：{{ detail.cancelRequestReason }}</text>
          <text v-if="detail.cancelRequestTime">{{ t('orders.cancelRequestTime') }}：{{ formatDateTime(detail.cancelRequestTime) }}</text>
          <text>{{ t('orders.requestCancelHint') }}</text>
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

        <view v-if="canTouristComplete" class="action-row">
          <button class="action-btn action-btn--accept" @tap="completeDialog.visible = true">{{ t('orders.confirmCompleteBtn') }}</button>
        </view>
        <view v-if="['DIRECT_CANCEL', 'REQUEST_CANCEL'].includes(cancelAction)" class="action-row">
          <button class="action-btn action-btn--cancel" @tap="openCancelDialog">
            {{ t(cancelAction === 'REQUEST_CANCEL' ? 'orders.requestCancelBtn' : 'orders.cancelBtn') }}
          </button>
        </view>
        <view v-if="cancelAction === 'WITHDRAW_CANCEL'" class="action-row">
          <button class="action-btn action-btn--cancel" @tap="handleWithdrawCancel">{{ t('orders.withdrawCancel') }}</button>
        </view>
        <view v-if="cancelAction === 'RESPOND_CANCEL'" class="action-row action-row--split">
          <button class="action-btn action-btn--accept" @tap="openCancelResponseDialog(true)">{{ t('orders.approveCancel') }}</button>
          <button class="action-btn action-btn--cancel" @tap="openCancelResponseDialog(false)">{{ t('orders.rejectCancel') }}</button>
        </view>
        <view v-if="isTourist && (canCreateReview || (detail.status === 3 && Number(detail.isCommented) === 1 && detail.reviewEditable))" class="action-row">
          <button class="action-btn action-btn--review" :disabled="reviewDialog.loading" @tap="openReviewDialog">
            {{ t(Number(detail.isCommented) === 1 ? 'orders.editReview' : 'orders.reviewBtn') }}
          </button>
        </view>

        <view v-if="awaitingPaymentForReview" class="action-row">
          <text class="review-payment-hint">{{ t('orders.reviewNeedPayment') }}</text>
        </view>

        <!-- 译员侧：确认已收到线下转账 -->
        <view v-if="canConfirmPayment" class="action-row">
          <button class="action-btn action-btn--payment" @tap="openPaymentDialog">
            {{ t('orders.confirmPayment') }}
          </button>
        </view>
        <view v-if="canConfirmPayment" class="payment-reminder">
          <text class="payment-reminder__text">{{ t('orders.confirmPaymentReminder') }}</text>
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
            class="cancel-dialog__btn cancel-dialog__btn--primary"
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
            class="cancel-dialog__btn cancel-dialog__btn--danger"
            :class="{ 'cancel-dialog__btn--disabled': rejectDialog.submitting }"
            @tap="handleRejectOrder"
          >
            <text>{{ rejectDialog.submitting ? t('common.submitting') : t('orders.rejectBtn') }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 同意/拒绝取消申请：沿用当前订单页的主题确认弹窗 -->
    <view v-if="cancelResponseDialog.visible" class="cancel-overlay" @tap.self="closeCancelResponseDialog">
      <view class="cancel-dialog">
        <text class="cancel-dialog__title">{{ t(cancelResponseDialog.approve ? 'orders.approveCancel' : 'orders.rejectCancel') }}</text>
        <text class="cancel-dialog__hint">{{ t(cancelResponseDialog.approve ? 'orders.approveCancelHint' : 'orders.rejectCancelHint') }}</text>
        <view class="cancel-dialog__actions">
          <view class="cancel-dialog__btn cancel-dialog__btn--cancel"
            :class="{ 'cancel-dialog__btn--disabled': cancelResponseDialog.submitting }"
            @tap="closeCancelResponseDialog"><text>{{ t('common.cancel') }}</text></view>
          <view class="cancel-dialog__btn"
            :class="[cancelResponseDialog.approve ? 'cancel-dialog__btn--danger' : 'cancel-dialog__btn--primary',
              { 'cancel-dialog__btn--disabled': cancelResponseDialog.submitting }]"
            @tap="handleRespondCancel">
            <text>{{ cancelResponseDialog.submitting ? t('common.submitting') : t(cancelResponseDialog.approve ? 'orders.approveCancel' : 'orders.rejectCancel') }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 完成服务确认弹窗 -->
    <view v-if="completeDialog.visible" class="cancel-overlay" @tap.self="completeDialog.visible = false">
      <view class="cancel-dialog">
        <text class="cancel-dialog__title">{{ t(isOrderInterpreter ? 'orders.completeBtn' : 'orders.confirmCompleteBtn') }}</text>
        <text class="cancel-dialog__hint">{{ t(isOrderInterpreter ? 'orders.completeConfirmContent' : 'orders.confirmCompleteHint') }}</text>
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
        <text class="cancel-dialog__title">{{ t(cancelAction === 'REQUEST_CANCEL' ? 'orders.requestCancelBtn' : 'orders.cancelConfirmTitle') }}</text>
        <text class="cancel-dialog__hint">{{ t(cancelAction === 'REQUEST_CANCEL' ? 'orders.requestCancelHint' : 'orders.cancelReasonHint') }}</text>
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
            class="cancel-dialog__btn cancel-dialog__btn--danger"
            :class="{ 'cancel-dialog__btn--disabled': cancelDialog.submitting }"
            @tap="handleCancelOrder"
          >
            <text>{{ cancelDialog.submitting ? t('common.submitting') : t('common.confirm') }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 撤回取消申请确认弹窗 -->
    <view v-if="withdrawDialog.visible" class="cancel-overlay" @tap.self="closeWithdrawDialog">
      <view class="cancel-dialog">
        <text class="cancel-dialog__title">{{ t('orders.withdrawCancel') }}</text>
        <text class="cancel-dialog__hint">{{ t('orders.withdrawCancelHint') }}</text>
        <view class="cancel-dialog__actions">
          <view class="cancel-dialog__btn cancel-dialog__btn--cancel" @tap="closeWithdrawDialog">
            <text>{{ t('common.cancel') }}</text>
          </view>
          <view
            class="cancel-dialog__btn cancel-dialog__btn--primary"
            :class="{ 'cancel-dialog__btn--disabled': withdrawDialog.submitting }"
            @tap="handleConfirmWithdraw"
          >
            <text>{{ withdrawDialog.submitting ? t('common.submitting') : t('common.confirm') }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 未登录提示弹窗 -->
    <view v-if="loginDialog.visible" class="cancel-overlay" @tap.self="dismissLoginDialog">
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

    <!-- 评价弹窗 -->
    <view v-if="reviewDialog.visible" class="review-overlay" @tap="closeReviewDialog">
      <view class="review-dialog" @tap.stop>
        <text class="review-dialog__title">{{ t(Number(detail?.isCommented) === 1 ? 'orders.editReview' : 'orders.reviewTitle') }}</text>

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
        <view class="review-image-grid">
          <view v-for="(url, index) in reviewDialog.images" :key="url" class="review-image">
            <SafeImage class="review-image__photo" :src="url" mode="aspectFill" :previewable="true" />
            <text class="review-image__remove" @tap.stop="removeReviewImage(index)">×</text>
          </view>
          <button v-if="reviewDialog.images.length < 3" class="review-image-add" :disabled="reviewDialog.uploading" @tap="chooseReviewImages">
            <text class="review-image-add__icon">+</text>
            <text class="review-image-add__text">{{ reviewDialog.uploading ? t('common.uploading') : t('orders.addReviewImage') }}</text>
          </button>
        </view>
        <text class="review-image-hint">{{ t('orders.reviewImageHint') }}</text>

        <!-- 按钮 -->
        <view class="review-actions">
          <button class="review-btn review-btn--cancel" @tap="closeReviewDialog">
            {{ t('common.cancel') }}
          </button>
          <button
            class="review-btn review-btn--submit"
            :class="{ 'review-btn--disabled': reviewDialog.submitting || reviewDialog.uploading }"
            :disabled="reviewDialog.submitting || reviewDialog.uploading"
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

/* ── 详情内容 ── */
.detail-content {
  padding-bottom: $space-3;
}

/* ── 状态卡片 ── */
.status-card {
  background-color: $outdoor-card;
  border-radius: $radius-card;
  padding: $space-4;
  margin-bottom: $space-3;
  display: flex;
  flex-direction: column;
  align-items: center;
  box-shadow: $shadow-card;
}

.status-badge-large {
  display: flex;
  align-items: center;
  gap: $space-2;
  padding: $space-2 $space-6;
  border-radius: $radius-pill;
  margin-bottom: $space-2;

  &__dot {
    width: 16rpx;
    height: 16rpx;
    border-radius: 50%;
    flex-shrink: 0;
  }

  &__text {
    font-size: 28rpx;
    font-weight: 700;
    line-height: 1.5;
  }
}

.order-no {
  font-size: 24rpx;
  color: $outdoor-muted;
  line-height: 1.5;
}

/* ── 卡片区块 ── */
.card-section {
  margin-bottom: $space-3;
}

.section-title {
  display: block;
  font-size: 26rpx;
  color: $outdoor-text;
  margin-bottom: $space-2;
  font-weight: 500;
  line-height: 1.5;
}

/* ── 译员卡片 ── */
.interpreter-card {
  display: flex;
  align-items: center;
  padding: $space-3;
  background-color: $outdoor-card;
  border-radius: $radius-card;
  box-shadow: $shadow-card;
}

.interpreter-avatar {
  width: 96rpx;
  height: 96rpx;
  border-radius: 50%;
  margin-right: $space-3;
}

.interpreter-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: $space-1;
}

.interpreter-name {
  font-size: 32rpx;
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

/* ── 信息卡片 ── */
.info-card {
  background-color: $outdoor-card;
  border-radius: $radius-card;
  padding: 0 $space-4;
  box-shadow: $shadow-card;
}

.info-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  min-height: 88rpx;
  padding: $space-2 0;
  box-sizing: border-box;
  border-bottom: 2rpx solid $color-divider;

  &--last {
    border-bottom: none;
  }

  &--highlight {
    background-color: $color-primary-light;
    margin: 0 (-$space-4);
    padding: $space-2 $space-4;
    border-bottom: none;
    border-radius: 0 0 $radius-card $radius-card;
  }

  &__label {
    font-size: 28rpx;
    color: $outdoor-text;
    line-height: 1.5;
  }

  &__value {
    font-size: 28rpx;
    font-weight: 500;
    color: $outdoor-ink;
    line-height: 1.5;
    text-align: right;

    &.price {
      color: $outdoor-primary;
      font-weight: 700;
    }

    &.price--large {
      font-size: 36rpx;
    }
  }
}

/* ── 备注卡片 ── */
.remark-card {
  background-color: $outdoor-card;
  border-radius: $radius-card;
  padding: $space-3 $space-4;
  box-shadow: $shadow-card;
}

.remark-text {
  font-size: 28rpx;
  color: $outdoor-text;
  line-height: 1.5;
}

.remark-phone {
  display: block;
  font-size: 28rpx;
  color: $outdoor-primary;
  font-weight: 500;
  line-height: 1.5;
  margin-bottom: $space-1;
}

/* ── 取消信息卡片 ── */
.cancel-info-card {
  background-color: $outdoor-card;
  border-radius: $radius-card;
  padding: $space-3 $space-4;
  box-shadow: $shadow-card;
  display: flex;
  flex-direction: column;
  gap: $space-2;
  overflow-wrap: anywhere;
}

.cancel-header {
  display: flex;
  align-items: center;
  margin-bottom: $space-2;
}

.cancel-badge {
  padding: $space-1 $space-3;
  border-radius: $radius-pill;

  &--interpreter {
    background-color: #fbe7e5;

    .cancel-badge__text {
      color: #b83e37;
    }
  }

  &--user {
    background-color: #fff1cc;

    .cancel-badge__text {
      color: #9a5b00;
    }
  }

  &__text {
    font-size: 24rpx;
    font-weight: 500;
    line-height: 1.5;
  }
}

.cancel-reason {
  padding: $space-3;
  background-color: $outdoor-bg;
  border-radius: $radius-control;

  &__label {
    font-size: 26rpx;
    color: $outdoor-text;
    line-height: 1.5;
    margin-bottom: $space-1;
    display: block;
  }

  &__text {
    font-size: 28rpx;
    color: $outdoor-ink;
    line-height: 1.5;
  }
}

/* ── 操作按钮 ── */
.action-section {
  margin-top: $space-4;
  display: flex;
  flex-direction: column;
  gap: $space-2;
}

.action-row {
  &--split {
    display: flex;
    gap: $space-2;

    .action-btn {
      flex: 1;
    }
  }
}

.action-btn {
  width: 100%;
  height: 88rpx;
  border-radius: $radius-control;
  border: none;
  font-size: 28rpx;
  font-weight: 500;
  line-height: 88rpx;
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

  &--reject {
    background-color: #fbefee;
    color: #c75450;
  }

  &--accept,
  &--review,
  &--payment {
    background-color: $outdoor-primary;
    color: #ffffff;
  }
}

/* ── 译员联系方式卡片 ── */
.contact-card {
  background-color: $outdoor-card;
  border-radius: $radius-card;
  padding: $space-3 $space-4;
  box-shadow: $shadow-card;

  &__hint {
    display: block;
    font-size: 24rpx;
    color: $outdoor-muted;
    line-height: 1.5;
    margin-bottom: $space-2;
  }
}

.contact-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  min-height: 80rpx;
  border-bottom: 2rpx solid $color-divider;

  &--last {
    border-bottom: none;
  }

  &__label {
    font-size: 28rpx;
    color: $outdoor-text;
    line-height: 1.5;
  }

  &__value {
    font-size: 28rpx;
    font-weight: 500;
    color: $outdoor-ink;
    line-height: 1.5;

    &--action {
      color: $outdoor-primary;
      font-weight: 500;
    }
  }
}

/* ── 确认收款 ── */
.review-payment-hint {
  display: block;
  width: 100%;
  text-align: center;
  font-size: 24rpx;
  line-height: 1.5;
  color: $outdoor-muted;
  padding: $space-2 0;
}

.payment-reminder {
  margin-top: $space-2;
  text-align: center;

  &__text {
    font-size: 24rpx;
    line-height: 1.5;
    color: $outdoor-muted;
  }
}

.payment-badge {
  margin-top: $space-3;
  text-align: center;

  &__text {
    font-size: 26rpx;
    color: $outdoor-primary;
    font-weight: 500;
    line-height: 1.5;
  }
}

.payment-amount {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: $space-3;
  background-color: $outdoor-bg;
  border-radius: $radius-control;
  margin-bottom: $space-2;

  &__label {
    font-size: 28rpx;
    color: $outdoor-text;
    line-height: 1.5;
  }

  &__value {
    font-size: 36rpx;
    color: $outdoor-primary;
    font-weight: 700;
    line-height: 1.5;
  }
}

/* ── 弹窗通用遮罩 ── */
.cancel-overlay,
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

/* ── 确认弹窗 ── */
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
    font-size: 32rpx;
    font-weight: 700;
    color: $outdoor-ink;
    text-align: center;
    line-height: 1.5;
    margin-bottom: $space-2;
  }

  &__hint {
    display: block;
    font-size: 26rpx;
    color: $outdoor-text;
    text-align: center;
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
    border: none;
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

    &--primary {
      background-color: $outdoor-primary;
      color: #ffffff;
    }

    &--danger {
      background-color: #c75450;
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
.review-image-grid { display: flex; flex-wrap: wrap; gap: $space-2; margin: $space-2 0; }
.review-image { position: relative; width: 112rpx; height: 112rpx; }
.review-image__photo { width: 100%; height: 100%; border-radius: $radius-control; }
.review-image__remove { position: absolute; top: -12rpx; right: -12rpx; width: 36rpx; height: 36rpx; line-height: 36rpx; text-align: center; border-radius: 50%; background: #c75450; color: #fff; }
.review-image-add { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6rpx; width: 112rpx; height: 112rpx; margin: 0; padding: 0; background: $outdoor-bg; border: 2rpx dashed $color-divider; border-radius: $radius-control; &::after { border: none; } &__icon { font-size: 44rpx; font-weight: 300; color: $outdoor-primary; line-height: 1; } &__text { font-size: 20rpx; color: $outdoor-muted; line-height: 1.2; } }
.review-image-hint { display: block; color: $outdoor-muted; font-size: 22rpx; margin-bottom: $space-2; }
</style>
