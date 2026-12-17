/**
 * 将数据库中存储的图片路径解析为当前环境可访问的完整地址
 *
 * 支持两种格式：
 * 1. 相对路径（新格式）：/qosh-ugc-images/20260524/xxx.jpg
 * 2. 绝对地址（旧格式）：http://localhost:9000/qosh-ugc-images/20260524/xxx.jpg
 *
 * 统一按「相对路径 + 当前 MinIO 地址」拼接，换 IP 或上域名都无需改数据库。
 */

/**
 * MinIO 对外访问地址
 *
 * 默认取当前页面的 9000 端口；生产构建时用 VITE_MINIO_BASE_URL 覆盖，
 * 例如 VITE_MINIO_BASE_URL=http://123.45.67.89:9000
 */
const MINIO_BASE_URL = (() => {
  const configured = import.meta.env?.VITE_MINIO_BASE_URL
  if (configured) return configured.replace(/\/+$/, '')
  // #ifdef H5
  if (typeof location !== 'undefined' && location.hostname) {
    return `${location.protocol}//${location.hostname}:9000`
  }
  // #endif
  return 'http://localhost:9000'
})()

/** 匹配旧格式的 MinIO 绝对地址，捕获其后的相对路径 */
const MINIO_ABSOLUTE_RE = /^https?:\/\/[^/]+:9000(\/.*)$/

/**
 * 将数据库中的图片地址解析为可访问 URL
 *
 * @param {string} rawUrl 原始地址（相对路径或旧绝对地址）
 * @returns {string} 可直接用于 img src 的 URL
 */
export function buildAccessibleUrl(rawUrl) {
  if (!rawUrl) return ''

  // 已是相对路径：直接拼当前 MinIO 地址
  if (rawUrl.startsWith('/')) {
    return `${MINIO_BASE_URL}${rawUrl}`
  }

  // 旧格式的绝对地址：剥掉旧主机，只保留相对路径
  const matched = rawUrl.match(MINIO_ABSOLUTE_RE)
  if (matched) {
    return `${MINIO_BASE_URL}${matched[1]}`
  }

  // 其他外部地址（第三方图床等）原样返回
  return rawUrl
}

/**
 * 统一封装 uni.previewImage，自动对 URLs 做可访问性处理
 * 解决手机端预览大图时因 URL 仍是 localhost 导致图片无法加载的问题
 *
 * @param {Object} options
 * @param {string[]} options.urls 图片 URL 列表
 * @param {string} [options.current] 当前显示的图片 URL
 */
export function previewImage(options) {
 const { urls, current } = options || {}
 if (!urls || urls.length === 0) return

 const accessibleUrls = urls.map(buildAccessibleUrl)
 const accessibleCurrent = current ? buildAccessibleUrl(current) : accessibleUrls[0]

 // #ifdef H5
 // H5 端 uni.previewImage 实现是将 URL 注入到 img 标签中展示
 // 注入的 img 标签在原生 HTML 容器中，可以直接加载外部图片
 // #endif

 uni.previewImage({
 urls: accessibleUrls,
 current: accessibleCurrent,
 })
}
