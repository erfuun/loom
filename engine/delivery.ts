import { architecture } from './architecture.ts'
import { assertMatrix, plan, matrix } from './policy.ts'
import { writeFileSync, mkdirSync, readFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { validateCatalog } from './locale-policy.ts'
import { browse } from './browser.ts'
import { command } from './worker.ts'
import { digest, read } from './protocol.ts'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'

const biome = fileURLToPath(import.meta.resolve('@biomejs/biome/bin/biome'))
const version = JSON.parse(read('../package.json')).devDependencies['@biomejs/biome']
const lint = ['lint', '--error-on-warnings', '--diagnostic-level=warn', '.']
const config = read('../biome.json')
const shared = [
  'CONTRIBUTING.md',
  '.github/ISSUE_TEMPLATE/bug.md',
  '.github/ISSUE_TEMPLATE/change.md',
  '.github/pull_request_template.md',
]

// Normalize worker output before review so the reviewed bytes match the build.
export async function formatSources(files: Record<string, string>) {
  const cwd = mkdtempSync(join(tmpdir(), 'loom-format-'))
  try {
    materialize(cwd, { ...files, 'biome.json': config })
    await command(process.execPath, [biome, 'format', '--write', '--skip-parse-errors', '.'], {
      cwd,
    })
    for (const path of Object.keys(files)) files[path] = readFileSync(join(cwd, path), 'utf8')
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}

export async function quality(cwd: string) {
  const format = await command(process.execPath, [biome, 'format', '.'], { cwd })
  const lintResult = await command(process.execPath, [biome, ...lint], { cwd })
  return { version, format, lint: lintResult }
}
const dockerfile = `FROM node:24-alpine
WORKDIR /app
COPY --chown=node:node . .
RUN chmod -R u+rwX /app && if [ -f /app/node_modules/@typescript/typescript-linux-x64/lib/tsc ]; then chmod +x /app/node_modules/@typescript/typescript-linux-x64/lib/tsc; fi && mkdir /data && chown node:node /data && chown node:node /app
USER node
ENV DB_PATH=/data/app.sqlite HOST=0.0.0.0 PORT=3000
RUN npm run check && node loom-tests.ts && npm run build
EXPOSE 3000
HEALTHCHECK CMD node -e "fetch('http://127.0.0.1:3000/health').then(r=>process.exit(r.ok?0:1))"
CMD ["npm","start"]
`
const ci = (visibility: string) => `name: Verify application
on: [push, pull_request, workflow_dispatch]
permissions:
  contents: read
jobs:
  verify:
    runs-on: ubuntu-latest
    timeout-minutes: 60
    steps:
      - uses: actions/checkout@v6
        with:
          persist-credentials: false
      - uses: actions/setup-node@v6
        with:
          node-version: 24
      - run: grep -q '[^[:space:]]' README.md && grep -q '[^[:space:]]' ops/RUNBOOK.md
      - run: npx --yes @biomejs/biome@${version} format .
      - run: npx --yes @biomejs/biome@${version} ${lint.join(' ')}
      - run: npm ci --ignore-scripts --libc=musl
      - run: npm audit --omit=dev --audit-level=high
      - run: docker build --network=none -t candidate .
      - run: |
          id=$(docker run -d --network none candidate)
          trap 'docker rm -f "$id"' EXIT
          for i in {1..30}; do
            docker exec "$id" node -e "fetch('http://127.0.0.1:3000/health').then(r=>process.exit(r.ok?0:1))" && exit 0
            sleep 1
          done
          exit 1
      - run: npm install --prefix .github/loom --ignore-scripts --no-save playwright@1.66.1 @axe-core/playwright@4.14.1
      - run: .github/loom/node_modules/.bin/playwright install --with-deps chromium firefox webkit
      - run: |
          for engine in chromium firefox webkit; do
          tasks=$(node --input-type=module -e 'import {plan,variants} from "./.github/loom/policy.ts"; import tasks from "./tests/journey.json" with { type:"json" }; for(const t of plan(tasks))for(const v of variants(t))console.log(t.id+":"+v.suffix)')
          test -n "$tasks"
          for task in $tasks; do
          for language in fa en; do
            for width in 375 768 1440; do
              id=$(docker run -d --cap-drop=ALL -p 127.0.0.1::3000 candidate)
              trap 'docker rm -f "$id"' EXIT
              url=http://$(docker port "$id" 3000/tcp)
              curl --retry 12 --retry-connrefused --retry-delay 1 -fsS "$url/health"
              node .github/loom/browser.ts "$url" "$width" "$language" ${visibility} "$engine" "\${task%:*}" "\${task#*:}"
              docker rm -f "$id"
              trap - EXIT
            done
          done
          done
          done
      - if: github.event_name == 'workflow_dispatch'
        run: docker save candidate | gzip > image.tar.gz
      - if: github.event_name == 'workflow_dispatch'
        uses: actions/upload-artifact@v4
        with:
          name: candidate
          path: image.tar.gz
`
export type DeliveryScope = {
  lead: { criteria: { id: string }[]; journeys: unknown }
  research: { packages: { name: string; version: string }[] }
  product: { locale: { visibility: string } }
}
export function assemble(files: Record<string, string>, scope: DeliveryScope) {
  for (const path of ['README.md', 'ops/RUNBOOK.md'])
    if (!files[path]?.trim()) throw Error('Missing documentation ' + path)
  validateCatalog(JSON.parse(files['web/messages.json'] || '{}'))
  const visibility = scope.product.locale.visibility
  if (!['public', 'private', 'mixed'].includes(visibility))
    throw Error('Choose public, private or mixed visibility')
  architecture(files)
  const scenarios = plan(scope.lead.journeys)
  if (digest(scenarios) !== digest(plan(JSON.parse(files['tests/journey.json']))))
    throw Error('Journey changed after approval')
  const manifest = JSON.parse(files['package.json'])
  if (
    manifest.scripts.check !== 'node node_modules/typescript/bin/tsc --noEmit' ||
    manifest.scripts.build !== 'node node_modules/vite/bin/vite.js build web'
  )
    throw Error('Require strict tsc and Vite')
  const expected = Object.fromEntries(scope.research.packages.map((p) => [p.name, p.version]))
  for (const key of Object.keys(manifest))
    if (
      ![
        'name',
        'version',
        'type',
        'private',
        'description',
        'scripts',
        'engines',
        'dependencies',
        'devDependencies',
      ].includes(key)
    )
      throw Error('Unsupported package field ' + key)
  for (const group of [manifest.dependencies, manifest.devDependencies])
    for (const [name, version] of Object.entries(group || {}))
      if (expected[name] !== version) throw Error('Unreviewed package ' + name)
  for (const name of Object.keys(expected))
    if (!(manifest.dependencies?.[name] || manifest.devDependencies?.[name]))
      throw Error('Missing approved dependency ' + name)
  for (const task of ['check', 'test', 'build', 'start'])
    if (!manifest.scripts?.[task]) throw Error('Missing script ' + task)
  for (const lane of ['server', 'web', 'tests', 'ops'])
    if (!Object.keys(files).some((path) => path.startsWith(lane + '/')))
      throw Error('Missing ' + lane)
  if (!/^node --test tests\/[\w./-]+\.ts$/.test(manifest.scripts.test))
    throw Error('Specify a TypeScript Node test entry')
  const tests = Object.entries(files)
    .filter(([path]) => path.startsWith('tests/') && path.endsWith('.ts'))
    .map(([, code]) => code)
    .join('\n')
  for (const c of scope.lead.criteria)
    if (!new RegExp(c.id + '\\b').test(tests)) throw Error('No test for ' + c.id)
  return {
    ...files,
    ...Object.fromEntries(shared.map((path) => [path, read('../' + path)])),
    'biome.json': config,
    'loom-tests.ts': read('./blueprint/run.ts'),
    'tsconfig.json': read('./blueprint/tsconfig.json'),
    '.github/loom/policy.ts': read('./policy.ts'),
    Dockerfile: dockerfile,
    '.dockerignore': '.git\n.env*\n*.sqlite*\n.github\n',
    '.gitignore': 'node_modules/\n.env*\n*.sqlite*\n',
    '.github/workflows/verify.yml': ci(visibility),
    '.github/loom/browser.ts': read('./browser.ts'),
    '.github/loom/locale-policy.ts': read('./locale-policy.ts'),
    'loom-locale.ts': read('./locale-policy.ts'),
    'web/vazirmatn.woff2': readFileSync(
      new URL('../app/reference/public/vazirmatn-arabic-wght-normal.woff2', import.meta.url),
    ),
    'web/Vazirmatn-LICENSE': read('../app/reference/public/LICENSE'),
  }
}
export function materialize(dir: string, files: Record<string, string | Buffer>) {
  for (const [path, data] of Object.entries(files)) {
    const dest = join(dir, path)
    mkdirSync(dirname(dest), { recursive: true })
    writeFileSync(dest, data, { mode: 0o644 })
  }
}
export async function smoke(id: string) {
  let last: unknown
  for (let n = 0; n < 20; n++) {
    try {
      return await command('docker', [
        'exec',
        id,
        'node',
        '--input-type=module',
        '-e',
        `
        for(const path of ['/health','/']){
          const r=await fetch('http://127.0.0.1:3000'+path,{signal:AbortSignal.timeout(2000)})
          if(r.status!==200||path==='/'&&!(await r.text()).toLowerCase().includes('<html'))throw Error('Bad '+path)
          console.log(path,r.status)
        }`,
      ])
    } catch (e) {
      last = e
      await new Promise((r) => setTimeout(r, 500))
    }
  }
  throw last
}
export async function verify(root: string, files: Record<string, string>, scope: DeliveryScope) {
  const source = assemble(files, scope)
  const dir = join(root, 'builds', digest(source).slice(0, 16))
  const cwd = dir
  materialize(dir, source)
  const checks = await quality(dir)
  const lock = join(dir, 'package-lock.json')
  const npm = [
    '--ignore-scripts',
    '--no-fund',
    '--no-audit',
    '--libc=musl',
    '--os=linux',
    '--cpu=x64',
    '--registry=https://registry.npmjs.org/',
  ]
  if (!existsSync(lock))
    await command('npm', ['install', '--package-lock-only', ...npm], { cwd, timeout: 600000 })
  await command('npm', ['ci', ...npm], { cwd, timeout: 600000 })
  const audit = await command('npm', ['audit', '--omit=dev', '--audit-level=high'], { cwd })
  const tag = 'loom-' + digest(root).slice(0, 10) + ':' + digest(source).slice(0, 16)
  const log = await command(
    'docker',
    ['build', '--progress=plain', '--network=none', '-t', tag, '.'],
    { cwd, timeout: 600000, captureErrors: true },
  )
  const image = await command('docker', ['image', 'inspect', '--format', '{{.Id}}', tag])
  const journeys = plan(scope.lead.journeys)
  const browser = []
  let health: string | undefined
  for (const { engine, lang, width, test, suffix } of matrix(journeys)) {
    const id = await command('docker', [
      'run',
      '-d',
      '--cap-drop=ALL',
      '--security-opt=no-new-privileges',
      '-p',
      '127.0.0.1::3000',
      image,
    ])
    try {
      health = await smoke(id)
      const address = await command('docker', ['port', id, '3000/tcp'])
      browser.push(
        await browse(
          'http://' + address,
          root,
          test,
          width,
          lang,
          scope.product.locale.visibility,
          engine,
          suffix,
        ),
      )
    } finally {
      await command('docker', ['rm', '-f', id])
    }
  }
  assertMatrix(journeys, browser)
  return {
    dir,
    tag,
    image,
    checks,
    audit,
    health,
    browser,
    log: log.slice(-1800),
    lock: digest(readFileSync(lock, 'utf8')),
  }
}
