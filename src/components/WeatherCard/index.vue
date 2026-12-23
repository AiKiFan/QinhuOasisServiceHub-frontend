<!--
  今日出行天气卡片（轻户外版）
  实时天气、体感与未来三日预报，统一通过 getWeather 单次请求并标注过期/降级状态
  @author AiKiFan
-->
<script setup>
import { ref, computed, onMounted } from 'vue'
import { getWeather } from '@/api/weather'
import { isWeatherStale } from '@/utils/weather'
import { t } from '@/utils/i18n'
import AppCard from '@/components/AppCard/index.vue'

const weather = ref(null)
const forecast = ref([])
const loading = ref(true)
const hasError = ref(false)
const isStale = computed(() => isWeatherStale(weather.value))

const WEATHER_ICONS = {
  '100': 'sunny',
  '101': 'cloudy', '102': 'cloudy', '103': 'cloudy',
  '104': 'overcast',
  '200': 'wind', '201': 'fog', '202': 'fog', '203': 'fog', '204': 'fog', '205': 'wind',
  '206': 'storm', '207': 'storm', '208': 'storm', '209': 'storm',
  '210': 'rain', '211': 'rain', '212': 'rain', '213': 'rain',
  '300': 'rain', '301': 'rain', '302': 'storm', '303': 'storm', '304': 'storm', '305': 'rain', '306': 'rain', '307': 'rain', '308': 'rain', '309': 'rain',
  '400': 'snow', '401': 'snow', '402': 'snow', '403': 'snow', '404': 'snow', '405': 'snow', '406': 'snow', '407': 'snow', '408': 'snow', '409': 'snow',
  '500': 'fog', '501': 'fog', '502': 'fog', '503': 'fog', '504': 'fog', '505': 'fog', '506': 'fog', '507': 'fog', '508': 'fog', '509': 'fog', '510': 'fog', '511': 'fog', '512': 'fog', '513': 'fog', '514': 'fog', '515': 'fog', '516': 'fog', '517': 'fog', '518': 'fog', '519': 'fog',
  '800': 'sunny', '801': 'cloudy', '802': 'cloudy', '803': 'cloudy', '804': 'overcast',
  '900': 'snow', '901': 'rain', '902': 'snow', '903': 'sunny', '904': 'cloudy', '905': 'wind', '906': 'snow', '907': 'fog', '908': 'fog', '909': 'wind', '999': 'sunny',
}

const WEEK_DAYS = ['weather.sun', 'weather.mon', 'weather.tue', 'weather.wed', 'weather.thu', 'weather.fri', 'weather.sat']
const WIND_DIR_MAP = {
  '北风': 'weather.north',
  '东北风': 'weather.northeast',
  '东风': 'weather.east',
  '东南风': 'weather.southeast',
  '南风': 'weather.south',
  '西南风': 'weather.southwest',
  '西风': 'weather.west',
  '西北风': 'weather.northwest',
  '无风': 'weather.calm',
}

function getWeekDay(dateStr) {
  return t(WEEK_DAYS[new Date(dateStr).getDay()])
}

function getShortDate(dateStr) {
  const parts = String(dateStr || '').split('-')
  return parts.length === 3 ? `${parts[1]}/${parts[2]}` : ''
}

function getWindDir(dir) {
  const key = WIND_DIR_MAP[dir]
  return key ? t(key) : dir
}

function getWeatherIcon(icon) {
  const name = WEATHER_ICONS[String(icon)] || 'cloudy'
  return `/static/icons/weather/${name}.svg`
}

async function loadWeather() {
  loading.value = true
  hasError.value = false
  try {
    const data = await getWeather()
    weather.value = data
    forecast.value = data.forecast || []
  } catch {
    hasError.value = true
  } finally {
    loading.value = false
  }
}

onMounted(loadWeather)
</script>

<template>
  <AppCard class="weather-card">
    <view class="weather-card__header">
      <view>
        <text class="weather-card__eyebrow">TODAY OUTDOORS</text>
        <text class="weather-card__title">{{ t('home.todayTrip') }}</text>
      </view>
      <view class="weather-card__location">
        <text class="weather-card__location-dot" />
        <text class="weather-card__location-text">{{ t('weather.location') }}</text>
      </view>
    </view>

    <view v-if="loading" class="weather-card__status">
      <text class="weather-card__status-text">{{ t('common.loading') }}</text>
    </view>

    <view v-else-if="hasError" class="weather-card__status">
      <text class="weather-card__status-text">{{ t('common.loadFailed') }}</text>
      <text class="weather-card__retry" @tap="loadWeather">{{ t('common.retry') }}</text>
    </view>

    <view v-else-if="weather">
      <view class="weather-card__current">
        <view class="weather-card__icon-wrap">
          <image class="weather-card__icon" :src="getWeatherIcon(weather.icon)" mode="aspectFit" />
        </view>
        <view class="weather-card__temperature">
          <text class="weather-card__temp">{{ weather.temp }}°</text>
          <text class="weather-card__condition">{{ weather.text }}</text>
        </view>
        <view class="weather-card__feels">
          <text class="weather-card__feels-label">{{ t('home.feelsLike') }}</text>
          <text class="weather-card__feels-value">{{ weather.feelsLike }}°C</text>
        </view>
      </view>

      <view class="weather-card__metrics">
        <view class="weather-card__metric">
          <text class="weather-card__metric-label">{{ t('weather.humidity') }}</text>
          <text class="weather-card__metric-value">{{ weather.humidity }}%</text>
        </view>
        <view class="weather-card__metric">
          <text class="weather-card__metric-label">{{ t('home.wind') }}</text>
          <text class="weather-card__metric-value">{{ getWindDir(weather.windDir) }} {{ weather.windScale }}{{ t('weather.level') }}</text>
        </view>
        <view class="weather-card__metric">
          <text class="weather-card__metric-label">{{ t('home.suggestedDuration') }}</text>
          <text class="weather-card__metric-value">4–6 {{ t('home.hours') }}</text>
        </view>
      </view>

      <view v-if="forecast.length > 0" class="weather-card__forecast">
        <view
          v-for="day in forecast"
          :key="day.date"
          class="weather-card__day"
        >
          <text class="weather-card__day-name">{{ getWeekDay(day.date) }}</text>
          <image class="weather-card__day-icon" :src="getWeatherIcon(day.icon)" mode="aspectFit" />
          <text class="weather-card__day-temp">{{ day.tempMin }}° / {{ day.tempMax }}°</text>
          <text class="weather-card__day-date">{{ getShortDate(day.date) }}</text>
        </view>
      </view>

      <view v-if="isStale" class="weather-card__stale">
        <text class="weather-card__stale-text">{{ t('weather.staleHint') }}</text>
      </view>
    </view>
  </AppCard>
</template>

<style lang="scss" scoped>
@import '@/uni.scss';

.weather-card {
  margin: 32rpx 24rpx 0;
  padding: 32rpx;
  border-radius: 32rpx;
  background-color: $outdoor-card;
  box-shadow: 0 12rpx 36rpx rgba(47, 107, 85, 0.07);
  font-family: $outdoor-font;
  color: $outdoor-ink;

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 24rpx;
    margin-bottom: 32rpx;
  }

  &__eyebrow {
    display: block;
    font-size: 18rpx;
    font-weight: 600;
    letter-spacing: 3rpx;
    line-height: 1.5em;
    color: $outdoor-secondary;
  }

  &__title {
    display: block;
    margin-top: 4rpx;
    font-size: 34rpx;
    font-weight: 600;
    line-height: 1.4;
  }

  &__location {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: 8rpx;
    max-width: 260rpx;
    padding: 12rpx 18rpx;
    border-radius: 999rpx;
    background-color: $outdoor-bg;
  }

  &__location-dot {
    width: 10rpx;
    height: 10rpx;
    flex-shrink: 0;
    border-radius: 50%;
    background-color: $outdoor-primary;
  }

  &__location-text {
    overflow: hidden;
    font-size: 20rpx;
    font-weight: 500;
    line-height: 1.5em;
    color: $outdoor-text;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__status {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 200rpx;
    padding: 24rpx;
  }

  &__status-text {
    font-size: 24rpx;
    line-height: 1.5em;
    color: $outdoor-muted;
  }

  &__retry {
    margin-left: 20rpx;
    padding: 12rpx;
    font-size: 24rpx;
    font-weight: 600;
    color: $outdoor-cta;
  }

  &__current {
    display: flex;
    align-items: center;
    gap: 24rpx;
  }

  &__icon-wrap {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 112rpx;
    height: 112rpx;
    border-radius: 32rpx;
    background-color: rgba(111, 147, 168, 0.13);
  }

  &__icon {
    width: 64rpx;
    height: 64rpx;
  }

  &__temperature {
    display: flex;
    flex: 1;
    flex-direction: column;
  }

  &__temp {
    font-size: 64rpx;
    font-weight: 600;
    letter-spacing: -2rpx;
    line-height: 1.1;
  }

  &__condition {
    margin-top: 4rpx;
    font-size: 24rpx;
    font-weight: 500;
    line-height: 1.5em;
    color: $outdoor-text;
  }

  &__feels {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
  }

  &__feels-label {
    font-size: 20rpx;
    line-height: 1.5em;
    color: $outdoor-muted;
  }

  &__feels-value {
    margin-top: 4rpx;
    font-size: 30rpx;
    font-weight: 600;
    line-height: 1.4;
    color: $outdoor-primary;
  }

  &__metrics {
    display: flex;
    gap: 16rpx;
    margin-top: 32rpx;
  }

  &__metric {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    padding: 20rpx;
    border-radius: 24rpx;
    background-color: $outdoor-bg;
  }

  &__metric-label {
    font-size: 20rpx;
    line-height: 1.5em;
    color: $outdoor-muted;
  }

  &__metric-value {
    margin-top: 8rpx;
    font-size: 24rpx;
    font-weight: 600;
    line-height: 1.5em;
    color: $outdoor-ink;
  }

  &__forecast {
    display: flex;
    margin-top: 32rpx;
    padding: 24rpx 16rpx;
    border-radius: 24rpx;
    background-color: rgba(232, 223, 208, 0.38);
  }

  &__day {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    min-width: 0;
  }

  &__day-name {
    font-size: 22rpx;
    font-weight: 500;
    line-height: 1.5em;
    color: $outdoor-text;
  }

  &__day-icon {
    width: 40rpx;
    height: 40rpx;
    margin-top: 12rpx;
  }

  &__day-temp {
    margin-top: 8rpx;
    font-size: 22rpx;
    font-weight: 600;
    line-height: 1.5em;
    white-space: nowrap;
  }

  &__day-date {
    margin-top: 4rpx;
    font-size: 18rpx;
    line-height: 1.5em;
    color: $outdoor-muted;
  }

  &__stale {
    margin-top: 20rpx;
    text-align: center;
  }

  &__stale-text {
    font-size: 20rpx;
    line-height: 1.5em;
    color: $outdoor-muted;
  }
}
</style>
