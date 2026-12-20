import { mkdirSync, readFileSync, existsSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { Store, ensure, digest } from './store.ts'
import { GitHub } from './github.ts'
import { checks, activate, git, seed, fixtureChange } from './runner.ts'
const restricted = new Set(['publish', 'merge', 'deploy', 'rollback', 'delete'])
type Repository = {
  name: string
  login: string
  id: number
  owner: number
  actor: number
  checkout: string
  writes: boolean
}
import type { Change } from './changes.ts'
type Payload = Record<string, unknown>
export class Workspace {
  readonly root: string
  readonly store: Store
  readonly db: Store['db']
  readonly repo: Repository | null
  readonly gh?: GitHub
  readonly confirmations = new Map<string, { hash: string; expires: number }>()
  private remote() {
    if (!this.repo || !this.gh) throw Error('REPO_DISABLED')
    return { repo: this.repo, gh: this.gh }
  }
  constructor(root: string, config?: Repository) {
    this.root = resolve(root)
    mkdirSync(this.root, { recursive: true })
    const file = join(this.root, 'repo.json')
    this.repo = config || (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null)
    if (this.repo) this.gh = new GitHub(this.repo)
    this.store = new Store(join(this.root, 'loom.sqlite'))
    this.db = this.store.db
    this.db.exec(`CREATE TABLE IF NOT EXISTS releases(seq INTEGER PRIMARY KEY,repo INTEGER,id TEXT,head TEXT,image TEXT,container TEXT,port INTEGER,reason TEXT,actor TEXT,at INTEGER);
 UPDATE ops SET status='interrupted' WHERE status='working';`)
    if (!this.store.list().some((c) => c.repo === 0)) {
      for (const [number, title, label] of [
        [42, 'Save my Needs review filter', 'Feature'],
        [39, 'Restore focus after editing an issue', 'Accessibility'],
        [36, 'Keep comments after a restart', 'Reliability'],
        [34, 'Document recovery after a failed rollout', 'Docs'],
      ] as const)
        this.store.intake({
          url: undefined,
          repo: 0,
          number,
          title,
          labels: [label],
          assignees: ['Local operator'],
        })
    }
  }
  get(id: string) {
    const c = this.store.get(id)
    ensure(!c.repo || this.repo?.id === c.repo, 'REPO_DISABLED', 403)
    return c
  }
  list() {
    return this.store.list().filter((c) => !c.repo || this.repo?.id === c.repo)
  }
  releases(repo: number) {
    return this.db.prepare('SELECT * FROM releases WHERE repo=? ORDER BY seq DESC').all(repo)
  }
  path(c: Change) {
    ensure(c.digest, 'MISSING_SCOPE')
    return join(this.root, 'trees', c.id + '-' + c.digest.slice(0, 12))
  }
  async detail(id: string) {
    const c = this.get(id)
    const events = this.store.events(id)
    const out = { ...c, events }
    if (c.branch && c.digest && existsSync(join(this.path(c), '.git'))) {
      ensure(c.base, 'MISSING_BASE')
      out.path = this.path(c)
      out.diff = (
        await git(out.path, 'diff', '--no-ext-diff', '--no-textconv', c.base, '--')
      ).slice(0, 24000)
    }
    return out
  }
  preview(id: string, action: string, body: unknown) {
    const c = this.get(id)
    ensure(restricted.has(action))
    const key = randomUUID()
    const preview = {
      action,
      repo: c.repo ? this.remote().repo.name : 'Local fixture',
      branch: c.branch,
      head: c.head,
      issue: c.number,
      scope: c.scope,
      pr: c.pr,
      body,
    }
    this.confirmations.set(key, {
      hash: digest([id, c.version, action, body]),
      expires: Date.now() + 60000,
    })
    return { key, preview }
  }
  async submit(
    id: string,
    version: number,
    action: string,
    body: Payload,
    key: string,
    token = '',
  ) {
    const c = this.get(id)
    const hash = digest([id, version, action, body])
    ensure(/^[a-zA-Z0-9-]{8,100}$/.test(key || ''), 'KEY_REQUIRED', 400)
    const old = this.job(key)
    if (old) {
      ensure(old.hash === hash, 'KEY_CONFLICT', 409)
      return old
    }
    ensure(version === c.version, 'STALE_VERSION', 409)
    ensure(
      !this.db.prepare("SELECT 1 FROM ops WHERE id=? AND status='working'").get(id),
      'BUSY',
      409,
    )
    if (restricted.has(action)) {
      const item = this.confirmations.get(token)
      this.confirmations.delete(token)
      ensure(
        item && item.expires > Date.now() && item.hash === digest([id, version, action, body]),
        'CONFIRM_REQUIRED',
        403,
      )
    }
    this.db.prepare("INSERT INTO ops VALUES(?,?,?,'working',NULL,?)").run(key, hash, id, Date.now())
    const task = this.execute(c, action, body)
      .then((value) => this.finish(key, 'done', { version: value.version }))
      .catch((e) =>
        this.finish(key, 'error', {
          code: e.status ? e.message : 'OPERATION_FAILED',
          status: e.status || 500,
        }),
      )
    if (['scope', 'approve', 'cancel'].includes(action)) await task
    return this.job(key)
  }
  finish(key: string, status: string, result: unknown) {
    this.db
      .prepare('UPDATE ops SET status=?,result=? WHERE key=?')
      .run(status, JSON.stringify(result), key)
  }
  job(key: string) {
    const row = this.db.prepare('SELECT * FROM ops WHERE key=?').get(key)
    return (
      row && {
        ...row,
        hash: row.hash,
        status: row.status,
        result: row.result ? JSON.parse(String(row.result)) : null,
      }
    )
  }
  async execute(c: Change, action: string, body: Payload) {
    const local = c.repo === 0
    const actor = local ? 'Local operator' : this.remote().repo.login
    const owner = local
      ? actor
      : this.remote().repo.owner === this.remote().repo.actor
        ? actor
        : null
    if (!local) await this.remote().gh.authorize(['publish', 'merge'].includes(action))
    const from = (...states: string[]) =>
      ensure(states.includes(c.state), 'INVALID_TRANSITION', 409)
    let data: Payload = {}
    if (action === 'scope' || action === 'approve') data = body
    else if (action === 'start') {
      from('approved')
      const src = local ? join(this.root, 'baseline') : this.remote().repo.checkout
      if (local) await seed(src)
      else {
        ensure(
          src &&
            (await git(src, 'remote', 'get-url', 'origin')) ===
              'https://github.com/' + this.remote().repo.name + '.git',
          'WRONG_REMOTE',
          403,
        )
      }
      const base = await git(src, 'rev-parse', '--verify', 'HEAD')
      ensure(c.digest, 'MISSING_SCOPE')
      const dir = this.path(c),
        branch = 'loom/' + c.id + '-' + c.digest.slice(0, 12)
      if (existsSync(dir)) {
        ensure(
          (await git(dir, 'branch', '--show-current')) === branch &&
            (await git(dir, 'rev-parse', 'HEAD')) === base,
          'BRANCH_COLLISION',
          409,
        )
      } else await git(src, 'worktree', 'add', '-b', branch, dir, base)
      data = { base, branch }
    } else if (action === 'check') {
      from('implementing', 'repair', 'passing', 'pr', 'reviewed', 'merged')
      const dir = this.path(c)
      ensure((await git(dir, 'branch', '--show-current')) === c.branch, 'BRANCH_CHANGED', 409)
      if (local && c.number === 42 && ['implementing', 'repair'].includes(c.state)) {
        const head = await git(dir, 'rev-parse', 'HEAD')
        if (head === (c.head || c.base)) await fixtureChange(dir, c.state === 'repair')
      }
      if (c.state === 'merged') {
        ensure(!local && c.head, 'MISSING_HEAD')
        await git(dir, 'fetch', 'origin', c.head)
        await git(dir, 'merge', '--ff-only', c.head)
        ensure((await git(dir, 'rev-parse', 'HEAD')) === c.head, 'STALE_HEAD', 409)
      }
      data = await checks(dir, c.base, join(this.root, 'evidence', c.id, String(c.version)))
    } else if (['publish', 'sync', 'merge'].includes(action)) {
      ensure(!local, 'LOCAL_ONLY', 403)
      if (action === 'publish') {
        from('passing')
        data = await this.remote().gh.publish(c, this.path(c))
      }
      if (action === 'sync') {
        from('pr', 'reviewed', 'changes')
        data = await this.remote().gh.review(c)
      }
      if (action === 'merge') {
        from('reviewed')
        data = await this.remote().gh.merge(c)
      }
    } else if (['deploy', 'rollback'].includes(action)) {
      const [current, previous] = this.releases(c.repo)
      const rollback = action === 'rollback'
      from(rollback ? 'active' : 'verified')
      if (rollback)
        ensure(
          previous &&
            current.id === c.id &&
            typeof body.reason === 'string' &&
            body.reason.trim() &&
            previous.image !== current.image,
          'NO_COMPATIBLE_RELEASE',
          409,
        )
      const image = rollback ? String(previous.image) : c.image
      const port = Number(current?.port) || Number(process.env.DEPLOY_PORT || 14312)
      ensure(image && c.head, 'MISSING_RELEASE')
      const container = await activate(c.repo, image, port, current?.container)
      const reason = rollback ? String(body.reason) : 'deploy'
      data = { image, container, port, reason }
      this.db
        .prepare('INSERT INTO releases VALUES(NULL,?,?,?,?,?,?,?,?,?)')
        .run(
          c.repo,
          c.id,
          rollback ? previous.head : c.head,
          image,
          container,
          port,
          reason,
          actor,
          Date.now(),
        )
    } else ensure(['cancel', 'repair'].includes(action), 'UNKNOWN_ACTION', 404)
    return this.store.change(c.id, c.version, action, data, actor, owner)
  }
}
