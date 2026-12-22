import { cli, Strategy } from '@jackwener/opencli/registry'
import { rowLimit, limit, read } from './_shared.js'

export default cli({
  site: 'watcha', name: 'hot-posts',
  browser: true, strategy: Strategy.UI, navigateBefore: false,
  columns: ['author', 'published', 'title', 'body', 'liked', 'reactions', 'url'],
  description: '读取观猹猹馆首批热门帖与页面上的点赞、表情选中状态。来源为列表页。',
  access: 'read', domain: 'watcha.cn', args: [limit],
  validateArgs(args) {
    rowLimit(args.limit)
  },
  func(page, args) {
    return read(page, '/square/discuss', () => page.evaluate(() => {
      const active = document.querySelector('.tab-button.active')?.innerText.trim()
      if (active !== '热门帖子') return active ? null : []
      return Array.from(document.querySelectorAll('.post-layout'), c => ({
        author: c.querySelector('.display-name')?.innerText.trim() || null,
        published: c.querySelector('.publish-time')?.innerText.trim() || null,
        title: c.querySelector('.post-title')?.innerText.trim() || null,
        body: c.querySelector('.tiptap.readonly')?.innerText.trim().replace(/^展开\s+/, '').slice(0, 1600),
        liked: c.querySelector('.lucide-thumbs-up')?.closest('button')?.classList.contains('outline-button--selected'),
        reactions: Array.from(c.querySelectorAll('button.emoji-item'), b => {
          const flag = b.getAttribute('reacted')
          return { emoji: b.querySelector('.emoji-icon')?.innerText.trim(),
            reacted: flag === 'true' ? true : flag === 'false' ? false : null }
        }),
      }))
    }), rowLimit(args.limit))
  },
})
