import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { ensure } from './store.ts'
const exec = promisify(execFile)
const gitHookVars = [
  'GIT_DIR',
  'GIT_WORK_TREE',
  'GIT_INDEX_FILE',
  'GIT_OBJECT_DIRECTORY',
  'GIT_ALTERNATE_OBJECT_DIRECTORIES',
  'GIT_COMMON_DIR',
  'GIT_PREFIX',
]
export function cleanGitEnv(base: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...base, GIT_TERMINAL_PROMPT: '0', GH_PROMPT_DISABLED: '1' }
  for (const key of gitHookVars) delete env[key]
  return env
}
export async function run(bin: string, args: string[], cwd?: string, timeout = 60000) {
  const env: NodeJS.ProcessEnv =
    bin === 'git'
      ? cleanGitEnv()
      : { ...process.env, GIT_TERMINAL_PROMPT: '0', GH_PROMPT_DISABLED: '1' }
  const { stdout } = await exec(bin, args, {
    cwd,
    timeout,
    maxBuffer: 4000000,
    windowsHide: true,
    env,
  })
  return stdout.trim()
}
export async function request(endpoint: string, args: string[] = []) {
  try {
    const s = await run('gh', [
      'api',
      '--hostname',
      'github.com',
      '-H',
      'X-GitHub-Api-Version: 2026-03-10',
      endpoint,
      ...args,
    ])
    return s ? JSON.parse(s) : null
  } catch (e) {
    const message = (e as { stderr?: string }).stderr || ''
    if (/rate limit|429/i.test(message)) ensure(false, 'RATE_LIMITED', 429)
    if (/HTTP 40[134]/.test(message)) ensure(false, 'ACCESS_REVOKED', 403)
    ensure(false, 'GITHUB_UNAVAILABLE', 503)
  }
}
import type { Change } from './changes.ts'
type Page<T> = { pageInfo: { hasNextPage: boolean }; nodes: T[] }
type Review = {
  author?: { login: string; __typename: string }
  state: string
  commit?: { oid: string }
}
type Pull = {
  headRefOid: string
  headRefName: string
  baseRefOid: string
  state: string
  isDraft?: boolean
  mergeStateStatus: string
  reviewDecision?: string
  author?: { login: string }
  reviewThreads: Page<{ isResolved: boolean }>
  latestOpinionatedReviews: Page<Review>
  commits: Page<{
    commit: { authors: Page<{ user?: { login: string } }>; statusCheckRollup?: { state: string } }
  }>
}
type Issue = {
  pull_request?: unknown
  title: string
  number: number
  html_url: string
  labels: { name: string }[]
  assignees: { login: string }[]
}
type Config = { name: string; actor: number; id: number; login: string; writes?: boolean }
export function verdict(
  c: Pick<Change, 'head' | 'base' | 'branch'> & { author?: unknown },
  pr: Pull,
  logins: string[],
) {
  const head = pr.headRefOid
  const reviews = pr.latestOpinionatedReviews.nodes
  const incomplete = [pr.latestOpinionatedReviews, pr.reviewThreads, pr.commits].some(
    (x) => x.pageInfo.hasNextPage,
  )
  const authors = new Set([
    c.author,
    pr.author?.login,
    ...pr.commits.nodes.flatMap((x) => x.commit.authors.nodes.map((a) => a.user?.login)),
  ])
  const approvals = reviews.filter(
    (r) =>
      r.author?.__typename === 'User' &&
      r.state === 'APPROVED' &&
      r.commit?.oid === head &&
      !authors.has(r.author.login) &&
      logins.includes(r.author.login),
  )
  const changes = reviews.some((r) => r.state === 'CHANGES_REQUESTED')
  const ready =
    !incomplete &&
    !changes &&
    !!approvals.length &&
    head === c.head &&
    pr.baseRefOid === c.base &&
    pr.headRefName === c.branch &&
    pr.state === 'OPEN' &&
    !pr.isDraft &&
    pr.mergeStateStatus === 'CLEAN' &&
    pr.reviewDecision !== 'REVIEW_REQUIRED' &&
    pr.reviewDecision !== 'CHANGES_REQUESTED' &&
    !pr.reviewThreads.nodes.some((r) => !r.isResolved) &&
    pr.commits.nodes.at(-1)?.commit.statusCheckRollup?.state === 'SUCCESS'
  return {
    ready,
    changes,
    reviews: reviews.map((r) => ({ actor: r.author?.login, state: r.state, sha: r.commit?.oid })),
  }
}
export class GitHub {
  readonly config: Config
  readonly api: typeof request
  readonly path: string
  constructor(config: Config, api = request) {
    this.config = config
    this.api = api
    this.path = 'repos/' + config.name
  }
  async authorize(write = false) {
    const c = this.config
    ensure(/^[\w-]+\/[\w.-]+$/.test(c.name) && !c.name.includes('..'), 'INVALID_REPO')
    const user = await this.api('user')
    ensure(user.login === c.login && user.id === c.actor, 'ACCOUNT_CHANGED', 403)
    const repo = await this.api(this.path)
    ensure(
      repo.private &&
        !repo.fork &&
        repo.full_name === c.name &&
        repo.id === c.id &&
        repo.permissions?.pull &&
        (!write || (repo.permissions.push && c.writes === true)),
      'DENIED',
      403,
    )
    return repo
  }
  async issues(page = 1) {
    ensure(Number.isInteger(page) && page > 0 && page < 10000)
    await this.authorize()
    const rows: Issue[] = await this.api(this.path + '/issues?state=all&per_page=50&page=' + page)
    return {
      rows: rows
        .filter((i) => !i.pull_request)
        .map((i) => ({
          repo: this.config.id,
          title: i.title,
          number: i.number,
          url: i.html_url,
          labels: i.labels.map((l) => l.name),
          assignees: i.assignees.map((a) => a.login),
        })),
      next: rows.length === 50 ? page + 1 : null,
    }
  }
  async review(c: Change) {
    ensure(c.pr, 'MISSING_PR')
    await this.authorize()
    const [owner, name] = this.config.name.split('/')
    const query = `query($owner:String!,$name:String!,$number:Int!){repository(owner:$owner,name:$name){pullRequest(number:$number){
 author{login} state isDraft headRefOid headRefName baseRefOid mergeStateStatus reviewDecision
 latestOpinionatedReviews(first:100){pageInfo{hasNextPage} nodes{author{login __typename} state commit{oid}}}
 reviewThreads(first:100){pageInfo{hasNextPage} nodes{isResolved}}
 commits(first:100){pageInfo{hasNextPage} nodes{commit{authors(first:100){nodes{user{login}}} statusCheckRollup{state}}}}
 }}}`
    const pr = (
      await this.api('graphql', [
        '-f',
        'query=' + query,
        '-f',
        'owner=' + owner,
        '-f',
        'name=' + name,
        '-F',
        'number=' + c.pr.number,
      ])
    ).data.repository.pullRequest
    const writers = []
    for (const r of pr.latestOpinionatedReviews.nodes) {
      if (r.state === 'APPROVED' && r.author?.__typename === 'User') {
        const permission = await this.api(
          this.path + '/collaborators/' + encodeURIComponent(r.author.login) + '/permission',
        )
        if (['write', 'admin', 'maintain'].includes(permission.permission))
          writers.push(r.author.login)
      }
    }
    return verdict(c, pr, writers)
  }
  async publish(c: Change, cwd: string) {
    ensure(c.scope && c.head && c.branch, 'MISSING_SCOPE')
    const repo = await this.authorize(true)
    const head = this.config.name.split('/')[0] + ':' + c.branch
    const route = this.path + '/pulls'
    const find = async () =>
      (await this.api(route + '?state=all&head=' + encodeURIComponent(head)))[0]
    const old = await find()
    ensure(!old || old.state === 'open', 'PR_CLOSED', 409)
    const remote = 'https://github.com/' + this.config.name + '.git'
    ensure(
      (await run('git', ['remote', 'get-url', '--push', 'origin'], cwd)) === remote,
      'WRONG_REMOTE',
      403,
    )
    ensure((await run('git', ['rev-parse', 'HEAD'], cwd)) === c.head, 'STALE_HEAD', 409)
    await run(
      'git',
      ['-c', 'core.hooksPath=/dev/null', 'push', remote, c.head + ':refs/heads/' + c.branch],
      cwd,
    )
    const body =
      'Closes #' +
      c.number +
      '\n\n' +
      c.scope.outcome +
      '\n\nAcceptance\n' +
      c.scope.criteria +
      '\n\nChecks for ' +
      c.head +
      '\n' +
      c.checks.map((g) => '- ' + g.name + ' passed').join('\n') +
      '\n\nDocs\n' +
      c.scope.docs +
      '\n\nRisk and rollback\n' +
      c.scope.rollback
    let pr = old
    if (!pr) {
      try {
        pr = await this.api(route, [
          '-X',
          'POST',
          '-f',
          'head=' + c.branch,
          '-f',
          'base=' + repo.default_branch,
          '-f',
          'title=feat: ' + c.title,
          '-f',
          'body=' + body,
        ])
      } catch {
        pr = await find()
        ensure(pr, 'RECONCILE_PR', 503)
      }
    }
    return { pr: { number: pr.number, url: pr.html_url } }
  }
  async merge(c: Change) {
    ensure(c.pr && c.head, 'MISSING_PR')
    await this.authorize(true)
    ensure((await this.review(c)).ready, 'STALE_REVIEW', 409)
    const r = await this.api(this.path + '/pulls/' + c.pr.number + '/merge', [
      '-X',
      'PUT',
      '-f',
      'sha=' + c.head,
    ])
    ensure(r.merged, 'MERGE_BLOCKED', 409)
    return { sha: r.sha }
  }
}
