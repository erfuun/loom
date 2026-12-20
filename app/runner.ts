import {
  readFileSync,
  writeFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  copyFileSync,
} from 'node:fs'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { run } from './github.ts'
import { ensure, gates } from './store.ts'
import { featureGate, verifyDocs } from './policy.ts'
import { browserTest } from './browser.ts'
const sample = fileURLToPath(new URL('./reference/', import.meta.url))
const read = (path: string) => readFileSync(join(sample, path), 'utf8')
const paths = [
  'server.ts',
  'tracker.ts',
  'bundle.ts',
  'client.tsx',
  'contracts.ts',
  'components.tsx',
  'tsconfig.json',
  'http.ts',
  'sample.ts',
  'public/tehran.svg',
  'views.ts',
  'test.ts',
  'public/client.ts',
  'public/locale.ts',
  'public/ui.ts',
  'public/tile.svg',
  'public/locale.css',
  'public/vazirmatn-arabic-wght-normal.woff2',
  'public/LICENSE',
  'public/style.css',
  'public/index.html',
  'package.json',
  'package-lock.json',
  'README.md',
  'RUNBOOK.md',
]
export const git = (cwd: string, ...args: string[]) =>
  run('git', ['-c', 'core.hooksPath=/dev/null', ...args], cwd)
const docker = (...args: string[]) => run('docker', args, undefined, 180000)
export async function seed(dir: string) {
  if (existsSync(join(dir, '.git'))) return
  mkdirSync(join(dir, 'public'), { recursive: true })
  await git(dir, 'init', '-b', 'main')
  for (const path of paths) copyFileSync(join(sample, path), join(dir, path))
  writeFileSync(
    join(dir, 'views.ts'),
    read('views.ts').replace('enabled = true', 'enabled = false'),
  )
  writeFileSync(
    join(dir, 'README.md'),
    '# Thread baseline\n\nRun npm start to manage team issues.\n',
  )
  writeFileSync(
    join(dir, 'test.ts'),
    read('test.ts').replace('only the owner can read saved views, ', ''),
  )
  await commit(dir, 'feat: create tracker baseline')
}
async function commit(dir: string, message: string) {
  await git(dir, 'add', '--', ...paths)
  await git(
    dir,
    '-c',
    'user.name=Loom Fixture',
    '-c',
    'user.email=fixture@localhost',
    '-c',
    'commit.gpgsign=false',
    'commit',
    '-m',
    message,
  )
}
export async function fixtureChange(dir: string, fix: boolean) {
  ensure(!(await git(dir, 'status', '--porcelain')), 'DIRTY_TREE', 409)
  const good = read('views.ts')
  const broken = good
    .replace(' WHERE owner=?', '')
    .replace('.all(user)', '.all()')
    .replace('user: string', '_user: string')
  writeFileSync(join(dir, 'views.ts'), fix ? good : broken)
  for (const path of ['test.ts', 'README.md']) writeFileSync(join(dir, path), read(path))
  await commit(
    dir,
    fix
      ? 'fix: scope saved views to their owner'
      : 'feat: add saved views and isolation regression test',
  )
}
const isolation = [
  '--cap-drop=ALL',
  '--security-opt=no-new-privileges',
  '--pids-limit=128',
  '--memory=512m',
  '--cpus=1',
  '--read-only',
  '--tmpfs',
  '/tmp',
  '--tmpfs',
  '/home/node/.npm:uid=1000,gid=1000',
]
export async function probe(port: string | number) {
  for (let i = 0; i < 30; i++) {
    try {
      const r = await fetch('http://127.0.0.1:' + port + '/health', {
        signal: AbortSignal.timeout(800),
      })
      if (r.ok && (await r.json()).ready) return
    } catch {}
    await new Promise((r) => setTimeout(r, 250))
  }
  ensure(false, 'HEALTH_FAILED', 503)
}
export async function checks(dir: string, base: string | undefined, output: string) {
  const head = await git(dir, 'rev-parse', 'HEAD')
  ensure(!(await git(dir, 'status', '--porcelain')), 'DIRTY_TREE', 409)
  const root = mkdtempSync(join(tmpdir(), 'loom-check-'))
  const results = []
  let image = '',
    log = '',
    violations: string[] | undefined
  const gate = async (name: string, fn: () => unknown) => {
    const started = Date.now()
    try {
      await fn()
      results.push({ name, ok: true, ms: Date.now() - started })
    } catch (error) {
      const e = error as Error & { status?: number; stdout?: string; stderr?: string }
      const reason = e.status ? e.message : name + ' failed'
      results.push({ name, ok: false, reason, ms: Date.now() - started })
      const codes =
        (String(e.stdout || '') + String(e.stderr || '')).match(
          /ERR_ASSERTION|ERR_TEST_FAILURE|lint\/[\w/-]+|AC-\d+|SyntaxError|TimeoutError/g,
        ) || []
      log += name + ' · ' + reason + ' ' + [...new Set(codes)].join(' ') + '\n'
    }
  }
  try {
    const entries = (await git(dir, 'ls-tree', '-r', '--name-only', head)).split('\n')
    ensure(
      paths.every((path) => entries.includes(path)),
      'LEGACY_CANDIDATE_MIGRATION_REQUIRED',
      409,
    )
    for (const path of paths) {
      mkdirSync(dirname(join(root, path)), { recursive: true })
      writeFileSync(
        join(root, path),
        execFileSync('git', ['show', head + ':' + path], { cwd: dir, maxBuffer: 2000000 }),
      )
    }
    const diff = base
      ? (await git(dir, 'diff', '--name-only', '--diff-filter=ACMR', base, head)).split('\n')
      : []
    const biome = fileURLToPath(import.meta.resolve('@biomejs/biome/bin/biome'))
    copyFileSync(new URL('../biome.json', import.meta.url), join(root, 'biome.json'))
    await gate('format', () => run(process.execPath, [biome, 'format', '.'], root))
    await gate('lint', () =>
      run(
        process.execPath,
        [biome, 'lint', '--error-on-warnings', '--diagnostic-level=warn', '.'],
        root,
      ),
    )
    await gate('docs', () => {
      verifyDocs(root)
      const errors = featureGate(diff)
      ensure(!errors.length, errors.join(', '))
    })
    for (const file of ['package.json', 'package-lock.json', 'tsconfig.json']) {
      const normalize = (value: string) => value.replaceAll('\r\n', '\n').trim()
      ensure(
        normalize(readFileSync(join(root, file), 'utf8')) === normalize(read(file)),
        'UNSUPPORTED_DEPENDENCIES',
      )
    }
    const npm =
      process.env.npm_execpath ?? join(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js')
    await run(
      process.execPath,
      [
        npm,
        'ci',
        '--ignore-scripts',
        '--os=linux',
        '--cpu=x64',
        '--libc=musl',
        '--no-fund',
        '--no-audit',
        '--prefer-offline',
      ],
      root,
      180000,
    )
    writeFileSync(join(root, 'Dockerfile'), read('Dockerfile'))
    image = (await docker('build', '--network=none', '-q', root)).split('\n').at(-1) ?? ''
    ensure(/^sha256:[a-f0-9]{64}$/.test(image), 'INVALID_IMAGE')
    for (const [name, args] of [
      ['syntax', ['run', 'check']],
      ['tests', ['test']],
      ['build', ['run', 'build']],
    ] as [string, string[]][]) {
      await gate(name, () =>
        docker('run', '--rm', '--network', 'none', ...isolation, image, 'npm', ...args),
      )
    }
    await gate('audit', () =>
      run(process.execPath, [npm, 'audit', '--ignore-scripts', '--audit-level=high'], root),
    )
    await gate('browser', async () => {
      const id = await docker(
        'run',
        '--rm',
        '-d',
        ...isolation,
        '--tmpfs',
        '/data:uid=1000,gid=1000',
        '-p',
        '127.0.0.1::4311',
        image,
      )
      try {
        const port = (await docker('port', id, '4311/tcp')).split(':').at(-1) ?? ''
        await probe(port)
        violations = await browserTest(
          'http://127.0.0.1:' + port,
          output,
          readFileSync(join(root, 'views.ts'), 'utf8').includes('enabled = true'),
        )
      } finally {
        await docker('rm', '-f', id)
      }
    })
    if (!violations)
      results.push({
        name: 'accessibility',
        ok: false,
        reason: 'Skipped because browser check failed',
      })
    else await gate('accessibility', () => ensure(violations?.length === 0, 'AXE_FAILED'))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
  ensure(results.length === gates.length)
  return { head, checks: results, image, log }
}
export async function activate(
  repo: number | string,
  image: string,
  port: number,
  previous?: unknown,
) {
  ensure(
    /^sha256:[a-f0-9]{64}$/.test(image) && Number.isInteger(port) && port >= 1024 && port <= 65535,
    'INVALID_TARGET',
  )
  ensure(
    (await docker('image', 'inspect', '--format', '{{.Id}}', image)) === image,
    'IMAGE_CHANGED',
  )
  if (previous) await docker('stop', String(previous))
  let id: string | undefined
  try {
    id = await docker(
      'run',
      '-d',
      ...isolation,
      '-p',
      '127.0.0.1:' + port + ':4311',
      '-v',
      'loom-tracker-' + repo + ':/data',
      image,
    )
    await probe(port)
    return id
  } catch (e) {
    if (id) await docker('rm', '-f', id)
    if (previous) {
      await docker('start', String(previous))
      await probe(port)
    }
    throw e
  }
}
