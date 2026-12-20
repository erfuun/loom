import { spawn } from 'node:child_process'
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { prompt, schemas } from './protocol.ts'

export function command(
  bin: string,
  args: string[],
  {
    cwd,
    input = '',
    timeout = 180000,
    captureErrors = false,
    onLine = () => {},
  }: {
    cwd?: string
    input?: string
    timeout?: number
    captureErrors?: boolean
    onLine?: (line: string) => void
  } = {},
) {
  return new Promise<string>((resolve, reject) => {
    if (bin === 'npm' && process.env.npm_execpath) {
      args = [process.env.npm_execpath, ...args]
      bin = process.execPath
    }
    const proc = spawn(bin, args, { cwd, timeout, killSignal: 'SIGKILL', stdio: 'pipe' })
    let out = '',
      err = '',
      buffer = ''
    proc.stdout.setEncoding('utf8').on('data', (data) => {
      out = (out + data).slice(-4000000)
      const lines = (buffer + data).split('\n')
      buffer = lines.pop() ?? ''
      for (const line of lines) onLine(line)
    })
    proc.stderr.setEncoding('utf8').on('data', (data) => {
      err = (err + data).slice(-12000)
    })
    proc.on('error', reject)
    proc.on('close', (code, signal) =>
      code === 0
        ? resolve((out + (captureErrors ? err : '')).trim())
        : reject(Error(bin + ' ' + (signal || code) + ' ' + (out + ' ' + err).slice(-2400))),
    )
    proc.stdin.on('error', () => {})
    proc.stdin.end(input)
  })
}

export async function registry(packages: { name: string; version: string }[]) {
  if (packages.length > 35) throw Error('Scope this release to at most 35 direct dependencies')
  return Promise.all(
    packages.map(async ({ name, version }) => {
      const response = JSON.parse(
        await command('npm', [
          'view',
          name + '@' + version,
          'version',
          'engines',
          'peerDependencies',
          'deprecated',
          'dist-tags.latest',
          '--json',
          '--registry=https://registry.npmjs.org/',
        ]),
      )
      const info = Array.isArray(response) ? response[0] : response
      if (info.version !== version || info.deprecated)
        throw Error('Unavailable or deprecated ' + name + '@' + version)
      return { name, ...info }
    }),
  )
}
export const clients: Record<string, string> = {
  codex: 'codex',
  claude: 'claude',
  antigravity: 'agy',
  opencode: 'opencode',
}
export function adapter(provider: string, role: string, model = ''): [string, string[]] {
  if (!Object.hasOwn(clients, provider)) throw Error('Unknown provider ' + provider)
  const schema = JSON.stringify(schemas[role])
  const selection = model ? ['--model', model] : []
  const query = 'Complete the task in task.txt. Respond only with the requested JSON object.'
  const choices: Record<string, string[]> = {
    codex: [
      ...(role === 'research' ? ['--search'] : []),
      'exec',
      '--ephemeral',
      '--skip-git-repo-check',
      '--sandbox',
      'read-only',
      '--json',
      '--output-schema',
      'schema.json',
      '-o',
      'answer.json',
      ...selection,
      '-',
    ],
    claude: [
      '-p',
      '--no-session-persistence',
      '--output-format',
      'json',
      '--json-schema',
      schema,
      '--tools',
      role === 'research' ? 'WebSearch,WebFetch' : '',
      ...selection,
    ],
    antigravity: [
      '-p',
      query,
      '--sandbox',
      '--output-format',
      'json',
      '--json-schema',
      'schema.json',
      '--print-timeout',
      '14m',
      ...selection,
    ],
    opencode: ['run', ...selection, query, '--file', 'task.txt'],
  }
  return [clients[provider], choices[provider]]
}
export function decode(provider: string, raw: string, event: Reporter = () => {}) {
  if (provider === 'opencode')
    return JSON.parse(
      raw
        .trim()
        .replace(/^\x60{3}(?:json)?\s*/i, '')
        .replace(/\x60{3}$/, ''),
    )
  const data = JSON.parse(raw)
  if (provider === 'codex') return data
  if (data.is_error || (provider === 'antigravity' && data.status !== 'SUCCESS'))
    throw Error(data.error || data.result || 'Provider failed')
  if (data.usage) event('usage', { usage: data.usage })
  return data.structured_output ?? JSON.parse(data.response ?? data.result)
}
type Reporter = (event: string, data: Record<string, unknown>) => void
export async function worker(
  role: string,
  input: unknown,
  event: Reporter,
  { provider, model }: { provider: string; model: string },
) {
  const dir = mkdtempSync(join(tmpdir(), 'loom-'))
  try {
    const [bin, args] = adapter(provider, role, model)
    const task = prompt(role, input) + '\nRequired JSON schema: ' + JSON.stringify(schemas[role])
    writeFileSync(join(dir, 'schema.json'), JSON.stringify(schemas[role]))
    writeFileSync(join(dir, 'task.txt'), task)
    const output = await command(bin, args, {
      cwd: dir,
      input: ['codex', 'claude'].includes(provider) ? task : '',
      timeout: 900000,
      onLine: (line) => {
        if (provider !== 'codex') return
        let e: { type: string; usage?: unknown; item?: { type: string } }
        try {
          e = JSON.parse(line)
        } catch {
          return
        }
        if (e.type === 'turn.completed') event('usage', { usage: e.usage })
        if (e.type === 'item.completed') event('activity', { kind: e.item?.type })
      },
    })
    return decode(
      provider,
      provider === 'codex' ? readFileSync(join(dir, 'answer.json'), 'utf8') : output,
      event,
    )
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
