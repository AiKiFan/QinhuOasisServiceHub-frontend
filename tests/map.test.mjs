import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildAmapNavigationUrl,
  buildAmapAppNavigationUrl,
  detectMobilePlatform,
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