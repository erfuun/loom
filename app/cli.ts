import { randomUUID } from 'node:crypto'
import { createInterface } from 'node:readline/promises'
import { t, problem } from './reference/public/locale.ts'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
const root = process.env.LOOM_HOME || fileURLToPath(new URL('../.loom/workspace/', import.meta.url))
const pref = join(root, 'language')
const args = process.argv.slice(2)
const index = args.indexOf('--lang')
let lang = existsSync(pref) ? readFileSync(pref, 'utf8') : 'fa'
if (index >= 0) {
  lang = args[index + 1]
  if (!['fa', 'en'].includes(lang)) throw Error('--lang fa | en')
  args.splice(index, 2)
  mkdirSync(root, { recursive: true })
  writeFileSync(pref, lang)
}
const base = 'http://127.0.0.1:' + Number(process.env.PORT || 14310)
const [action = 'list', id, input = '{}'] = args
const login = await fetch(base + '/api/session')
const headers: Record<string, string> = {
  cookie: login.headers.get('set-cookie')?.split(';')[0] ?? '',
  origin: base,
  'x-csrf-token': (await (await fetch(base + '/api/token')).json()).csrf,
  'idempotency-key': randomUUID(),
}
async function request(path: string, method = 'GET', body?: unknown) {
  const r = await fetch(base + '/api/' + path, { method, headers, body: JSON.stringify(body) })
  const result = await r.json()
  if (!r.ok) throw Error(problem(result.code, lang))
  return result
}
if (action === 'list')
  console.table(
    (await request('changes')).map(({ id, state, title, repo }: import('./changes.ts').Change) => ({
      id,
      [t('Status', lang)]: t(state, lang),
      [t('Title', lang)]: repo ? title : t(title, lang),
    })),
  )
else if (action === 'job') console.log(await request('jobs/' + id))
else {
  const path = 'changes/' + id
  const c = await request(path)
  if (action === 'show') console.log(c)
  else {
    const payload = JSON.parse(input)
    headers['if-match'] = String(c.version)
    if (['publish', 'merge', 'rollback', 'deploy'].includes(action)) {
      const { key, preview } = await request(path + '/preview', 'POST', { action, payload })
      console.log(preview)
      if (!process.stdin.isTTY) throw Error(t('Interactive confirmation required', lang))
      const io = createInterface({ input: process.stdin, output: process.stdout })
      const answer = await io.question(
        lang === 'fa'
          ? 'برای تأیید «' + action + '» را بنویسید '
          : 'Type ' + action + ' to confirm ',
      )
      io.close()
      if (answer !== action) throw Error(t('Cancelled', lang))
      headers['x-confirmation'] = key
    }
    console.log(await request(path + '/' + action, action === 'scope' ? 'PUT' : 'POST', payload))
  }
}
