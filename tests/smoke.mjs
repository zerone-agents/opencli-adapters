import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'

function first(...args) {
  const result = spawnSync('opencli', ['watcha', ...args], { encoding: 'utf8', timeout: 65000 })
  let reply
  try { reply = JSON.parse(result.stdout) } catch { throw Error(args[0] + ' returned no JSON') }
  if (!reply.ok || result.status !== 0) throw Error(args[0] + ': ' + reply.error?.code)
  assert.ok(reply.data?.length > 0, args[0])
  const row = reply.data[0]
  assert.ok(row.url.startsWith('https://watcha.cn/'))
  console.log(args[0], 'returned', reply.data.length, 'rows')
  return row
}

for (const [feed, section] of [['hot', '热门产品'], ['latest', '最新产品']]) {
  assert.equal(first('products', '--feed', feed, '--limit', '2').section, section)
}
const { slug, name } = first('search', 'OpenWorldCraft', '--limit', '1')
assert.equal(name, 'OpenWorldCraft')
assert.equal(first('product', slug).name, name)
assert.ok(['GOOD', 'BAD'].includes(first('reviews', slug, '--limit', '2').rating))
assert.ok(Array.isArray(first('hot-posts', '--limit', '2').reactions))
if (process.env.WATCHA_CHECK_ACCOUNT === '1') {
  const status = first('checkin-status')
  assert.ok(typeof status.checkedIn === 'boolean' && Number.isInteger(status.streakDays))
}
