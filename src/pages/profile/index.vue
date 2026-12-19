<!--
  个人中心页
  @author AiKiFan
-->
<script setup>
import { ref, onMounted } from 'vue'
import TabBar from '@/components/TabBar/index.vue'
import AppNavBar from '@/components/AppNavBar/index.vue'
import AppButton from '@/components/AppButton/index.vue'
import { isLoggedIn, getUser, getUserId, saveUser, logout, isAdmin as checkIsAdmin } from '@/utils/auth'
import { getMyProfile } from '@/api/user'
import { getMyProfile as getInterpreterProfile } from '@/api/interpreter'
import { onShow } from '@dcloudio/uni-app'
import { getLanguage, toggleLanguage as toggleLang, t } from '@/utils/i18n'
import SafeImage from '@/components/SafeImage/index.vue'

const currentLang = ref(getLanguage())
const loggedIn = ref(false)
const userInfo = ref(null)
const isAdmin = ref(false)
const showLogoutConfirm = ref(false)

const ROLE_COLORS = {
  0: '#2F6B55',
  1: '#6F93A8',
  2: '#20332B',
}

function getRoleLabels() {
  return {
    0: t('profile.role.guest'),
    1: t('profile.role.interpreter'),
    2: t('profile.role.admin'),
  }
}

/**
 * ???????????
 */
function refreshLanguage() {
  currentLang.value = getLanguage()
  uni.setNavigationBarTitle({ title: t('page.profile.title') })
}

/**
 * ???????????
 */
async function init() {
  refreshLanguage()
  loggedIn.value = isLoggedIn()
  if (!loggedIn.value) return
  userInfo.value = getUser()
  // 兼容数字 role（后端返回 2）与字符串 role（'admin'）
  isAdmin.value = checkIsAdmin()
  try {
    const fresh = await getMyProfile()
    userInfo.value = fresh
    isAdmin.value = fresh.role === 2 || fresh.role === 'admin'
    saveUser({ ...fresh, userId: getUserId(fresh) })
  } catch {
    // 网络失败时降级使用缓存，不弹错误
  }
}

/** 跳转登录页 */
function goLogin() {
  uni.navigateTo({ url: '/pages/login/index' })
}

/** 跳转注册页 */
function goRegister() {
  uni.navigateTo({ url: '/pages/register/index' })
}

/** 语言切换并刷新 */
function switchLang() {
  toggleLang()
  uni.reLaunch({ url: '/pages/profile/index' })
}

/** 执行登出 */
function handleLogout() {
  showLogoutConfirm.value = true
}

/** 确认退出 */
function confirmLogout() {
  logout()
  loggedIn.value = false
  userInfo.value = null
  isAdmin.value = false
  showLogoutConfirm.value = false
}

/** 切换语言 */
function handleToggleLanguage() {
  const next = toggleLang()
  refreshLanguage()
  uni.showToast({
    title: next === 'en-US' ? t('profile.langEnglishEnabled') : t('profile.langChineseEnabled'),
    icon: 'success',
  })
}

/** 跳转译员申请页（Bug #12: 不同身份不同弹窗） */
async function goApplyInterpreter() {
  const user = getUser()
  if (!user) {
    uni.navigateTo({ url: '/pages/interpreter/apply' })
    return
  }
  // 管理员
  if (user.role === 2) {
    showIdentityDialog.value = 'admin'
    return
  }
  // 检查是否已有译员档案
  try {
    const profile = await getInterpreterProfile()
    if (profile) {
      if (profile.status === 1) {
        // 已通过
        showIdentityDialog.value = 'already'
        return
      } else {
        // 有申请（待审核/已拒绝），跳转到申请状态页
        uni.navigateTo({ url: '/pages/interpreter/my-application' })
        return
      }
    }
  } catch {
    // 忽略错误，直接跳转申请页
  }
  // 游客，正常进入申请页
  uni.navigateTo({ url: '/pages/interpreter/apply' })
}

/** 身份弹窗 */
const showIdentityDialog = ref('')

function closeIdentityDialog() {
  showIdentityDialog.value = ''
}

/** 跳转我的翻译订单 */
function goMyOrders() {
  uni.navigateTo({ url: '/pages/interpreter-orders/list' })
}

/** 跳转我的攻略 */
function goMyGuides() {
  uni.navigateTo({ url: '/pages/guide/my' })
}


/** 跳转投诉建议提交页 */
function goFeedback() {
  uni.navigateTo({ url: '/pages/feedback/submit' })
}

/** 跳转我的投诉建议 */
function goMyFeedback() {
  uni.navigateTo({ url: '/pages/feedback/my-feedback' })
}

/** 跳转接单管理（译员端） */
function goReceivedOrders() {
  uni.navigateTo({ url: '/pages/interpreter-orders/received' })
}

/** 译员点击头像，跳转自己的详情页 */
function handleAvatarTap() {
  if (userInfo.value && (userInfo.value.role === 1 || userInfo.value.role === 'interpreter')) {
    if (userInfo.value.profileId) {
      uni.navigateTo({ url: `/pages/interpreter/detail?id=${userInfo.value.profileId}` })
    }
  }
}

/** 跳转管理端：用户管理 */
function goAdminUsers() {
  uni.navigateTo({ url: '/pages/admin/user-list' })
}

/** 跳转管理端：译员审核 */
function goAdminReview() {
  uni.navigateTo({ url: '/pages/admin/interpreter-review' })
}

/** 跳转管理端：攻略管理 */
function goAdminGuides() {
  uni.navigateTo({ url: '/pages/admin/guide-moderation' })
}


/** 跳转管理端：投诉建议 */
function goAdminFeedback() {
  uni.navigateTo({ url: '/pages/admin/feedback-list' })
}

/** 跳转管理端：餐厅管理 */
function goAdminRestaurant() {
  uni.navigateTo({ url: '/pages/admin/restaurant-list' })
}

/** 跳转管理端：景点管理 */
function goAdminScenic() {
  uni.navigateTo({ url: '/pages/admin/scenic-list' })
}

/** 跳转编辑资料页 */
function goEditProfile() {
  uni.navigateTo({ url: '/pages/profile/edit' })
}

/** 跳转账户安全页（改密 / 换绑手机号），所有角色通用 */
function goAccountSecurity() {
  uni.navigateTo({ url: '/pages/account-security/index' })
}

onMounted(() => {
  refreshLanguage()
  init()
})

onShow(() => {
  init()
})
</script>

<template>
  <view class="profile-page" :data-lang="currentLang">
    <AppNavBar :title="t('page.profile.title')" :show-back="false" />
    <!-- ── 未登录视图 ── -->
    <view v-if="!loggedIn" class="profile-guest">
      <image
        class="profile-guest__mark"
        src="/static/icons/brand/qinhu-mark.svg"
        mode="aspectFit"
        :aria-label="t('home.appNameShort')"
      />
      <text class="profile-guest__tip">{{ t('profile.guestTip') }}</text>
      <AppButton class="profile-guest__login-btn" block pill @tap="goLogin">{{ t('auth.login') }}</AppButton>
      <AppButton class="profile-guest__register-btn" variant="secondary" block pill @tap="goRegister">{{ t('auth.register') }}</AppButton>
      <AppButton class="profile-guest__lang-btn" variant="ghost" block pill @tap="switchLang">{{ t('profile.switchLang') }}</AppButton>
    </view>

    <!-- ── 已登录视图 ── -->
    <view v-else class="profile-user">
      <!-- 头部信息卡 -->
      <view class="profile-hero" @tap="handleAvatarTap">
        <view class="profile-hero__avatar-wrap">
          <SafeImage
            v-if="userInfo && userInfo.avatar"
            class="profile-hero__avatar"
            :src="userInfo.avatar"
            mode="aspectFill"
          />
          <view v-else class="profile-hero__avatar-placeholder">
            <text class="profile-hero__avatar-text">
              {{ userInfo ? (userInfo.nickname || userInfo.username || '?')[0].toUpperCase() : '?' }}
            </text>
          </view>
        </view>
        <view class="profile-hero__identity">
          <text class="profile-hero__name">
            {{ userInfo ? (userInfo.nickname || userInfo.username) : '' }}
          </text>
          <view
            v-if="userInfo"
            class="profile-hero__role"
            :style="{ backgroundColor: ROLE_COLORS[userInfo.role] ?? ROLE_COLORS[0] }"
          >
            <text class="profile-hero__role-text">
              {{ getRoleLabels()[userInfo.role] ?? t('profile.role.guest') }}
            </text>
          </view>
        </view>
      </view>

      <!-- 编辑资料按钮 -->
      <view class="edit-profile-btn-wrap">
        <view class="edit-profile-btn" @tap="goEditProfile">
          <view class="edit-profile-btn__icon">
            <image class="edit-profile-btn__icon-image" src="/static/icons/profile/edit.svg" mode="aspectFit" aria-hidden="true" />
          </view>
          <text class="edit-profile-btn__text">{{ t('profile.edit.title') }}</text>
        </view>
      </view>

      <!-- 信息列表 -->
      <view class="profile-info-card">
        <view class="profile-info-item">
          <text class="profile-info-item__label">{{ t('profile.username') }}</text>
          <text class="profile-info-item__value">{{ userInfo ? userInfo.username : '' }}</text>
        </view>
        <view class="profile-info-item">
          <text class="profile-info-item__label">{{ t('profile.userId') }}</text>
          <text class="profile-info-item__value">{{ userInfo ? userInfo.userId : '' }}</text>
        </view>
        <view class="profile-info-item">
          <text class="profile-info-item__label">{{ t('profile.phone') }}</text>
          <text class="profile-info-item__value">{{ userInfo ? (userInfo.phone || '-') : '' }}</text>
        </view>
        <view class="profile-info-item profile-info-item--last">
          <text class="profile-info-item__label">{{ t('profile.email') }}</text>
          <text class="profile-info-item__value">{{ userInfo ? (userInfo.email || '-') : '' }}</text>
        </view>
      </view>

      <!-- 功能菜单 -->
      <view class="profile-menu-card">
        <text class="menu-section-title">{{ t('profile.moreFeatures') }}</text>

        <!-- 我的订单 -->
        <view class="menu-item" @tap="goMyOrders">
          <view class="menu-item__icon">
            <image class="menu-item__icon-image" src="/static/icons/profile/orders.svg" mode="aspectFit" aria-hidden="true" />
          </view>
          <text class="menu-item__text">{{ t('profile.myOrders') }}</text>
          <text class="menu-item__arrow">›</text>
        </view>

        <!-- 我的攻略 -->
        <view class="menu-item" @tap="goMyGuides">
          <view class="menu-item__icon">
            <image class="menu-item__icon-image" src="/static/icons/profile/guide.svg" mode="aspectFit" aria-hidden="true" />
          </view>
          <text class="menu-item__text">{{ t('profile.myGuides') }}</text>
          <text class="menu-item__arrow">›</text>
        </view>

        <!-- 接单管理（仅译员可见） -->
        <view v-if="userInfo && userInfo.role === 1" class="menu-item" @tap="goReceivedOrders">
          <view class="menu-item__icon">
            <image class="menu-item__icon-image" src="/static/icons/profile/received-orders.svg" mode="aspectFit" aria-hidden="true" />
          </view>
          <text class="menu-item__text">{{ t('page.ordersReceived.title') }}</text>
          <text class="menu-item__arrow">›</text>
        </view>

        <!-- 申请成为译员 -->
        <view class="menu-item" @tap="goApplyInterpreter">
          <view class="menu-item__icon">
            <image class="menu-item__icon-image" src="/static/icons/profile/interpreter.svg" mode="aspectFit" aria-hidden="true" />
          </view>
          <text class="menu-item__text">{{ t('profile.applyInterpreter') }}</text>
          <text class="menu-item__arrow">›</text>
        </view>

        <!-- 投诉建议 -->
        <view class="menu-item" @tap="goFeedback">
          <view class="menu-item__icon">
            <image class="menu-item__icon-image" src="/static/icons/profile/feedback-add.svg" mode="aspectFit" aria-hidden="true" />
          </view>
          <text class="menu-item__text">{{ t('feedback.submit.title') }}</text>
          <text class="menu-item__arrow">›</text>
        </view>

        <!-- 我的投诉建议 -->
        <view class="menu-item" @tap="goMyFeedback">
          <view class="menu-item__icon">
            <image class="menu-item__icon-image" src="/static/icons/profile/feedback-list.svg" mode="aspectFit" aria-hidden="true" />
          </view>
          <text class="menu-item__text">{{ t('feedback.view.title') }}</text>
          <text class="menu-item__arrow">›</text>
        </view>

        <!-- 账户安全（所有角色可见：改密 / 换绑手机号） -->
        <view class="menu-item" @tap="goAccountSecurity">
          <view class="menu-item__icon">
            <image class="menu-item__icon-image" src="/static/icons/profile/security.svg" mode="aspectFit" aria-hidden="true" />
          </view>
          <text class="menu-item__text">{{ t('profile.accountSecurity') }}</text>
          <text class="menu-item__arrow">›</text>
        </view>

        <!-- 语言切换（关键功能：英语全界面切换） -->
        <view class="menu-item menu-item--last" @tap="handleToggleLanguage">
          <view class="menu-item__icon">
            <image class="menu-item__icon-image" src="/static/icons/profile/language.svg" mode="aspectFit" aria-hidden="true" />
          </view>
          <text class="menu-item__text">
            {{ currentLang === 'zh-CN' ? t('profile.switchLang') : t('profile.switchLangBack') }}
          </text>
          <view class="language-badge">
            <text class="language-badge__text">{{ currentLang === 'zh-CN' ? 'EN' : 'CN' }}</text>
          </view>
        </view>
      </view>

      <!-- 管理端入口（仅管理员可见） -->
      <view v-if="isAdmin" class="profile-menu-card">
        <text class="menu-section-title">{{ t('profile.adminPanel') }}</text>

        <view class="menu-item" @tap="goAdminUsers">
          <view class="menu-item__icon">
            <image class="menu-item__icon-image" src="/static/icons/profile/users.svg" mode="aspectFit" aria-hidden="true" />
          </view>
          <text class="menu-item__text">{{ t('profile.adminUsers') }}</text>
          <text class="menu-item__arrow">›</text>
        </view>

        <view class="menu-item" @tap="goAdminReview">
          <view class="menu-item__icon">
            <image class="menu-item__icon-image" src="/static/icons/profile/review.svg" mode="aspectFit" aria-hidden="true" />
          </view>
          <text class="menu-item__text">{{ t('profile.adminReview') }}</text>
          <text class="menu-item__arrow">›</text>
        </view>

        <view class="menu-item" @tap="goAdminGuides">
          <view class="menu-item__icon">
            <image class="menu-item__icon-image" src="/static/icons/profile/guide.svg" mode="aspectFit" aria-hidden="true" />
          </view>
          <text class="menu-item__text">{{ t('profile.adminGuides') }}</text>
          <text class="menu-item__arrow">›</text>
        </view>

        <view class="menu-item" @tap="goAdminRestaurant">
          <view class="menu-item__icon">
            <image class="menu-item__icon-image" src="/static/icons/profile/restaurant.svg" mode="aspectFit" aria-hidden="true" />
          </view>
          <text class="menu-item__text">{{ t('profile.adminRestaurant') }}</text>
          <text class="menu-item__arrow">›</text>
        </view>

        <view class="menu-item" @tap="goAdminScenic">
          <view class="menu-item__icon">
            <image class="menu-item__icon-image" src="/static/icons/profile/scenic.svg" mode="aspectFit" aria-hidden="true" />
          </view>
          <text class="menu-item__text">{{ t('profile.adminScenic') }}</text>
          <text class="menu-item__arrow">›</text>
        </view>

        <view class="menu-item menu-item--last" @tap="goAdminFeedback">
          <view class="menu-item__icon">
            <image class="menu-item__icon-image" src="/static/icons/profile/feedback-list.svg" mode="aspectFit" aria-hidden="true" />
          </view>
          <text class="menu-item__text">{{ t('profile.adminFeedback') }}</text>
          <text class="menu-item__arrow">›</text>
        </view>
      </view>

      <!-- 登出按钮 -->
      <button class="profile-logout-btn" @tap="handleLogout">{{ t('profile.logout') }}</button>
    </view>

    <!-- 自定义退出确认弹窗 -->
    <view v-if="showLogoutConfirm" class="confirm-mask" @tap.self="showLogoutConfirm = false">
      <view class="confirm-dialog">
        <text class="confirm-dialog__title">{{ t('profile.logoutConfirmTitle') }}</text>
        <text class="confirm-dialog__content">{{ t('profile.logoutConfirmContent') }}</text>
        <view class="confirm-dialog__actions">
          <view class="confirm-dialog__btn confirm-dialog__btn--cancel" @tap="showLogoutConfirm = false">
            <text>{{ t('common.cancel') }}</text>
          </view>
          <view class="confirm-dialog__btn confirm-dialog__btn--confirm" @tap="confirmLogout">
            <text>{{ t('profile.logout') }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 身份弹窗（申请译员时） -->
    <view v-if="showIdentityDialog" class="confirm-mask" @tap.self="closeIdentityDialog">
      <view class="confirm-dialog">
        <text class="confirm-dialog__title">{{ t('profile.applyInterpreter') }}</text>
        <text class="confirm-dialog__content">
          {{ showIdentityDialog === 'admin' ? t('interpreter.identity.adminMessage') : t('interpreter.identity.alreadyMessage') }}
        </text>
        <view class="confirm-dialog__actions">
          <view class="confirm-dialog__btn confirm-dialog__btn--confirm" @tap="closeIdentityDialog" style="flex:1">
            <text>{{ t('common.confirm') }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 底部 TabBar -->
    <TabBar active="profile" :lang="currentLang" />
  </view>
</template>

<style lang="scss" scoped src="./outdoor.scss" />
