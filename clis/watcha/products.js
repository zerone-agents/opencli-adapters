import { cli, Strategy } from '@jackwener/opencli/registry'
import { rowLimit, limit, feedTitle, products } from './_shared.js'

export default cli({
  site: 'watcha', name: 'products',
  browser: true, strategy: Strategy.UI, navigateBefore: false,
  columns: ['slug', 'name', 'section', 'creator', 'summary', 'score', 'url'],
  description: '观猹首页热门或最新产品，按展示顺序返回首屏列表和产品 slug。',
  access: 'read', domain: 'watcha.cn',
  args: [{ name: 'feed', type: 'string', choices: ['hot', 'latest'], default: 'hot' }, limit],
  validateArgs(args) {
    rowLimit(args.limit)
    feedTitle(args.feed)
  },
  func(page, args) {
    return products(page, '/', rowLimit(args.limit), feedTitle(args.feed))
  },
})
