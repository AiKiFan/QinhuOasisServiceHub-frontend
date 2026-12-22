/**
 * 地图导航辅助函数
 */

/** 高德地图 URI API 路径规划地址 */
const AMAP_NAVIGATION_URL = 'https://uri.amap.com/navigation'
/** 高德地图嵌入路线地址，可在页面内展示路线，无需调起 App */
const AMAP_EMBED_ROUTE_URL = 'https://www.amap.com/ssr/embed/dir'
/** 嵌入路线支持的出行方式 */
const AMAP_ROUTE_TYPES = ['car', 'bus', 'walk', 'ride', 'motor']
/** 调起高德 App 超时后回退网页路线规划的等待时间（毫秒） */
const APP_LAUNCH_FALLBACK_DELAY = 2500
/** 第三方调用来源标识 */
const SOURCE_APPLICATION = 'qinhu-oasis'
/** 浏览器定位默认参数 */
const DEFAULT_GEOLOCATION_OPTIONS = {
  enableHighAccuracy: true,
  timeout: 10000,
  maximumAge: 60000,
}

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
 * @param {'car'|'bus'|'walk'|'ride'} [params.mode] - 出行方式
 * @returns {string} 合法时返回链接，坐标非法时返回空字符串
 */
export function buildAmapNavigationUrl(params = {}) {
  const destination = normalizeDestination(params)
  if (!destination) return ''
  const routeMode = AMAP_ROUTE_TYPES.includes(params.mode) && params.mode !== 'motor'
    ? params.mode
    : 'car'
  const policy = routeMode === 'car' ? 1 : 0
  const query = [
    `to=${destination.lng},${destination.lat},${encodeURIComponent(destination.name)}`,
    `mode=${routeMode}`,
    `policy=${policy}`,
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
 * 驾车使用导航 scheme 直接开始导航；公交、步行、骑行使用路线规划 scheme，
 * 并由 t 参数指定出行方式，避免始终进入驾车导航。
 * dev=0 表示坐标已经是高德 GCJ-02，无需再次偏移。
 *
 * @param {Object} params
 * @param {number|string} params.lng - 目的地经度
 * @param {number|string} params.lat - 目的地纬度
 * @param {string} [params.name] - 目的地名称
 * @param {'car'|'bus'|'walk'|'ride'} [params.mode] - 出行方式
 * @param {'android'|'ios'|string} params.platform - 平台
 * @returns {string} 不支持或坐标非法时返回空字符串
 */
export function buildAmapAppNavigationUrl({ platform, mode = 'car', ...destinationParams } = {}) {
  const destination = normalizeDestination(destinationParams)
  if (!destination) return ''
  if (platform !== 'android' && platform !== 'ios') return ''

  const routeMode = AMAP_ROUTE_TYPES.includes(mode) && mode !== 'motor' ? mode : 'car'
  if (routeMode === 'car') {
    const prefix = platform === 'android'
      ? 'androidamap://navi'
      : 'iosamap://navi'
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

  const typeMap = { car: 0, bus: 1, walk: 2, ride: 3 }
  const routePlanQuery = [
    `sourceApplication=${SOURCE_APPLICATION}`,
    `dname=${encodeURIComponent(destination.name)}`,
    `dlat=${destination.lat}`,
    `dlon=${destination.lng}`,
    'dev=0',
    `t=${typeMap[routeMode]}`,
    'm=0',
  ].join('&')
  const routePlanPrefix = platform === 'android'
    ? 'amapuri://route/plan/'
    : 'iosamap://path'
  return `${routePlanPrefix}?${routePlanQuery}`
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
 * @param {'car'|'bus'|'walk'|'ride'} [params.mode]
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

/** 保留 6 位小数，避免嵌入链接坐标过长 */
function formatCoordinate(value) {
  return Number(value).toFixed(6)
}

/**
 * 构建站内 H5 路线规划页地址
 *
 * @param {Object} params
 * @param {number|string} params.lng - 目的地经度
 * @param {number|string} params.lat - 目的地纬度
 * @param {string} [params.name] - 目的地名称
 * @param {string} [params.address] - 目的地地址
 * @returns {string} 坐标非法时返回空字符串
 */
export function buildMapNavigationPageUrl({ lng, lat, name, address } = {}) {
  const destination = normalizeDestination({ lng, lat, name })
  if (!destination) return ''
  const query = [
    `lng=${destination.lng}`,
    `lat=${destination.lat}`,
    `name=${encodeURIComponent(destination.name)}`,
  ]
  if (address) {
    query.push(`address=${encodeURIComponent(String(address))}`)
  }
  return `/pages/map/navigation?${query.join('&')}`
}

/**
 * 构建高德嵌入路线链接，在 iframe 页面内直接展示路线方案
 *
 * 起点坐标需为高德 GCJ-02；platform=pc 用于避免 iframe 在移动端被重定向到移动版页面。
 *
 * @param {Object} params
 * @param {{ lng: number|string, lat: number|string, name?: string }} params.from - 起点
 * @param {{ lng: number|string, lat: number|string, name?: string }} params.to - 终点
 * @param {'car'|'bus'|'walk'|'ride'|'motor'} [params.type] - 出行方式
 * @param {number|string} [params.policy] - 算路策略
 * @returns {string} 起终点非法时返回空字符串
 */
export function buildAmapEmbedRouteUrl({ from, to, type = 'car', policy } = {}) {
  const origin = normalizeDestination({
    lng: from?.lng,
    lat: from?.lat,
    name: from?.name || '我的位置',
  })
  const destination = normalizeDestination(to)
  if (!origin || !destination) return ''

  const routeType = AMAP_ROUTE_TYPES.includes(type) ? type : 'car'
  const numericPolicy = Number(policy)
  const routePolicy = policy !== undefined && policy !== null && policy !== '' && Number.isFinite(numericPolicy)
    ? numericPolicy
    : (routeType === 'car' ? 1 : 0)
  const query = [
    `from=${formatCoordinate(origin.lng)},${formatCoordinate(origin.lat)},${encodeURIComponent(origin.name)}`,
    `to=${formatCoordinate(destination.lng)},${formatCoordinate(destination.lat)},${encodeURIComponent(destination.name)}`,
    `type=${routeType}`,
    `policy=${routePolicy}`,
    'platform=pc',
    `src=${SOURCE_APPLICATION}`,
  ].join('&')
  return `${AMAP_EMBED_ROUTE_URL}?${query}`
}

/** 判断坐标是否在中国境外 */
function isOutOfChina(lng, lat) {
  return lng < 72.004 || lng > 137.8347 || lat < 0.8293 || lat > 55.8271
}

function transformLat(x, y) {
  let result = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x))
  result += (20.0 * Math.sin(6.0 * x * Math.PI) + 20.0 * Math.sin(2.0 * x * Math.PI)) * 2.0 / 3.0
  result += (20.0 * Math.sin(y * Math.PI) + 40.0 * Math.sin(y / 3.0 * Math.PI)) * 2.0 / 3.0
  result += (160.0 * Math.sin(y / 12.0 * Math.PI) + 320 * Math.sin(y * Math.PI / 30.0)) * 2.0 / 3.0
  return result
}

function transformLng(x, y) {
  let result = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x))
  result += (20.0 * Math.sin(6.0 * x * Math.PI) + 20.0 * Math.sin(2.0 * x * Math.PI)) * 2.0 / 3.0
  result += (20.0 * Math.sin(x * Math.PI) + 40.0 * Math.sin(x / 3.0 * Math.PI)) * 2.0 / 3.0
  result += (150.0 * Math.sin(x / 12.0 * Math.PI) + 300.0 * Math.sin(x / 30.0 * Math.PI)) * 2.0 / 3.0
  return result
}

/**
 * WGS-84 坐标转换为高德使用的 GCJ-02 坐标
 *
 * 浏览器 navigator.geolocation 返回 WGS-84，直接传给高德地图会有几百米偏移。
 *
 * @param {number|string} lng
 * @param {number|string} lat
 * @returns {{ lng: number, lat: number } | null}
 */
export function wgs84ToGcj02(lng, lat) {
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
  if (isOutOfChina(lon, latitude)) {
    return { lng: lon, lat: latitude }
  }
  let dLat = transformLat(lon - 105.0, latitude - 35.0)
  let dLng = transformLng(lon - 105.0, latitude - 35.0)
  const radLat = latitude / 180.0 * Math.PI
  let magic = Math.sin(radLat)
  magic = 1 - 0.00669342162296594323 * magic * magic
  const sqrtMagic = Math.sqrt(magic)
  dLat = (dLat * 180.0) / ((6378245.0 * (1 - 0.00669342162296594323)) / (magic * sqrtMagic) * Math.PI)
  dLng = (dLng * 180.0) / (6378245.0 / sqrtMagic * Math.cos(radLat) * Math.PI)
  return { lng: lon + dLng, lat: latitude + dLat }
}

/**
 * 通过浏览器定位获取当前位置（WGS-84）
 *
 * @param {PositionOptions} [options]
 * @returns {Promise<{ lng: number, lat: number }>}
 */
export function getBrowserLocation(options = {}) {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('GEOLOCATION_UNAVAILABLE'))
      return
    }
    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      reject(new Error('INSECURE_CONTEXT'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lng = Number(position?.coords?.longitude)
        const lat = Number(position?.coords?.latitude)
        if (!Number.isFinite(lng) || !Number.isFinite(lat)
            || lng < -180 || lng > 180 || lat < -90 || lat > 90) {
          reject(new Error('POSITION_UNAVAILABLE'))
          return
        }
        resolve({ lng, lat })
      },
      (error) => {
        const code = Number(error?.code)
        const reason = code === 1
          ? 'PERMISSION_DENIED'
          : code === 2
            ? 'POSITION_UNAVAILABLE'
            : code === 3
              ? 'TIMEOUT'
              : 'UNKNOWN'
        reject(new Error(reason))
      },
      { ...DEFAULT_GEOLOCATION_OPTIONS, ...options }
    )
  })
}