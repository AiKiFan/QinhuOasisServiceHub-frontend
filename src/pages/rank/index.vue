<!--
  餐厅人气排行榜页面
  @author AiKiFan
-->
<script setup>
import { ref, onMounted } from 'vue'
import { getRestaurantRank } from '@/api/restaurant'
import { t } from '@/utils/i18n'
import { translateRestaurantCategory } from '@/utils/restaurant'
import TabBar from '@/components/TabBar/index.vue'
import AppNavBar from '@/components/AppNavBar/index.vue'
import AppButton from '@/components/AppButton/index.vue'
import SafeImage from '@/components/SafeImage/index.vue'

/** 排行榜数据列表 */
const rankList = ref([])
/** 加载状态 */
const loading = ref(false)
/** 是否加载失败 */
const hasError = ref(false)

/** 前三名排名徽章颜色映射 */
const RANK_BADGE_COLORS = {
  1: '#FFB22C',
  2: '#9BA3AF',
  3: '#C87941',
}

/** 第四名及之后的默认徽章颜色 */
const RANK_BADGE_DEFAULT_COLOR = '#2F6B55'

/**
 * 根据排名返回徽章背景色
 * @param {number} rank
 * @returns {string}
 */
function getRankBadgeColor(rank) {
  return RANK_BADGE_COLORS[rank] ?? RANK_BADGE_DEFAULT_COLOR
}

/**
 * 跳转餐厅详情页
 * @param {number} id
 */
function goToDetail(id) {
  uni.navigateTo({ url: `/pages/restaurant/detail?id=${id}` })
}

/**
 * 加载排行榜数据
 */
async function loadRankList() {
  loading.value = true
  hasError.value = false
  try {
    rankList.value = await getRestaurantRank()
  } catch {
    hasError.value = true
  } finally {
    loading.value = false
  }
}

/** 下拉刷新 */
function onPullDownRefresh() {
  loadRankList().finally(() => uni.stopPullDownRefresh())
}

onMounted(() => {
  uni.setNavigationBarTitle({ title: t('page.rank.title') })
  loadRankList()
})
</script>

<template>
  <view class="rank-page">
    <AppNavBar :title="t('page.rank.title')" show-back />
    <!-- 页面头部横幅 -->
    <view class="rank-header">
      <text class="rank-header__title">{{ t('rank.title') }}</text>
      <text class="rank-header__subtitle">{{ t('common.all') }}</text>
    </view>

    <!-- 加载中状态 -->
    <view v-if="loading" class="rank-status">
      <text class="rank-status__text">{{ t('common.loading') }}</text>
    </view>

    <!-- 加载失败状态 -->
    <view v-else-if="hasError" class="rank-status">
      <text class="rank-status__text">{{ t('common.loadFailed') }}</text>
      <AppButton class="rank-status__retry-btn" size="sm" pill @tap="loadRankList">{{ t('common.retry') }}</AppButton>
    </view>

    <!-- 排行榜列表 -->
    <view v-else class="rank-list">
      <view
        v-for="item in rankList"
        :key="item.id"
        class="rank-card"
        :class="{ 'rank-card--top3': item.rank <= 3 }"
        @tap="goToDetail(item.id)"
      >
        <!-- 排名徽章 -->
        <view
          class="rank-card__badge"
          :style="{ backgroundColor: getRankBadgeColor(item.rank) }"
        >
          <text class="rank-card__badge-text">{{ item.rank }}</text>
        </view>

        <!-- 封面图 -->
        <SafeImage
          class="rank-card__cover"
          :src="item.coverImg"
          mode="aspectFill"
          :lazy-load="true"
        />

        <!-- 文字信息区 -->
        <view class="rank-card__info">
          <text class="rank-card__name">{{ item.displayName }}</text>

          <view class="rank-card__meta">
            <text class="rank-card__category">{{ translateRestaurantCategory(item.category, t) }}</text>
            <text class="rank-card__reviews">{{ item.reviewCount }} {{ t('rank.reviewCount') }}</text>
          </view>

          <view class="rank-card__bottom">
            <text class="rank-card__score">{{ item.sortScore.toFixed(1) }}</text>
            <view class="rank-card__rating">
              <text class="rank-card__star">★</text>
              <text class="rank-card__rating-val">{{ item.rating }}</text>
            </view>
          </view>
        </view>
      </view>
    </view>

    <!-- 底部 TabBar -->
    <TabBar active="home" />
  </view>
</template>

<style lang="scss" scoped src="./outdoor.scss" />
