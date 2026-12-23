<!--
  搜索页面
  支持餐厅、译员、景点搜索 + 搜索建议
  @author AiKiFan
-->
<script setup>
import { ref, computed, onMounted } from 'vue'
import { searchRestaurants, searchInterpreters } from '@/api/search'
import { searchScenicSpots } from '@/api/scenic'
import { getLanguage, t } from '@/utils/i18n'
import { translateRestaurantCategory } from '@/utils/restaurant'
import { appendUnique, hasMorePages, normalizePageResult } from '@/utils/pagination'
import TabBar from '@/components/TabBar/index.vue'
import AppNavBar from '@/components/AppNavBar/index.vue'
import AppButton from '@/components/AppButton/index.vue'
import SafeImage from '@/components/SafeImage/index.vue'

/** 搜索类型 */
const SEARCH_TYPES = {
  ALL: 'all',
  RESTAURANT: 'restaurant',
  INTERPRETER: 'interpreter',
  SCENIC: 'scenic',
}

/** 各搜索类型独立分页状态 */
const SEARCH_TYPE_KEYS = [SEARCH_TYPES.RESTAURANT, SEARCH_TYPES.INTERPRETER, SEARCH_TYPES.SCENIC]
const typePagination = ref(createTypePagination())
let searchRequestId = 0

function createTypePagination() {
  return {
    [SEARCH_TYPES.RESTAURANT]: { page: 0, total: 0, loaded: 0 },
    [SEARCH_TYPES.INTERPRETER]: { page: 0, total: 0, loaded: 0 },
    [SEARCH_TYPES.SCENIC]: { page: 0, total: 0, loaded: 0 },
  }
}

/** 当前搜索类型 */
const searchType = ref(SEARCH_TYPES.ALL)
/** 搜索关键词 */
const keyword = ref('')
/** 搜索历史 */
const searchHistory = ref([])
/** 热门搜索关键词（根据语言返回对应版本） */
const hotSearchKeywords = computed(() => {
  return getLanguage() === 'en-US'
    ? ['Chinese Food', 'Western Food', 'Personal Guide', 'Coffee', 'Dessert']
    : ['中餐', '西餐', '个人译员', '咖啡', '甜品']
})
/** 搜索建议 */
const suggestions = ref([])
/** 是否显示搜索建议 */
const showSuggestions = ref(false)
/** 加载状态 */
const loading = ref(false)
/** 是否加载失败 */
const hasError = ref(false)
/** 搜索结果 */
const searchResults = ref([])
/** 搜索总数 */
const searchTotal = ref(0)
/** 当前页码 */
const currentPage = ref(1)
/** 每页条数 */
const PAGE_SIZE = 10
/** 是否还有更多 */
const hasMore = ref(true)
/** 是否正在加载更多 */
const loadingMore = ref(false)

/** 搜索类型标签 */
const typeLabels = computed(() => [
  { key: SEARCH_TYPES.ALL, label: t('search.type.all') },
  { key: SEARCH_TYPES.RESTAURANT, label: t('search.type.restaurant') },
  { key: SEARCH_TYPES.INTERPRETER, label: t('search.type.interpreter') },
  { key: SEARCH_TYPES.SCENIC, label: t('search.type.scenic') },
])

/** 加载搜索历史 */
function loadSearchHistory() {
  try {
    searchHistory.value = uni.getStorageSync('search_history') || []
  } catch {
    searchHistory.value = []
  }
}

/** 保存搜索历史 */
function saveSearchHistory(word) {
  if (!word || !word.trim()) return
  const history = [word, ...searchHistory.value.filter(h => h !== word)].slice(0, 10)
  uni.setStorageSync('search_history', history)
  searchHistory.value = history
}

/** 切换搜索类型 */
function switchType(type) {
  searchType.value = type
  if (keyword.value.trim()) performSearch(true)
}

function requestByType(type, word, page) {
  if (type === SEARCH_TYPES.RESTAURANT) return searchRestaurants(word, page, PAGE_SIZE)
  if (type === SEARCH_TYPES.INTERPRETER) return searchInterpreters(word, page, PAGE_SIZE)
  return searchScenicSpots(word, page, PAGE_SIZE)
}

function mapResultItems(type, list) {
  return list.map(item => ({ ...item, type }))
}

function updateHasMore(type) {
  if (type === SEARCH_TYPES.ALL) {
    hasMore.value = SEARCH_TYPE_KEYS.some(key => {
      const state = typePagination.value[key]
      return hasMorePages(state.total, state.loaded)
    })
    return
  }
  const state = typePagination.value[type]
  hasMore.value = hasMorePages(state.total, state.loaded)
}

/** 执行搜索 */
async function performSearch(refresh = true) {
  const word = keyword.value.trim()
  if (!word) {
    searchResults.value = []
    searchTotal.value = 0
    hasMore.value = false
    return
  }

  const requestId = refresh ? ++searchRequestId : searchRequestId
  const activeType = searchType.value
  if (refresh) {
    currentPage.value = 1
    searchResults.value = []
    searchTotal.value = 0
    hasMore.value = true
    typePagination.value = createTypePagination()
    hasError.value = false
    loading.value = true
    loadingMore.value = false
  } else {
    if (loadingMore.value || !hasMore.value) return
    loadingMore.value = true
  }

  try {
    if (activeType === SEARCH_TYPES.ALL) {
      const targetTypes = refresh
        ? SEARCH_TYPE_KEYS
        : SEARCH_TYPE_KEYS.filter(key => {
            const state = typePagination.value[key]
            return hasMorePages(state.total, state.loaded)
          })
      if (targetTypes.length === 0) {
        hasMore.value = false
        return
      }
      const nextPages = Object.fromEntries(
        targetTypes.map(key => [key, refresh ? 1 : typePagination.value[key].page + 1])
      )
      const settled = await Promise.allSettled(
        targetTypes.map(key => requestByType(key, word, nextPages[key]))
      )
      if (requestId !== searchRequestId) return
      const failedCount = settled.filter(item => item.status === 'rejected').length
      if (refresh && failedCount > 0) {
        throw new Error('search failed')
      }
      let incoming = []
      let totalSum = 0
      let loadedSum = 0
      settled.forEach((item, index) => {
        const type = targetTypes[index]
        if (item.status !== 'fulfilled') return
        const { list, total } = normalizePageResult(item.value)
        const state = typePagination.value[type]
        state.page = nextPages[type]
        state.total = total
        state.loaded += list.length
        totalSum += total
        loadedSum += state.loaded
        incoming = incoming.concat(mapResultItems(type, list))
      })
      if (refresh && failedCount === 0) {
        searchTotal.value = totalSum
      }
      const merged = appendUnique(
        refresh ? [] : searchResults.value,
        incoming,
        item => `${item.type}-${item.id}`
      )
      searchResults.value = merged
      updateHasMore(SEARCH_TYPES.ALL)
      if (refresh) saveSearchHistory(word)
    } else {
      const page = refresh ? 1 : typePagination.value[activeType].page + 1
      const res = await requestByType(activeType, word, page)
      if (requestId !== searchRequestId) return
      const { list, total } = normalizePageResult(res)
      const state = typePagination.value[activeType]
      state.page = page
      state.total = total
      state.loaded += list.length
      const merged = appendUnique(
        refresh ? [] : searchResults.value,
        mapResultItems(activeType, list),
        item => `${item.type}-${item.id}`
      )
      searchResults.value = merged
      searchTotal.value = total
      updateHasMore(activeType)
      if (refresh) saveSearchHistory(word)
    }
  } catch {
    if (requestId === searchRequestId && refresh) {
      hasError.value = true
      searchResults.value = []
      searchTotal.value = 0
      hasMore.value = false
    }
  } finally {
    if (requestId === searchRequestId) {
      loading.value = false
      loadingMore.value = false
    }
  }
}

/** 加载更多 */
function loadMore() {
  if (loadingMore.value || !hasMore.value) return
  performSearch(false)
}

/** 点击历史标签 */
function searchHistoryWord(word) {
  keyword.value = word
  suggestions.value = []
  showSuggestions.value = false
  performSearch(true)
}

/** 跳转详情 */
function goToDetail(item) {
  if (item.type === SEARCH_TYPES.RESTAURANT) {
    uni.navigateTo({ url: `/pages/restaurant/detail?id=${item.id}` })
  } else if (item.type === SEARCH_TYPES.INTERPRETER) {
    uni.navigateTo({ url: `/pages/interpreter/detail?id=${item.id}` })
  } else if (item.type === SEARCH_TYPES.SCENIC) {
    uni.navigateTo({ url: `/pages/scenic/detail?id=${item.id}` })
  }
}

/** 搜索建议 */
function updateSuggestions(value) {
  if (!value || !value.trim()) {
    suggestions.value = []
    showSuggestions.value = false
    return
  }
  const allKeywords = [...hotSearchKeywords.value, ...searchHistory.value]
  // 去重：使用 Set 去除重复词汇
  const uniqueKeywords = Array.from(new Set(allKeywords))
  const filtered = uniqueKeywords.filter(k => k.toLowerCase().includes(value.toLowerCase())).slice(0, 6)
  suggestions.value = filtered
  showSuggestions.value = filtered.length > 0
}

/** 选择建议 */
function selectSuggestion(word) {
  keyword.value = word
  suggestions.value = []
  showSuggestions.value = false
  performSearch(true)
}

/** 是否显示清空确认弹窗 */
const showClearConfirm = ref(false)

/** 删除单条搜索历史 */
function removeHistoryWord(word) {
  const history = searchHistory.value.filter(h => h !== word)
  uni.setStorageSync('search_history', history)
  searchHistory.value = history
}

/** 清空全部搜索历史 */
function clearAllHistory() {
  showClearConfirm.value = true
}

/** 确认清空 */
function confirmClearHistory() {
  uni.removeStorageSync('search_history')
  searchHistory.value = []
  showClearConfirm.value = false
}

/** 搜索按钮点击 */
function handleSearch() {
  suggestions.value = []
  showSuggestions.value = false
  performSearch(true)
}

/** 清空搜索 */
function clearSearch() {
  searchRequestId++
  keyword.value = ''
  searchResults.value = []
  searchTotal.value = 0
  typePagination.value = createTypePagination()
  hasError.value = false
  hasMore.value = false
  loading.value = false
  loadingMore.value = false
  suggestions.value = []
  showSuggestions.value = false
}

onMounted(() => {
  uni.setNavigationBarTitle({ title: t('page.search.title') })
  loadSearchHistory()
})
</script>

<template>
  <view class="search-page">
    <AppNavBar :title="t('page.search.title')" :show-back="false" />
    <!-- 搜索类型筛选 -->
    <view class="type-filter-wrapper">
      <scroll-view class="type-filter" scroll-x enable-flex scroll-with-animation>
        <view
          v-for="type in typeLabels"
          :key="type.key"
          class="type-item"
          :class="{ 'type-item--active': searchType === type.key }"
          @tap="switchType(type.key)"
        >
          <text class="type-item__text">{{ type.label }}</text>
        </view>
      </scroll-view>
    </view>

    <!-- 搜索框 -->
    <view class="search-bar">
      <view class="search-bar__input-wrap">
        <image class="search-bar__icon" src="/static/icons/tabbar/search-outdoor.svg" mode="aspectFit" />
        <input
          class="search-bar__input"
          v-model="keyword"
          :placeholder="t('search.placeholder')"
          placeholder-class="search-placeholder"
          confirm-type="search"
          @confirm="handleSearch"
          @input="updateSuggestions(keyword)"
          @focus="updateSuggestions(keyword)"
        />
        <text v-if="keyword" class="search-bar__clear" @tap="clearSearch">✕</text>
      </view>
    </view>

    <!-- 搜索建议 -->
    <view v-if="showSuggestions && keyword && !loading && searchResults.length === 0" class="suggestions-section">
      <view
        v-for="word in suggestions"
        :key="word"
        class="suggestion-item"
        @tap="selectSuggestion(word)"
      >
        <text class="suggestion-item__icon">→</text>
        <text class="suggestion-item__text">{{ word }}</text>
      </view>
    </view>

    <!-- 加载中 -->
    <view v-if="loading && searchResults.length === 0" class="status">
      <text class="status__text">{{ t('common.loading') }}</text>
    </view>

    <!-- 加载失败 -->
    <view v-else-if="hasError" class="status">
      <text class="status__text">{{ t('common.loadFailed') }}</text>
      <AppButton class="status__retry-btn" size="sm" pill @tap="performSearch(true)">{{ t('common.retry') }}</AppButton>
    </view>

    <!-- 热门搜索 -->
    <view v-if="!keyword && searchResults.length === 0 && !showSuggestions" class="hot-section">
      <text class="hot-title">{{ t('search.hotSearch') }}</text>
      <view class="hot-list">
        <view v-for="word in hotSearchKeywords" :key="word" class="hot-item" @tap="searchHistoryWord(word)">
          <text class="hot-item__icon">↗</text>
          <text class="hot-item__text">{{ word }}</text>
        </view>
      </view>
    </view>

    <!-- 搜索历史 -->
    <view v-if="!keyword && searchHistory.length > 0 && searchResults.length === 0 && !showSuggestions" class="history-section">
      <view class="history-header">
        <text class="history-title">{{ t('search.history') }}</text>
        <text class="history-clear" @tap="clearAllHistory">{{ t('search.clearAll') }}</text>
      </view>
      <view class="history-list">
        <view v-for="word in searchHistory" :key="word" class="history-item">
          <text class="history-item__text" @tap="searchHistoryWord(word)">{{ word }}</text>
          <text class="history-item__delete" @tap.stop="removeHistoryWord(word)">✕</text>
        </view>
      </view>
    </view>

    <!-- 搜索结果 -->
    <view v-else-if="searchResults.length > 0" class="result-list">
      <!-- 餐厅卡片 -->
      <template v-for="item in searchResults.filter(i => i.type === 'restaurant')" :key="item.id">
        <view class="restaurant-card" @tap="goToDetail(item)">
          <SafeImage class="restaurant-card__cover" :src="item.coverImg" mode="aspectFill" />
          <view class="restaurant-card__info">
            <text class="restaurant-card__name">{{ item.displayName }}</text>
            <view class="restaurant-card__meta">
              <text class="restaurant-card__category">{{ translateRestaurantCategory(item.category, t) }}</text>
              <text class="restaurant-card__rating">★ {{ item.rating }}</text>
            </view>
          </view>
        </view>
      </template>

      <!-- 译员卡片 -->
      <template v-for="item in searchResults.filter(i => i.type === 'interpreter')" :key="item.id">
        <view class="interpreter-card" @tap="goToDetail(item)">
          <SafeImage class="interpreter-card__avatar" :src="item.avatar" mode="aspectFill" />
          <view class="interpreter-card__info">
            <text class="interpreter-card__name">{{ item.realName || item.nickname }}</text>
            <text class="interpreter-card__school">{{ item.school }}</text>
            <view class="interpreter-card__meta">
              <text class="interpreter-card__rating">★ {{ item.rating }}</text>
              <text class="interpreter-card__price">¥{{ item.hourlyRate }}/小时</text>
            </view>
          </view>
        </view>
      </template>

      <!-- 景点卡片 -->
      <template v-for="item in searchResults.filter(i => i.type === 'scenic')" :key="item.id">
        <view class="scenic-card" @tap="goToDetail(item)">
          <SafeImage class="scenic-card__cover" :src="item.coverImg" mode="aspectFill" />
          <view class="scenic-card__info">
            <text class="scenic-card__name">{{ item.displayName || item.name }}</text>
            <text class="scenic-card__desc">{{ item.openingHours || item.address || '' }}</text>
            <view class="scenic-card__meta">
              <text class="scenic-card__rating">★ {{ item.rating }}</text>
              <text class="scenic-card__price">{{ item.ticketPrice === 0 ? t('scenic.free') : '¥' + item.ticketPrice }}</text>
            </view>
          </view>
        </view>
      </template>

      <!-- 加载更多 -->
      <view v-if="hasMore" class="load-more" @tap="loadMore">
        <text class="load-more__text">{{ loadingMore ? t('common.loading') : t('common.loadMore') }}</text>
      </view>
      <view v-else class="no-more">
        <text class="no-more__text">{{ t('common.noMore') }}</text>
      </view>
    </view>

    <!-- 空状态 -->
    <view v-if="!loading && !hasError && keyword && searchResults.length === 0 && !showSuggestions" class="empty">
      <text class="empty__text">{{ t('search.noResults') }}</text>
    </view>

    <TabBar active="search" />

    <!-- 自定义清空确认弹窗 -->
    <view v-if="showClearConfirm" class="confirm-mask" @tap.self="showClearConfirm = false">
      <view class="confirm-dialog">
        <text class="confirm-dialog__title">{{ t('search.clearHistoryTitle') }}</text>
        <text class="confirm-dialog__content">{{ t('search.clearHistoryConfirm') }}</text>
        <view class="confirm-dialog__actions">
          <view class="confirm-dialog__btn confirm-dialog__btn--cancel" @tap="showClearConfirm = false">
            <text>{{ t('common.cancel') }}</text>
          </view>
          <view class="confirm-dialog__btn confirm-dialog__btn--confirm" @tap="confirmClearHistory">
            <text>{{ t('search.clearAll') }}</text>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped src="./outdoor.scss" />
