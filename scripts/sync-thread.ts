import { existsSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'

export type ThreadStatus = 'Open' | 'In progress' | 'In review' | 'Done'
export type ThreadPriority = 'High' | 'Medium' | 'Low'

export interface SyncItem {
  title: string
  status: ThreadStatus
  priority: ThreadPriority
  label: string
  note?: string
}

interface LoomEvent {
  at?: string
  type?: string
  role?: string
  stage?: string
  attempt?: number
  reason?: string[]
}

interface LoomState {
  stage?: string
  provider?: string
  round?: number
  attempt?: number
  reviews?: Record<string, { verdict?: string; issues?: string[] }>
  scope?: {
    lead?: {
      criteria?: { id: string; scenario: string }[]
    }
  } | null
}

interface ThreadIssueRow {
  id: number
  title: string
  status: ThreadStatus
  priority: ThreadPriority
  assignee: string
  label: string
  version: number
}

interface ThreadBoardResponse {
  user: string
  members: string[]
  rows: ThreadIssueRow[]
}

function truncate(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length <= max ? clean : clean.slice(0, max - 1).trimEnd() + '…'
}

export function mapStageStatus(stage: string): { status: ThreadStatus; priority: ThreadPriority } {
  switch (stage) {
    case 'ready':
      return { status: 'Done', priority: 'Medium' }
    case 'review':
      return { status: 'In review', priority: 'High' }
    case 'approved':
    case 'building':
      return { status: 'In progress', priority: 'High' }
    case 'blocked':
      return { status: 'Open', priority: 'High' }
    default:
      return { status: 'Open', priority: 'Medium' }
  }
}

export function planSyncItems(
  projectId: string,
  state: LoomState,
  events: LoomEvent[] = [],
  linkedIssue = '',
): SyncItem[] {
  const stage = state.stage || 'discovery'
  const stageMeta = mapStageStatus(stage)
  const prefix = `[${projectId}]`
  const lastEvent = events.at(-1)
  const lastSummary = lastEvent
    ? [lastEvent.type, lastEvent.role || lastEvent.stage].filter(Boolean).join(' ')
    : ''
  const overviewNoteParts = [
    `Stage: ${stage}`,
    `Round: ${state.round ?? 0}`,
    `Attempt: ${state.attempt ?? 0}`,
  ]
  if (linkedIssue) overviewNoteParts.push(`GitHub link: ${linkedIssue}`)
  if (lastSummary) overviewNoteParts.push(`Latest: ${lastSummary}`)

  const items: SyncItem[] = [
    {
      title: truncate(`${prefix} Workflow (${state.provider || 'local'})`, 150),
      status: stageMeta.status,
      priority: stageMeta.priority,
      label: 'Loom',
      note: truncate(overviewNoteParts.join(' · '), 1000),
    },
  ]

  const criteria = state.scope?.lead?.criteria ?? []
  const criteriaStatus: ThreadStatus =
    stage === 'ready'
      ? 'Done'
      : stage === 'review'
        ? 'In review'
        : stage === 'approved' || stage === 'building'
          ? 'In progress'
          : 'Open'
  for (const c of criteria) {
    items.push({
      title: truncate(`${prefix} ${c.id}: ${c.scenario}`, 150),
      status: criteriaStatus,
      priority: 'Medium',
      label: 'Acceptance',
    })
  }

  const repairEvents = events.filter((e) => e.type === 'repair-needed')
  repairEvents.forEach((ev, index) => {
    const reasons = Array.isArray(ev.reason) ? ev.reason : []
    const isLatest = index === repairEvents.length - 1
    const passedBoth =
      state.reviews?.quality?.verdict === 'pass' && state.reviews?.audit?.verdict === 'pass'
    const repairStatus: ThreadStatus =
      stage === 'ready' || (passedBoth && (!isLatest || stage !== 'blocked'))
        ? 'Done'
        : stage === 'blocked' && isLatest
          ? 'Open'
          : isLatest && stage === 'building'
            ? 'In progress'
            : 'Done'
    items.push({
      title: truncate(`${prefix} Repair round ${index + 1} (${reasons.length} findings)`, 150),
      status: repairStatus,
      priority: 'High',
      label: 'Audit',
      note: reasons.length ? truncate(reasons.join('\n'), 1000) : undefined,
    })
  })

  return items
}

function readJson<T>(path: string, fallback: T): T {
  if (!existsSync(path)) return fallback
  return JSON.parse(readFileSync(path, 'utf8')) as T
}

function readEvents(path: string): LoomEvent[] {
  if (!existsSync(path)) return []
  return readFileSync(path, 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => JSON.parse(line) as LoomEvent)
}

export interface SyncResult {
  created: number
  updated: number
  unchanged: number
  commented: number
}

export async function syncProjectToThread(options: {
  projectDir: string
  projectId: string
  trackerUrl: string
  user?: string
  assignee?: string
}): Promise<SyncResult> {
  const origin = new URL(options.trackerUrl).origin
  const user = options.user || 'Ada'
  const statePath = join(options.projectDir, 'state.json')
  if (!existsSync(statePath)) throw Error(`Missing Loom project state: ${statePath}`)
  const state = readJson<LoomState>(statePath, {})
  const events = readEvents(join(options.projectDir, 'events.jsonl'))
  const dash = readJson<{ issue?: string }>(join(options.projectDir, 'dashboard.json'), {})
  const items = planSyncItems(options.projectId, state, events, dash.issue || '')

  const tokenRes = await fetch(`${origin}/api/token`)
  if (!tokenRes.ok) throw Error(`Failed to fetch CSRF token from ${origin}: ${tokenRes.status}`)
  const { csrf } = (await tokenRes.json()) as { csrf: string }

  const sessionRes = await fetch(`${origin}/api/session`, {
    method: 'POST',
    headers: {
      Origin: origin,
      'X-CSRF-Token': csrf,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ name: user }),
  })
  if (!sessionRes.ok) throw Error(`Failed to sign in to Thread as ${user}: ${sessionRes.status}`)
  const cookie = sessionRes.headers.get('set-cookie')?.split(';')[0] ?? ''

  const headers = {
    Cookie: cookie,
    Origin: origin,
    'X-CSRF-Token': csrf,
    'Content-Type': 'application/json',
  }

  const allRows: ThreadIssueRow[] = []
  let members: string[] = [user]
  for (let offset = 0; ; offset += 100) {
    const listRes = await fetch(`${origin}/api/issues?offset=${offset}`, {
      headers: { Cookie: cookie },
    })
    if (!listRes.ok) throw Error(`Failed to list Thread issues: ${listRes.status}`)
    const page = (await listRes.json()) as ThreadBoardResponse
    members = page.members
    allRows.push(...page.rows)
    if (page.rows.length < 100) break
  }

  const assignee =
    options.assignee && members.includes(options.assignee)
      ? options.assignee
      : members.includes(user)
        ? user
        : members[0] || user

  const byTitle = new Map<string, ThreadIssueRow>()
  for (const row of allRows) byTitle.set(row.title, row)

  const result: SyncResult = { created: 0, updated: 0, unchanged: 0, commented: 0 }
  for (const item of items) {
    const existing = byTitle.get(item.title)
    if (!existing) {
      const createRes = await fetch(`${origin}/api/issues`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          title: item.title,
          priority: item.priority,
          assignee,
          label: item.label,
        }),
      })
      if (!createRes.ok) throw Error(`Failed to create issue "${item.title}": ${createRes.status}`)
      const created = (await createRes.json()) as ThreadIssueRow
      result.created++
      let currentVersion = created.version
      if (item.status !== 'Open') {
        const patchRes = await fetch(`${origin}/api/issues/${created.id}`, {
          method: 'PATCH',
          headers,
          body: JSON.stringify({ status: item.status, version: currentVersion }),
        })
        if (!patchRes.ok) throw Error(`Failed to set status on "${item.title}": ${patchRes.status}`)
        currentVersion = ((await patchRes.json()) as ThreadIssueRow).version
      }
      if (item.note) {
        const noteRes = await fetch(`${origin}/api/issues/${created.id}/comments`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ note: item.note }),
        })
        if (noteRes.ok) result.commented++
      }
      void currentVersion
      continue
    }

    const needsUpdate =
      existing.status !== item.status ||
      existing.priority !== item.priority ||
      existing.label !== item.label
    if (needsUpdate) {
      const patchRes = await fetch(`${origin}/api/issues/${existing.id}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          status: item.status,
          priority: item.priority,
          label: item.label,
          version: existing.version,
        }),
      })
      if (!patchRes.ok) throw Error(`Failed to update issue "${item.title}": ${patchRes.status}`)
      result.updated++
      if (item.note) {
        const noteRes = await fetch(`${origin}/api/issues/${existing.id}/comments`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ note: item.note }),
        })
        if (noteRes.ok) result.commented++
      }
    } else {
      result.unchanged++
    }
  }

  return result
}

if (import.meta.main) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      url: { type: 'string', default: 'http://127.0.0.1:14311' },
      user: { type: 'string', default: 'Ada' },
      assignee: { type: 'string' },
      watch: { type: 'boolean', default: false },
      interval: { type: 'string', default: '3000' },
    },
  })
  const projectId = positionals[0]
  if (!projectId) {
    console.error(
      'Usage: npm run sync:thread -- <project-id> [--url http://127.0.0.1:14311] [--watch]',
    )
    process.exit(1)
  }
  const projectDir = resolve(process.env.LOOM_HOME || '.loom', projectId)
  const runOnce = async () => {
    const res = await syncProjectToThread({
      projectDir,
      projectId,
      trackerUrl: values.url,
      user: values.user,
      assignee: values.assignee,
    })
    console.log(
      `${new Date().toISOString()} sync ${projectId}: created=${res.created} updated=${res.updated} unchanged=${res.unchanged} commented=${res.commented}`,
    )
  }

  await runOnce()
  if (values.watch) {
    const intervalMs = Math.max(1000, Number(values.interval) || 3000)
    let lastStamp = ''
    const timer = setInterval(() => {
      const statePath = join(projectDir, 'state.json')
      const eventsPath = join(projectDir, 'events.jsonl')
      const stamp = [
        existsSync(statePath) ? `${statSync(statePath).mtimeMs}:${statSync(statePath).size}` : '0',
        existsSync(eventsPath)
          ? `${statSync(eventsPath).mtimeMs}:${statSync(eventsPath).size}`
          : '0',
      ].join('|')
      if (stamp === lastStamp) return
      lastStamp = stamp
      void runOnce().catch((err: unknown) => {
        console.error('Sync failed:', err instanceof Error ? err.message : String(err))
      })
    }, intervalMs)
    const stop = () => {
      clearInterval(timer)
      process.exit(0)
    }
    process.on('SIGINT', stop)
    process.on('SIGTERM', stop)
  }
}
