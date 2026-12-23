<!--
  景点列表页
  @author AiKiFan
-->
<script setup>
import { ref, onMounted } from 'vue'
import { t } from '@/utils/i18n'
import { getScenicSpotList } from '@/api/scenic'
import { appendUniqueById, hasMorePages, normalizePageResult } from '@/utils/pagination'
import TabBar from '@/components/TabBar/index.vue'
import SafeImage from '@/components/SafeImage/index.vue'

/** 景点列表 */
const spotList = ref([])
/** 加载状态 */
const loading = ref(false)
/** 加载更多状态 */
const loadingMore = ref(false)
/** 首屏加载失败状态 */
const hasError = ref(false)
/** 是否有更多数据 */
const hasMore = ref(true)
/** 当前页码 */
const page = ref(1)
/** 总数 */
const total = ref(0)
/** 每页数量 */
const PAGE_SIZE = 10

/**
 * 加载景点列表
 */
async function loadSpots(refresh = true) {
  if (refresh) {
    page.value = 1
    spotList.value = []
    total.value = 0
    hasMore.value = true
    hasError.value = false
    loading.value = true
    loadingMore.value = false
  } else {
    if (loadingMore.value || !hasMore.value) return
    loadingMore.value = true
  }

  const requestPage = refresh ? 1 : page.value + 1
  try {
    const result = await getScenicSpotList(requestPage, PAGE_SIZE)
    const { list, total: backendTotal } = normalizePageResult(result)
    const nextList = refresh ? list : appendUniqueById(spotList.value, list)
    spotList.value = nextList
    total.value = backendTotal
    page.value = requestPage
    hasMore.value = hasMorePages(backendTotal, nextList.length)
  } catch {
    if (refresh) hasError.value = true
  } finally {
    loading.value = false
    loadingMore.value = false
  }
}

/**
 * 下拉刷新
 */
function onPullDownRefresh() {
  loadSpots(true).finally(() => uni.stopPullDownRefresh())
}

/**
 * 上拉加载更多
 */
function onReachBottom() {
  if (!hasMore.value || loadingMore.value) return
  loadSpots(false)
}

/**
 * 跳转景点详情
 */
function goToDetail(id) {
  uni.navigateTo({ url: `/pages/scenic/detail?id=${id}` })
}

onMounted(() => {
  uni.setNavigationBarTitle({ title: t('page.scenicList.title') })
  loadSpots()
})
</script>

<template>
  <view class="scenic-page">
    <!-- 加载状态 -->
    <view v-if="loading" class="status">
      <text class="status__text">{{ t('common.loading') }}</text>
    </view>

    <!-- 景点列表 -->
    <view v-else-if="spotList.length > 0" class="scenic-list">
      <view
        v-for="spot in spotList"
        :key="spot.id"
        class="scenic-card"
        @tap="goToDetail(spot.id)"
      >
        <SafeImage
          class="scenic-card__cover"
          :src="spot.coverImg"
          mode="aspectFill"
        />
        <view class="scenic-card__info">
          <text class="scenic-card__name">{{ spot.displayName }}</text>
          <view class="scenic-card__meta">
            <text class="scenic-card__rating">⭐ {{ spot.rating }}</text>
            <text class="scenic-card__price">
              {{ spot.ticketPrice > 0 ? '¥' + spot.ticketPrice : t('scenic.free') }}
            </text>
          </view>
          <text class="scenic-card__hours">{{ spot.openingHours }}</text>
        </view>
      </view>

      <!-- 加载更多 -->
      <view v-if="hasMore" class="load-more" @tap="loadSpots(false)">
        <text class="load-more__text">{{ loadingMore ? t('common.loading') : t('common.loadMore') }}</text>
      </view>
      <view v-else class="load-more">
        <text class="load-more__text">{{ t('common.noMore') }}</text>
      </view>
    </view>

    <!-- 加载失败 -->
    <view v-else-if="hasError" class="empty">
      <text class="empty__icon">!</text>
      <text class="empty__text">{{ t('common.loadFailed') }}</text>
      <text class="empty__retry" @tap="loadSpots(true)">{{ t('common.retry') }}</text>
    </view>

    <!-- 空状态 -->
    <view v-else class="empty">
      <text class="empty__icon">🏔️</text>
      <text class="empty__text">{{ t('scenic.empty') }}</text>
    </view>

    <!-- 底部 TabBar -->
    <TabBar active="home" />
  </view>
</template>

<style lang="scss" scoped>
@import '@/uni.scss';

.scenic-page {
  min-height: 100vh;
  background-color: $color-bg-page;
  padding-bottom: $space-tab-bar;
  padding-bottom: calc(#{$space-tab-bar} + constant(safe-area-inset-bottom));
  padding-bottom: calc(#{$space-tab-bar} + env(safe-area-inset-bottom));
}

.status {
  display: flex;
  justify-content: center;
  padding: 120rpx 0;

  &__text {
    font-size: 28rpx;
    color: $color-text-hint;
  }
}

.scenic-list {
  padding: 20rpx 24rpx;
}

.scenic-card {
  display: flex;
  background-color: $color-bg-card;
  border-radius: 16rpx;
  margin-bottom: 20rpx;
  overflow: hidden;
  box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.06);

  &__cover {
    width: 200rpx;
    height: 160rpx;
    flex-shrink: 0;
  }

  &__info {
    flex: 1;
    padding: 20rpx;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }

  &__name {
    font-size: 30rpx;
    font-weight: 600;
    color: $color-text-primary;
  }

  &__meta {
    display: flex;
    align-items: center;
    gap: 16rpx;
  }

  &__rating {
    font-size: 24rpx;
    color: $color-primary;
  }

  &__price {
    font-size: 26rpx;
    color: $color-primary;
    font-weight: 500;
  }

  &__hours {
    font-size: 22rpx;
    color: $color-text-hint;
  }
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 30rpx 0;

  &__text {
    font-size: 24rpx;
    color: $color-text-hint;
  }
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 200rpx 0;

  &__icon {
    font-size: 100rpx;
    margin-bottom: 20rpx;
  }

  &__text {
    font-size: 28rpx;
    color: $color-text-hint;
  }

  &__retry {
    margin-top: 24rpx;
    padding: 12rpx 36rpx;
    border-radius: 32rpx;
    color: #fff;
    background-color: $color-primary;
    font-size: 24rpx;
  }
}</style>