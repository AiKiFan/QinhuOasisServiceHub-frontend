<!--
  用户登录页
  @author AiKiFan
-->
<script setup>
import { ref, onMounted } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { login } from '@/api/auth'
import { saveToken, saveUser, buildLoginUrl, normalizeLoginRedirect } from '@/utils/auth'
import { t, toggleLanguage } from '@/utils/i18n'
import PasswordInput from '@/components/PasswordInput/index.vue'

/** 登录成功后的回跳地址 */
const redirectTarget = ref('')

/** 语言切换并刷新页面（保留回跳地址） */
function switchLang() {
  toggleLanguage()
  uni.redirectTo({ url: buildLoginUrl(redirectTarget.value) })
}

onLoad((options) => {
  redirectTarget.value = normalizeLoginRedirect(options?.redirect)
})

/** 表单字段 */
const username = ref('')
const password = ref('')
/** 提交中状态（防重复点击） */
const submitting = ref(false)

/** 表单校验常量 */
const USERNAME_MIN_LEN = 3
const PASSWORD_MIN_LEN = 6

/**
 * 提交登录
 */
async function handleLogin() {
  if (username.value.trim().length < USERNAME_MIN_LEN) {
    uni.showToast({ title: t('auth.usernameTooShort', { n: USERNAME_MIN_LEN }), icon: 'none' })
    return
  }
  if (password.value.length < PASSWORD_MIN_LEN) {
    uni.showToast({ title: t('auth.passwordTooShort', { n: PASSWORD_MIN_LEN }), icon: 'none' })
    return
  }
  submitting.value = true
  try {
    const res = await login(username.value.trim(), password.value)
    saveToken(res.token)
    saveUser({
      id: res.id,
      userId: res.userId ?? res.id,
      username: res.username,
      nickname: res.nickname,
      role: res.role,
      avatar: res.avatar,
      profileId: res.profileId, // 译员档案ID（仅译员身份有值）
    })
    uni.showToast({ title: t('auth.loginSuccess'), icon: 'success' })
    setTimeout(() => uni.reLaunch({ url: redirectTarget.value || '/pages/profile/index' }), 800)
  } catch (err) {
    // 错误已在 request.js 中统一提示，无需重复处理
  } finally {
    submitting.value = false
  }
}

/** 跳转注册页 */
function goRegister() {
  uni.navigateTo({ url: '/pages/register/index' })
}

/** 跳转忘记密码页 */
function goForgot() {
  uni.navigateTo({ url: '/pages/forgot-password/index' })
}

onMounted(() => {
  uni.setNavigationBarTitle({ title: t('page.login.title') })
})
</script>

<template>
  <view class="login-page">
    <!-- 品牌区 -->
    <view class="login-brand">
      <image
        class="login-brand__logo"
        src="/static/icons/brand/qinhu-mark.svg"
        mode="aspectFit"
        :aria-label="t('page.login.title')"
      />
      <text class="login-brand__title">{{ t('home.appNameShort') }}</text>
      <text class="login-brand__sub">{{ t('auth.loginSubtitle') }}</text>
    </view>

    <!-- 表单卡片 -->
    <view class="login-card">
      <view class="login-field">
        <text class="login-field__label">{{ t('auth.username') }}</text>
        <input
          v-model="username"
          class="login-field__input"
          :placeholder="t('auth.usernamePlaceholder')"
          placeholder-style="color:#B0A090"
          maxlength="32"
        />
      </view>

      <view class="login-field">
        <text class="login-field__label">{{ t('auth.password') }}</text>
        <PasswordInput
          v-model="password"
          :placeholder="t('auth.passwordPlaceholder')"
          :maxlength="64"
        />
      </view>

      <button
        class="login-btn"
        :disabled="submitting"
        @tap="handleLogin"
      >
        {{ submitting ? t('auth.loggingIn') : t('auth.loginBtn') }}
      </button>

      <view class="lang-switch-btn" @tap="switchLang">
        <text class="lang-switch-btn__text">🌐 {{ t('profile.switchLang') }}</text>
      </view>

      <view class="login-footer">
        <text class="login-footer__text">{{ t('auth.noAccount') }}</text>
        <text class="login-footer__link" @tap="goRegister">{{ t('auth.registerBtn') }}</text>
      </view>

      <view class="login-footer login-footer--forgot">
        <text class="login-footer__link" @tap="goForgot">{{ t('auth.forgotPassword') }}</text>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
@import '@/uni.scss';

.login-page {
  min-height: 100vh;
  background-color: $color-bg-page;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0 48rpx;
}

/* ── 品牌区 ── */
.login-brand {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 120rpx;
  margin-bottom: 64rpx;

  &__logo {
    width: 112rpx;
    height: 112rpx;
    margin-bottom: 24rpx;
  }

  &__title {
    font-size: 48rpx;
    font-weight: 700;
    color: $color-text-primary;
    letter-spacing: 4rpx;
  }

  &__sub {
    margin-top: 12rpx;
    font-size: 24rpx;
    color: $color-text-hint;
  }
}

/* ── 表单卡片 ── */
.login-card {
  width: 100%;
  background-color: $color-bg-card;
  border-radius: 24rpx;
  padding: 48rpx 40rpx;
  box-shadow: 0 4rpx 24rpx rgba(232, 149, 109, 0.12);
}

/* ── 字段 ── */
.login-field {
  margin-bottom: 32rpx;

  &__label {
    display: block;
    font-size: 24rpx;
    color: $color-text-secondary;
    margin-bottom: 12rpx;
  }

  &__input {
    width: 100%;
    height: 88rpx;
    background-color: $color-bg-page;
    border-radius: 12rpx;
    padding: 0 24rpx;
    font-size: 28rpx;
    color: $color-text-primary;
    border: 2rpx solid $color-divider;
    box-sizing: border-box;
  }
}

/* ── 登录按钮 ── */
.login-btn {
  width: 100%;
  height: 88rpx;
  background: linear-gradient(135deg, $color-primary 0%, #D4784E 100%);
  color: #ffffff;
  font-size: 32rpx;
  font-weight: 600;
  border-radius: 44rpx;
  border: none;
  margin-top: 16rpx;
  letter-spacing: 4rpx;

  &[disabled] {
    opacity: 0.6;
  }
}

.lang-switch-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 88rpx;
  background: linear-gradient(135deg, $color-primary 0%, #D4784E 100%);
  color: #ffffff;
  font-size: 30rpx;
  font-weight: 600;
  border-radius: 44rpx;
  border: none;
  margin-top: 24rpx;

  &__text {
    letter-spacing: 2rpx;
  }
}

/* ── 底部注册链接 ── */
.login-footer {
  display: flex;
  justify-content: center;
  align-items: center;
  margin-top: 32rpx;

  &__text {
    font-size: 26rpx;
    color: $color-text-hint;
  }

  &__link {
    font-size: 26rpx;
    color: $color-primary;
    font-weight: 600;
  }
}
</style>
