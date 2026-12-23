import { execFileSync } from 'node:child_process'
import { lstatSync, mkdirSync, mkdtempSync, readdirSync, readlinkSync, rmSync, symlinkSync, unlinkSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

const source = 'https://github.com/zerone-agents/opencli-adapters.git'
const repo = join(homedir(), '.local/share/opencli-adapters')
const config = resolve(process.env.OPENCLI_CONFIG_DIR?.trim() || join(homedir(), '.opencli'))
const site = process.argv[2]
const stat = path => lstatSync(path, { throwIfNoEntry: false })
const run = (cmd, args, env = process.env) =>
  execFileSync(cmd, args, { encoding: 'utf8', env, timeout: 120000, stdio: ['ignore', 'pipe', 'inherit'] }).trim()
const git = (...args) => run('git', ['-C', repo, ...args])

function check(dir, name) {
  const result = JSON.parse(run('opencli', ['adapter', 'check', name],
    { ...process.env, OPENCLI_CONFIG_DIR: dir }))
  // OpenCLI can skip a broken module and still validate the remaining commands.
  // Each public file in this repository defines one command. Helpers start with _.
  const files = readdirSync(join(dir, 'clis', name))
    .filter(file => file.endsWith('.js') && !file.startsWith('_'))
  const labels = new Set(result.data?.results?.map(r => r.label))
  if (!result.ok || !result.data?.ok || !files.length ||
      files.some(file => !labels.has(name + '/' + file.slice(0, -3)))) {
    throw Error('Adapter check failed for ' + name)
  }
}

function ensureClean() {
  if (!stat(repo)?.isDirectory() || !stat(join(repo, '.git'))?.isDirectory() ||
      git('config', '--get', 'remote.origin.url') !== source ||
      git('branch', '--show-current') !== 'main' || git('status', '--porcelain')) {
    throw Error('Expected a clean main checkout of ' + source + ' at ' + repo)
  }
}

function install() {
  if (process.argv.length !== 3 || !/^[a-zA-Z0-9_][a-zA-Z0-9_-]*$/.test(site)) {
    throw Error('Usage: node scripts/install.mjs <site>')
  }
  const link = join(config, 'clis', site)
  const target = join(repo, 'clis', site)
  const linked = () => stat(link)?.isSymbolicLink() && readlinkSync(link) === target
  if (stat(link) && !linked()) throw Error('Refusing to replace ' + link)
  const version = run('opencli', ['--version'])
  if (!/^2\.(?:[2-9]|\d{2,})\./.test(version)) throw Error('Expected OpenCLI 2.2+ (2.x)')
  if (!stat(repo)) {
    mkdirSync(dirname(repo), { recursive: true })
    run('git', ['clone', '--single-branch', '--branch', 'main', source, repo])
  }
  ensureClean()
  git('fetch', '--no-tags', 'origin', 'refs/heads/main')
  const revision = git('rev-parse', 'FETCH_HEAD')
  const current = git('rev-parse', 'HEAD')
  git('merge-base', '--is-ancestor', current, revision)

  // Check the incoming revision before changing any live link or checkout.
  const sites = new Set([site])
  const clis = join(config, 'clis')
  if (stat(clis)) {
    for (const name of readdirSync(clis)) {
      const path = join(clis, name)
      if (stat(path)?.isSymbolicLink() && readlinkSync(path) === join(repo, 'clis', name)) sites.add(name)
    }
  }
  const temp = mkdtempSync(join(tmpdir(), 'opencli-adapters-'))
  const candidate = join(temp, 'repo')
  try {
    git('worktree', 'add', '--quiet', '--detach', candidate, revision)
    try {
      mkdirSync(join(temp, 'clis'))
      for (const name of sites) {
        const dir = join(candidate, 'clis', name)
        if (!stat(dir)?.isDirectory()) throw Error('Unknown site: ' + name)
        symlinkSync(dir, join(temp, 'clis', name), 'dir')
        check(temp, name)
      }
    } finally {
      git('worktree', 'remove', candidate)
    }
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }

  ensureClean()
  if (git('rev-parse', 'HEAD') !== current || (stat(link) && !linked())) {
    throw Error('Checkout or link changed during verification')
  }
  if (current !== revision) git('merge', '--ff-only', revision)
  const create = !linked()
  if (create) {
    mkdirSync(dirname(link), { recursive: true })
    symlinkSync(target, link, 'dir')
  }
  try {
    check(config, site)
    if (!linked()) throw Error('Link changed during verification')
  } catch (error) {
    if (create && linked()) unlinkSync(link)
    throw error
  }
  console.log(site + ' ready at ' + revision + ' (' + link + ')')
}

install()
