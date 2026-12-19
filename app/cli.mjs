import { randomUUID } from 'node:crypto'
import { createInterface } from 'node:readline/promises'
const base = 'http://127.0.0.1:' + Number(process.env.PORT || 4310)
const [action = 'list', id, input = '{}'] = process.argv.slice(2)
const login = await fetch(base + '/api/session')
const headers = {
  cookie: login.headers.get('set-cookie').split(';')[0],
  origin: base,
  'x-csrf-token': (await (await fetch(base + '/api/token')).json()).csrf,
  'idempotency-key': randomUUID(),
}
async function request(path, method = 'GET', body) {
  const r = await fetch(base + '/api/' + path, { method, headers, body: JSON.stringify(body) })
  const result = await r.json()
  if (!r.ok) throw Error(result.code)
  return result
}
if (action === 'list')
  console.table((await request('changes')).map(({ id, state, title }) => ({ id, state, title })))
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
      if (!process.stdin.isTTY) throw Error('Interactive confirmation required')
      const io = createInterface({ input: process.stdin, output: process.stdout })
      const answer = await io.question('Type ' + action + ' to confirm: ')
      io.close()
      if (answer !== action) throw Error('Cancelled')
      headers['x-confirmation'] = key
    }
    console.log(await request(path + '/' + action, action === 'scope' ? 'PUT' : 'POST', payload))
  }
}
