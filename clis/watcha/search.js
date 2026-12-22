import { cli, Strategy } from '@jackwener/opencli/registry'
import { rowLimit, limit, keyword, products } from './_shared.js'

export default cli({
  site: 'watcha', name: 'search',
  browser: true, strategy: Strategy.UI, navigateBefore: false,
  columns: ['slug', 'name', 'section', 'creator', 'summary', 'score', 'url'],
  description: '按关键词模糊搜索观猹产品，返回首批结果和详情链接。',
  access: 'read', domain: 'watcha.cn',
  args: [{ name: 'query', type: 'string', required: true, positional: true, help: '产品关键词' }, limit],
  validateArgs(args) {
    rowLimit(args.limit)
    keyword(args.query)
  },
  func(page, args) {
    const path = '/search?q=' + encodeURIComponent(keyword(args.query)) + '&tab=products&search_mode=fuzzy'
    return products(page, path, rowLimit(args.limit))
  },
})
