<!--
  用户管理页（管理员专用）
  支持用户搜索、角色筛选、游客/译员身份切换与软删除
  @author AiKiFan
-->
<script setup>
import { ref, onMounted } from 'vue'
import { getAdminUsers, updateAdminUserRole, deleteAdminUser } from '@/api/admin'
import { getUser, getUserId } from '@/utils/auth'
import { t } from '@/utils/i18n'
import SafeImage from '@/components/SafeImage/index.vue'

const ROLE_OPTIONS = [
  { value: null, labelKey: 'common.all' },
  { value: 0, labelKey: 'profile.role.guest' },
  { value: 1, labelKey: 'profile.role.interpreter' },
  { value: 2, labelKey: 'profile.role.admin' },
]

const ROLE_LABEL_KEYS = {
  0: 'profile.role.guest',
  1: 'profile.role.interpreter',
  2: 'profile.role.admin',
}

const PROFILE_STATUS_KEYS = {
  0: 'admin.user.profile.pending',
  1: 'admin.user.profile.approved',
  2: 'admin.user.profile.rejected',
  3: 'admin.user.profile.paused',
}

const keyword = ref('')
const selectedRole = ref(null)
const list = ref([])
const total = ref(0)
const loading = ref(false)
const page = ref(1)
const PAGE_SIZE = 20
const hasMore = ref(false)
const currentUserId = getUserId()

/** 身份切换确认弹窗 */
const showRoleConfirm = ref(false)
const roleTarget = ref(null)
const nextRole = ref(0)
/** 删除确认弹窗 */
const showDeleteConfirm = ref(false)
const deleteTarget = ref(null)
/** 操作提交中状态（防重复点击） */
const operating = ref(false)

async function loadList(refresh = false) {
  if (loading.value) return
  if (refresh) {
    page.value = 1
    list.value = []
    hasMore.value = false
  }
  loading.value = true
  try {
    const params = {
      page: page.value,
      size: PAGE_SIZE,
    }
    if (keyword.value.trim()) params.keyword = keyword.value.trim()
    if (selectedRole.value !== null) params.role = selectedRole.value

    const result = await getAdminUsers(params)
    total.value = result.total
    const rows = result.list || []
    list.value = refresh ? rows : [...list.value, ...rows]
    hasMore.value = list.value.length < total.value
  } catch {
    // 错误已在 request.js 中提示
  } finally {
    loading.value = false
  }
}

function handleSearch() {
  loadList(true)
}

function selectRole(role) {
  if (selectedRole.value === role) return
  selectedRole.value = role
  loadList(true)
}

function loadMore() {
  if (loading.value || !hasMore.value) return
  page.value += 1
  loadList(false)
}

function isProtected(item) {
  return item.role === 2 || (currentUserId !== null && item.id === currentUserId)
}

function getRoleLabel(role) {
  return ROLE_LABEL_KEYS[role] ? t(ROLE_LABEL_KEYS[role]) : '-'
}

function getProfileStatusText(status) {
  return status !== null && status !== undefined && PROFILE_STATUS_KEYS[status]
    ? t(PROFILE_STATUS_KEYS[status])
    : t('admin.user.profile.none')
}

function formatDate(value) {
  return value ? String(value).split('T')[0].slice(0, 10) : '-'
}

function openRoleConfirm(item) {
  roleTarget.value = item
  nextRole.value = item.role === 0 ? 1 : 0
  showRoleConfirm.value = true
}

async function handleRoleConfirm() {
  if (operating.value || !roleTarget.value) return
  operating.value = true
  try {
    await updateAdminUserRole(roleTarget.value.id, nextRole.value)
    uni.showToast({ title: t('admin.user.switchSuccess'), icon: 'success' })
    showRoleConfirm.value = false
    roleTarget.value = null
    loadList(true)
  } catch {
    // 错误已在 request.js 中提示
  } finally {
    operating.value = false
  }
}

function openDeleteConfirm(item) {
  deleteTarget.value = item
  showDeleteConfirm.value = true
}

async function handleDeleteConfirm() {
  if (operating.value || !deleteTarget.value) return
  operating.value = true
  try {
    await deleteAdminUser(deleteTarget.value.id)
    uni.showToast({ title: t('admin.user.deleteSuccess'), icon: 'success' })
    showDeleteConfirm.value = false
    deleteTarget.value = null
    loadList(true)
  } catch {
    // 错误已在 request.js 中提示
  } finally {
    operating.value = false
  }
}

onMounted(() => {
  uni.setNavigationBarTitle({ title: t('page.adminUsers.title') })
  const user = getUser()
  if (!user || user.role !== 2) {
    uni.showToast({ title: t('admin.feedback.noPermission'), icon: 'none' })
    setTimeout(() => {
      uni.reLaunch({ url: '/pages/rank/index' })
    }, 1000)
    return
  }
  loadList(true)
})
</script>

<template>
  <view class="user-admin-page">
    <!-- 搜索栏 -->
    <view class="search-bar">
      <input
        v-model="keyword"
        class="search-input"
        :placeholder="t('admin.user.searchPlaceholder')"
        confirm-type="search"
        @confirm="handleSearch"
      />
      <view class="search-btn" @tap="handleSearch">{{ t('common.search') }}</view>
    </view>

    <!-- 角色筛选 -->
    <view class="role-tabs">
      <view
        v-for="opt in ROLE_OPTIONS"
        :key="String(opt.value)"
        class="role-tab"
        :class="{ 'role-tab--active': selectedRole === opt.value }"
        @tap="selectRole(opt.value)"
      >
        <text>{{ t(opt.labelKey) }}</text>
      </view>
    </view>

    <view v-if="loading && list.length === 0" class="status">
      <text class="status__text">{{ t('common.loading') }}</text>
    </view>

    <view v-else class="list">
      <view v-if="list.length === 0" class="empty">
        <text class="empty__text">{{ t('common.noData') }}</text>
      </view>

      <view v-for="item in list" :key="item.id" class="user-card">
        <view class="user-card__header">
          <view class="user-card__avatar">
            <SafeImage :src="item.avatar || ''" mode="aspectFill" />
          </view>
          <view class="user-card__info">
            <view class="user-card__title-row">
              <text class="user-card__nickname">{{ item.nickname || item.username }}</text>
              <text class="role-badge" :class="`role-badge--${item.role}`">{{ getRoleLabel(item.role) }}</text>
            </view>
            <text class="user-card__username">@{{ item.username }}</text>
          </view>
        </view>

        <view class="user-card__meta">
          <text class="meta-item">{{ item.phone || t('admin.user.noPhone') }}</text>
          <text class="meta-item">{{ item.email || t('admin.user.noEmail') }}</text>
          <text class="meta-item">{{ t('admin.user.registeredAt') }} {{ formatDate(item.createTime) }}</text>
          <text v-if="item.role === 1" class="meta-item meta-item--profile">
            {{ getProfileStatusText(item.profileStatus) }}
          </text>
        </view>

        <view class="user-card__actions">
          <text v-if="isProtected(item)" class="protected-tag">{{ t('admin.user.protectedTag') }}</text>
          <template v-else>
            <view class="action-btn action-btn--switch" @tap="openRoleConfirm(item)">
              <text>{{ item.role === 0 ? t('admin.user.switchToInterpreter') : t('admin.user.switchToTourist') }}</text>
            </view>
            <view class="action-btn action-btn--delete" @tap="openDeleteConfirm(item)">
              <text>{{ t('admin.user.deleteBtn') }}</text>
            </view>
          </template>
        </view>
      </view>

      <view v-if="hasMore" class="load-more" @tap="loadMore">
        <text class="load-more__text">{{ t('common.loadMore') }}</text>
      </view>
      <view v-else-if="list.length > 0" class="no-more">
        <text class="no-more__text">{{ t('common.noMore') }}</text>
      </view>
    </view>

    <!-- 身份切换确认 -->
    <view v-if="showRoleConfirm" class="confirm-mask" @tap.self="showRoleConfirm = false">
      <view class="confirm-dialog">
        <text class="confirm-dialog__title">{{ t('admin.user.switchTitle') }}</text>
        <text class="confirm-dialog__content">
          {{ nextRole === 1
            ? t('admin.user.switchToInterpreterConfirm', { name: roleTarget?.nickname || roleTarget?.username })
            : t('admin.user.switchToTouristConfirm', { name: roleTarget?.nickname || roleTarget?.username }) }}
        </text>
        <view class="confirm-dialog__actions">
          <view class="confirm-dialog__btn confirm-dialog__btn--cancel" @tap="showRoleConfirm = false">
            <text>{{ t('common.cancel') }}</text>
          </view>
          <view
            class="confirm-dialog__btn confirm-dialog__btn--primary"
            :class="{ 'confirm-dialog__btn--disabled': operating }"
            @tap="handleRoleConfirm"
          >
            <text>{{ t('common.confirm') }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 删除确认 -->
    <view v-if="showDeleteConfirm" class="confirm-mask" @tap.self="showDeleteConfirm = false">
      <view class="confirm-dialog">
        <text class="confirm-dialog__title">{{ t('admin.user.deleteTitle') }}</text>
        <text class="confirm-dialog__content">
          {{ t('admin.user.deleteConfirm', { name: deleteTarget?.nickname || deleteTarget?.username }) }}
        </text>
        <view class="confirm-dialog__actions">
          <view class="confirm-dialog__btn confirm-dialog__btn--cancel" @tap="showDeleteConfirm = false">
            <text>{{ t('common.cancel') }}</text>
          </view>
          <view
            class="confirm-dialog__btn confirm-dialog__btn--danger"
            :class="{ 'confirm-dialog__btn--disabled': operating }"
            @tap="handleDeleteConfirm"
          >
            <text>{{ t('admin.user.deleteBtn') }}</text>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
@import '@/uni.scss';

.user-admin-page {
  min-height: 100vh;
  background-color: $color-bg-page;
  padding: 24rpx;
}

.search-bar {
  display: flex;
  gap: 16rpx;
  margin-bottom: 16rpx;
}

.search-input {
  flex: 1;
  height: 72rpx;
  padding: 0 24rpx;
  background-color: $color-bg-card;
  border: 2rpx solid $color-divider;
  border-radius: 12rpx;
  font-size: 26rpx;
  color: $color-text-primary;
  box-sizing: border-box;
}

.search-btn {
  height: 72rpx;
  padding: 0 28rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: $color-primary;
  color: #ffffff;
  border-radius: 12rpx;
  font-size: 26rpx;
  font-weight: 500;
  white-space: nowrap;
}

.role-tabs {
  display: flex;
  gap: 16rpx;
  margin-bottom: 24rpx;
}

.role-tab {
  flex: 1;
  height: 64rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: $color-bg-card;
  border: 2rpx solid $color-divider;
  border-radius: 12rpx;
  font-size: 26rpx;
  color: $color-text-secondary;

  &--active {
    border-color: $color-primary;
    background-color: $color-primary-light;
    color: $color-primary;
    font-weight: 500;
  }
}

.list {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.user-card {
  background-color: $color-bg-card;
  border-radius: 16rpx;
  padding: 24rpx;
  box-shadow: 0 2rpx 16rpx rgba(47, 107, 85, 0.06);

  &__header {
    display: flex;
    align-items: center;
    gap: 20rpx;
  }

  &__avatar {
    width: 88rpx;
    height: 88rpx;
    border-radius: 50%;
    overflow: hidden;
    flex-shrink: 0;
    background-color: $color-divider;
  }

  &__info {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 4rpx;
  }

  &__title-row {
    display: flex;
    align-items: center;
    gap: 12rpx;
  }

  &__nickname {
    font-size: 30rpx;
    font-weight: 700;
    color: $color-text-primary;
    line-height: 1.5;
  }

  &__username {
    font-size: 24rpx;
    color: $color-text-hint;
    line-height: 1.5;
  }

  &__meta {
    display: flex;
    flex-direction: column;
    gap: 4rpx;
    margin-top: 16rpx;
    padding: 16rpx;
    background-color: $color-bg-page;
    border-radius: 12rpx;
  }

  &__actions {
    display: flex;
    gap: 16rpx;
    margin-top: 20rpx;
    padding-top: 16rpx;
    border-top: 2rpx solid $color-divider;
    min-height: 64rpx;
    align-items: center;
  }
}

.meta-item {
  font-size: 24rpx;
  color: $color-text-secondary;
  line-height: 1.5;

  &--profile {
    color: $color-primary;
  }
}

.role-badge {
  font-size: 22rpx;
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
  background-color: $color-bg-page;
  color: $color-text-secondary;

  &--1 {
    background-color: $color-primary-light;
    color: $color-primary;
  }

  &--2 {
    background-color: rgba(232, 149, 109, 0.15);
    color: #B5653A;
  }
}

.protected-tag {
  font-size: 24rpx;
  color: $color-text-hint;
  line-height: 1.5;
}

.action-btn {
  flex: 1;
  height: 64rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 12rpx;
  font-size: 26rpx;
  font-weight: 500;

  &--switch {
    background-color: $color-primary-light;
    color: $color-primary;
  }

  &--delete {
    background-color: rgba(224, 82, 82, 0.1);
    color: #E05252;
  }
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 32rpx 0;

  &__text {
    font-size: 26rpx;
    color: $color-primary;
    padding: 12rpx 48rpx;
    border: 2rpx solid $color-primary;
    border-radius: 12rpx;
  }
}

.no-more {
  display: flex;
  justify-content: center;
  padding: 24rpx 0;

  &__text {
    font-size: 24rpx;
    color: $color-text-hint;
  }
}

.status,
.empty {
  display: flex;
  justify-content: center;
  padding-top: 120rpx;

  &__text {
    font-size: 28rpx;
    color: $color-text-hint;
  }
}

.confirm-mask {
  position: fixed;
  inset: 0;
  background-color: rgba(0, 0, 0, 0.5);
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 32rpx;
}

.confirm-dialog {
  width: 560rpx;
  background-color: $color-bg-card;
  border-radius: 16rpx;
  padding: 40rpx 32rpx;

  &__title {
    display: block;
    font-size: 32rpx;
    font-weight: 700;
    color: $color-text-primary;
    text-align: center;
    margin-bottom: 16rpx;
    line-height: 1.5;
  }

  &__content {
    display: block;
    font-size: 28rpx;
    color: $color-text-secondary;
    text-align: center;
    margin-bottom: 32rpx;
    line-height: 1.5;
  }

  &__actions {
    display: flex;
    gap: 16rpx;
  }

  &__btn {
    flex: 1;
    height: 80rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 12rpx;
    font-size: 28rpx;
    font-weight: 500;

    &--cancel {
      background-color: $color-bg-page;
      color: $color-text-secondary;
      border: 2rpx solid $color-divider;
    }

    &--primary {
      background-color: $color-primary;
      color: #ffffff;
    }

    &--danger {
      background-color: #E05252;
      color: #ffffff;
    }

    &--disabled {
      opacity: 0.6;
    }
  }
}
</style>
