/**
 * 地图导航辅助函数
 */

/** 高德地图 URI API 路径规划地址 */
const AMAP_NAVIGATION_URL = 'https://uri.amap.com/navigation'
/** 调起高德 App 超时后回退网页路线规划的等待时间（毫秒） */
const APP_LAUNCH_FALLBACK_DELAY = 2500
/** 第三方调用来源标识 */
const SOURCE_APPLICATION = 'qinhu-oasis'

/**
 * 归一化目的地坐标和名称
 *
 * @param {Object} params
 * @param {number|string} params.lng - 目的地经度
 * @param {number|string} params.lat - 目的地纬度
 * @param {string} [params.name] - 目的地名称
 * @returns {{ lng: number, lat: number, name: string } | null}
 */
function normalizeDestination({ lng, lat, name } = {}) {
  const rawLng = typeof lng === 'string' ? lng.trim() : lng
  const rawLat = typeof lat === 'string' ? lat.trim() : lat
  if (rawLng === '' || rawLat === '' || rawLng === null || rawLat === null
      || rawLng === undefined || rawLat === undefined) {
    return null
  }
  const lon = Number(rawLng)
  const latitude = Number(rawLat)
  if (!Number.isFinite(lon) || !Number.isFinite(latitude)
      || lon < -180 || lon > 180 || latitude < -90 || latitude > 90) {
    return null
  }
  return {
    lng: lon,
    lat: latitude,
    name: String(name || '目的地').trim() || '目的地',
  }
}

/**
 * 构建高德地图 H5 路径规划链接
 *
 * 移动端不传 from 时会自动使用当前位置；callnative=1 会尝试调起高德地图 App，
 * 未安装或部分内置浏览器拦截时留在高德网页版路线规划页。
 *
 * @param {Object} params
 * @param {number|string} params.lng - 目的地经度
 * @param {number|string} params.lat - 目的地纬度
 * @param {string} [params.name] - 目的地名称
 * @returns {string} 合法时返回链接，坐标非法时返回空字符串
 */
export function buildAmapNavigationUrl(params = {}) {
  const destination = normalizeDestination(params)
  if (!destination) return ''
  const query = [
    `to=${destination.lng},${destination.lat},${encodeURIComponent(destination.name)}`,
    'mode=car',
    'policy=1',
    `src=${SOURCE_APPLICATION}`,
    'callnative=1',
  ].join('&')
  return `${AMAP_NAVIGATION_URL}?${query}`
}

/**
 * 识别移动端平台（用于选择高德 App scheme）
 *
 * @param {string} [userAgent]
 * @param {number} [maxTouchPoints]
 * @returns {'android'|'ios'|''}
 */
export function detectMobilePlatform(userAgent = '', maxTouchPoints = 0) {
  const ua = String(userAgent || '')
  if (/Android/i.test(ua)) return 'android'
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && Number(maxTouchPoints) > 1)) {
    return 'ios'
  }
  return ''
}

/**
 * 构建直接唤起高德地图 App 导航的 scheme 链接
 *
 * 起点不传，由高德 App 使用系统定位作为当前位置；dev=0 表示坐标为高德 GCJ-02。
 *
 * @param {Object} params
 * @param {number|string} params.lng - 目的地经度
 * @param {number|string} params.lat - 目的地纬度
 * @param {string} [params.name] - 目的地名称
 * @param {'android'|'ios'|string} params.platform - 平台
 * @returns {string} 不支持或坐标非法时返回空字符串
 */
export function buildAmapAppNavigationUrl({ platform, ...destinationParams } = {}) {
  const destination = normalizeDestination(destinationParams)
  if (!destination) return ''
  const prefix = platform === 'android'
    ? 'androidamap://navi'
    : platform === 'ios'
      ? 'iosamap://navi'
      : ''
  if (!prefix) return ''
  const query = [
    `sourceApplication=${SOURCE_APPLICATION}`,
    `poiname=${encodeURIComponent(destination.name)}`,
    `lat=${destination.lat}`,
    `lon=${destination.lng}`,
    'dev=0',
    'style=0',
  ].join('&')
  return `${prefix}?${query}`
}

/**
 * 在 H5 环境打开高德导航
 *
 * 手机浏览器优先直接尝试唤起高德 App（由 App 自身获取定位），避免网页版因浏览器
 * 定位权限受限显示“无法获取当前位置”；未安装 App 或浏览器拦截时，超时回退到
 * 高德网页版路线规划页。
 *
 * @param {Object} params
 * @param {number|string} params.lng
 * @param {number|string} params.lat
 * @param {string} [params.name]
 * @returns {boolean} 坐标非法或非浏览器环境时返回 false
 */
export function openAmapNavigationOnH5(params = {}) {
  const webUrl = buildAmapNavigationUrl(params)
  if (!webUrl) return false
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false

  const platform = detectMobilePlatform(navigator.userAgent, navigator.maxTouchPoints)
  const appUrl = buildAmapAppNavigationUrl({ ...params, platform })
  if (!appUrl) {
    window.location.href = webUrl
    return true
  }

  let fallbackTimer = null
  const clearFallback = () => {
    if (fallbackTimer) {
      clearTimeout(fallbackTimer)
      fallbackTimer = null
    }
  }
  const onVisibilityChange = () => {
    if (typeof document !== 'undefined' && document.hidden) {
      clearFallback()
    }
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange, { once: true })
  }
  fallbackTimer = setTimeout(() => {
    clearFallback()
    if (typeof document === 'undefined' || !document.hidden) {
      window.location.href = webUrl
    }
  }, APP_LAUNCH_FALLBACK_DELAY)

  window.location.href = appUrl
  return true
}