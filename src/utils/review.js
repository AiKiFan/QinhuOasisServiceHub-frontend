/** 服务端 images 可能是 JSON 字符串或已经解码的数组。 */
export function parseReviewImages(images) {
  if (Array.isArray(images)) return images.filter(url => typeof url === 'string' && url.length > 0)
  if (typeof images !== 'string' || !images) return []
  try {
    const result = JSON.parse(images)
    return Array.isArray(result) ? result.filter(url => typeof url === 'string' && url.length > 0) : []
  } catch { return [] }
}

/** 只读取本订单的评价；同一译员可有多笔订单，不能取第一条评价。 */
export async function findReviewForOrder(orderId, fetchPage, pageSize = 20) {
  if (orderId == null) return null
  let page = 1
  while (true) {
    const result = await fetchPage(page, pageSize)
    const list = Array.isArray(result?.list) ? result.list : []
    const matched = list.find(item => item.orderId != null && String(item.orderId) === String(orderId))
    if (matched) return matched
    if (!list.length || page * pageSize >= Number(result?.total || 0)) return null
    page++
  }
}
