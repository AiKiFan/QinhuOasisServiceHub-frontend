<script setup>
import { computed } from 'vue'
import { t } from '@/utils/i18n'

const props = defineProps({
  active: {
    type: String,
    required: true,
  },
  lang: {
    type: String,
    default: '',
  },
})

const TABS = computed(() => {
  props.lang
  return [
    {
      key: 'home',
      label: t('tab.home'),
      icon: '/static/icons/tabbar/home-outdoor.svg',
      path: '/pages/index/index',
    },
    {
      key: 'search',
      label: t('tab.search'),
      icon: '/static/icons/tabbar/search-outdoor.svg',
      path: '/pages/search/index',
    },
    {
      key: 'favorites',
      label: t('tab.favorites'),
      icon: '/static/icons/tabbar/favorite-outdoor.svg',
      path: '/pages/favorites/index',
    },
    {
      key: 'profile',
      label: t('tab.profile'),
      icon: '/static/icons/tabbar/profile-outdoor.svg',
      path: '/pages/profile/index',
    },
  ]
})

function switchTab(tab) {
  uni.reLaunch({ url: tab.path })
}
</script>

<template>
  <view class="tab-bar">
    <view
      v-for="tab in TABS"
      :key="tab.key"
      class="tab-bar__item"
      :class="{ 'tab-bar__item--active': active === tab.key }"
      hover-class="tab-bar__item--hover"
      @tap="switchTab(tab)"
    >
      <image class="tab-bar__icon" :src="tab.icon" mode="aspectFit" />
      <text class="tab-bar__label">{{ tab.label }}</text>
    </view>
  </view>
</template>

<style lang="scss" scoped>
@import '@/uni.scss';

.tab-bar {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 100;
  display: flex;
  box-sizing: border-box;
  min-height: 112rpx;
  padding: 8rpx 16rpx;
  padding-bottom: calc(8rpx + constant(safe-area-inset-bottom));
  padding-bottom: calc(8rpx + env(safe-area-inset-bottom));
  border-top: 1rpx solid rgba(47, 107, 85, 0.06);
  background: linear-gradient(180deg, rgba(246, 248, 246, 0.9) 0%, rgba(246, 248, 246, 0.98) 100%);
  box-shadow: $shadow-nav;
  font-family: $outdoor-font;

  /* #ifdef H5 */
  -webkit-backdrop-filter: blur(24rpx);
  backdrop-filter: blur(24rpx);
  /* #endif */

  &__item {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4rpx;
    min-width: 0;
    min-height: 96rpx;
    margin: 0 4rpx;
    border-radius: $radius-pill;
    transition: background-color $duration-base ease;
  }

  &__item--hover {
    background-color: rgba(47, 107, 85, 0.08);
  }

  &__item--active {
    background-color: $color-primary-light;
  }

  &__icon {
    width: 36rpx;
    height: 36rpx;
    opacity: 0.45;
    transition: opacity $duration-base ease;
  }

  &__item--active &__icon {
    opacity: 1;
  }

  &__label {
    overflow: hidden;
    max-width: 100%;
    color: $outdoor-muted;
    font-size: 20rpx;
    font-weight: 400;
    line-height: 1.5;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__item--active &__label {
    color: $outdoor-primary;
    font-weight: 600;
  }
}
</style>
