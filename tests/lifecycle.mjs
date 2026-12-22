// Exercise the public GitHub distribution without touching the user's plugin list.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const root = mkdtempSync(join(tmpdir(), 'watcha-test-'))
const env = { ...process.env, OPENCLI_CONFIG_DIR: join(root, 'config') }
function cli(...args) {
  const result = JSON.parse(execFileSync('opencli', args, { env, encoding: 'utf8', timeout: 120000 }))
  assert.equal(result.ok, true)
  return result.data
}

function check(expected) {
  const commands = cli('list', 'watcha').commands.filter(c => c.command.startsWith('watcha '))
  assert.equal(commands.length, expected)
  assert.equal(commands.filter(c => c.access === 'read').length, expected ? 6 : 0)
  assert.deepEqual(commands.filter(c => c.access === 'write').map(c => c.command),
    expected ? ['watcha checkin'] : [])
  assert.ok(cli('list', 'bilibili hot').commands.some(c => c.command === 'bilibili hot'))
  assert.equal(cli('sample', 'ping')[0].value, 'pong')
  console.log('Watcha commands:', expected, '· sample and built-in command checks passed')
}

try {
  const sample = join(root, 'sample')
  mkdirSync(sample)
  writeFileSync(join(sample, 'ping.js'), `
    import { cli } from '@jackwener/opencli/registry'
    cli({ site: 'sample', name: 'ping', description: 'Test', access: 'read',
      browser: false, func: async () => [{ value: 'pong' }] })
  `)
  cli('plugin', 'install', sample)
  check(0)
  cli('plugin', 'install', 'github:zerone-agents/opencli-adapters/watcha')
  check(7)
  assert.equal(cli('adapter', 'check', 'watcha').ok, true)
  cli('plugin', 'update', 'watcha')
  check(7)
  if (process.env.WATCHA_LIVE === '1') {
    execFileSync(process.execPath, ['tests/smoke.mjs'], { env, stdio: 'inherit' })
  }
  cli('plugin', 'uninstall', 'watcha')
  check(0)
} finally {
  rmSync(root, { recursive: true, force: true })
}
