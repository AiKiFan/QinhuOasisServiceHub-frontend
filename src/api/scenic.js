/**
 * 景点API
 * @author AiKiFan
 */
import { get } from '@/utils/request'

/**
 * 获取景点列表
 * @param {number} [page=1] - 页码
 * @param {number} [size=10] - 每页条数
 * @param {string} [keyword=''] - 搜索关键词
 * @returns {Promise<{total:number, list:Array}>}
 */
export function getScenicSpotList(page = 1, size = 10, keyword = '') {
  const params = { page, size }
  if (keyword) params.keyword = keyword
  return get('/scenic-spots', params)
}

/**
 * 获取景点详情
 */
export function getScenicSpotDetail(id) {
  return get(`/scenic-spots/${id}`)
}

/**
 * 搜索景点
 * @param {string} keyword - 搜索关键词
 * @param {number} [page=1] - 页码
 * @param {number} [size=10] - 每页条数
 * @returns {Promise<{total:number, list:Array}>}
 */
export function searchScenicSpots(keyword, page = 1, size = 10) {
  return get('/scenic-spots', { keyword, page, size })
}