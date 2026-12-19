<!--
  忘记密码页
  流程：账号 + 邮箱 → 发送验证码 → 校验并重设密码
  @author AiKiFan
-->
<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { sendVerifyCode, resetPassword, SCENE_RESET_PASSWORD } from '@/api/auth'
import { t } from '@/utils/i18n'
import {
  validatePassword,
  validateConfirmPassword,
  createDebouncer,
  PASSWORD_MIN_LEN,
} from '@/utils/password'
import PasswordInput from '@/components/PasswordInput/index.vue'

const NEW_PASSWORD_OPTIONS = {
  requiredKey: 'auth.newPasswordRequired',
  tooShortKey: 'auth.newPasswordTooShort',
}

/** 表单字段 */
const account = ref('')
const email = ref('')
const verifyCode = ref('')
const newPassword = ref('')
const confirmPwd = ref('')

/** 密码失焦校验状态 */
const passwordError = ref('')
const confirmPwdError = ref('')
const passwordDebouncer = createDebouncer(300)
const confirmPwdDebouncer = createDebouncer(300)
const passwordErrorText = computed(() =>
  passwordError.value ? t(passwordError.value, { n: PASSWORD_MIN_LEN }) : ''
)

function runPasswordValidation() {
  passwordError.value = validatePassword(newPassword.value, NEW_PASSWORD_OPTIONS).errorKey
}

function onPasswordBlur() {
  passwordDebouncer.cancel()
  runPasswordValidation()
}

function onPasswordInput() {
  passwordError.value = ''
  passwordDebouncer.run(runPasswordValidation)
}

function runConfirmPwdValidation() {
  confirmPwdError.value = validateConfirmPassword(newPassword.value, confirmPwd.value).errorKey
}

function onConfirmPwdBlur() {
  confirmPwdDebouncer.cancel()
  runConfirmPwdValidation()
}

function onConfirmPwdInput() {
  confirmPwdError.value = ''
  confirmPwdDebouncer.run(runConfirmPwdValidation)
}

/** 提交中状态 */
const submitting = ref(false)
/** 验证码发送中 */
const sendingCode = ref(false)
/** 重发倒计时（秒） */
const countdown = ref(0)
let timer = null

/** 校验常量 */
const PHONE_RE = /^1[3-9]\d{9}$/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** 错误提示 */
const showErrorHint = ref(false)
const errorMessage = ref('')

/** 是否可点击发送验证码 */
const canSendCode = computed(() => countdown.value === 0 && !sendingCode.value)

function showErrorDialog(msg) {
  errorMessage.value = msg
  showErrorHint.value = true
}

/** 启动倒计时，防止连续点发送被服务端限流 */
function startCountdown(seconds = 60) {
  countdown.value = seconds
  timer = setInterval(() => {
    countdown.value -= 1
    if (countdown.value <= 0) {
      clearInterval(timer)
      timer = null
      countdown.value = 0
    }
  }, 1000)
}

/**
 * 发送邮箱验证码
 */
async function handleSendCode() {
  if (!canSendCode.value) return
  if (!EMAIL_RE.test(email.value.trim())) {
    showErrorDialog(t('auth.emailInvalid'))
    return
  }
  sendingCode.value = true
  try {
    await sendVerifyCode(email.value.trim(), SCENE_RESET_PASSWORD)
    uni.showToast({ title: t('auth.codeSent'), icon: 'success' })
    startCountdown()
  } catch {
    // 错误已在 request.js 中提示
  } finally {
    sendingCode.value = false
  }
}

/**
 * 提交重置
 */
async function handleReset() {
  if (submitting.value) return

  const acc = account.value.trim()
  if (!acc) {
    showErrorDialog(t('auth.accountRequired'))
    return
  }
  // 账号允许是用户名或手机号；若是纯数字则按手机号校验格式
  if (/^\d+$/.test(acc) && !PHONE_RE.test(acc)) {
    showErrorDialog(t('auth.accountOrPhoneInvalid'))
    return
  }
  if (!EMAIL_RE.test(email.value.trim())) {
    showErrorDialog(t('auth.emailInvalid'))
    return
  }
  if (!verifyCode.value.trim()) {
    showErrorDialog(t('auth.codeRequired'))
    return
  }
  passwordDebouncer.cancel()
  confirmPwdDebouncer.cancel()
  const passwordResult = validatePassword(newPassword.value, NEW_PASSWORD_OPTIONS)
  passwordError.value = passwordResult.errorKey
  if (!passwordResult.valid) {
    showErrorDialog(passwordErrorText.value)
    return
  }
  const confirmResult = validateConfirmPassword(newPassword.value, confirmPwd.value)
  confirmPwdError.value = confirmResult.errorKey
  if (!confirmResult.valid) {
    showErrorDialog(t(confirmResult.errorKey))
    return
  }

  submitting.value = true
  try {
    await resetPassword({
      account: acc,
      email: email.value.trim(),
      verifyCode: verifyCode.value.trim(),
      newPassword: newPassword.value,
    }, { silent: true })
    uni.showToast({ title: t('auth.resetSuccess'), icon: 'success' })
    setTimeout(() => uni.redirectTo({ url: '/pages/login/index' }), 1200)
  } catch (e) {
    showErrorDialog(e.message || t('auth.resetFailed'))
  } finally {
    submitting.value = false
  }
}

/** 返回登录 */
function goLogin() {
  uni.redirectTo({ url: '/pages/login/index' })
}

onMounted(() => {
  uni.setNavigationBarTitle({ title: t('page.forgotPassword.title') })
})

onUnmounted(() => {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
  passwordDebouncer.cancel()
  confirmPwdDebouncer.cancel()
})
</script>

<template>
  <view class="forgot-page">
    <view class="forgot-brand">
      <text class="forgot-brand__logo">🔑</text>
      <text class="forgot-brand__title">{{ t('auth.forgotTitle') }}</text>
      <text class="forgot-brand__sub">{{ t('auth.forgotSub') }}</text>
    </view>

    <view class="forgot-card">
      <view class="forgot-field">
        <text class="forgot-field__label">
          {{ t('auth.account') }} <text class="forgot-field__required">*</text>
        </text>
        <input
          v-model="account"
          class="forgot-field__input"
          :placeholder="t('auth.accountPlaceholder')"
          placeholder-style="color:#B0A090"
          maxlength="50"
        />
      </view>

      <view class="forgot-field">
        <text class="forgot-field__label">
          {{ t('auth.email') }} <text class="forgot-field__required">*</text>
        </text>
        <input
          v-model="email"
          class="forgot-field__input"
          type="text"
          :placeholder="t('auth.emailPlaceholder')"
          placeholder-style="color:#B0A090"
          maxlength="100"
        />
      </view>

      <view class="forgot-field">
        <text class="forgot-field__label">
          {{ t('auth.verifyCode') }} <text class="forgot-field__required">*</text>
        </text>
        <view class="forgot-code-row">
          <input
            v-model="verifyCode"
            class="forgot-field__input forgot-field__input--code"
            type="number"
            :placeholder="t('auth.verifyCodePlaceholder')"
            placeholder-style="color:#B0A090"
            maxlength="6"
          />
          <view
            class="forgot-code-btn"
            :class="{ 'forgot-code-btn--disabled': !canSendCode }"
            @tap="handleSendCode"
          >
            <text>{{ countdown > 0 ? `${countdown}s` : (sendingCode ? t('auth.codeSending') : t('auth.sendCode')) }}</text>
          </view>
        </view>
      </view>

      <view class="forgot-field">
        <text class="forgot-field__label">
          {{ t('auth.newPassword') }} <text class="forgot-field__required">*</text>
        </text>
        <PasswordInput
          v-model="newPassword"
          :placeholder="t('auth.newPasswordPlaceholder')"
          :invalid="Boolean(passwordError)"
          @blur="onPasswordBlur"
          @input="onPasswordInput"
        />
        <text v-if="passwordError" class="forgot-field__error">{{ passwordErrorText }}</text>
        <text v-else class="forgot-field__hint">{{ t('auth.passwordRuleHint') }}</text>
      </view>

      <view class="forgot-field">
        <text class="forgot-field__label">
          {{ t('auth.confirmPassword') }} <text class="forgot-field__required">*</text>
        </text>
        <PasswordInput
          v-model="confirmPwd"
          :placeholder="t('auth.confirmPasswordPlaceholder')"
          :invalid="Boolean(confirmPwdError)"
          @blur="onConfirmPwdBlur"
          @input="onConfirmPwdInput"
        />
        <text v-if="confirmPwdError" class="forgot-field__error">{{ t(confirmPwdError) }}</text>
      </view>

      <button class="forgot-btn" :disabled="submitting" @tap="handleReset">
        {{ submitting ? t('auth.resetting') : t('auth.resetBtn') }}
      </button>

      <view class="forgot-back" @tap="goLogin">
        <text class="forgot-back__text">{{ t('auth.backToLogin') }}</text>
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

.forgot-page {
  min-height: 100vh;
  background-color: $color-bg-page;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0 48rpx 80rpx;
}

.forgot-brand {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 80rpx;
  margin-bottom: 48rpx;

  &__logo {
    font-size: 80rpx;
    line-height: 1;
    margin-bottom: 12rpx;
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
    text-align: center;
    line-height: 1.5;
  }
}

.forgot-card {
  width: 100%;
  background-color: $color-bg-card;
  border-radius: 24rpx;
  padding: 48rpx 40rpx;
  box-shadow: 0 4rpx 24rpx rgba(232, 149, 109, 0.12);
}

.forgot-field {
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

    &--code {
      flex: 1;
      margin-right: 16rpx;
    }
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

.forgot-code-row {
  display: flex;
  align-items: center;
}

.forgot-code-btn {
  flex-shrink: 0;
  height: 88rpx;
  padding: 0 28rpx;
  border-radius: 12rpx;
  background-color: rgba(232, 149, 109, 0.12);
  border: 2rpx solid $color-primary;
  color: $color-primary;
  font-size: 26rpx;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 180rpx;

  &--disabled {
    opacity: 0.5;
    border-color: $color-divider;
    color: $color-text-hint;
    background-color: $color-bg-page;
  }
}

.forgot-btn {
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

.forgot-back {
  display: flex;
  align-items: center;
  justify-content: center;
  margin-top: 28rpx;

  &__text {
    font-size: 26rpx;
    color: $color-primary;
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