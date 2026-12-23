<!--
  H5 页面内路线规划页
  优先使用浏览器定位获取起点，通过高德嵌入路线在页面内展示方案，不强制调起 App
-->
<script setup>
import { ref, computed, onUnmounted } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { t } from '@/utils/i18n'
import {
  buildAmapEmbedRouteUrl,
  getBrowserLocation,
  openAmapNavigationOnH5,
  wgs84ToGcj02,
} from '@/utils/map'

/** 目的地信息 */
const destination = ref(null)
/** 起点信息（已转换为高德 GCJ-02） */
const origin = ref(null)
/** 出行方式 */
const routeType = ref('car')
/** 定位状态：locating / ready / failed */
const locationState = ref('locating')
/** 定位失败原因 */
const locationError = ref('')
/** 高德嵌入路线地址 */
const routeUrl = ref('')
/** iframe 加载状态 */
const frameLoading = ref(false)
/** 定位请求序号，避免页面离开后异步回调继续更新状态 */
let locationRequestId = 0

/** 支持的出行方式 */
const routeModes = [
  { value: 'car', labelKey: 'map.modeCar' },
  { value: 'bus', labelKey: 'map.modeBus' },
  { value: 'walk', labelKey: 'map.modeWalk' },
  { value: 'ride', labelKey: 'map.modeRide' },
]

/** 定位失败提示文案键 */
const LOCATION_ERROR_KEYS = {
  PERMISSION_DENIED: 'map.locationDenied',
  POSITION_UNAVAILABLE: 'map.locationUnavailable',
  TIMEOUT: 'map.locationTimeout',
  INSECURE_CONTEXT: 'map.locationInsecure',
  GEOLOCATION_UNAVAILABLE: 'map.locationFailed',
}

/** 定位失败提示 */
const locationHint = computed(() => t(LOCATION_ERROR_KEYS[locationError.value] || 'map.locationFailed'))

/** 安全解码页面参数 */
function decodeOption(value) {
  if (value === undefined || value === null) return ''
  try {
    return decodeURIComponent(String(value))
  } catch {
    return String(value)
  }
}

/** 根据起点、终点和出行方式刷新路线地址 */
function updateRouteUrl() {
  if (!destination.value || !origin.value) {
    routeUrl.value = ''
    frameLoading.value = false
    return
  }
  routeUrl.value = buildAmapEmbedRouteUrl({
    from: origin.value,
    to: destination.value,
    type: routeType.value,
  })
  frameLoading.value = Boolean(routeUrl.value)
}

/** 获取浏览器当前位置并转换为高德坐标 */
async function locate() {
  const requestId = ++locationRequestId
  locationState.value = 'locating'
  locationError.value = ''
  origin.value = null
  routeUrl.value = ''
  frameLoading.value = false

  try {
    const position = await getBrowserLocation()
    if (requestId !== locationRequestId) return
    const converted = wgs84ToGcj02(position.lng, position.lat)
    if (!converted) {
      locationState.value = 'failed'
      locationError.value = 'POSITION_UNAVAILABLE'
      return
    }
    origin.value = {
      lng: converted.lng,
      lat: converted.lat,
      name: t('map.myLocation'),
    }
    locationState.value = 'ready'
    updateRouteUrl()
  } catch (error) {
    if (requestId !== locationRequestId) return
    locationState.value = 'failed'
    locationError.value = error?.message || 'UNKNOWN'
  }
}

/** 切换出行方式 */
function selectRouteType(type) {
  if (routeType.value === type) return
  routeType.value = type
  updateRouteUrl()
}

/** 打开高德地图导航（移动端优先 App，未安装时回退网页版） */
function openExternalNavigation() {
  if (!destination.value) return
  const opened = openAmapNavigationOnH5({
    lng: destination.value.lng,
    lat: destination.value.lat,
    name: destination.value.name,
    mode: routeType.value,
  })
  if (!opened) {
    uni.showToast({ title: t('map.openNavigationFailed'), icon: 'none' })
  }
}

onLoad((options = {}) => {
  uni.setNavigationBarTitle({ title: t('map.navigationTitle') })
  const lng = Number(options.lng)
  const lat = Number(options.lat)
  const name = decodeOption(options.name) || t('map.unknownDestination')
  const address = decodeOption(options.address)
  if (!Number.isFinite(lng) || !Number.isFinite(lat)
      || lng < -180 || lng > 180 || lat < -90 || lat > 90) {
    uni.showToast({ title: t('map.invalidDestination'), icon: 'none' })
    locationState.value = 'failed'
    locationError.value = 'INVALID_DESTINATION'
    return
  }
  destination.value = { lng, lat, name, address }
  locate()
})

onUnmounted(() => {
  locationRequestId += 1
})
</script>

<template>
  <view class="map-route-page">
    <!-- 目的地信息 -->
    <view class="destination-card">
      <text class="destination-card__label">{{ t('map.destination') }}</text>
      <text class="destination-card__name">{{ destination?.name || t('map.unknownDestination') }}</text>
      <text v-if="destination?.address" class="destination-card__address">{{ destination.address }}</text>
    </view>

    <!-- 定位状态 -->
    <view class="status-card">
      <view :class="['status-card__dot', `status-card__dot--${locationState}`]"></view>
      <view class="status-card__body">
        <text class="status-card__title">
          {{ locationState === 'locating' ? t('map.locating') : locationState === 'ready' ? t('map.locationReady') : t('map.locationFailed') }}
        </text>
        <text v-if="locationState === 'failed'" class="status-card__hint">{{ locationHint }}</text>
        <text v-if="locationState === 'ready'" class="status-card__hint">{{ t('map.locationReadyHint') }}</text>
      </view>
    </view>

    <!-- 出行方式切换 -->
    <view class="mode-tabs">
      <view
        v-for="mode in routeModes"
        :key="mode.value"
        :class="['mode-tab', routeType === mode.value ? 'mode-tab--active' : '']"
        @tap="selectRouteType(mode.value)"
      >
        <text class="mode-tab__text">{{ t(mode.labelKey) }}</text>
      </view>
    </view>

    <!-- 页面内路线规划：仅 H5 渲染 iframe -->
    <!-- #ifdef H5 -->
    <view v-if="routeUrl" class="route-frame-wrap">
      <view v-if="frameLoading" class="route-frame-mask">
        <text class="route-frame-mask__text">{{ t('map.routeLoading') }}</text>
      </view>
      <iframe
        class="route-frame"
        :src="routeUrl"
        :title="t('map.routeFrameTitle')"
        allow="geolocation"
        allowfullscreen
        referrerpolicy="strict-origin-when-cross-origin"
        @load="frameLoading = false"
      ></iframe>
    </view>
    <!-- #endif -->

    <view v-if="routeUrl" class="route-tip">
      <text class="route-tip__text">{{ t('map.routeTip') }}</text>
    </view>

    <!-- 底部操作 -->
    <view class="action-bar">
      <view class="action-btn action-btn--secondary" @tap="locate">
        <text class="action-btn__text">{{ t('map.retryLocation') }}</text>
      </view>
      <view class="action-btn action-btn--primary" @tap="openExternalNavigation">
        <text class="action-btn__text">
          {{ locationState === 'ready' ? t('map.openAmapApp') : t('map.openAmapNavigation') }}
        </text>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
@import '@/uni.scss';

.map-route-page {
  min-height: 100vh;
  padding: 24rpx 24rpx calc(152rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
  background-color: $color-bg-page;
  font-family: $outdoor-font;
}

.destination-card {
  display: flex;
  flex-direction: column;
  margin-bottom: 20rpx;
  padding: 24rpx 28rpx;
  border-radius: $radius-card;
  background-color: $outdoor-card;
  box-shadow: $shadow-card;

  &__label {
    color: $outdoor-muted;
    font-size: 22rpx;
    line-height: 1.4;
  }

  &__name {
    margin-top: 8rpx;
    color: $outdoor-ink;
    font-size: 32rpx;
    font-weight: 600;
    line-height: 1.45;
  }

  &__address {
    margin-top: 8rpx;
    color: $outdoor-text;
    font-size: 24rpx;
    line-height: 1.5;
  }
}

.status-card {
  display: flex;
  align-items: flex-start;
  margin-bottom: 20rpx;
  padding: 22rpx 24rpx;
  border-radius: 24rpx;
  background-color: $outdoor-card;
  box-shadow: 0 8rpx 24rpx rgba(47, 107, 85, 0.05);

  &__dot {
    flex-shrink: 0;
    width: 18rpx;
    height: 18rpx;
    margin-top: 8rpx;
    margin-right: 16rpx;
    border-radius: 50%;
    background-color: $outdoor-muted;

    &--locating {
      background-color: $outdoor-cta;
      animation: map-route-pulse 1.2s ease-in-out infinite;
    }

    &--ready {
      background-color: $outdoor-primary;
    }

    &--failed {
      background-color: $uni-color-error;
    }
  }

  &__body {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  &__title {
    color: $outdoor-ink;
    font-size: 26rpx;
    font-weight: 600;
    line-height: 1.5;
  }

  &__hint {
    margin-top: 4rpx;
    color: $outdoor-text;
    font-size: 23rpx;
    line-height: 1.55;
  }
}

.mode-tabs {
  display: flex;
  gap: 8rpx;
  margin-bottom: 20rpx;
  padding: 8rpx;
  border-radius: $radius-pill;
  background-color: $outdoor-card;
  box-shadow: 0 8rpx 24rpx rgba(47, 107, 85, 0.05);
}

.mode-tab {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 64rpx;
  border-radius: $radius-pill;
  color: $outdoor-text;
  font-size: 25rpx;
  transition: background-color $duration-fast ease, color $duration-fast ease;

  &--active {
    background-color: $outdoor-primary;
    color: #ffffff;
    font-weight: 600;
  }

  &__text {
    line-height: 1;
  }
}

.route-frame-wrap {
  position: relative;
  height: 62vh;
  min-height: 480rpx;
  overflow: hidden;
  border-radius: $radius-card;
  background-color: $outdoor-card;
  box-shadow: $shadow-card;
}

.route-frame {
  display: block;
  width: 100%;
  height: 100%;
  border: 0;
}

.route-frame-mask {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: $outdoor-card;

  &__text {
    color: $outdoor-muted;
    font-size: 26rpx;
  }
}

.route-tip {
  margin-top: 16rpx;
  padding: 0 8rpx;

  &__text {
    color: $outdoor-muted;
    font-size: 22rpx;
    line-height: 1.5;
  }
}

.action-bar {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 20;
  display: flex;
  gap: 16rpx;
  padding: 20rpx 24rpx calc(20rpx + env(safe-area-inset-bottom));
  background-color: rgba(246, 248, 246, 0.96);
  box-shadow: $shadow-nav;
}

.action-btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 80rpx;
  border-radius: $radius-pill;
  font-size: 27rpx;
  font-weight: 600;

  &--secondary {
    background-color: $outdoor-card;
    color: $outdoor-primary;
    box-shadow: inset 0 0 0 2rpx rgba(47, 107, 85, 0.18);
  }

  &--primary {
    background-color: $outdoor-primary;
    color: #ffffff;
  }

  &__text {
    line-height: 1;
  }
}

@keyframes map-route-pulse {
  0%, 100% {
    opacity: 1;
  }
  50% {
    opacity: 0.35;
  }
}
</style>