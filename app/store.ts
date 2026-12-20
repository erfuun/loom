import { change, gate } from './changes.ts'
import { DatabaseSync } from 'node:sqlite'
import { createHash } from 'node:crypto'
export const digest = (x: unknown) => createHash('sha256').update(JSON.stringify(x)).digest('hex')
export function ensure(ok: unknown, code = 'INVALID', status = 422): asserts ok {
  if (!ok) throw Object.assign(Error(code), { status })
}
export const gates = [
  'format',
  'lint',
  'syntax',
  'tests',
  'build',
  'audit',
  'docs',
  'browser',
  'accessibility',
]
export const fields = ['outcome', 'exclusions', 'criteria', 'docs', 'rollback']
export class Store {
  readonly db: DatabaseSync
  constructor(path: string) {
    this.db = new DatabaseSync(path)
    this.db.exec(`PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000;
 CREATE TABLE IF NOT EXISTS changes(id TEXT PRIMARY KEY,repo INTEGER,number INTEGER,version INTEGER,data TEXT, UNIQUE(repo,number));
 CREATE TABLE IF NOT EXISTS events(seq INTEGER PRIMARY KEY, id TEXT REFERENCES changes ON DELETE CASCADE,actor TEXT,action TEXT,at INTEGER,detail TEXT);
 CREATE TABLE IF NOT EXISTS logs(seq INTEGER REFERENCES events ON DELETE CASCADE,at INTEGER,body TEXT);
 CREATE TABLE IF NOT EXISTS ops(key TEXT PRIMARY KEY,hash TEXT,id TEXT REFERENCES changes ON DELETE CASCADE,status TEXT,result TEXT,at INTEGER);
 CREATE UNIQUE INDEX IF NOT EXISTS lease ON ops(id) WHERE status='working';
 PRAGMA user_version=1;`)
    this.purge()
  }
  close() {
    this.db.close()
  }
  purge() {
    this.db.prepare('DELETE FROM logs WHERE at<=?').run(Date.now() - 30 * 86400000)
  }
  transaction<T>(fn: () => T) {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const r = fn()
      this.db.exec('COMMIT')
      return r
    } catch (e) {
      this.db.exec('ROLLBACK')
      throw e
    }
  }
  intake(
    {
      repo,
      number,
      title,
      labels = [],
      assignees = [],
      url,
    }: {
      repo: number
      number: number
      title: string
      labels?: string[]
      assignees?: string[]
      url?: string
    },
    actor = 'local',
  ) {
    ensure(
      Number.isSafeInteger(repo) && Number.isSafeInteger(number) && number > 0 && title?.trim(),
    )
    const id = repo + '-' + number
    const c = {
      id,
      repo,
      number,
      title,
      labels,
      assignees,
      url,
      state: 'intake',
      version: 1,
      repairs: 0,
      checks: [],
    }
    if (
      this.db
        .prepare('INSERT OR IGNORE INTO changes VALUES(?,?,?,?,?)')
        .run(id, repo, number, 1, JSON.stringify(c)).changes
    )
      this.record(id, actor, 'import', {})
    return this.get(id)
  }
  list() {
    return this.db
      .prepare('SELECT data FROM changes ORDER BY rowid DESC')
      .all()
      .map((r) => change.parse(JSON.parse(String(r.data))))
  }
  get(id: string) {
    const row = this.db.prepare('SELECT data FROM changes WHERE id=?').get(id)
    ensure(row, 'NOT_FOUND', 404)
    return change.parse(JSON.parse(String(row.data)))
  }
  events(id: string) {
    return this.db
      .prepare(
        'SELECT seq,actor,action,events.at,detail,body FROM events LEFT JOIN logs USING(seq) WHERE id=? ORDER BY seq DESC',
      )
      .all(id)
      .map((e) => ({ ...e, body: e.body, detail: JSON.parse(String(e.detail)) }))
  }
  record(id: string, actor: string, action: string, detail: unknown, log?: unknown) {
    const now = Date.now()
    const seq = this.db
      .prepare('INSERT INTO events(id,actor,action,at,detail) VALUES(?,?,?,?,?)')
      .run(id, actor, action, now, JSON.stringify(detail)).lastInsertRowid
    if (typeof log === 'string' && log)
      this.db.prepare('INSERT INTO logs VALUES(?,?,?)').run(seq, now, log)
  }
  change(
    id: string,
    version: number,
    action: string,
    p: Record<string, unknown>,
    actor: string,
    owner: string | null = 'owner',
  ) {
    return this.transaction(() => {
      const c = this.get(id)
      ensure(version === c.version, 'STALE_VERSION', 409)
      const from = (...states: string[]) =>
        ensure(states.includes(c.state), 'INVALID_TRANSITION', 409)
      let detail = {}
      switch (action) {
        case 'scope': {
          ensure(!['merged', 'verified', 'active'].includes(c.state), 'CLOSED', 409)
          const missing = fields.filter(
            (f) => typeof p[f] !== 'string' || !String(p[f]).trim() || String(p[f]).length > 4000,
          )
          ensure(!missing.length, 'REQUIRED ' + missing.join(', '))
          c.scope = Object.fromEntries(fields.map((f) => [f, String(p[f]).trim()]))
          c.digest = digest([id, c.version, c.scope])
          Object.assign(c, { state: 'scoped', approved: null, checks: [], reviews: [], repairs: 0 })
          detail = { scope: c.scope, digest: c.digest }
          break
        }
        case 'approve':
          from('scoped')
          ensure(actor === owner, 'DENIED', 403)
          ensure(typeof p.digest === 'string' && p.digest === c.digest, 'STALE_SCOPE', 409)
          c.approved = { actor, digest: p.digest }
          detail = c.approved
          c.state = 'approved'
          break
        case 'start':
          from('approved')
          ensure(c.approved?.digest === c.digest, 'STALE_SCOPE', 409)
          Object.assign(c, {
            state: 'implementing',
            branch: p.branch,
            base: p.base,
            author: actor,
            head: null,
          })
          detail = { base: c.base, branch: c.branch }
          break
        case 'check':
          from('implementing', 'repair', 'passing', 'pr', 'reviewed', 'merged')
          ensure(typeof p.head === 'string' && p.head, 'MISSING_HEAD')
          c.head = p.head
          c.checks = gate.array().parse(p.checks)
          c.reviews = []
          c.state = gates.every((g) => c.checks.some((x) => x.name === g && x.ok === true))
            ? c.state === 'merged'
              ? 'verified'
              : 'passing'
            : c.state === 'merged'
              ? 'merged'
              : c.repairs >= 2
                ? 'blocked'
                : 'failed'
          if (c.state === 'verified') c.image = change.shape.image.parse(p.image)
          detail = { head: p.head, checks: c.checks, image: c.image }
          break
        case 'repair':
          from('failed', 'changes')
          ensure(c.repairs < 2, 'REPAIR_LIMIT', 409)
          c.repairs++
          c.state = 'repair'
          break
        case 'publish':
          from('passing')
          c.pr = change.shape.pr.parse(p.pr)
          c.state = 'pr'
          detail = { pr: c.pr, head: c.head }
          break
        case 'sync':
          from('pr', 'reviewed', 'changes')
          c.reviews = change.shape.reviews.parse(p.reviews)
          c.state = p.ready ? 'reviewed' : p.changes ? 'changes' : 'pr'
          detail = p
          break
        case 'merge':
          from('reviewed')
          c.state = 'merged'
          c.head = change.shape.head.parse(p.sha)
          detail = p
          break
        case 'deploy':
          from('verified')
          c.state = 'active'
          detail = p
          break
        case 'rollback':
          from('active')
          c.state = 'rolled back'
          detail = p
          break
        case 'cancel':
          ensure(!['merged', 'verified', 'active', 'rolled back'].includes(c.state))
          c.state = 'cancelled'
          c.approved = null
          break
        default:
          ensure(false, 'UNKNOWN_ACTION', 404)
      }
      c.version++
      this.db
        .prepare('UPDATE changes SET data=?,version=? WHERE id=?')
        .run(JSON.stringify(c), c.version, id)
      this.record(id, actor, action, detail, p.log)
      return c
    })
  }
}
