import { cli, Strategy } from '@jackwener/opencli/registry'
import { rowLimit, limit, slug, productPath, read } from './_shared.js'

export default cli({
  site: 'watcha', name: 'reviews',
  browser: true, strategy: Strategy.UI, navigateBefore: false,
  columns: ['author', 'published', 'rating', 'body', 'url'],
  description: '读取观猹产品首批公开猹评和正文摘录，排除独立置顶的本人评价。',
  access: 'read', domain: 'watcha.cn', args: [slug, limit],
  validateArgs(args) {
    rowLimit(args.limit)
    productPath(args.slug)
  },
  func(page, args) {
    return read(page, productPath(args.slug), () => page.evaluate(() =>
      Array.from(document.querySelectorAll('.review-item-wrapper .review-layout'), c => ({
        author: c.querySelector('.display-name')?.innerText.trim() || null,
        published: c.querySelector('.publish-time')?.innerText.trim() || null,
        rating: c.innerText.match(/^(GOOD|BAD)$/m)?.[1],
        body: c.querySelector('.tiptap.readonly')?.innerText.trim().replace(/^展开\s+/, '').slice(0, 1600),
      }))
    ), rowLimit(args.limit))
  },
})
