/**
 * 餐厅分类与标签国际化辅助
 */

/** 后端中文分类、标签与国际化文案键的映射 */
const RESTAURANT_TERM_KEYS = {
  // 分类与常见餐食类型
  '中餐': 'restaurant.category.chinese',
  'chinese': 'restaurant.category.chinese',
  'chinese food': 'restaurant.category.chinese',
  '西餐': 'restaurant.category.western',
  'western': 'restaurant.category.western',
  'western food': 'restaurant.category.western',
  '快餐': 'restaurant.category.fastfood',
  'fast food': 'restaurant.category.fastfood',
  '甜品': 'restaurant.category.dessert',
  '甜点': 'restaurant.category.dessert',
  'dessert': 'restaurant.category.dessert',
  'desserts': 'restaurant.category.dessert',
  '小吃': 'restaurant.category.snack',
  'snack': 'restaurant.category.snack',
  'snacks': 'restaurant.category.snack',
  '茶饮': 'restaurant.category.tea',
  'tea': 'restaurant.category.tea',
  '咖啡': 'restaurant.category.coffee',
  'coffee': 'restaurant.category.coffee',
  'cafe': 'restaurant.category.coffee',
  '其他': 'restaurant.category.other',
  'other': 'restaurant.category.other',
  '火锅': 'restaurant.category.hotpot',
  'hotpot': 'restaurant.category.hotpot',
  '烧烤': 'restaurant.category.bbq',
  'bbq': 'restaurant.category.bbq',
  '面馆': 'restaurant.category.noodles',
  'noodles': 'restaurant.category.noodles',
  '海鲜': 'restaurant.category.seafood',
  'seafood': 'restaurant.category.seafood',
  '素食': 'restaurant.category.vegetarian',
  'vegetarian': 'restaurant.category.vegetarian',
  '日料': 'restaurant.category.japanese',
  'japanese': 'restaurant.category.japanese',
  '韩餐': 'restaurant.category.korean',
  'korean': 'restaurant.category.korean',
  '自助餐': 'restaurant.category.buffet',
  'buffet': 'restaurant.category.buffet',

  // 常见描述标签
  '特色': 'restaurant.tag.featured',
  '特色菜': 'restaurant.tag.signature',
  '招牌菜': 'restaurant.tag.signature',
  '本地菜': 'restaurant.tag.local',
  '老字号': 'restaurant.tag.timeHonored',
  '性价比高': 'restaurant.tag.goodValue',
  '环境好': 'restaurant.tag.niceEnvironment',
  '适合家庭': 'restaurant.tag.familyFriendly',
  '必吃': 'restaurant.tag.mustTry',
  '网红': 'restaurant.tag.popular',
  '早餐': 'restaurant.tag.breakfast',
  '夜宵': 'restaurant.tag.lateNight',
  '包厢': 'restaurant.tag.privateRoom',
  '露天': 'restaurant.tag.outdoor',
  '停车方便': 'restaurant.tag.parking',
  '麻辣': 'restaurant.tag.spicy',
}

/**
 * 查找文案键
 * @param {string} value
 * @returns {string} 未命中时返回空字符串
 */
function lookupRestaurantTermKey(value) {
  const raw = String(value || '').trim()
  if (!raw) return ''
  return RESTAURANT_TERM_KEYS[raw] || RESTAURANT_TERM_KEYS[raw.toLowerCase()] || ''
}

/**
 * 翻译餐厅分类，支持“咖啡 甜品”这类由多个词组成的分类
 * @param {string} value 后端返回的分类
 * @param {(key: string) => string} translate 翻译函数，通常传 t
 * @returns {string}
 */
export function translateRestaurantCategory(value, translate) {
  const raw = String(value || '').trim()
  if (!raw) return ''
  const wholeKey = lookupRestaurantTermKey(raw)
  if (wholeKey) return translate(wholeKey)
  const tokens = raw.split(/\s+/).filter(Boolean)
  if (tokens.length <= 1) return raw
  return tokens
    .map(token => {
      const key = lookupRestaurantTermKey(token)
      return key ? translate(key) : token
    })
    .join(' ')
}

/**
 * 翻译餐厅标签
 * @param {string} value 后端返回的单个标签
 * @param {(key: string) => string} translate 翻译函数，通常传 t
 * @returns {string}
 */
export function translateRestaurantTag(value, translate) {
  const raw = String(value || '').trim()
  if (!raw) return ''
  const key = lookupRestaurantTermKey(raw)
  return key ? translate(key) : raw
}