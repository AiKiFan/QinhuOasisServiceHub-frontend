<!--
  账户安全页（修改密码 / 换绑手机号）
  所有角色通用：游客、译员、管理员均从个人中心进入
  @author AiKiFan
-->
<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { sendVerifyCode, SCENE_CHANGE_PASSWORD, SCENE_BIND_CONTACT } from '@/api/auth'
import { changeMyPassword, bindMyContact } from '@/api/user'
import { getUser } from '@/utils/auth'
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

/** 当前登录用户；邮箱是必填且唯一的，直接作为验证码接收方 */
const currentUser = ref(getUser() || {})

/** 当前激活的标签：password / phone */
const activeTab = ref('password')

const showErrorHint = ref(false)
const errorMessage = ref('')
function showErrorDialog(msg) {
  errorMessage.value = msg
  showErrorHint.value = true
}

const PHONE_RE = /^1[3-9]\d{9}$/

/** 账号绑定邮箱，未绑定则无法改密 */
const boundEmail = computed(() => (currentUser.value.email || '').trim())

/** 改密表单 */
const pwdForm = ref({ newPassword: '', confirmPwd: '', verifyCode: '' })
const pwdSubmitting = ref(false)
/** 密码失焦校验状态 */
const passwordError = ref('')
const confirmPwdError = ref('')
const passwordDebouncer = createDebouncer(300)
const confirmPwdDebouncer = createDebouncer(300)
const passwordErrorText = computed(() =>
  passwordError.value ? t(passwordError.value, { n: PASSWORD_MIN_LEN }) : ''
)

function runPasswordValidation() {
  passwordError.value = validatePassword(pwdForm.value.newPassword, NEW_PASSWORD_OPTIONS).errorKey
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
  confirmPwdError.value = validateConfirmPassword(
    pwdForm.value.newPassword,
    pwdForm.value.confirmPwd
  ).errorKey
}

function onConfirmPwdBlur() {
  confirmPwdDebouncer.cancel()
  runConfirmPwdValidation()
}

function onConfirmPwdInput() {
  confirmPwdError.value = ''
  confirmPwdDebouncer.run(runConfirmPwdValidation)
}
/** 换绑表单 */
const phoneForm = ref({ phone: '', verifyCode: '' })
const phoneSubmitting = ref(false)

/** 两套验证码共用一个倒计时，因为接收方是同一个邮箱 */
const countdown = ref(0)
const sendingCode = ref(false)
let timer = null
const canSendCode = computed(() => countdown.value === 0 && !sendingCode.value && !!boundEmail.value)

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
 * 发送验证码（按当前标签选择场景）
 */
async function handleSendCode() {
  if (!canSendCode.value) return
  if (!boundEmail.value) {
    showErrorDialog(t('auth.emailNotBound'))
    return
  }
  const scene = activeTab.value === 'password' ? SCENE_CHANGE_PASSWORD : SCENE_BIND_CONTACT
  sendingCode.value = true
  try {
    await sendVerifyCode(boundEmail.value, scene)
    uni.showToast({ title: t('auth.codeSent'), icon: 'success' })
    startCountdown()
  } catch {
    // 错误已在 request.js 中提示
  } finally {
    sendingCode.value = false
  }
}

/**
 * 提交修改密码
 * 账号归属由邮箱验证码证明；一直存在「忘记密码」这条只需账号 + 邮箱 + 验证码的旁路，
 * 因此这里不再要求当前密码
 */
async function handleChangePassword() {
  if (pwdSubmitting.value) return

  if (!boundEmail.value) {
    showErrorDialog(t('auth.emailNotBound'))
    return
  }
  passwordDebouncer.cancel()
  confirmPwdDebouncer.cancel()
  const passwordResult = validatePassword(pwdForm.value.newPassword, NEW_PASSWORD_OPTIONS)
  passwordError.value = passwordResult.errorKey
  if (!passwordResult.valid) {
    showErrorDialog(passwordErrorText.value)
    return
  }
  const confirmResult = validateConfirmPassword(
    pwdForm.value.newPassword,
    pwdForm.value.confirmPwd
  )
  confirmPwdError.value = confirmResult.errorKey
  if (!confirmResult.valid) {
    showErrorDialog(t(confirmResult.errorKey))
    return
  }
  if (!pwdForm.value.verifyCode.trim()) {
    showErrorDialog(t('auth.codeRequired'))
    return
  }

  pwdSubmitting.value = true
  try {
    await changeMyPassword({
      newPassword: pwdForm.value.newPassword,
      email: boundEmail.value,
      verifyCode: pwdForm.value.verifyCode.trim(),
    }, { silent: true })
    uni.showToast({ title: t('auth.changeSuccess'), icon: 'success' })
    pwdForm.value = { newPassword: '', confirmPwd: '', verifyCode: '' }
    passwordError.value = ''
    confirmPwdError.value = ''
    // 改密使旧 Token 失效，必须重新登录
    setTimeout(() => {
      uni.removeStorageSync('token')
      uni.removeStorageSync('user')
      uni.reLaunch({ url: '/pages/login/index' })
    }, 1500)
  } catch (e) {
    showErrorDialog(e.message || t('auth.changeFailed'))
  } finally {
    pwdSubmitting.value = false
  }
}

/**
 * 提交换绑手机号
 */
async function handleBindPhone() {
  if (phoneSubmitting.value) return

  if (!boundEmail.value) {
    showErrorDialog(t('auth.emailNotBound'))
    return
  }
  if (!PHONE_RE.test(phoneForm.value.phone.trim())) {
    showErrorDialog(t('auth.phoneInvalid'))
    return
  }
  if (!phoneForm.value.verifyCode.trim()) {
    showErrorDialog(t('auth.codeRequired'))
    return
  }

  phoneSubmitting.value = true
  try {
    await bindMyContact({
      phone: phoneForm.value.phone.trim(),
      email: boundEmail.value,
      verifyCode: phoneForm.value.verifyCode.trim(),
    }, { silent: true })
    uni.showToast({ title: t('auth.bindSuccess'), icon: 'success' })
    phoneForm.value = { phone: '', verifyCode: '' }
    // 换绑同样会令旧 Token 失效
    setTimeout(() => {
      uni.removeStorageSync('token')
      uni.removeStorageSync('user')
      uni.reLaunch({ url: '/pages/login/index' })
    }, 1500)
  } catch (e) {
    showErrorDialog(e.message || t('auth.bindFailed'))
  } finally {
    phoneSubmitting.value = false
  }
}

onMounted(() => {
  uni.setNavigationBarTitle({ title: t('page.accountSecurity.title') })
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
  <view class="security-page">
    <view class="security-card">
      <!-- 邮箱展示：验证码接收方，只读 -->
      <view class="security-email">
        <text class="security-email__label">{{ t('auth.boundEmail') }}</text>
        <text class="security-email__value">{{ boundEmail || t('auth.emailNotBound') }}</text>
      </view>

      <!-- 标签切换 -->
      <view class="security-tabs">
        <view
          class="security-tabs__item"
          :class="{ 'security-tabs__item--active': activeTab === 'password' }"
          @tap="activeTab = 'password'"
        >
          <text>{{ t('auth.tabChangePassword') }}</text>
        </view>
        <view
          class="security-tabs__item"
          :class="{ 'security-tabs__item--active': activeTab === 'phone' }"
          @tap="activeTab = 'phone'"
        >
          <text>{{ t('auth.tabBindPhone') }}</text>
        </view>
      </view>

      <!-- 修改密码 -->
      <view v-if="activeTab === 'password'">
        <view class="security-field">
          <text class="security-field__label">
            {{ t('auth.newPassword') }} <text class="security-field__required">*</text>
          </text>
          <PasswordInput
            v-model="pwdForm.newPassword"
            :placeholder="t('auth.newPasswordPlaceholder')"
            :invalid="Boolean(passwordError)"
            @blur="onPasswordBlur"
            @input="onPasswordInput"
          />
          <text v-if="passwordError" class="security-field__error">{{ passwordErrorText }}</text>
          <text v-else class="security-field__hint">{{ t('auth.passwordRuleHint') }}</text>
        </view>

        <view class="security-field">
          <text class="security-field__label">
            {{ t('auth.confirmPassword') }} <text class="security-field__required">*</text>
          </text>
          <PasswordInput
            v-model="pwdForm.confirmPwd"
            :placeholder="t('auth.confirmPasswordPlaceholder')"
            :invalid="Boolean(confirmPwdError)"
            @blur="onConfirmPwdBlur"
            @input="onConfirmPwdInput"
          />
          <text v-if="confirmPwdError" class="security-field__error">{{ t(confirmPwdError) }}</text>
        </view>

        <view class="security-field">
          <text class="security-field__label">
            {{ t('auth.verifyCode') }} <text class="security-field__required">*</text>
          </text>
          <view class="security-code-row">
            <input
              v-model="pwdForm.verifyCode"
              class="security-field__input security-field__input--code"
              type="number"
              :placeholder="t('auth.verifyCodePlaceholder')"
              placeholder-style="color:#B0A090"
              maxlength="6"
            />
            <view
              class="security-code-btn"
              :class="{ 'security-code-btn--disabled': !canSendCode }"
              @tap="handleSendCode"
            >
              <text>{{ countdown > 0 ? `${countdown}s` : (sendingCode ? t('auth.codeSending') : t('auth.sendCode')) }}</text>
            </view>
          </view>
        </view>

        <button class="security-btn" :disabled="pwdSubmitting" @tap="handleChangePassword">
          {{ pwdSubmitting ? t('common.submitting') : t('auth.changeBtn') }}
        </button>
        <text class="security-note">{{ t('auth.changePasswordNote') }}</text>
      </view>

      <!-- 换绑手机号 -->
      <view v-else>
        <view class="security-field">
          <text class="security-field__label">
            {{ t('auth.newPhone') }} <text class="security-field__required">*</text>
          </text>
          <input
            v-model="phoneForm.phone"
            class="security-field__input"
            type="number"
            :placeholder="t('auth.phonePlaceholder')"
            placeholder-style="color:#B0A090"
            maxlength="11"
          />
        </view>

        <view class="security-field">
          <text class="security-field__label">
            {{ t('auth.verifyCode') }} <text class="security-field__required">*</text>
          </text>
          <view class="security-code-row">
            <input
              v-model="phoneForm.verifyCode"
              class="security-field__input security-field__input--code"
              type="number"
              :placeholder="t('auth.verifyCodePlaceholder')"
              placeholder-style="color:#B0A090"
              maxlength="6"
            />
            <view
              class="security-code-btn"
              :class="{ 'security-code-btn--disabled': !canSendCode }"
              @tap="handleSendCode"
            >
              <text>{{ countdown > 0 ? `${countdown}s` : (sendingCode ? t('auth.codeSending') : t('auth.sendCode')) }}</text>
            </view>
          </view>
        </view>

        <button class="security-btn" :disabled="phoneSubmitting" @tap="handleBindPhone">
          {{ phoneSubmitting ? t('common.submitting') : t('auth.bindBtn') }}
        </button>
        <text class="security-note">{{ t('auth.bindPhoneNote') }}</text>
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

.security-page {
  min-height: 100vh;
  background-color: $color-bg-page;
  padding: 24rpx;
}

.security-card {
  background-color: $color-bg-card;
  border-radius: 20rpx;
  padding: 32rpx;
  box-shadow: 0 2rpx 16rpx rgba(232, 149, 109, 0.08);
}

.security-email {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20rpx 24rpx;
  background-color: $color-bg-page;
  border-radius: 12rpx;
  margin-bottom: 24rpx;

  &__label {
    font-size: 26rpx;
    color: $color-text-secondary;
  }

  &__value {
    font-size: 26rpx;
    color: $color-text-primary;
    font-weight: 600;
  }
}

.security-tabs {
  display: flex;
  margin-bottom: 28rpx;
  border-bottom: 2rpx solid $color-divider;

  &__item {
    flex: 1;
    text-align: center;
    padding: 20rpx 0;
    font-size: 28rpx;
    color: $color-text-secondary;
    border-bottom: 4rpx solid transparent;

    &--active {
      color: $color-primary;
      font-weight: 600;
      border-bottom-color: $color-primary;
    }
  }
}

.security-field {
  margin-bottom: 24rpx;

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

.security-code-row {
  display: flex;
  align-items: center;
}

.security-code-btn {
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

.security-btn {
  width: 100%;
  height: 88rpx;
  background: linear-gradient(135deg, $color-primary 0%, #D4784E 100%);
  color: #ffffff;
  font-size: 30rpx;
  font-weight: 600;
  border-radius: 44rpx;
  border: none;
  margin-top: 16rpx;

  &[disabled] {
    opacity: 0.6;
  }
}

.security-note {
  display: block;
  margin-top: 20rpx;
  font-size: 22rpx;
  color: $color-text-hint;
  line-height: 1.6;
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