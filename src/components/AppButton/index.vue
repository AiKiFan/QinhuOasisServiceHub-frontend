<!-- 轻户外基础按钮：只封装视觉、禁用和点击状态 -->
<script setup>
const props = defineProps({
  variant: {
    type: String,
    default: 'primary',
  },
  size: {
    type: String,
    default: 'md',
  },
  disabled: {
    type: Boolean,
    default: false,
  },
  loading: {
    type: Boolean,
    default: false,
  },
  block: {
    type: Boolean,
    default: false,
  },
  pill: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['tap'])

function handleTap(event) {
  if (props.disabled || props.loading) return
  emit('tap', event)
}
</script>

<template>
  <button
    class="app-button"
    :class="[
      `app-button--${variant}`,
      `app-button--${size}`,
      {
        'app-button--block': block,
        'app-button--pill': pill,
        'app-button--disabled': disabled || loading,
      },
    ]"
    :disabled="disabled || loading"
    :loading="loading"
    :hover-class="disabled || loading ? 'none' : 'app-button--hover'"
    @tap="handleTap"
  >
    <slot />
  </button>
</template>

<style lang="scss" scoped>
@import '@/uni.scss';

.app-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  box-sizing: border-box;
  margin: 0;
  border: 0;
  border-radius: $radius-control;
  font-family: $outdoor-font;
  font-size: 28rpx;
  font-weight: 600;
  line-height: 1.5;
  transition: opacity $duration-fast ease, transform $duration-fast ease, background-color $duration-fast ease;

  &::after {
    border: 0;
  }

  &--md {
    min-height: 88rpx;
    padding: 20rpx 32rpx;
  }

  &--sm {
    min-height: 72rpx;
    padding: 16rpx 24rpx;
    font-size: 24rpx;
  }

  &--primary {
    background-color: $outdoor-primary;
    color: #FFFFFF;
  }

  &--accent {
    background-color: $outdoor-cta;
    color: #FFFFFF;
    box-shadow: 0 8rpx 24rpx rgba(99, 48, 20, 0.2);
  }

  &--secondary {
    background-color: $color-primary-light;
    color: $outdoor-primary;
  }

  &--ghost {
    background-color: transparent;
    color: $outdoor-primary;
  }

  &--block {
    display: flex;
    width: 100%;
  }

  &--pill {
    border-radius: $radius-pill;
  }

  &--hover {
    opacity: 0.9;
    transform: scale(0.98);
  }

  &--disabled {
    opacity: 0.5;
    transform: none;
  }
}
</style>
