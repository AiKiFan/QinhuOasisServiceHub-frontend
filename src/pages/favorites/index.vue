<!--
 收藏列表页
 展示用户收藏的餐厅、译员、景点和攻略，支持分类分页与取消收藏撤销
 @author AiKiFan
-->
<script setup>
import { ref, computed, reactive, onMounted, onUnmounted } from 'vue'
import { onReachBottom } from '@dcloudio/uni-app'
import { getFavoritesByType, addFavorite, removeFavorite } from '@/api/favorites'
import { t } from '@/utils/i18n'
import { translateRestaurantCategory } from '@/utils/restaurant'
import { isLoggedIn } from '@/utils/auth'
import { appendUniqueById, hasMorePages, normalizePageResult } from '@/utils/pagination'
import TabBar from '@/components/TabBar/index.vue'
import AppNavBar from '@/components/AppNavBar/index.vue'
import AppButton from '@/components/AppButton/index.vue'
import SafeImage from '@/components/SafeImage/index.vue'

/** 收藏类型筛选 */
const filterType = ref('all')
/** 每页条数 */
const FAVORITE_PAGE_SIZE = 20
/** 收藏类型列表 */
const FAVORITE_TYPES = ['restaurant', 'interpreter', 'scenic', 'travel_guide']

function createTypeState() {
  return {
    list: [],
    page: 0,
    total: 0,
    hasMore: false,
    loaded: false,
    loading: false,
    loadingMore: false,
    error: false,
  }
}

/** 各收藏类型独立分页状态 */
const states = reactive({
  restaurant: createTypeState(),
  interpreter: createTypeState(),
  scenic: createTypeState(),
  travel_guide: createTypeState(),
})

/** 全部 tab 的加载状态 */
const allLoading = ref(false)
const allLoadingMore = ref(false)
const allError = ref(false)

/** 登录引导弹窗 */
const showLoginHint = ref(false)

/** 取消收藏撤销提示 */
const undoState = ref({ visible: false, item: null, type: '', timer: null })
const removingKey = ref('')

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

/** 各类型列表（模板按类型分组渲染） */
const restaurantFavorites = computed(() => states.restaurant.list)
const interpreterFavorites = computed(() => states.interpreter.list)
const scenicFavorites = computed(() => states.scenic.list)
const guideFavorites = computed(() => states.travel_guide.list)

/** 总收藏数 */
const totalCount = computed(() =>
  FAVORITE_TYPES.reduce((sum, type) => sum + states[type].total, 0)
)

/** 当前 tab 收藏数 */
const currentCount = computed(() =>
  filterType.value === 'all' ? totalCount.value : states[filterType.value].total
)

/** 当前 tab 加载状态 */
const currentLoading = computed(() =>
  filterType.value === 'all' ? allLoading.value : states[filterType.value].loading
)

/** 当前 tab 加载更多状态 */
const currentLoadingMore = computed(() =>
  filterType.value === 'all' ? allLoadingMore.value : states[filterType.value].loadingMore
)

/** 当前 tab 错误状态 */
const currentError = computed(() =>
  filterType.value === 'all' ? allError.value : states[filterType.value].error
)

/** 当前 tab 是否还有更多 */
const hasMore = computed(() =>
  filterType.value === 'all'
    ? FAVORITE_TYPES.some(type => states[type].hasMore)
    : states[filterType.value].hasMore
)

/** 应用一页数据到指定类型状态 */
function applyTypePage(type, list, total, page, refresh) {
  const state = states[type]
  const nextList = refresh ? list : appendUniqueById(state.list, list)
  state.list = nextList
  state.page = page
  state.total = total
  state.hasMore = hasMorePages(total, nextList.length)
  state.loaded = true
  state.error = false
}

/** 单个类型加载一页 */
async function loadSingleType(type, page, refresh) {
  const state = states[type]
  if (refresh) {
    state.loading = true
    state.loadingMore = false
    state.error = false
  } else {
    if (state.loadingMore || !state.hasMore) return
    state.loadingMore = true
  }
  try {
    const res = await getFavoritesByType(type, page, FAVORITE_PAGE_SIZE)
    const { list, total } = normalizePageResult(res)
    applyTypePage(type, list, total, page, refresh)
  } catch {
    if (refresh) {
      state.list = []
      state.total = 0
      state.page = 0
      state.hasMore = false
      state.loaded = true
      state.error = true
    }
  } finally {
    state.loading = false
    state.loadingMore = false
  }
}

/** 全部 tab 加载一页（并行拉取各类型当前页） */
async function loadAllTypes(refresh) {
  if (refresh) {
    allLoading.value = true
    allLoadingMore.value = false
    allError.value = false
    FAVORITE_TYPES.forEach(type => {
      Object.assign(states[type], createTypeState())
    })
  } else {
    if (allLoadingMore.value || !hasMore.value) return
    allLoadingMore.value = true
  }

  const targetTypes = refresh
    ? FAVORITE_TYPES
    : FAVORITE_TYPES.filter(type => states[type].hasMore)
  if (targetTypes.length === 0) {
    allLoading.value = false
    allLoadingMore.value = false
    return
  }

  const pages = Object.fromEntries(
    targetTypes.map(type => [type, refresh ? 1 : states[type].page + 1])
  )

  try {
    const settled = await Promise.allSettled(
      targetTypes.map(type => getFavoritesByType(type, pages[type], FAVORITE_PAGE_SIZE))
    )
    const failedCount = settled.filter(item => item.status === 'rejected').length
    if (refresh && failedCount > 0) {
      allError.value = true
      return
    }
    settled.forEach((item, index) => {
      if (item.status !== 'fulfilled') return
      const type = targetTypes[index]
      const { list, total } = normalizePageResult(item.value)
      applyTypePage(type, list, total, pages[type], refresh)
    })
  } finally {
    allLoading.value = false
    allLoadingMore.value = false
  }
}

/** 加载当前 tab */
function loadCurrent(refresh) {
  if (filterType.value === 'all') return loadAllTypes(refresh)
  return loadSingleType(filterType.value, refresh ? 1 : states[filterType.value].page + 1, refresh)
}

/** 加载更多 */
function loadMore() {
  if (currentLoading.value || currentLoadingMore.value || !hasMore.value) return
  loadCurrent(false)
}

/** 切换筛选类型（未加载过的类型懒加载第一页） */
function switchFilter(type) {
  filterType.value = type
  if (type === 'all') {
    if (!states.restaurant.loaded && !allLoading.value) loadAllTypes(true)
    return
  }
  if (!states[type].loaded) loadSingleType(type, 1, true)
}

function clearUndoTimer() {
  if (undoState.value.timer) {
    clearTimeout(undoState.value.timer)
    undoState.value.timer = null
  }
}

/** 取消收藏，提供 3 秒内撤销 */
async function handleUnfavorite(type, item) {
  const key = `${type}-${item.id}`
  if (removingKey.value === key) return
  removingKey.value = key
  try {
    await removeFavorite(type, item.id)
    const state = states[type]
    state.list = state.list.filter(x => x.id !== item.id)
    state.total = Math.max(0, state.total - 1)
    state.hasMore = hasMorePages(state.total, state.list.length)

    clearUndoTimer()
    undoState.value = {
      visible: true,
      item,
      type,
      timer: setTimeout(() => {
        undoState.value.visible = false
        undoState.value.item = null
        undoState.value.timer = null
      }, 3000),
    }
  } catch {
    // 错误已在 request.js 中处理
  } finally {
    removingKey.value = ''
  }
}

/** 撤销取消收藏 */
async function undoUnfavorite() {
  const { type, item } = undoState.value
  if (!type || !item) return
  clearUndoTimer()
  try {
    await addFavorite(type, item.id)
    const state = states[type]
    if (!state.list.some(x => x.id === item.id)) {
      state.list = [item, ...state.list]
    }
    state.total += 1
    state.hasMore = hasMorePages(state.total, state.list.length)
    undoState.value.visible = false
    undoState.value.item = null
  } catch {
    // 错误已在 request.js 中处理
  }
}

/** 跳转详情页 */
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
  loadAllTypes(true)
})

onReachBottom(() => {
  if (showLoginHint.value) return
  loadMore()
})

onUnmounted(() => {
  clearUndoTimer()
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
    <view v-if="currentLoading" class="loading">
      <text class="loading__text">{{ t('common.loading') }}</text>
    </view>

    <!-- 加载失败 -->
    <view v-else-if="currentError" class="empty">
      <text class="empty__mark">!</text>
      <text class="empty__text">{{ t('common.loadFailed') }}</text>
      <AppButton class="empty__btn" size="sm" pill @tap="loadCurrent(true)">{{ t('common.retry') }}</AppButton>
    </view>

    <!-- 空状态 -->
    <view v-else-if="currentCount === 0" class="empty">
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
        <SafeImage class="favorite-card__cover" :src="item.coverImg" mode="aspectFill" />
        <view class="favorite-card__info">
          <text class="favorite-card__name">{{ item.displayName }}</text>
          <text class="favorite-card__category">{{ translateRestaurantCategory(item.category, t) }}</text>
          <view class="favorite-card__meta">
            <text class="favorite-card__rating">★ {{ item.rating }}</text>
            <text class="favorite-card__price">¥{{ item.avgPrice }}/人</text>
          </view>
        </view>
        <view class="favorite-card__actions" @tap.stop="handleUnfavorite('restaurant', item)">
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
        <SafeImage class="favorite-card__avatar" :src="item.avatar" mode="aspectFill" />
        <view class="favorite-card__info">
          <text class="favorite-card__name">{{ item.realName || item.nickname }}</text>
          <text class="favorite-card__school">{{ item.school }}</text>
          <view class="favorite-card__meta">
            <text class="favorite-card__rating">★ {{ item.rating }}</text>
            <text class="favorite-card__price">¥{{ item.hourlyRate }}/小时</text>
          </view>
        </view>
        <view class="favorite-card__actions" @tap.stop="handleUnfavorite('interpreter', item)">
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
        <SafeImage class="favorite-card__cover" :src="item.coverImg" mode="aspectFill" />
        <view class="favorite-card__info">
          <text class="favorite-card__name">{{ item.displayName }}</text>
          <text class="favorite-card__category">{{ item.openingHours || '' }}</text>
          <view class="favorite-card__meta">
            <text class="favorite-card__rating">★ {{ item.rating }}</text>
            <text class="favorite-card__price">{{ item.ticketPrice === 0 ? t('scenic.free') : '¥' + item.ticketPrice }}</text>
          </view>
        </view>
        <view class="favorite-card__actions" @tap.stop="handleUnfavorite('scenic', item)">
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
        <SafeImage class="favorite-card__cover" :src="item.coverImg" mode="aspectFill" />
        <view class="favorite-card__info">
          <text class="favorite-card__name">{{ item.displayTitle || item.title }}</text>
          <text class="favorite-card__category">{{ item.summary || t('guide.list.summaryFallback') }}</text>
          <view class="favorite-card__meta">
            <text class="favorite-card__rating">♥ {{ item.likeCount || 0 }}</text>
            <text class="favorite-card__price">💬 {{ item.commentCount || 0 }}</text>
          </view>
        </view>
        <view class="favorite-card__actions" @tap.stop="handleUnfavorite('travel_guide', item)">
          <text class="favorite-card__star">★</text>
        </view>
      </view>

      <!-- 加载更多 -->
      <view v-if="hasMore" class="load-more" @tap="loadMore">
        <text class="load-more__text">{{ currentLoadingMore ? t('common.loading') : t('common.loadMore') }}</text>
      </view>
      <view v-else class="no-more">
        <text class="no-more__text">{{ t('common.noMore') }}</text>
      </view>
    </view>

    <!-- 取消收藏撤销提示 -->
    <view v-if="undoState.visible" class="undo-bar">
      <text class="undo-bar__text">{{ t('favorites.removed') }}</text>
      <text class="undo-bar__action" @tap="undoUnfavorite">{{ t('favorites.undo') }}</text>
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