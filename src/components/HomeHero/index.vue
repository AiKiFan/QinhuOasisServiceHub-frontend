<!--
  首页沉浸式景区 Hero（轻户外版）
  展示真实景点封面、位置、开放状态与景区信息
  @author AiKiFan
-->
<script setup>
import { computed, onMounted, ref } from 'vue'
import { getScenicSpotList } from '@/api/scenic'
import { t } from '@/utils/i18n'
import SafeImage from '@/components/SafeImage/index.vue'
import AppButton from '@/components/AppButton/index.vue'
import AppTag from '@/components/AppTag/index.vue'

const scenic = ref(null)
const loading = ref(true)

/** 未获取到接口数据时仍保留可点击的景区入口 */
const title = computed(() => scenic.value?.displayName || t('home.scenicSpots'))
const openingHours = computed(() => scenic.value?.openingHours || '')

/** 根据接口给出的每日开放时间计算当前状态，不伪造实时闭园通知 */
const isOpen = computed(() => {
  if (!openingHours.value) return null
  const match = openingHours.value.match(/(\d{1,2}):(\d{2})\s*[-–~]\s*(\d{1,2}):(\d{2})/)
  if (!match) return null
  const now = new Date()
  const current = now.getHours() * 60 + now.getMinutes()
  const start = Number(match[1]) * 60 + Number(match[2])
  const end = Number(match[3]) * 60 + Number(match[4])
  return current >= start && current <= end
})

function openDetail() {
  const id = scenic.value?.id
  uni.navigateTo({ url: id ? `/pages/scenic/detail?id=${id}` : '/pages/scenic/list' })
}

async function loadScenic() {
  try {
    const result = await getScenicSpotList(1, 1)
    const list = Array.isArray(result) ? result : (result?.list || [])
    scenic.value = list.length > 0 ? list[0] : null
  } catch {
    scenic.value = null
  } finally {
    loading.value = false
  }
}

onMounted(loadScenic)
</script>

<template>
  <view class="hero">
    <SafeImage
      v-if="scenic?.coverImg"
      class="hero__image"
      :src="scenic.coverImg"
      mode="aspectFill"
      :lazy-load="false"
    />
    <view v-else class="hero__image hero__image--fallback" />
    <view class="hero__shade" />

    <view class="hero__topbar">
      <view class="hero__brand">
        <image
          class="hero__brand-mark"
          src="/static/icons/brand/qinhu-mark.svg"
          mode="aspectFit"
          :aria-label="t('home.appNameShort')"
        />
        <text class="hero__brand-name">{{ t('home.appNameShort') }}</text>
      </view>
      <view class="hero__location-pill">
        <text class="hero__location-dot" />
        <text class="hero__location-text">{{ t('home.location') }}</text>
      </view>
    </view>

    <view class="hero__content">
      <view class="hero__chips">
        <AppTag class="hero__chip" tone="glass">{{ t('home.nationalScenicArea') }}</AppTag>
        <AppTag v-if="isOpen !== null" class="hero__chip hero__chip--status" tone="glass">
          <text class="hero__status-dot" :class="{ 'hero__status-dot--closed': !isOpen }" />
          {{ isOpen ? t('home.openNow') : t('home.closedNow') }}
        </AppTag>
      </view>

      <text class="hero__title">{{ title }}</text>
      <text class="hero__subtitle">{{ t('home.heroSubtitle') }}</text>

      <view class="hero__footer">
        <view v-if="openingHours" class="hero__hours">
          <text class="hero__hours-label">{{ t('home.openingHours') }}</text>
          <text class="hero__hours-value">{{ openingHours }}</text>
        </view>
        <AppButton class="hero__cta" variant="accent" size="sm" pill @tap="openDetail">
          <text class="hero__cta-text">{{ loading ? t('common.loading') : t('home.startExploring') }}</text>
          <text class="hero__cta-arrow">→</text>
        </AppButton>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
@import '@/uni.scss';

.hero {
  position: relative;
  height: 720rpx;
  margin: 16rpx 24rpx 0;
  overflow: hidden;
  border-radius: 32rpx;
  background-color: $outdoor-primary;
  box-shadow: 0 16rpx 48rpx rgba(34, 62, 50, 0.16);
  color: #FFFFFF;
  font-family: $outdoor-font;

  &__image,
  &__shade {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }

  &__image--fallback {
    background: linear-gradient(145deg, #6F93A8 0%, #2F6B55 72%);
  }

  &__shade {
    background: linear-gradient(180deg, rgba(15, 30, 24, 0.22) 0%, rgba(15, 30, 24, 0.04) 36%, rgba(15, 30, 24, 0.82) 100%);
  }

  &__topbar {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 24rpx;
    padding: calc(env(safe-area-inset-top) + 24rpx) 24rpx 0;
  }

  &__brand {
    display: flex;
    align-items: center;
    gap: 12rpx;
  }

  &__brand-mark {
    width: 48rpx;
    height: 48rpx;
    border-radius: 14rpx;
    background-color: rgba(255, 255, 255, 0.92);
    box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.12);
  }

  &__brand-name {
    font-family: $outdoor-font-display;
    font-size: 28rpx;
    font-weight: 600;
    letter-spacing: 1rpx;
    text-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.2);
  }

  &__location-pill {
    display: flex;
    align-items: center;
    gap: 8rpx;
    padding: 12rpx 20rpx;
    border: 1rpx solid rgba(255, 255, 255, 0.28);
    border-radius: 999rpx;
    background-color: rgba(25, 46, 37, 0.28);
    backdrop-filter: blur(16rpx);
  }

  &__location-dot {
    width: 10rpx;
    height: 10rpx;
    border-radius: 50%;
    background-color: #FFFFFF;
  }

  &__location-text {
    font-size: 22rpx;
    font-weight: 500;
  }

  &__content {
    position: absolute;
    right: 0;
    bottom: 0;
    left: 0;
    padding: 32rpx;
  }

  &__chips {
    display: flex;
    flex-wrap: wrap;
    gap: 12rpx;
    margin-bottom: 20rpx;
  }

  &__chip {
    display: flex;
    align-items: center;
    gap: 8rpx;
    padding: 10rpx 18rpx;
    border: 1rpx solid rgba(255, 255, 255, 0.26);
    border-radius: 999rpx;
    background-color: rgba(255, 255, 255, 0.16);
    backdrop-filter: blur(16rpx);
    font-size: 20rpx;
    font-weight: 500;
    line-height: 1.5em;
  }

  &__status-dot {
    width: 12rpx;
    height: 12rpx;
    border-radius: 50%;
    background-color: #A7D7B9;

    &--closed {
      background-color: #E8DFD0;
    }
  }

  &__title {
    display: -webkit-box;
    overflow: hidden;
    font-family: $outdoor-font-display;
    font-size: 48rpx;
    font-weight: 600;
    letter-spacing: -1rpx;
    line-height: 1.3;
    text-shadow: 0 4rpx 20rpx rgba(0, 0, 0, 0.18);
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }

  &__subtitle {
    display: block;
    margin-top: 12rpx;
    font-size: 24rpx;
    font-weight: 400;
    line-height: 1.5em;
    color: rgba(255, 255, 255, 0.82);
  }

  &__footer {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 24rpx;
    margin-top: 32rpx;
  }

  &__hours {
    display: flex;
    flex-direction: column;
    gap: 4rpx;
  }

  &__hours-label {
    font-size: 20rpx;
    font-weight: 400;
    line-height: 1.5em;
    color: rgba(255, 255, 255, 0.7);
  }

  &__hours-value {
    font-size: 26rpx;
    font-weight: 500;
    line-height: 1.5em;
  }

  &__cta {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: 12rpx;
    padding: 20rpx 24rpx;
    border-radius: 999rpx;
    background-color: $outdoor-cta;
    box-shadow: 0 8rpx 24rpx rgba(99, 48, 20, 0.2);
    transition: transform 200ms ease, opacity 200ms ease;

    &--hover {
      opacity: 0.9;
      transform: scale(0.98);
    }
  }

  &__cta-text,
  &__cta-arrow {
    font-size: 24rpx;
    font-weight: 600;
    line-height: 1.5em;
    color: #FFFFFF;
  }
}
</style>
