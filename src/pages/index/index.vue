<!--
  首页 - 沁湖驿站 · 明月山景区（轻户外文旅版）
  按游客出行决策组织：景区状态、天气体感、交通索道、推荐路线与服务导览
  @author AiKiFan
-->
<script setup>
import { ref, onMounted, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { getLanguage, t } from '@/utils/i18n'
import TabBar from '@/components/TabBar/index.vue'
import HomeHero from '@/components/HomeHero/index.vue'
import WeatherCard from '@/components/WeatherCard/index.vue'

const currentLang = ref(getLanguage())

const ESSENTIALS = computed(() => {
  currentLang.value
  return [
    {
      icon: '/static/icons/home/transport.svg',
      title: t('home.parkingTitle'),
      caption: t('home.parkingCaption'),
      path: '/pages/parking/detail',
      tone: 'green',
    },
    {
      icon: '/static/icons/home/cable-car.svg',
      title: t('home.cableTitle'),
      caption: t('home.cableCaption'),
      path: '/pages/scenic/list',
      tone: 'blue',
    },
  ]
})

const SERVICES = computed(() => {
  currentLang.value
  return [
    { icon: '/static/icons/profile/restaurant.svg', label: t('home.restaurantList'), caption: t('home.foodCaption'), path: '/pages/restaurant/list', tone: 'sand' },
    { icon: '/static/icons/home/rank.svg', label: t('home.rankings'), caption: t('home.rankCaption'), path: '/pages/rank/index', tone: 'green' },
    { icon: '/static/icons/profile/guide.svg', label: t('guide.listTitle'), caption: t('home.guideCaption'), path: '/pages/guide/list', tone: 'blue' },
    { icon: '/static/icons/profile/interpreter.svg', label: t('home.interpreters'), caption: t('home.interpreterCaption'), path: '/pages/interpreter/list', tone: 'green' },
    { icon: '/static/icons/tabbar/profile-outdoor.svg', label: t('home.profile'), caption: t('home.profileCaption'), path: '/pages/profile/index', tone: 'sand' },
  ]
})

function goTo(path) {
  const tabBarPaths = ['/pages/index/index', '/pages/search/index', '/pages/favorites/index', '/pages/profile/index']
  if (tabBarPaths.includes(path)) {
    uni.reLaunch({ url: path })
  } else {
    uni.navigateTo({ url: path })
  }
}

function refreshLanguage() {
  currentLang.value = getLanguage()
  uni.setNavigationBarTitle({ title: t('page.index.title') })
}

onMounted(refreshLanguage)
onShow(refreshLanguage)
</script>

<template>
  <view class="home-page" :data-lang="currentLang">
    <HomeHero />
    <WeatherCard />

    <!-- 交通与索道：游客出发前最需要确认的两项信息 -->
    <view class="home-section">
      <view class="section-heading">
        <text class="section-heading__title">{{ t('home.essentials') }}</text>
        <text class="section-heading__subtitle">{{ t('home.essentialsSubtitle') }}</text>
      </view>
      <view class="essential-list">
        <view
          v-for="item in ESSENTIALS"
          :key="item.path"
          class="essential-card"
          hover-class="essential-card--hover"
          @tap="goTo(item.path)"
        >
          <view class="essential-card__icon" :class="`essential-card__icon--${item.tone}`">
            <image class="essential-card__icon-image" :src="item.icon" mode="aspectFit" aria-hidden="true" />
          </view>
          <view class="essential-card__content">
            <text class="essential-card__title">{{ item.title }}</text>
            <text class="essential-card__caption">{{ item.caption }}</text>
          </view>
          <text class="essential-card__arrow">→</text>
        </view>
      </view>
    </view>

    <!-- 推荐路线 -->
    <view class="home-section">
      <view class="section-heading">
        <text class="section-heading__title">{{ t('home.recommendedRoutes') }}</text>
        <text class="section-heading__subtitle">{{ t('home.routeSubtitle') }}</text>
      </view>
      <view class="route-card" @tap="goTo('/pages/guide/list')">
        <view class="route-card__top">
          <text class="route-card__tag">{{ t('home.halfDay') }}</text>
          <text class="route-card__duration">{{ t('home.routeDuration') }}</text>
        </view>
        <text class="route-card__title">{{ t('home.halfDayTitle') }}</text>
        <text class="route-card__description">{{ t('home.halfDayDesc') }}</text>
        <view class="route-card__steps">
          <text class="route-card__step">{{ t('home.routeCable') }}</text>
          <text class="route-card__step-arrow">→</text>
          <text class="route-card__step">{{ t('home.routeBoardwalk') }}</text>
          <text class="route-card__step-arrow">→</text>
          <text class="route-card__step">{{ t('home.routeLake') }}</text>
        </view>
        <view class="route-card__footer">
          <text class="route-card__link">{{ t('home.viewRoute') }}</text>
          <view class="route-card__link-icon">→</view>
        </view>
      </view>
    </view>

    <!-- 服务导览 -->
    <view class="home-section home-section--services">
      <view class="section-heading">
        <text class="section-heading__title">{{ t('home.guideServices') }}</text>
        <text class="section-heading__subtitle">{{ t('home.guideServicesSubtitle') }}</text>
      </view>
      <view class="service-list">
        <view
          v-for="item in SERVICES"
          :key="item.path"
          class="service-card"
          hover-class="service-card--hover"
          @tap="goTo(item.path)"
        >
          <view class="service-card__icon" :class="`service-card__icon--${item.tone}`">
            <image class="service-card__icon-image" :src="item.icon" mode="aspectFit" aria-hidden="true" />
          </view>
          <view class="service-card__content">
            <text class="service-card__label">{{ item.label }}</text>
            <text class="service-card__caption">{{ item.caption }}</text>
          </view>
          <text class="service-card__arrow">›</text>
        </view>
      </view>
    </view>

    <view class="home-footer">
      <text class="home-footer__text">{{ t('home.footerSlogan') }}</text>
    </view>

    <TabBar active="home" :lang="currentLang" />
  </view>
</template>

<style lang="scss" scoped>
@import '@/uni.scss';

.home-page {
  min-height: 100vh;
  padding-bottom: $space-tab-bar;
  padding-bottom: calc(#{$space-tab-bar} + constant(safe-area-inset-bottom));
  padding-bottom: calc(#{$space-tab-bar} + env(safe-area-inset-bottom));
  background-color: $outdoor-bg;
  color: $outdoor-ink;
  font-family: $outdoor-font;
  font-weight: 400;
}

.home-section {
  margin: 48rpx 24rpx 0;
}

.section-heading {
  display: flex;
  flex-direction: column;
  margin-bottom: 24rpx;
  padding: 0 8rpx;

  &__title {
    font-size: 34rpx;
    font-weight: 600;
    line-height: 1.4;
    color: $outdoor-ink;
  }

  &__subtitle {
    margin-top: 8rpx;
    font-size: 22rpx;
    font-weight: 400;
    line-height: 1.5em;
    color: $outdoor-muted;
  }
}

.essential-list {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.essential-card {
  display: flex;
  align-items: center;
  gap: 24rpx;
  padding: 28rpx;
  border-radius: 32rpx;
  background-color: $outdoor-card;
  box-shadow: 0 8rpx 28rpx rgba(47, 107, 85, 0.06);
  transition: transform 200ms ease, opacity 200ms ease;

  &--hover {
    opacity: 0.88;
    transform: scale(0.99);
  }

  &__icon {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 88rpx;
    height: 88rpx;
    border-radius: 28rpx;

    &--green {
      background-color: rgba(47, 107, 85, 0.12);
    }

    &--blue {
      background-color: rgba(111, 147, 168, 0.16);
    }
  }

  &__icon-image {
    width: 44rpx;
    height: 44rpx;
  }

  &__content {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
  }

  &__title {
    font-size: 30rpx;
    font-weight: 600;
    line-height: 1.5em;
  }

  &__caption {
    margin-top: 4rpx;
    font-size: 22rpx;
    line-height: 1.5em;
    color: $outdoor-muted;
  }

  &__arrow {
    padding: 12rpx;
    font-size: 30rpx;
    color: $outdoor-primary;
  }
}

.route-card {
  padding: 32rpx;
  border-radius: 32rpx;
  background: linear-gradient(145deg, #E8DFD0 0%, #F0E9DD 100%);
  box-shadow: 0 12rpx 32rpx rgba(95, 83, 61, 0.08);

  &__top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 24rpx;
  }

  &__tag {
    padding: 10rpx 20rpx;
    border-radius: 999rpx;
    background-color: $outdoor-primary;
    color: #FFFFFF;
    font-size: 20rpx;
    font-weight: 500;
    line-height: 1.5em;
  }

  &__duration {
    font-size: 22rpx;
    font-weight: 500;
    line-height: 1.5em;
    color: $outdoor-text;
  }

  &__title {
    display: block;
    margin-top: 24rpx;
    font-size: 36rpx;
    font-weight: 600;
    line-height: 1.4;
  }

  &__description {
    display: block;
    margin-top: 12rpx;
    font-size: 24rpx;
    line-height: 1.5em;
    color: $outdoor-text;
  }

  &__steps {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12rpx;
    margin-top: 24rpx;
    padding: 20rpx 24rpx;
    border-radius: 24rpx;
    background-color: rgba(255, 255, 255, 0.52);
  }

  &__step {
    font-size: 22rpx;
    font-weight: 500;
    line-height: 1.5em;
    color: $outdoor-primary;
  }

  &__step-arrow {
    font-size: 20rpx;
    color: $outdoor-muted;
  }

  &__footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 24rpx;
  }

  &__link {
    font-size: 24rpx;
    font-weight: 600;
    line-height: 1.5em;
    color: $outdoor-primary;
  }

  &__link-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 56rpx;
    height: 56rpx;
    border-radius: 50%;
    background-color: $outdoor-primary;
    color: #FFFFFF;
    font-size: 26rpx;
  }
}

.service-list {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.service-card {
  display: flex;
  align-items: center;
  gap: 24rpx;
  padding: 24rpx 28rpx;
  border-radius: 32rpx;
  background-color: $outdoor-card;
  box-shadow: 0 8rpx 24rpx rgba(47, 107, 85, 0.05);
  transition: transform 200ms ease, opacity 200ms ease;

  &--hover {
    opacity: 0.88;
    transform: scale(0.99);
  }

  &__icon {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 72rpx;
    height: 72rpx;
    border-radius: 24rpx;

    &--green {
      background-color: rgba(47, 107, 85, 0.1);
    }

    &--blue {
      background-color: rgba(111, 147, 168, 0.14);
    }

    &--sand {
      background-color: rgba(232, 223, 208, 0.7);
    }
  }

  &__icon-image {
    width: 38rpx;
    height: 38rpx;
  }

  &__content {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
  }

  &__label {
    font-size: 28rpx;
    font-weight: 600;
    line-height: 1.5em;
  }

  &__caption {
    margin-top: 4rpx;
    overflow: hidden;
    font-size: 22rpx;
    line-height: 1.5em;
    color: $outdoor-muted;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__arrow {
    padding: 12rpx;
    font-size: 40rpx;
    font-weight: 400;
    line-height: 1;
    color: $outdoor-primary;
  }
}

.home-footer {
  padding: 48rpx 24rpx 24rpx;
  text-align: center;

  &__text {
    font-size: 20rpx;
    letter-spacing: 4rpx;
    line-height: 1.5em;
    color: $outdoor-muted;
  }
}
</style>
