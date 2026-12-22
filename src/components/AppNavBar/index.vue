<!-- 跨端通用导航栏：仅负责展示与返回，不持有页面业务状态 -->
<script setup>
import { ref } from 'vue'

const props = defineProps({
  title: {
    type: String,
    required: true,
  },
  showBack: {
    type: Boolean,
    default: true,
  },
  backHandler: {
    type: Function,
    default: null,
  },
})

const statusBarHeight = ref(0)

try {
  const systemInfo = uni.getSystemInfoSync()
  statusBarHeight.value = Number(systemInfo.statusBarHeight) || 0
} catch {
  statusBarHeight.value = 0
}

function handleBack() {
  if (props.backHandler) {
    props.backHandler()
    return
  }
  uni.navigateBack()
}
</script>

<template>
  <view
    class="app-nav-bar-shell"
    :style="{ height: `${statusBarHeight + 44}px` }"
  >
    <view
      class="app-nav-bar"
      :style="{ paddingTop: `${statusBarHeight}px` }"
    >
      <view class="app-nav-bar__body">
        <view
          v-if="showBack"
          class="app-nav-bar__back"
          hover-class="app-nav-bar__back--hover"
          aria-label="返回"
          @tap="handleBack"
        >
          <text class="app-nav-bar__back-icon">←</text>
        </view>
        <text class="app-nav-bar__title">{{ title }}</text>
        <view class="app-nav-bar__right">
          <slot name="right" />
        </view>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
@import '@/uni.scss';

.app-nav-bar-shell {
  position: relative;
  width: 100%;
  flex-shrink: 0;
}

.app-nav-bar {
  position: fixed;
  top: 0;
  right: 0;
  left: 0;
  z-index: 90;
  box-sizing: border-box;
  background: linear-gradient(180deg, rgba(246, 248, 246, 0.98) 0%, rgba(246, 248, 246, 0.92) 100%);
  box-shadow: 0 4rpx 20rpx rgba(47, 107, 85, 0.04);
  font-family: $outdoor-font;

  /* #ifdef H5 */
  -webkit-backdrop-filter: blur(24rpx);
  backdrop-filter: blur(24rpx);
  /* #endif */

  &__body {
    display: flex;
    align-items: center;
    height: 44px;
    padding-right: 24rpx;
    box-sizing: border-box;

    /* #ifdef MP-WEIXIN */
    padding-right: 190rpx;
    /* #endif */
  }

  &__back {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 64rpx;
    height: 64rpx;
    margin-left: 16rpx;
    border-radius: 50%;
    transition: background-color $duration-fast ease;

    &--hover {
      background-color: $color-primary-light;
    }
  }

  &__back-icon {
    color: $outdoor-ink;
    font-size: 36rpx;
    font-weight: 500;
    line-height: 1;
  }

  &__title {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    padding: 0 16rpx;
    color: $outdoor-ink;
    font-size: 32rpx;
    font-weight: 600;
    line-height: 1.5;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__back + &__title {
    padding-left: 8rpx;
  }

  &__right {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: flex-end;
  }
}
</style>
