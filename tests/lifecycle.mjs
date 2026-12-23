// Use a local Git origin and a disposable HOME. Never change real user adapters.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readlinkSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const root = mkdtempSync(join(tmpdir(), 'watcha-test-'))
const origin = join(root, 'source')
const config = join(root, 'config')
const link = join(config, 'clis/watcha')
const repo = join(root, '.local/share/opencli-adapters')
const env = {
  ...process.env, HOME: root, OPENCLI_CONFIG_DIR: config,
  GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'url.' + origin + '.insteadOf',
  GIT_CONFIG_VALUE_0: 'https://github.com/zerone-agents/opencli-adapters.git',
  GIT_ALLOW_PROTOCOL: 'file',
}
const run = (cmd, args) => execFileSync(cmd, args, { env, encoding: 'utf8', timeout: 120000, stdio: 'pipe' })
const git = (...args) => run('git', ['-C', origin, ...args])
const install = (site = 'watcha') => run(process.execPath, ['scripts/install.mjs', site])
function commit() {
  git('add', '.')
  git('-c', 'user.name=Test', '-c', 'user.email=test@example.org', 'commit', '-qm', 'fixture')
}
function cli(...args) {
  const result = JSON.parse(run('opencli', args))
  assert.equal(result.ok, true)
  return result.data
}
function check(expected) {
  const commands = cli('list', '--site', 'watcha').commands
  assert.equal(commands.length, expected)
  assert.equal(commands.filter(c => c.access === 'read').length, expected ? 6 : 0)
  assert.deepEqual(commands.filter(c => c.access === 'write').map(c => c.command),
    expected === 7 ? ['watcha checkin'] : [])
  assert.ok(cli('list', 'bilibili hot').commands.some(c => c.command === 'bilibili hot'))
  assert.equal(cli('sample', 'ping')[0].value, 'pong')
  console.log('Watcha commands:', expected, '· sample and built-in command checks passed')
}

try {
  mkdirSync(origin)
  git('init', '-q', '-b', 'main')
  cpSync('clis/watcha', join(origin, 'clis/watcha'), {
    recursive: true, filter: path => !path.endsWith('node_modules') && !path.endsWith('/checkin.js'),
  })
  cpSync('package.json', join(origin, 'package.json'))
  commit()
  const sample = join(config, 'clis/sample')
  mkdirSync(sample, { recursive: true })
  writeFileSync(join(sample, 'ping.js'), `
    import { cli } from '@jackwener/opencli/registry'
    cli({ site: 'sample', name: 'ping', description: 'Test', access: 'read',
      browser: false, func: async () => [{ value: 'pong' }] })
  `)
  check(0)
  assert.throws(() => install('../watcha'), /Usage/)
  assert.throws(() => install('sample'), /Refusing to replace/)
  symlinkSync(join(root, 'missing'), link)
  assert.throws(() => install(), /Refusing to replace/)
  assert.equal(readlinkSync(link), join(root, 'missing'))
  unlinkSync(link)
  install()
  assert.equal(readlinkSync(link), join(repo, 'clis/watcha'))
  check(6)
  const incoming = join(origin, 'clis/watcha/checkin.js')
  writeFileSync(incoming, 'invalid javascript!')
  commit()
  assert.throws(() => install(), /check|invalid/i)
  check(6)
  cpSync('clis/watcha/checkin.js', incoming)
  commit()
  install()
  install()
  check(7)
  assert.equal(cli('adapter', 'check', 'watcha').ok, true)
  if (process.env.WATCHA_LIVE === '1') {
    execFileSync(process.execPath, ['tests/smoke.mjs'], { env, stdio: 'inherit' })
  }
  writeFileSync(join(repo, 'local.txt'), 'local change')
  assert.throws(() => install(), /clean main/)
  assert.equal(cli('adapter', 'reset', 'watcha').reset, true)
  assert.ok(existsSync(join(repo, 'clis/watcha/checkin.js')))
  check(0)
} finally {
  rmSync(root, { recursive: true, force: true })
}
