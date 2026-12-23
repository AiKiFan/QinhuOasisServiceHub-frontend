/**
 * 分页列表通用纯函数
 */

/**
 * 当前页列表累计是否还有下一页
 * @param {number} total - 后端返回的总数
 * @param {number} loaded - 前端已持有的条数
 * @returns {boolean}
 */
export function hasMorePages(total, loaded) {
  const safeTotal = Number(total)
  const safeLoaded = Number(loaded)
  if (!Number.isFinite(safeTotal) || !Number.isFinite(safeLoaded)) return false
  return safeLoaded < safeTotal
}

/**
 * 读取分页接口的结果为统一结构
 * @param {any} result - 接口返回值
 * @returns {{ list: Array, total: number }}
 */
export function normalizePageResult(result) {
  const list = Array.isArray(result?.list) ? result.list : []
  const total = Number(result?.total)
  return {
    list,
    total: Number.isFinite(total) ? total : list.length,
  }
}

/**
 * 按自定义 key 去重追加列表
 * @param {Array} existing - 已有列表
 * @param {Array} incoming - 新的一页
 * @param {(item: any) => string | number} getKey - 唯一键提取函数
 * @returns {Array}
 */
export function appendUnique(existing, incoming, getKey) {
  const base = Array.isArray(existing) ? existing : []
  const next = Array.isArray(incoming) ? incoming : []
  const seen = new Set(base.map(getKey))
  const merged = [...base]
  for (const item of next) {
    const key = getKey(item)
    if (seen.has(key)) continue
    seen.add(key)
    merged.push(item)
  }
  return merged
}

/**
 * 按 id 去重追加列表
 * @param {Array} existing
 * @param {Array} incoming
 * @returns {Array}
 */
export function appendUniqueById(existing, incoming) {
  return appendUnique(existing, incoming, item => item?.id)
}