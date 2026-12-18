<!-- 攻略列表页 -->
<script setup>
import { computed, onMounted, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { getGuideList } from '@/api/guide'
import { isLoggedIn } from '@/utils/auth'
import { getLanguage, t } from '@/utils/i18n'
import SafeImage from '@/components/SafeImage/index.vue'

const currentLang = ref(getLanguage())
const currentType = ref(undefined)
const list = ref([])
const loading = ref(false)
const loadingMore = ref(false)
const page = ref(1)
const total = ref(0)

const tabs = computed(() => {
  currentLang.value
  return [
    { key: undefined, label: t('guide.list.all') },
    { key: 1, label: t('guide.list.official') },
    { key: 2, label: t('guide.list.tourist') },
  ]
})

const hasMore = computed(() => list.value.length < total.value)

function refreshLanguage() {
  currentLang.value = getLanguage()
  uni.setNavigationBarTitle({ title: t('guide.listTitle') })
}

async function loadList(reset = true) {
  if (reset) {
    page.value = 1
    loading.value = true
  } else {
    if (loadingMore.value || !hasMore.value) {
      return
    }
    loadingMore.value = true
  }

  try {
    const result = await getGuideList(currentType.value, page.value, 10)
    const currentList = result?.list || []
    total.value = result?.total || 0
    list.value = reset ? currentList : list.value.concat(currentList)
    page.value = reset ? 2 : page.value + 1
  } finally {
    loading.value = false
    loadingMore.value = false
  }
}

function switchType(type) {
  if (currentType.value === type) {
    return
  }
  currentType.value = type
  loadList(true)
}

function goDetail(id) {
  uni.navigateTo({ url: `/pages/guide/detail?id=${id}` })
}

function goPublish() {
  if (!isLoggedIn()) {
    uni.navigateTo({ url: '/pages/login/index' })
    return
  }
  uni.navigateTo({ url: '/pages/guide/publish' })
}

function typeLabel(type) {
  return type === 1 ? t('guide.list.official') : t('guide.list.tourist')
}

onMounted(() => {
  refreshLanguage()
  loadList()
})

onShow(() => {
  refreshLanguage()
})

function onPullDownRefresh() {
  loadList().finally(() => uni.stopPullDownRefresh())
}
</script>

<template>
  <view class="guide-page">
    <view class="guide-header">
      <view class="guide-header__text">
        <text class="guide-header__title">{{ t('guide.listTitle') }}</text>
        <text class="guide-header__subtitle">{{ t('guide.list.subtitle') }}</text>
      </view>
      <view class="publish-btn" hover-class="publish-btn--hover" @tap="goPublish">
        <image class="publish-btn__plus" src="/static/icons/guide/plus.svg" mode="aspectFit" aria-hidden="true" />
        <text class="publish-btn__text">{{ t('guide.list.publish') }}</text>
      </view>
    </view>

    <scroll-view class="tabs" scroll-x enable-flex>
      <view
        v-for="tab in tabs"
        :key="String(tab.key)"
        class="tab"
        :class="{ 'tab--active': currentType === tab.key }"
        @tap="switchType(tab.key)"
      >
        <text>{{ tab.label }}</text>
      </view>
    </scroll-view>

    <view v-if="loading" class="state">
      <text>{{ t('common.loading') }}</text>
    </view>
    <view v-else-if="list.length === 0" class="state empty-state">
      <view class="empty-state__mark">
        <image class="empty-state__icon" src="/static/icons/profile/guide.svg" mode="aspectFit" aria-hidden="true" />
      </view>
      <text class="empty-state__title">{{ t('guide.list.emptyTitle') }}</text>
      <text class="empty-state__tip">{{ t('guide.list.emptyTip') }}</text>
    </view>
    <view v-else class="guide-list">
      <view v-for="item in list" :key="item.id" class="guide-card" hover-class="guide-card--hover" @tap="goDetail(item.id)">
        <SafeImage class="guide-card__cover" :src="item.coverImg" mode="aspectFill" />
        <view class="guide-card__body">
          <view class="guide-card__topline">
            <text class="guide-card__type">{{ typeLabel(item.postType) }}</text>
            <text class="guide-card__date">{{ (item.createTime || '').slice(0, 10) }}</text>
          </view>
          <text class="guide-card__title">{{ item.displayTitle || item.title }}</text>
          <text class="guide-card__summary">{{ item.summary || t('guide.list.summaryFallback') }}</text>
          <view class="guide-card__footer">
            <text class="author">{{ item.authorNickname || t('guide.list.authorFallback') }}</text>
            <view class="metrics">
              <view class="metric">
                <image class="metric__icon" src="/static/icons/guide/eye.svg" mode="aspectFit" aria-hidden="true" />
                <text class="metric__value">{{ item.viewCount || 0 }}</text>
              </view>
              <view class="metric">
                <image class="metric__icon" src="/static/icons/guide/heart.svg" mode="aspectFit" aria-hidden="true" />
                <text class="metric__value">{{ item.likeCount || 0 }}</text>
              </view>
              <view class="metric">
                <image class="metric__icon" src="/static/icons/guide/comment.svg" mode="aspectFit" aria-hidden="true" />
                <text class="metric__value">{{ item.commentCount || 0 }}</text>
              </view>
            </view>
          </view>
        </view>
      </view>
      <view class="load-more" @tap="loadList(false)">
        <text>{{ loadingMore ? t('common.loading') : (hasMore ? t('common.loadMore') : t('common.noMore')) }}</text>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
@import '@/uni.scss';

.guide-page {
  min-height: 100vh;
  padding-bottom: 48rpx;
  background-color: $outdoor-bg;
  color: $outdoor-ink;
  font-family: $outdoor-font;
}

.guide-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24rpx;
  margin: 24rpx 24rpx 8rpx;
  padding: 36rpx 28rpx;
  border-radius: $radius-card;
  background: linear-gradient(135deg, rgba(232, 223, 208, 0.62) 0%, rgba(111, 147, 168, 0.14) 100%);
  box-shadow: $shadow-card;

  &__text {
    flex: 1;
    min-width: 0;
  }

  &__title {
    display: block;
    color: $outdoor-ink;
    font-family: $outdoor-font-display;
    font-size: 40rpx;
    font-weight: 600;
    letter-spacing: -1rpx;
    line-height: 1.3;
  }

  &__subtitle {
    display: block;
    margin-top: 10rpx;
    color: $outdoor-text;
    font-size: 23rpx;
    line-height: 1.45;
  }
}

.publish-btn {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  padding: 14rpx 22rpx;
  border-radius: $radius-pill;
  background-color: $outdoor-primary;
  color: #FFFFFF;
  font-size: 24rpx;
  font-weight: 500;
  line-height: 1;
  box-shadow: 0 8rpx 20rpx rgba(47, 107, 85, 0.16);
  transition: opacity $duration-fast ease;

  &--hover {
    opacity: 0.88;
  }

  &__plus {
    display: block;
    width: 24rpx;
    height: 24rpx;
  }

  &__text {
    display: block;
    line-height: 24rpx;
    white-space: nowrap;
  }
}

.tabs {
  box-sizing: border-box;
  padding: 20rpx 24rpx 12rpx;
  white-space: nowrap;
}

.tab {
  display: inline-flex;
  margin-right: 12rpx;
  padding: 12rpx 26rpx;
  border-radius: $radius-pill;
  background-color: rgba(255, 255, 255, 0.72);
  color: $outdoor-text;
  font-size: 25rpx;
  transition: background-color $duration-fast ease, color $duration-fast ease;
}

.tab--active {
  background-color: $outdoor-primary;
  color: #FFFFFF;
  box-shadow: 0 6rpx 16rpx rgba(47, 107, 85, 0.14);
}

.guide-list {
  padding: 8rpx 24rpx 0;
}

.guide-card {
  display: flex;
  min-height: 220rpx;
  margin-bottom: 24rpx;
  overflow: hidden;
  border-radius: $radius-card;
  background-color: $outdoor-card;
  box-shadow: $shadow-card;
  transition: opacity $duration-fast ease, transform $duration-fast ease;

  &--hover {
    opacity: 0.92;
    transform: scale(0.99);
  }

  &__cover {
    flex: 0 0 208rpx;
    width: 208rpx;
    height: 220rpx;
    background-color: rgba(111, 147, 168, 0.12);
  }

  &__body {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    padding: 22rpx 22rpx 20rpx;
  }

  &__topline,
  &__footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12rpx;
  }

  &__type {
    padding: 4rpx 12rpx;
    border-radius: 8rpx;
    background-color: $color-primary-light;
    color: $outdoor-primary;
    font-size: 20rpx;
    font-weight: 500;
  }

  &__date {
    color: $outdoor-muted;
    font-size: 20rpx;
  }

  &__title {
    display: block;
    margin-top: 14rpx;
    overflow: hidden;
    color: $outdoor-ink;
    font-family: $outdoor-font-display;
    font-size: 28rpx;
    font-weight: 600;
    line-height: 1.4;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__summary {
    display: -webkit-box;
    margin-top: 8rpx;
    overflow: hidden;
    color: $outdoor-text;
    font-size: 22rpx;
    line-height: 1.45;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }

  &__footer {
    margin-top: auto;
    padding-top: 12rpx;
  }
}

.author {
  max-width: 140rpx;
  overflow: hidden;
  color: $outdoor-muted;
  font-size: 20rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.metrics {
  display: flex;
  align-items: center;
  gap: 14rpx;
}

.metric {
  display: inline-flex;
  align-items: center;
  gap: 4rpx;

  &__icon {
    width: 22rpx;
    height: 22rpx;
  }

  &__value {
    color: $outdoor-muted;
    font-size: 20rpx;
    line-height: 1;
  }
}

.load-more {
  padding: 20rpx;
  color: $outdoor-muted;
  font-size: 23rpx;
  text-align: center;
}

.state {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin: 48rpx 24rpx 0;
  padding: 80rpx 32rpx;
  border-radius: $radius-card;
  background-color: $outdoor-card;
  box-shadow: $shadow-card;
  color: $outdoor-text;
  font-size: 26rpx;
}

.empty-state {
  &__mark {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 112rpx;
    height: 112rpx;
    margin-bottom: 24rpx;
    border-radius: 32rpx;
    background-color: rgba(47, 107, 85, 0.08);
  }

  &__icon {
    width: 56rpx;
    height: 56rpx;
  }

  &__title {
    color: $outdoor-ink;
    font-size: 30rpx;
    font-weight: 600;
  }

  &__tip {
    margin-top: 12rpx;
    color: $outdoor-muted;
    font-size: 23rpx;
    text-align: center;
  }
}
</style>
