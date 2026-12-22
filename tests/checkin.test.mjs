import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import checkin from '../clis/watcha/checkin.js'

function fixture(options = {}) {
  const counters = { clicks: 0, writes: 0, navigations: 0 }
  let done = !!options.done
  const button = {
    get innerText() { return done ? '今日已签到' : '立即签到' },
    matches: () => !!options.disabled,
    closest: () => null,
    getClientRects: () => [1],
    click() {
      counters.clicks++
      if (!options.pending) done = true
      if (options.lost) throw Error('Lost response')
    },
  }
  const document = {
    body: { get innerText() { return '已连续签到 2 天\n' + button.innerText + (options.challenge ? '\n安全验证' : '') } },
    querySelectorAll: () => options.duplicate ? [button, button] : [button],
  }
  const context = { document, location: new URL('https://watcha.cn/quest'), getComputedStyle: () => ({visibility:'visible'}) }
  const page = {
    goto() { counters.navigations++ },
    evaluate(fn) {
      if (options.takeover && counters.clicks) throw Object.assign(Error('takeover'), {code:'EGO_CONTROL'})
      return runInNewContext('(' + fn.toString() + ')()', context)
    },
    evaluateOnce(js) {
      counters.writes++
      if (options.race) done = true
      if (options.redirect) context.location = new URL('https://example.org/quest')
      return runInNewContext(js, context)
    },
  }
  return { counters, page }
}

test('write command clicks once and skips the next run', async () => {
  assert.equal(checkin.access, 'write')
  const { page, counters } = fixture()
  const [first] = await checkin.func(page)
  assert.equal(first.checkedIn, true)
  assert.equal(first.skipped, false)
  assert.equal(counters.navigations, 1)
  const [next] = await checkin.func(page)
  assert.equal(next.skipped, true)
  assert.equal(counters.writes, 1)
  assert.equal(counters.clicks, 1)
})

for (const option of ['done', 'race']) {
  test('does not click when already complete: ' + option, async () => {
    const { page, counters } = fixture({[option]:true})
    assert.equal((await checkin.func(page))[0].skipped, true)
    assert.equal(counters.clicks, 0)
    if (option === 'done') assert.equal(counters.writes, 0)
  })
}

for (const option of ['duplicate', 'redirect', 'disabled', 'challenge']) {
  test('refuses unsafe button: ' + option, async () => {
    const { page, counters } = fixture({[option]:true})
    await assert.rejects(checkin.func(page), {code:option === 'challenge' ? 'AUTH_REQUIRED' : 'COMMAND_EXEC'})
    assert.equal(counters.clicks, 0)
  })
}

for (const option of ['takeover', 'lost', 'pending']) {
  test('does not replay after ' + option, async t => {
    const { page, counters } = fixture({[option]:true})
    if (option === 'pending') {
      let now = 0
      t.mock.method(Date, 'now', () => now += 6000)
    }
    await assert.rejects(checkin.func(page), {takeover:/takeover/, lost:/Lost response/, pending:/无法确认/}[option])
    assert.equal(counters.writes, 1)
    assert.equal(counters.clicks, 1)
  })
}
