import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { normalizeWeather, isWeatherStale } from '../src/utils/weather.js'

const read = (relative) => readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8')

test('normalizeWeather 保留预报与降级元信息', () => {
  const result = normalizeWeather({
    temp: '24',
    text: '晴',
    stale: true,
    source: 'cache24h',
    fetchedAt: '2026-12-22T20:00:00+08:00',
    forecast: [{ date: '2026-12-24', tempMax: '28', tempMin: '18', icon: '100', text: '晴' }],
  })
  assert.equal(result.temp, '24')
  assert.equal(result.forecast.length, 1)
  assert.equal(result.stale, true)
  assert.equal(result.source, 'cache24h')
  assert.equal(result.fetchedAt, '2026-12-22T20:00:00+08:00')
})

test('normalizeWeather 缺失来源时默认 live 且预报为空数组', () => {
  const result = normalizeWeather({ temp: '20' })
  assert.equal(result.source, 'live')
  assert.equal(result.stale, false)
  assert.deepEqual(result.forecast, [])
  assert.equal(isWeatherStale(result), false)
})

test('isWeatherStale 在 stale 为 true 或 source 非 live 时判定过期', () => {
  assert.equal(isWeatherStale({ stale: false, source: 'live' }), false)
  assert.equal(isWeatherStale({ stale: true, source: 'live' }), true)
  assert.equal(isWeatherStale({ stale: false, source: 'cache24h' }), true)
  assert.equal(isWeatherStale({ stale: false, source: 'mock' }), true)
  assert.equal(isWeatherStale(null), false)
})

test('天气接口只保留一处 /weather/now 请求，旧函数复用 getWeather', () => {
  const api = read('../src/api/weather.js')
  assert.equal((api.match(/get\('\/weather\/now'/g) || []).length, 1)
  assert.match(api, /export function getWeather\(\)/)
  assert.match(api, /getRealtimeWeather[\s\S]*await getWeather\(\)/)
  assert.match(api, /getWeatherForecast[\s\S]*await getWeather\(\)/)
})

test('WeatherCard 初始化单次调用 getWeather 并渲染过期提示', () => {
  const card = read('../src/components/WeatherCard/index.vue')
  assert.match(card, /import \{ getWeather \} from '@\/api\/weather'/)
  assert.equal(card.includes('getRealtimeWeather'), false)
  assert.equal(card.includes('getWeatherForecast'), false)
  assert.equal((card.match(/await getWeather\(\)/g) || []).length, 1)
  assert.match(card, /v-if="isStale"/)
  assert.match(card, /t\('weather\.staleHint'\)/)
})

test('中英文 i18n 均包含天气降级提示文案', () => {
  const i18n = read('../src/utils/i18n.js')
  assert.ok((i18n.match(/'weather\.staleHint'/g) || []).length >= 2)
})