import { ArgumentError, AuthRequiredError, CommandExecutionError, EmptyResultError } from '@jackwener/opencli/errors'

export const limit = { name: 'limit', type: 'int', default: 10, help: '首批结果数量（1–30）' }
export const slug = { name: 'slug', type: 'string', positional: true, required: true, help: '从 watcha search 获取的产品 slug' }
const home = 'https://watcha.cn'
const valid = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,119}$/

export function rowLimit(value = 10) {
  if (!Number.isInteger(value) || value < 1 || value > 30) throw new ArgumentError('limit 必须为 1–30 的整数')
  return value
}

export function keyword(value) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 100) {
    throw new ArgumentError('请输入 1–100 字符的搜索词')
  }
  return value.trim()
}

export function feedTitle(feed = 'hot') {
  if (feed === 'hot') return '热门产品'
  if (feed === 'latest') return '最新产品'
  throw new ArgumentError('feed 只支持 hot 或 latest')
}

export function productPath(value) {
  if (typeof value !== 'string' || !valid.test(value)) throw new ArgumentError('无效的产品 slug')
  return '/products/' + value
}

export async function read(page, path, project, count = 1) {
  await page.goto(home + path)
  return readCurrent(page, path, project, count)
}

export async function readCurrent(page, path, project, count = 1) {
  const url = home + path
  const expected = new URL(url)
  const end = Date.now() + 5000
  do {
    const target = new URL(await page.evaluate(() => location.href))
    if (target.origin !== home) throw new CommandExecutionError('观猹页面跳转到了其他站点')
    if (/^\/(login|signin)(\/|$)/.test(target.pathname)) throw new AuthRequiredError('watcha.cn')
    if (target.pathname !== expected.pathname ||
        [...expected.searchParams].some(([key, value]) => target.searchParams.get(key) !== value)) {
      throw new CommandExecutionError('观猹页面地址与查询不符')
    }
    const rows = await project()
    if (rows === 'login') throw new AuthRequiredError('watcha.cn')
    if (!Array.isArray(rows)) throw new CommandExecutionError('无法识别观猹页面内容')
    if (rows.length) return rows.slice(0, count).map(row => ({ ...row, url }))
    if (Date.now() >= end) throw new EmptyResultError('watcha', '首批数据为空或页面未加载完成')
    await new Promise(resolve => setTimeout(resolve, 250))
  } while (true)
}

export async function products(page, path, count, section) {
  const rows = await read(page, path, async () => {
    const cards = await page.evaluate(extractCards)
    const seen = new Set()
    return cards.filter(row => {
      if (!valid.test(row.slug) || seen.has(row.slug) || (section && row.section !== section)) return false
      seen.add(row.slug)
      return true
    })
  }, count)
  return rows.map(row => ({ ...row, url: home + productPath(row.slug) }))
}

function extractCards() {
  const cards = document.querySelectorAll('.product-card-unified-wrapper a[href*="/products/"]')
  return Array.from(cards).filter(a =>
    a.origin === location.origin && /^\/products\/[^/]+$/.test(a.pathname) && a.innerText.trim()
  ).map(a => {
    const lines = a.innerText.trim().split(/\n+/)
    const score = lines.find(s => /^\d+\.\d+$/.test(s))
    return {
      slug: a.pathname.split('/')[2], name: lines[0],
      section: a.closest('.products-container')?.innerText.trim().split('\n')[0],
      creator: lines.find(s => s.startsWith('@'))?.slice(1),
      summary: lines.length > 2 && !lines.at(-1).endsWith('猹评') ? lines.at(-1) : undefined,
      score: score ? Number(score) : undefined,
    }
  })
}
