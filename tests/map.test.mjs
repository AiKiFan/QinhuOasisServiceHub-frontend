import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildAmapNavigationUrl,
  buildAmapAppNavigationUrl,
  buildAmapEmbedRouteUrl,
  buildMapNavigationPageUrl,
  detectMobilePlatform,
  wgs84ToGcj02,
} from '../src/utils/map.js'

test('构建高德路径规划链接并带上目的地与调起参数', () => {
  const url = buildAmapNavigationUrl({
    lng: '114.37',
    lat: 27.62,
    name: '明月山景区',
  })
  assert.equal(
    url,
    'https://uri.amap.com/navigation?to=114.37,27.62,%E6%98%8E%E6%9C%88%E5%B1%B1%E6%99%AF%E5%8C%BA&mode=car&policy=1&src=qinhu-oasis&callnative=1',
  )
  const busUrl = buildAmapNavigationUrl({
    lng: '114.37',
    lat: 27.62,
    name: '明月山景区',
    mode: 'bus',
  })
  assert.ok(busUrl.includes('&mode=bus&policy=0&'))
  const walkUrl = buildAmapNavigationUrl({
    lng: '114.37',
    lat: 27.62,
    name: '明月山景区',
    mode: 'walk',
  })
  assert.ok(walkUrl.includes('&mode=walk&policy=0&'))
})

test('名称为空时使用默认目的地名称', () => {
  const url = buildAmapNavigationUrl({ lng: 114.37, lat: 27.62, name: '' })
  assert.ok(url.includes('to=114.37,27.62,%E7%9B%AE%E7%9A%84%E5%9C%B0'))
})

test('坐标为空或越界时返回空字符串', () => {
  assert.equal(buildAmapNavigationUrl({ lng: '', lat: 27.62 }), '')
  assert.equal(buildAmapNavigationUrl({ lng: null, lat: 27.62 }), '')
  assert.equal(buildAmapNavigationUrl({ lng: 181, lat: 27.62 }), '')
  assert.equal(buildAmapNavigationUrl({ lng: 114.37, lat: -91 }), '')
  assert.equal(buildAmapNavigationUrl({ lng: 114.37, lat: 'abc' }), '')
})

test('识别 Android 与 iOS 移动端平台', () => {
  assert.equal(
    detectMobilePlatform('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36', 5),
    'android',
  )
  assert.equal(
    detectMobilePlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148', 5),
    'ios',
  )
  assert.equal(
    detectMobilePlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120.0 Safari/537.36', 5),
    'ios',
  )
  assert.equal(
    detectMobilePlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0 Safari/537.36', 0),
    '',
  )
})

test('构建高德 App 导航 scheme 链接', () => {
  const android = buildAmapAppNavigationUrl({
    platform: 'android',
    lng: 114.37,
    lat: 27.62,
    name: '明月山景区',
  })
  assert.equal(
    android,
    'androidamap://navi?sourceApplication=qinhu-oasis&poiname=%E6%98%8E%E6%9C%88%E5%B1%B1%E6%99%AF%E5%8C%BA&lat=27.62&lon=114.37&dev=0&style=0',
  )
  const ios = buildAmapAppNavigationUrl({
    platform: 'ios',
    lng: 114.37,
    lat: 27.62,
    name: '明月山景区',
  })
  assert.equal(
    ios,
    'iosamap://navi?sourceApplication=qinhu-oasis&poiname=%E6%98%8E%E6%9C%88%E5%B1%B1%E6%99%AF%E5%8C%BA&lat=27.62&lon=114.37&dev=0&style=0',
  )
  assert.equal(buildAmapAppNavigationUrl({ platform: '', lng: 114.37, lat: 27.62 }), '')
  assert.equal(buildAmapAppNavigationUrl({ platform: 'android', lng: '', lat: 27.62 }), '')
})

test('高德 App 非驾车出行使用路线规划 scheme 并带上对应方式', () => {
  const androidBus = buildAmapAppNavigationUrl({
    platform: 'android',
    mode: 'bus',
    lng: 114.37,
    lat: 27.62,
    name: '明月山景区',
  })
  assert.equal(
    androidBus,
    'amapuri://route/plan/?sourceApplication=qinhu-oasis&dname=%E6%98%8E%E6%9C%88%E5%B1%B1%E6%99%AF%E5%8C%BA&dlat=27.62&dlon=114.37&dev=0&t=1&m=0',
  )
  const iosWalk = buildAmapAppNavigationUrl({
    platform: 'ios',
    mode: 'walk',
    lng: 114.37,
    lat: 27.62,
    name: '明月山景区',
  })
  assert.ok(iosWalk.startsWith('iosamap://path?'))
  assert.ok(iosWalk.includes('&t=2&m=0'))
  const androidRide = buildAmapAppNavigationUrl({
    platform: 'android',
    mode: 'ride',
    lng: 114.37,
    lat: 27.62,
    name: '明月山景区',
  })
  assert.ok(androidRide.includes('&t=3&m=0'))
})

test('构建站内路线规划页地址并带上目的地信息', () => {
  const url = buildMapNavigationPageUrl({
    lng: 114.37,
    lat: 27.62,
    name: '明月山景区',
    address: '江西省宜春市袁州区',
  })
  assert.equal(
    url,
    '/pages/map/navigation?lng=114.37&lat=27.62&name=%E6%98%8E%E6%9C%88%E5%B1%B1%E6%99%AF%E5%8C%BA&address=%E6%B1%9F%E8%A5%BF%E7%9C%81%E5%AE%9C%E6%98%A5%E5%B8%82%E8%A2%81%E5%B7%9E%E5%8C%BA',
  )
  assert.equal(buildMapNavigationPageUrl({ lng: '', lat: 27.62 }), '')
})

test('构建高德嵌入路线链接，支持出行方式与默认算路策略', () => {
  const url = buildAmapEmbedRouteUrl({
    from: { lng: 114.4161234, lat: 27.8151234, name: '我的位置' },
    to: { lng: 114.37, lat: 27.62, name: '明月山景区' },
  })
  assert.equal(
    url,
    'https://www.amap.com/ssr/embed/dir?from=114.416123,27.815123,%E6%88%91%E7%9A%84%E4%BD%8D%E7%BD%AE&to=114.370000,27.620000,%E6%98%8E%E6%9C%88%E5%B1%B1%E6%99%AF%E5%8C%BA&type=car&policy=1&platform=pc&src=qinhu-oasis',
  )
  const busUrl = buildAmapEmbedRouteUrl({
    from: { lng: 114.416, lat: 27.815 },
    to: { lng: 114.37, lat: 27.62 },
    type: 'bus',
  })
  assert.ok(busUrl.includes('type=bus&policy=0'))
  const fallbackUrl = buildAmapEmbedRouteUrl({
    from: { lng: 114.416, lat: 27.815 },
    to: { lng: 114.37, lat: 27.62 },
    type: 'unknown',
  })
  assert.ok(fallbackUrl.includes('type=car'))
  assert.equal(buildAmapEmbedRouteUrl({ from: { lng: '', lat: 27.815 }, to: { lng: 114.37, lat: 27.62 } }), '')
})

test('WGS-84 转 GCJ-02 处理境内坐标与境外坐标', () => {
  const converted = wgs84ToGcj02(116.397428, 39.90923)
  assert.ok(converted)
  assert.ok(Math.abs(converted.lng - 116.4037) < 0.002)
  assert.ok(Math.abs(converted.lat - 39.9106) < 0.002)
  assert.deepEqual(wgs84ToGcj02(-74.006, 40.7128), { lng: -74.006, lat: 40.7128 })
  assert.equal(wgs84ToGcj02('', 39.90923), null)
})