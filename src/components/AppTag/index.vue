<!-- 通用胶囊标签：绿色语义与 Hero 玻璃态 -->
<script setup>
defineProps({
  tone: {
    type: String,
    default: 'green',
  },
})
</script>

<template>
  <view class="app-tag" :class="`app-tag--${tone}`">
    <slot />
  </view>
</template>

<style lang="scss" scoped>
@import '@/uni.scss';

.app-tag {
  display: inline-flex;
  align-items: center;
  gap: 8rpx;
  box-sizing: border-box;
  padding: 10rpx 18rpx;
  border: 1rpx solid transparent;
  border-radius: $radius-pill;
  font-family: $outdoor-font;
  font-size: 20rpx;
  font-weight: 500;
  line-height: 1.5;

  &--green {
    background-color: $color-primary-light;
    color: $outdoor-primary;
  }

  &--blue {
    background-color: rgba(111, 147, 168, 0.13);
    color: #527A90;
  }

  &--sand {
    background-color: rgba(232, 223, 208, 0.65);
    color: $outdoor-text;
  }

  &--glass {
    border-color: rgba(255, 255, 255, 0.26);
    background-color: rgba(255, 255, 255, 0.16);
    color: #FFFFFF;

    /* #ifdef H5 */
    -webkit-backdrop-filter: blur(16rpx);
    backdrop-filter: blur(16rpx);
    /* #endif */
  }
}
</style>
