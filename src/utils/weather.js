/**
 * 天气数据规范化与降级状态判断
 */

export function normalizeWeather(data) {
  const source = data && data.source ? data.source : 'live'
  return {
    temp: data?.temp,
    feelsLike: data?.feelsLike,
    icon: data?.icon,
    text: data?.text,
    windDir: data?.windDir,
    windScale: data?.windScale,
    humidity: data?.humidity,
    obsTime: data?.obsTime,
    forecast: Array.isArray(data?.forecast)
      ? data.forecast.map((day) => ({
          date: day.date,
          tempMax: day.tempMax,
          tempMin: day.tempMin,
          icon: day.icon,
          text: day.text,
        }))
      : [],
    stale: Boolean(data?.stale),
    source,
    fetchedAt: data?.fetchedAt || '',
  }
}

export function isWeatherStale(data) {
  if (!data) return false
  return data.stale === true || (Boolean(data.source) && data.source !== 'live')
}