import { contract } from './contracts.ts'
import { populate } from './sample.ts'
import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import { serve, requireThat as ok } from './http.ts'
import { enabled, listViews } from './views.ts'
import { searchKey, t } from './public/locale.ts'
const users = ['Ada', 'Sam', 'Jo']
const text = (v: unknown, n = 150) => {
  ok(typeof v === 'string' && v.trim() && v.length <= n, 422, 'INVALID_TEXT')
  return v.trim()
}
const valid = (v: unknown, choices: string[]) => {
  ok(typeof v === 'string' && choices.includes(v), 422, 'INVALID_OPTION')
  return v
}
export function tracker(path: string, sample = false) {
  if (sample && path !== ':memory:') throw Error('Sample requires isolated memory')
  let translations: ReturnType<typeof populate> | undefined
  const db = new DatabaseSync(path)
  db.function(
    'normalize_search',
    { deterministic: true },
    (title, status, label, assignee, priority, id) =>
      searchKey(
        [
          title,
          status,
          label,
          assignee,
          priority,
          id,
          t(String(status)),
          t(String(priority)),
          t(String(label)),
          Number(id) <= 4 ? t(String(title)) : (translations?.titles.get(id) ?? ''),
        ].join(' '),
      ),
  )
  db.exec(`PRAGMA foreign_keys=ON;PRAGMA busy_timeout=3000;
CREATE TABLE IF NOT EXISTS requests(actor TEXT,token TEXT,request TEXT,response TEXT,status INTEGER, PRIMARY KEY(actor,token));
CREATE TABLE IF NOT EXISTS members(name TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS issues(id INTEGER PRIMARY KEY,title TEXT,status TEXT,priority TEXT,assignee TEXT,label TEXT,version INTEGER);
CREATE TABLE IF NOT EXISTS history(id INTEGER PRIMARY KEY,issue INTEGER REFERENCES issues,actor TEXT,note TEXT,at INTEGER);
CREATE TABLE IF NOT EXISTS activity_type(id INTEGER PRIMARY KEY REFERENCES history,kind TEXT);
CREATE TABLE IF NOT EXISTS views(owner TEXT,name TEXT COLLATE NOCASE,filter TEXT,PRIMARY KEY(owner,name));
CREATE TABLE IF NOT EXISTS status_views(owner TEXT,name TEXT COLLATE NOCASE,PRIMARY KEY(owner,name),
FOREIGN KEY(owner,name) REFERENCES views(owner,name) ON DELETE CASCADE);`)
  if (!db.prepare('PRAGMA user_version').get()?.user_version) {
    db.exec(
      "BEGIN; INSERT INTO members VALUES ('Ada'),('Sam'),('Jo'); PRAGMA user_version=1; COMMIT",
    )
    for (const [title, status, priority, assignee, label] of [
      ['Add a saved Needs review view', 'Open', 'High', 'Sam', 'Feature'],
      ['Verify keyboard navigation', 'In review', 'Medium', 'Jo', 'Accessibility'],
      ['Keep filters after refresh', 'In progress', 'High', 'Ada', 'Bug'],
      ['Document the backup procedure', 'Done', 'Low', 'Sam', 'Docs'],
    ])
      db.prepare('INSERT INTO issues VALUES(NULL,?,?,?,?,?,1)').run(
        title,
        status,
        priority,
        assignee,
        label,
      )
  }
  if (sample) translations = populate(db)
  const localize = (row: Record<string, unknown>) => ({
    ...row,
    titleFa: translations?.titles.get(row.id),
  })
  const cookieName = sample ? 'thread_sample' : 'tracker'
  const sessions = new Map<string, string>()
  const members = () =>
    db
      .prepare('SELECT name FROM members')
      .all()
      .map((m) => String(m.name))
  const issue = (id: number | bigint) => db.prepare('SELECT * FROM issues WHERE id=?').get(id)
  const note = (id: number | bigint, user: string, msg: string, kind = 'comment') => {
    const row = db
      .prepare('INSERT INTO history VALUES(NULL,?,?,?,?)')
      .run(id, user, msg, Date.now())
    db.prepare('INSERT INTO activity_type VALUES(?,?)').run(row.lastInsertRowid, kind)
  }
  const server = serve(
    new URL('./public/', import.meta.url),
    ({ p, method, body: b, headers, res, query }) => {
      const [input, output] = contract(p.slice(5), method)
      const parsed = input.safeParse(b)
      ok(parsed.success, 422, 'INVALID_TEXT')
      b = parsed.data as Record<string, unknown>
      const sid =
        headers.cookie
          ?.split('; ')
          .find((c) => c.startsWith(cookieName + '='))
          ?.slice(cookieName.length + 1) ?? ''
      if (p === '/api/session' && method === 'POST') {
        const token = randomUUID()
        sessions.delete(sid)
        sessions.set(token, valid(b.name, members()))
        res.setHeader(
          'Set-Cookie',
          cookieName + '=' + token + '; HttpOnly; SameSite=Strict; Path=/',
        )
        return { name: b.name }
      }
      if (p === '/api/session' && method === 'DELETE') {
        sessions.delete(sid)
        return {}
      }
      const user = sessions.get(sid)
      ok(user && members().includes(user), 401, 'LOGIN_REQUIRED')
      const execute = () => {
        if (p === '/api/members' && method === 'POST') {
          ok(user === 'Ada', 403, 'DENIED')
          const member = valid(b.name, users.slice(1))
          if (b.add) db.prepare('INSERT OR IGNORE INTO members VALUES(?)').run(member)
          else {
            db.prepare('DELETE FROM members WHERE name=?').run(member)
            for (const [key, name] of sessions) if (name === b.name) sessions.delete(key)
          }
          return members()
        }
        if (p === '/api/views' && enabled) {
          if (method === 'GET') return listViews(db, user)
          const name = text(b.name, 60)
          if (method === 'POST') {
            ok(
              db
                .prepare('INSERT OR IGNORE INTO views VALUES(?,?,?)')
                .run(user, name, text(b.filter, 100)).changes,
              409,
              'DUPLICATE_NAME',
            )
            if (b.kind === 'status') {
              valid(b.filter, ['Open', 'In progress', 'In review', 'Done'])
              db.prepare('INSERT INTO status_views VALUES(?,?)').run(user, name)
            }
            return { name }
          }
          if (method === 'DELETE') {
            ok(
              db.prepare('DELETE FROM views WHERE owner=? AND name=?').run(user, name).changes,
              404,
              'NOT_FOUND',
            )
            return {}
          }
        }
        if (p === '/api/issues' && method === 'GET') {
          const term = searchKey(query.get('q') || '')
          const where = 'instr(normalize_search(title,status,label,assignee,priority,id),?)>0'
          const counts = Object.fromEntries(
            db
              .prepare(
                'SELECT status,count(*) AS n FROM issues WHERE ' + where + ' GROUP BY status',
              )
              .all(term)
              .map(({ status, n }) => [status, n]),
          )
          const filter = query.get('status') || ''
          const rows = db
            .prepare(
              'SELECT *, (SELECT count(*) FROM history WHERE issue=issues.id) AS activity FROM issues WHERE ' +
                where +
                " AND (?='' OR status=?) ORDER BY id DESC LIMIT 100 OFFSET ?",
            )
            .all(term, filter, filter, Math.max(0, Number(query.get('offset')) || 0))
            .map(localize)
          return { user, members: members(), rows, enabled, counts, sample }
        }
        const m = p.match(/^\/api\/issues\/(\d+)(\/comments)?$/)
        const row = m && issue(+m[1])
        if (m && row) {
          if (method === 'GET')
            return {
              ...localize(row),
              history: db
                .prepare(
                  'SELECT * FROM history LEFT JOIN activity_type USING(id) WHERE issue=? ORDER BY id',
                )
                .all(row.id)
                .map((h) => ({
                  ...h,
                  noteFa: translations?.comments.get(h.id),
                })),
            }
          if (method === 'POST' && m[2]) {
            note(Number(row.id), user, text(b.note, 1000))
            return {}
          }
          if (method === 'PATCH') {
            ok(user === 'Ada' || user === row.assignee, 403, 'DENIED')
            const status = valid(b.status ?? row.status, [
              'Open',
              'In progress',
              'In review',
              'Done',
            ])
            const assignee = valid(b.assignee ?? row.assignee, members())
            const label = text(b.label ?? row.label, 40)
            const priority = valid(b.priority ?? row.priority, ['High', 'Medium', 'Low'])
            ok(
              db
                .prepare(
                  'UPDATE issues SET title=?,status=?,assignee=?,label=?,priority=?,version=version+1 WHERE id=? AND version=?',
                )
                .run(
                  b.title === undefined ? row.title : text(b.title),
                  status,
                  assignee,
                  label,
                  priority,
                  row.id,
                  Number(b.version),
                ).changes,
              409,
              'STALE_VERSION',
            )
            note(Number(row.id), user, [status, assignee, label, priority].join(' · '), 'edit')
            return issue(Number(row.id))
          }
        }
        if (p === '/api/issues' && method === 'POST') {
          const id = db
            .prepare("INSERT INTO issues VALUES(NULL,?,'Open',?,?,?,1)")
            .run(
              text(b.title),
              valid(b.priority, ['High', 'Medium', 'Low']),
              valid(b.assignee, members()),
              text(b.label, 40),
            ).lastInsertRowid
          note(id, user, 'Created issue', 'create')
          res.statusCode = 201
          return issue(id)
        }
        ok(false, 404, 'NOT_FOUND')
      }
      if (method === 'GET') return output.parse(execute())
      const token = headers['idempotency-key']
      const request = JSON.stringify([p, method, b])
      db.exec('BEGIN IMMEDIATE')
      try {
        if (token) {
          ok(typeof token === 'string' && /^[\w-]{1,80}$/.test(token), 422, 'INVALID_TEXT')
          const prior = db
            .prepare('SELECT * FROM requests WHERE actor=? AND token=?')
            .get(user, token)
          if (prior) {
            ok(prior.request === request, 409, 'STALE_VERSION')
            res.statusCode = Number(prior.status)
            const result = output.parse(JSON.parse(String(prior.response)))
            db.exec('COMMIT')
            return result
          }
        }
        const result = output.parse(execute())
        if (token)
          db.prepare('INSERT INTO requests VALUES(?,?,?,?,?)').run(
            user,
            token,
            request,
            JSON.stringify(result),
            res.statusCode,
          )
        db.exec('COMMIT')
        return result
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
    },
  )
  server.on('close', () => db.close())
  return server
}
