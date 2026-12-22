import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import products from '../clis/watcha/products.js'
import search from '../clis/watcha/search.js'
import product from '../clis/watcha/product.js'
import reviews from '../clis/watcha/reviews.js'
import posts from '../clis/watcha/hot-posts.js'
import status from '../clis/watcha/checkin-status.js'

function page(document, redirect) {
  return {
    goto(url) { this.url = new URL(redirect ?? url) },
    evaluate(fn) {
      return runInNewContext('(' + fn.toString() + ')()', { document, location: this.url })
    },
  }
}

test('all six commands are read-only and defer navigation', () => {
  for (const cmd of [products, search, product, reviews, posts, status]) {
    assert.equal(cmd.access, 'read')
    assert.equal(cmd.browser, true)
    assert.equal(cmd.navigateBefore, false)
  }
})

test('invalid options fail before browser dispatch', () => {
  for (const [cmd, args] of [[product, {slug:'../quest'}], [products, {feed:'bad'}],
    [search, {query:' '}], [search, {query:'a'.repeat(101)}], [reviews, {slug:'a', limit:0}],
    [posts, {limit:31}], [posts, {limit:1.5}]]) {
    assert.throws(() => cmd.validateArgs(args), { code: 'ARGUMENT' })
  }
})

test('product cards preserve order, deduplicate and filter by section and origin', async () => {
  const card = { origin:'https://watcha.cn', pathname:'/products/demo', innerText:'Demo\n4.5\n@Ada\nIntro',
    closest: () => ({innerText:'最新产品'}) }
  const doc = {querySelectorAll: () => [{...card, origin:'https://other.example'}, card, card,
    {...card, pathname:'/products/hot', closest: () => ({innerText:'热门产品'})}]}
  const rows = await products.func(page(doc), {feed:'latest'})
  assert.equal(rows.length, 1)
  assert.equal(rows[0].creator, 'Ada')
  assert.equal(rows[0].score, 4.5)
  assert.equal(rows[0].url, 'https://watcha.cn/products/demo')
  const browser = page(doc)
  await search.func(browser, {query:'中文 & #', limit:1})
  assert.equal(browser.url.searchParams.get('q'), '中文 & #')
})

test('detail removes query strings from the public website', async () => {
  const doc = {querySelector: () => ({innerText:'Demo'}),
    querySelectorAll: () => [Object.assign(new URL('https://demo.example/app?ref=x#top'), {innerText:'访问'})]}
  const [row] = await product.func(page(doc), {slug:'demo'})
  assert.equal(row.website, 'https://demo.example/app')
})

test('reviews only read the public list, excluding the pinned personal block', async () => {
  const review = {innerText:'GOOD', querySelector: () => ({innerText:'公开猹评'})}
  const doc = {querySelectorAll: selector => selector === '.review-item-wrapper .review-layout'
    ? [review] : [{...review, innerText:'BAD'}, review]}
  const rows = await reviews.func(page(doc), {slug:'demo'})
  assert.equal(rows.length, 1)
  assert.equal(rows[0].rating, 'GOOD')
  assert.equal(rows[0].body, '公开猹评')
})

test('missing reaction state stays unknown', async () => {
  const post = {querySelector: () => null, querySelectorAll: () => [
    {getAttribute: () => null, querySelector: () => ({innerText:'👍'})}]}
  const [row] = await posts.func(page({querySelector: () => ({innerText:'热门帖子'}), querySelectorAll: () => [post]}), {})
  assert.equal(row.reactions[0].reacted, null)
  assert.equal(row.liked, undefined)
})

test('check-in reads either state without pressing a button', async () => {
  for (const label of ['立即签到','今日已签到']) {
    const [row] = await status.func(page({body:{innerText:'已连续签到 3 天\n'+label+'\n1,234 瓜子'}}))
    assert.equal(row.checkedIn, label === '今日已签到')
    assert.equal(row.streakDays, 3)
    assert.equal(row.balance, 1234)
  }
})

test('login, unexpected redirects and malformed status are distinct from zero', async () => {
  await assert.rejects(status.func(page({}, 'https://watcha.cn/login')), {code:'AUTH_REQUIRED'})
  await assert.rejects(status.func(page({body:{innerText:'请先登录'}})), {code:'AUTH_REQUIRED'})
  await assert.rejects(status.func(page({}, 'https://other.example/quest')), {code:'COMMAND_EXEC'})
  await assert.rejects(status.func(page({body:{innerText:'未知'}})), {code:'COMMAND_EXEC'})
})

test('empty list after the render deadline gives EMPTY_RESULT', async t => {
  t.mock.method(Date, 'now', () => 0).mock.mockImplementationOnce(() => -6000)
  await assert.rejects(search.func(page({querySelectorAll: () => []}), {query:'empty'}), {code:'EMPTY_RESULT'})
})

test('takeover stops further reads immediately', async () => {
  let calls = 0
  const browser = page({})
  browser.evaluate = () => { calls++; throw Object.assign(Error('takeover'), {code:'EGO_CONTROL'}) }
  await assert.rejects(status.func(browser), {code:'EGO_CONTROL'})
  assert.equal(calls, 1)
})
