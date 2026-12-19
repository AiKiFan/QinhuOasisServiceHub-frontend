<!--
  跨端密码输入框：统一 88rpx 输入框样式、错误报红与明文切换
  @author AiKiFan
-->
<script setup>
import { ref } from 'vue'
import { t } from '@/utils/i18n'

defineProps({
  modelValue: {
    type: String,
    default: '',
  },
  placeholder: {
    type: String,
    default: '',
  },
  maxlength: {
    type: Number,
    default: 50,
  },
  invalid: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['update:modelValue', 'input', 'blur'])
const visible = ref(false)

function onInput(event) {
  emit('update:modelValue', event.detail.value)
  emit('input', event)
}

function onBlur(event) {
  emit('blur', event)
}
</script>

<template>
  <view class="password-input" :class="{ 'password-input--error': invalid }">
    <input
      class="password-input__field"
      :value="modelValue"
      :placeholder="placeholder"
      placeholder-style="color:#B0A090"
      :password="!visible"
      :maxlength="maxlength"
      @input="onInput"
      @blur="onBlur"
    />
    <view
      class="password-input__eye"
      :aria-label="t(visible ? 'auth.hidePassword' : 'auth.showPassword')"
      @tap="visible = !visible"
    >
      <image
        class="password-input__eye-icon"
        :src="visible ? '/static/icons/auth/eye.svg' : '/static/icons/auth/eye-off.svg'"
        mode="aspectFit"
      />
    </view>
  </view>
</template>

<style lang="scss" scoped>
@import '@/uni.scss';

.password-input {
  position: relative;

  &__field {
    width: 100%;
    height: 88rpx;
    background-color: $color-bg-page;
    border-radius: 12rpx;
    padding: 0 88rpx 0 24rpx;
    font-size: 28rpx;
    color: $color-text-primary;
    border: 2rpx solid $color-divider;
    box-sizing: border-box;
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

  &--error &__field {
    border-color: #E05252;
    background-color: rgba(224, 82, 82, 0.04);
  }
}
</style>
