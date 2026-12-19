<!--
  用户注册页
  @author AiKiFan
-->
<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { register } from '@/api/auth'
import { t, toggleLanguage } from '@/utils/i18n'
import {
  validatePassword,
  validateConfirmPassword,
  createDebouncer,
  PASSWORD_MIN_LEN,
  PASSWORD_MAX_LEN,
} from '@/utils/password'

/** 语言切换并刷新页面 */
function switchLang() {
  toggleLanguage()
  uni.redirectTo({ url: '/pages/register/index' })
}

/** 表单字段 */
const username = ref('')
const nickname = ref('')
const password = ref('')
const confirmPwd = ref('')
const phone = ref('')
const email = ref('')
/** 提交中状态 */
const submitting = ref(false)
/** 错误弹窗状态 */
const showErrorHint = ref(false)
const errorMessage = ref('')

/** 密码明文切换与失焦校验状态 */
const showPassword = ref(false)
const showConfirmPassword = ref(false)
const passwordError = ref('')
const confirmPwdError = ref('')

const passwordDebouncer = createDebouncer(300)
const confirmPwdDebouncer = createDebouncer(300)

const passwordErrorText = computed(() => {
  if (!passwordError.value) return ''
  const n = passwordError.value === 'auth.passwordTooLong' ? PASSWORD_MAX_LEN : PASSWORD_MIN_LEN
  return t(passwordError.value, { n })
})

/** 显示错误弹窗 */
function showErrorDialog(msg) {
  errorMessage.value = msg
  showErrorHint.value = true
}

/** 校验常量 */
const USERNAME_MIN_LEN = 4
const USERNAME_MAX_LEN = 20
/** 与后端 RegisterReq 保持一致：4~20 位字母、数字或下划线 */
const USERNAME_RE = /^[a-zA-Z0-9_]+$/
/** 手机号：中国大陆号段 */
const PHONE_RE = /^1[3-9]\d{9}$/
/** 邮箱：宽松但足够的格式校验，最终以后端为准 */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function validateUsernameField() {
  const value = username.value.trim()
  if (value.length < USERNAME_MIN_LEN || value.length > USERNAME_MAX_LEN || !USERNAME_RE.test(value)) {
    return t('auth.usernameInvalid')
  }
  return ''
}

function runPasswordValidation() {
  passwordDebouncer.cancel()
  const result = validatePassword(password.value)
  passwordError.value = result.errorKey || ''
  return result.valid
}

function runConfirmPwdValidation() {
  confirmPwdDebouncer.cancel()
  const result = validateConfirmPassword(password.value, confirmPwd.value)
  confirmPwdError.value = result.errorKey || ''
  return result.valid
}

function onUsernameBlur() {
  const message = validateUsernameField()
  if (message) uni.showToast({ title: message, icon: 'none' })
}

function onPasswordBlur() {
  runPasswordValidation()
}

function onPasswordInput() {
  passwordError.value = ''
  passwordDebouncer.run(runPasswordValidation)
  // 密码变化后，若确认密码已填写则同步重新比对
  if (confirmPwd.value) {
    confirmPwdDebouncer.run(runConfirmPwdValidation)
  }
}

function onConfirmPwdBlur() {
  runConfirmPwdValidation()
}

function onConfirmPwdInput() {
  confirmPwdError.value = ''
  confirmPwdDebouncer.run(runConfirmPwdValidation)
}

function togglePasswordVisibility(field) {
  if (field === 'password') {
    showPassword.value = !showPassword.value
  } else {
    showConfirmPassword.value = !showConfirmPassword.value
  }
}

/**
 * 跳转登录页（已有账号 / 注册成功后）
 */
function goLogin() {
  uni.redirectTo({ url: '/pages/login/index' })
}

/**
 * 提交注册
 */
async function handleRegister() {
  if (submitting.value) return

  const usernameMessage = validateUsernameField()
  if (usernameMessage) {
    showErrorDialog(usernameMessage)
    return
  }
  passwordError.value = ''
  if (!runPasswordValidation()) {
    showErrorDialog(passwordErrorText.value)
    return
  }
  confirmPwdError.value = ''
  if (!runConfirmPwdValidation()) {
    showErrorDialog(t(confirmPwdError.value))
    return
  }
  // 手机号与邮箱是找回密码的唯一凭据，注册时必须填写
  if (!PHONE_RE.test(phone.value.trim())) {
    showErrorDialog(t('auth.phoneInvalid'))
    return
  }
  if (!EMAIL_RE.test(email.value.trim())) {
    showErrorDialog(t('auth.emailInvalid'))
    return
  }

  submitting.value = true
  try {
    await register({
      username: username.value.trim(),
      password: password.value,
      nickname: nickname.value.trim() || undefined,
      phone: phone.value.trim(),
      email: email.value.trim(),
    }, { silent: true })
    uni.showToast({ title: t('auth.registerSuccess'), icon: 'success' })
    setTimeout(() => uni.navigateBack(), 800)
  } catch (e) {
    showErrorDialog(e.message || t('auth.registerFailed'))
    password.value = ''
    confirmPwd.value = ''
    passwordError.value = ''
    confirmPwdError.value = ''
    showPassword.value = false
    showConfirmPassword.value = false
  } finally {
    submitting.value = false
  }
}

onMounted(() => {
  uni.setNavigationBarTitle({ title: t('page.register.title') })
})

onUnmounted(() => {
  passwordDebouncer.cancel()
  confirmPwdDebouncer.cancel()
})
</script>

<template>
  <view class="register-page">
    <view class="register-brand">
      <image
        class="register-brand__logo"
        src="/static/icons/brand/qinhu-mountain-mark.svg"
        mode="aspectFit"
        :aria-label="t('page.register.title')"
      />
      <text class="register-brand__title">{{ t('auth.registerTitle') }}</text>
      <text class="register-brand__sub">{{ t('auth.registerSub') }}</text>
    </view>

    <view class="register-card">
      <view class="register-field">
        <text class="register-field__label">
          {{ t('auth.username') }} <text class="register-field__required">*</text>
        </text>
        <input
          v-model="username"
          class="register-field__input"
          :placeholder="t('auth.usernamePlaceholder')"
          placeholder-style="color:#B0A090"
          maxlength="20"
          @blur="onUsernameBlur"
        />
      </view>

      <view class="register-field">
        <text class="register-field__label">{{ t('auth.nickname') }} {{ t('common.optional') }}</text>
        <input
          v-model="nickname"
          class="register-field__input"
          :placeholder="t('auth.nicknameDefault')"
          placeholder-style="color:#B0A090"
          maxlength="20"
        />
      </view>

      <view class="register-field">
        <text class="register-field__label">
          {{ t('auth.password') }} <text class="register-field__required">*</text>
        </text>
        <view
          class="register-field__control"
          :class="{ 'register-field__control--error': passwordError }"
        >
          <input
            v-model="password"
            class="register-field__input register-field__input--with-eye"
            :placeholder="t('auth.registerPasswordPlaceholder')"
            placeholder-style="color:#B0A090"
            :password="!showPassword"
            :maxlength="50"
            @blur="onPasswordBlur"
            @input="onPasswordInput"
          />
          <view
            class="register-field__eye"
            :aria-label="t(showPassword ? 'auth.hidePassword' : 'auth.showPassword')"
            @tap="togglePasswordVisibility('password')"
          >
            <image
              class="register-field__eye-icon"
              :src="showPassword ? '/static/icons/auth/eye.svg' : '/static/icons/auth/eye-off.svg'"
              mode="aspectFit"
            />
          </view>
        </view>
        <text v-if="passwordError" class="register-field__error">{{ passwordErrorText }}</text>
        <text v-else class="register-field__hint">{{ t('auth.passwordRuleHint') }}</text>
      </view>

      <view class="register-field">
        <text class="register-field__label">
          {{ t('auth.confirmPassword') }} <text class="register-field__required">*</text>
        </text>
        <view
          class="register-field__control"
          :class="{ 'register-field__control--error': confirmPwdError }"
        >
          <input
            v-model="confirmPwd"
            class="register-field__input register-field__input--with-eye"
            :placeholder="t('auth.confirmPasswordPlaceholder')"
            placeholder-style="color:#B0A090"
            :password="!showConfirmPassword"
            :maxlength="50"
            @blur="onConfirmPwdBlur"
            @input="onConfirmPwdInput"
          />
          <view
            class="register-field__eye"
            :aria-label="t(showConfirmPassword ? 'auth.hidePassword' : 'auth.showPassword')"
            @tap="togglePasswordVisibility('confirm')"
          >
            <image
              class="register-field__eye-icon"
              :src="showConfirmPassword ? '/static/icons/auth/eye.svg' : '/static/icons/auth/eye-off.svg'"
              mode="aspectFit"
            />
          </view>
        </view>
        <text v-if="confirmPwdError" class="register-field__error">
          {{ t(confirmPwdError) }}
        </text>
      </view>

      <!-- 手机号（找回密码凭据，必填） -->
      <view class="register-field">
        <text class="register-field__label">
          {{ t('auth.phone') }} <text class="register-field__required">*</text>
        </text>
        <input
          v-model="phone"
          class="register-field__input"
          type="number"
          :placeholder="t('auth.phonePlaceholder')"
          placeholder-style="color:#B0A090"
          maxlength="11"
        />
      </view>

      <!-- 邮箱（找回密码验证码接收方，必填） -->
      <view class="register-field">
        <text class="register-field__label">
          {{ t('auth.email') }} <text class="register-field__required">*</text>
        </text>
        <input
          v-model="email"
          class="register-field__input"
          type="text"
          :placeholder="t('auth.emailPlaceholder')"
          placeholder-style="color:#B0A090"
          maxlength="100"
        />
        <text class="register-field__hint">{{ t('auth.emailHint') }}</text>
      </view>

      <button
        class="register-btn"
        :disabled="submitting"
        @tap="handleRegister"
      >
        {{ submitting ? t('auth.registering') : t('auth.registerBtn') }}
      </button>

      <view class="register-login-link" @tap="goLogin">
        <text class="register-login-link__text">{{ t('auth.haveAccountGoLogin') }}</text>
      </view>

      <view class="lang-switch-btn" @tap="switchLang">
        <text class="lang-switch-btn__text">🌐 {{ t('profile.switchLang') }}</text>
      </view>
    </view>
  </view>

  <!-- 错误提示弹窗 -->
  <view v-if="showErrorHint" class="error-overlay" @tap.self="showErrorHint = false">
    <view class="error-dialog" @tap.stop>
      <view class="error-dialog__icon">!</view>
      <text class="error-dialog__title">{{ t('common.tip') }}</text>
      <text class="error-dialog__msg">{{ errorMessage }}</text>
      <view class="error-dialog__btn" @tap="showErrorHint = false">{{ t('common.confirm') }}</view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
@import '@/uni.scss';

.register-page {
  min-height: 100vh;
  background-color: $color-bg-page;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0 48rpx 80rpx;
}

.register-brand {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 80rpx;
  margin-bottom: 48rpx;

  &__logo {
    width: 104rpx;
    height: 104rpx;
    margin-bottom: 16rpx;
    border-radius: 28rpx;
  }

  &__title {
    font-size: 44rpx;
    font-weight: 700;
    color: $color-text-primary;
  }

  &__sub {
    margin-top: 10rpx;
    font-size: 24rpx;
    color: $color-text-hint;
  }
}

.register-card {
  width: 100%;
  background-color: $color-bg-card;
  border-radius: 24rpx;
  padding: 48rpx 40rpx;
  box-shadow: 0 4rpx 24rpx rgba(232, 149, 109, 0.12);
}

.register-field {
  margin-bottom: 28rpx;

  &__label {
    display: block;
    font-size: 24rpx;
    color: $color-text-secondary;
    margin-bottom: 10rpx;
  }

  &__required {
    color: #E05252;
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

  &__control {
    position: relative;

    &--error .register-field__input {
      border-color: #E05252;
      background-color: rgba(224, 82, 82, 0.04);
    }
  }

  &__input--with-eye {
    padding-right: 88rpx;
  }

  &__eye {
    position: absolute;
    top: 0;
    right: 0;
    width: 88rpx;
    height: 88rpx;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  &__eye-icon {
    width: 40rpx;
    height: 40rpx;
  }

  &__hint {
    display: block;
    margin-top: 8rpx;
    font-size: 22rpx;
    color: $color-text-hint;
    line-height: 1.5;
  }

  &__error {
    display: block;
    margin-top: 8rpx;
    font-size: 22rpx;
    color: #E05252;
    line-height: 1.5;
  }
}

.register-login-link {
  display: flex;
  align-items: center;
  justify-content: center;
  margin-top: 28rpx;

  &__text {
    font-size: 26rpx;
    color: $color-primary;
  }
}

.register-btn {
  width: 100%;
  height: 88rpx;
  background: linear-gradient(135deg, $color-primary 0%, #D4784E 100%);
  color: #ffffff;
  font-size: 32rpx;
  font-weight: 600;
  border-radius: 44rpx;
  border: none;
  margin-top: 8rpx;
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

/* ── 错误提示弹窗 ── */
.error-overlay {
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

.error-dialog {
  width: 100%;
  max-width: 600rpx;
  background-color: $color-bg-card;
  border-radius: 24rpx;
  padding: 60rpx 32rpx 48rpx;
  box-shadow: 0 8rpx 32rpx rgba(0, 0, 0, 0.15);
  text-align: center;

  &__icon {
    width: 100rpx;
    height: 100rpx;
    border-radius: 50%;
    background: linear-gradient(135deg, #E74C3C 0%, #C0392B 100%);
    color: #fff;
    font-size: 48rpx;
    font-weight: 700;
    line-height: 100rpx;
    text-align: center;
    margin: 0 auto 24rpx;
  }

  &__title {
    display: block;
    font-size: 34rpx;
    font-weight: 600;
    color: $color-text-primary;
    margin-bottom: 12rpx;
  }

  &__msg {
    display: block;
    font-size: 26rpx;
    color: $color-text-secondary;
    line-height: 1.5;
    margin-bottom: 36rpx;
  }

  &__btn {
    display: block;
    width: 100%;
    height: 80rpx;
    border-radius: 40rpx;
    background: linear-gradient(135deg, $color-primary 0%, #D4784E 100%);
    color: #ffffff;
    font-size: 28rpx;
    font-weight: 600;
    line-height: 80rpx;
    text-align: center;
    border: none;
  }
}
</style>
