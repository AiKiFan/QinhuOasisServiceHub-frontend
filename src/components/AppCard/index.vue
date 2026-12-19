<!-- 统一白色卡片容器，业务内容通过默认插槽传入 -->
<script setup>
defineProps({
  interactive: {
    type: Boolean,
    default: false,
  },
})
</script>

<template>
  <view
    class="app-card"
    :class="{ 'app-card--interactive': interactive }"
    :hover-class="interactive ? 'app-card--hover' : 'none'"
  >
    <slot />
  </view>
</template>

<style lang="scss" scoped>
@import '@/uni.scss';

.app-card {
  box-sizing: border-box;
  border-radius: $radius-card;
  background-color: $outdoor-card;
  box-shadow: $shadow-card;
  color: $outdoor-ink;
  font-family: $outdoor-font;
  transition: transform $duration-base ease, box-shadow $duration-base ease;

  &--hover {
    box-shadow: 0 8rpx 24rpx rgba(47, 107, 85, 0.09);
    transform: scale(0.99);
  }
}
</style>
