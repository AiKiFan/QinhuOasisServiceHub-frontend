<!--
  全局主题确认弹窗
  统一替代 uni.showModal，保持与页面暖色主题一致
-->
<script setup>
import { computed } from 'vue'
import { t } from '@/utils/i18n'

const props = defineProps({
  visible: { type: Boolean, default: false },
  title: { type: String, default: '' },
  content: { type: String, default: '' },
  confirmText: { type: String, default: '' },
  cancelText: { type: String, default: '' },
  showCancel: { type: Boolean, default: true },
  danger: { type: Boolean, default: false },
})

const emit = defineEmits(['update:visible', 'confirm', 'cancel'])

const resolvedTitle = computed(() => props.title || t('common.tip'))
const resolvedConfirmText = computed(() => props.confirmText || t('common.confirm'))
const resolvedCancelText = computed(() => props.cancelText || t('common.cancel'))

function handleCancel() {
  emit('update:visible', false)
  emit('cancel')
}

function handleConfirm() {
  emit('confirm')
}
</script>

<template>
  <view v-if="visible" class="app-confirm-mask" @tap.self="handleCancel">
    <view class="app-confirm-dialog">
      <text class="app-confirm-dialog__title">{{ resolvedTitle }}</text>
      <text v-if="content" class="app-confirm-dialog__content">{{ content }}</text>
      <view class="app-confirm-dialog__actions">
        <view
          v-if="showCancel"
          class="app-confirm-dialog__btn app-confirm-dialog__btn--cancel"
          @tap="handleCancel"
        >
          <text>{{ resolvedCancelText }}</text>
        </view>
        <view
          class="app-confirm-dialog__btn"
          :class="danger ? 'app-confirm-dialog__btn--danger' : 'app-confirm-dialog__btn--confirm'"
          @tap="handleConfirm"
        >
          <text>{{ resolvedConfirmText }}</text>
        </view>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
@import '@/uni.scss';

.app-confirm-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 999;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: rgba(0, 0, 0, 0.4);
}

.app-confirm-dialog {
  width: 560rpx;
  overflow: hidden;
  border-radius: 24rpx;
  background-color: $color-bg-card;

  &__title {
    display: block;
    padding: 48rpx 40rpx 16rpx;
    text-align: center;
    font-size: 32rpx;
    font-weight: 600;
    color: $color-text-primary;
  }

  &__content {
    display: block;
    padding: 0 40rpx 48rpx;
    text-align: center;
    font-size: 26rpx;
    line-height: 1.6;
    color: $color-text-secondary;
  }

  &__actions {
    display: flex;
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
      color: $color-primary;
      font-weight: 600;
    }

    &--danger {
      color: #E05252;
      font-weight: 600;
    }
  }
}
</style>