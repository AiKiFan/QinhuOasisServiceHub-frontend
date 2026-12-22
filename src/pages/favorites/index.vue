<!--
 收藏列表页
 展示用户收藏的餐厅、译员和景点
 @author AiKiFan
-->
<script setup>
import { ref, computed, onMounted } from 'vue'
import { getAllFavorites, removeFavorite } from '@/api/favorites'
import { t } from '@/utils/i18n'
import { translateRestaurantCategory } from '@/utils/restaurant'
import { isLoggedIn } from '@/utils/auth'
import TabBar from '@/components/TabBar/index.vue'
import AppNavBar from '@/components/AppNavBar/index.vue'
import AppButton from '@/components/AppButton/index.vue'
import SafeImage from '@/components/SafeImage/index.vue'

/** 收藏类型筛选 */
const filterType = ref('all')

/** 餐厅收藏列表 */
const restaurantFavorites = ref([])
/** 译员收藏列表 */
const interpreterFavorites = ref([])
/** 景点收藏列表 */
const scenicFavorites = ref([])
/** 攻略收藏列表 */
const guideFavorites = ref([])

/** 加载状态 */
const loading = ref(false)

/** 登录引导弹窗 */
const showLoginHint = ref(false)

/** 跳转登录页 */
function goLogin() {
 uni.navigateTo({ url: '/pages/login/index' })
}

/** 筛选标签 */
const filterLabels = computed(() => [
 { key: 'all', label: t('favorites.filter.all') },
 { key: 'restaurant', label: t('favorites.filter.restaurant') },
 { key: 'interpreter', label: t('favorites.filter.interpreter') },
 { key: 'scenic', label: t('favorites.filter.scenic') },
 { key: 'travel_guide', label: t('guide.homeEntry') },
])

/** 总收藏数（用于判断空状态） */
const totalCount = computed(() =>
 restaurantFavorites.value.length +
 interpreterFavorites.value.length +
 scenicFavorites.value.length +
 guideFavorites.value.length
)

/**
 * 加载收藏列表
 */
async function loadFavorites() {
 loading.value = true
 try {
 const res = await getAllFavorites()
 restaurantFavorites.value = res.restaurants || []
 interpreterFavorites.value = res.interpreters || []
 scenicFavorites.value = res.scenicSpots || []
 guideFavorites.value = res.travelGuides || []
 } catch {
 uni.showToast({ title: t('common.loadFailed'), icon: 'none' })
 } finally {
 loading.value = false
 }
}

/**
 * 切换筛选类型
 */
function switchFilter(type) {
 filterType.value = type
}

/**
 * 取消收藏（点亮的五角星 → 直接取消，无需弹窗确认）
 */
async function handleUnfavorite(item) {
 try {
 await removeFavorite(item.type, item.id)
 // 取消成功后从对应列表中移除该项
 if (item.type === 'restaurant') {
 restaurantFavorites.value = restaurantFavorites.value.filter(x => x.id !== item.id)
 } else if (item.type === 'interpreter') {
 interpreterFavorites.value = interpreterFavorites.value.filter(x => x.id !== item.id)
 } else if (item.type === 'scenic') {
 scenicFavorites.value = scenicFavorites.value.filter(x => x.id !== item.id)
 } else if (item.type === 'travel_guide') {
 guideFavorites.value = guideFavorites.value.filter(x => x.id !== item.id)
 }
 uni.showToast({ title: t('favorites.removed'), icon: 'success' })
 } catch {
 // 错误已在 request.js 中处理
 }
}

/**
 * 跳转详情页
 */
function goToDetail(type, id) {
 if (type === 'restaurant') {
 uni.navigateTo({ url: `/pages/restaurant/detail?id=${id}` })
 } else if (type === 'interpreter') {
 uni.navigateTo({ url: `/pages/interpreter/detail?id=${id}` })
 } else if (type === 'scenic') {
 uni.navigateTo({ url: `/pages/scenic/detail?id=${id}` })
 } else if (type === 'travel_guide') {
 uni.navigateTo({ url: `/pages/guide/detail?id=${id}` })
 }
}

onMounted(() => {
 uni.setNavigationBarTitle({ title: t('page.favorites.title') })
 if (!isLoggedIn()) {
 showLoginHint.value = true
 return
 }
 loadFavorites()
})
</script>

<template>
 <view class="favorites-page">
 <AppNavBar :title="t('page.favorites.title')" :show-back="false" />
 <!-- 筛选标签 -->
 <view class="filter-tabs-wrapper">
 <scroll-view class="filter-tabs" scroll-x enable-flex scroll-with-animation>
 <view
 v-for="tab in filterLabels"
 :key="tab.key"
 class="filter-tab"
 :class="{ 'filter-tab--active': filterType === tab.key }"
 @tap="switchFilter(tab.key)"
 >
 <text class="filter-tab__text">{{ tab.label }}</text>
 </view>
 </scroll-view>
 </view>

 <!-- 加载中 -->
 <view v-if="loading" class="loading">
 <text class="loading__text">{{ t('common.loading') }}</text>
 </view>

 <!-- 空状态 -->
 <view v-else-if="totalCount === 0" class="empty">
 <text class="empty__mark">☆</text>
 <text class="empty__text">{{ t('favorites.empty') }}</text>
 <AppButton class="empty__btn" size="sm" pill @tap="() => uni.reLaunch({ url: '/pages/index/index' })">
 {{ t('favorites.goBrowse') }}
 </AppButton>
 </view>

 <!-- 收藏列表 -->
 <view v-else class="favorites-list">
 <!-- 餐厅卡片 -->
 <view
 v-for="item in (filterType === 'all' || filterType === 'restaurant') ? restaurantFavorites : []"
 :key="'restaurant-' + item.id"
 class="favorite-card restaurant-card"
 @tap="goToDetail('restaurant', item.id)"
 >
 <SafeImage
 class="favorite-card__cover"
 :src="item.coverImg"
 mode="aspectFill"
 />
 <view class="favorite-card__info">
 <text class="favorite-card__name">{{ item.displayName }}</text>
 <text class="favorite-card__category">{{ translateRestaurantCategory(item.category, t) }}</text>
 <view class="favorite-card__meta">
 <text class="favorite-card__rating">★ {{ item.rating }}</text>
 <text class="favorite-card__price">¥{{ item.avgPrice }}/人</text>
 </view>
 </view>
 <view class="favorite-card__actions" @tap.stop="handleUnfavorite({ type: 'restaurant', id: item.id })">
 <text class="favorite-card__star">★</text>
 </view>
 </view>

 <!-- 译员卡片 -->
 <view
 v-for="item in (filterType === 'all' || filterType === 'interpreter') ? interpreterFavorites : []"
 :key="'interpreter-' + item.id"
 class="favorite-card interpreter-card"
 @tap="goToDetail('interpreter', item.id)"
 >
 <SafeImage
 class="favorite-card__avatar"
 :src="item.avatar"
 mode="aspectFill"
 />
 <view class="favorite-card__info">
 <text class="favorite-card__name">{{ item.realName || item.nickname }}</text>
 <text class="favorite-card__school">{{ item.school }}</text>
 <view class="favorite-card__meta">
 <text class="favorite-card__rating">★ {{ item.rating }}</text>
 <text class="favorite-card__price">¥{{ item.hourlyRate }}/小时</text>
 </view>
 </view>
 <view class="favorite-card__actions" @tap.stop="handleUnfavorite({ type: 'interpreter', id: item.id })">
 <text class="favorite-card__star">★</text>
 </view>
 </view>

 <!-- 景点卡片 -->
 <view
 v-for="item in (filterType === 'all' || filterType === 'scenic') ? scenicFavorites : []"
 :key="'scenic-' + item.id"
 class="favorite-card scenic-card"
 @tap="goToDetail('scenic', item.id)"
 >
 <SafeImage
 class="favorite-card__cover"
 :src="item.coverImg"
 mode="aspectFill"
 />
 <view class="favorite-card__info">
 <text class="favorite-card__name">{{ item.displayName }}</text>
 <text class="favorite-card__category">{{ item.openingHours || '' }}</text>
 <view class="favorite-card__meta">
 <text class="favorite-card__rating">★ {{ item.rating }}</text>
 <text class="favorite-card__price">{{ item.ticketPrice === 0 ? t('scenic.free') : '¥' + item.ticketPrice }}</text>
 </view>
 </view>
 <view class="favorite-card__actions" @tap.stop="handleUnfavorite({ type: 'scenic', id: item.id })">
 <text class="favorite-card__star">★</text>
 </view>
 </view>

 <!-- 攻略卡片 -->
 <view
 v-for="item in (filterType === 'all' || filterType === 'travel_guide') ? guideFavorites : []"
 :key="'guide-' + item.id"
 class="favorite-card guide-card"
 @tap="goToDetail('travel_guide', item.id)"
 >
 <SafeImage
 class="favorite-card__cover"
 :src="item.coverImg"
 mode="aspectFill"
 />
 <view class="favorite-card__info">
 <text class="favorite-card__name">{{ item.displayTitle || item.title }}</text>
 <text class="favorite-card__category">{{ item.summary || t('guide.list.summaryFallback') }}</text>
 <view class="favorite-card__meta">
 <text class="favorite-card__rating">♥ {{ item.likeCount || 0 }}</text>
 <text class="favorite-card__price">💬 {{ item.commentCount || 0 }}</text>
 </view>
 </view>
 <view class="favorite-card__actions" @tap.stop="handleUnfavorite({ type: 'travel_guide', id: item.id })">
 <text class="favorite-card__star">★</text>
 </view>
 </view>
 </view>

 <!-- 登录引导弹窗 -->
 <view v-if="showLoginHint" class="login-overlay" @tap.self="showLoginHint = false">
 <view class="login-dialog" @tap.stop>
 <image
 class="login-dialog__icon"
 src="/static/icons/brand/qinhu-mark.svg"
 mode="aspectFit"
 :aria-label="t('home.appNameShort')"
 />
 <text class="login-dialog__title">{{ t('common.loginRequired') }}</text>
 <text class="login-dialog__msg">{{ t('favorites.loginRequired') }}</text>
 <AppButton class="login-dialog__btn" block pill @tap="goLogin">{{ t('auth.login') }}</AppButton>
 <AppButton class="login-dialog__btn" variant="ghost" block pill @tap="showLoginHint = false">{{ t('common.cancel') }}</AppButton>
 </view>
 </view>

 <TabBar active="favorites" />
 </view>
</template>

<style lang="scss" scoped src="./outdoor.scss" />

