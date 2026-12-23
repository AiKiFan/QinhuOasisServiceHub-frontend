/**
 * 天气接口模块
 * 通过后端代理调用和风天气 API，避免小程序跨域限制及 API Key 泄露
 * 后端接口：GET /api/weather/now?lon=114.37&lat=27.62
 * @author AiKiFan
 */

import { get } from '@/utils/request'
import { normalizeWeather } from '@/utils/weather'

/** 明月山景区经纬度（江西宜春） */
const LON = 114.37
const LAT = 27.62

/** 同一次进行中的天气请求共享 Promise，避免组件重复触发网络请求 */
let pendingWeatherRequest = null

/**
 * 获取景区当前天气（含3日预报与降级元信息）
 * 单次请求 /weather/now，返回后端完整 WeatherVO 规范化后的结果
 *
 * @returns {Promise<{
 *   temp: string,
 *   feelsLike: string,
 *   icon: string,
 *   text: string,
 *   windDir: string,
 *   windScale: string,
 *   humidity: string,
 *   obsTime: string,
 *   forecast: Array<{date:string, tempMax:string, tempMin:string, icon:string, text:string}>,
 *   stale: boolean,
 *   source: string,
 *   fetchedAt: string
 * }>}
 */
export function getWeather() {
  if (!pendingWeatherRequest) {
    pendingWeatherRequest = Promise.resolve(get('/weather/now', { lon: LON, lat: LAT }))
      .then((data) => normalizeWeather(data))
      .finally(() => {
        pendingWeatherRequest = null
      })
  }
  return pendingWeatherRequest
}

/**
 * 获取景区实时天气字段
 * 复用 getWeather 的单次请求，保留旧函数兼容调用方
 *
 * @returns {Promise<Object>}
 */
export async function getRealtimeWeather() {
  const data = await getWeather()
  return {
    temp: data.temp,
    feelsLike: data.feelsLike,
    icon: data.icon,
    text: data.text,
    windDir: data.windDir,
    windScale: data.windScale,
    humidity: data.humidity,
    obsTime: data.obsTime,
    stale: data.stale,
    source: data.source,
    fetchedAt: data.fetchedAt,
  }
}

/**
 * 获取未来3天天气预报
 * 复用 getWeather 的单次请求，直接返回 forecast 字段
 *
 * @returns {Promise<Array<{date:string, tempMax:string, tempMin:string, icon:string, text:string}>>}
 */
export async function getWeatherForecast() {
  const data = await getWeather()
  return data.forecast
}