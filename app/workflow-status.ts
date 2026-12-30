export type RoleState = 'done' | 'running' | 'failed' | 'interrupted' | 'pending'

export type RouteInfo = {
  role: string
  provider: string
  model: string
}

export type WorkflowEvent = {
  at: string
  type: string
  role?: string
  stage?: string
  provider?: string
}

export type RoleProgress = RouteInfo & {
  state: RoleState
  lastAt?: string
}

const ROLE_ORDER = [
  'product',
  'experience',
  'research',
  'lead',
  'web',
  'server',
  'tests',
  'ops',
  'integrate',
  'quality',
  'audit',
  'visual',
  'repair',
]

export function workflowProgress(
  routes: RouteInfo[],
  events: WorkflowEvent[],
  projectRunning: boolean,
): RoleProgress[] {
  const latest = new Map<string, { type: string; at: string; provider?: string }>()
  for (const event of events) {
    if (event.type === 'stage' && event.stage === 'discovery') latest.clear()
    if (!event.role) continue
    if (event.type === 'start' || event.type === 'finish' || event.type === 'failed') {
      const prev = latest.get(event.role)
      latest.set(event.role, {
        type: event.type,
        at: event.at,
        provider: event.provider || prev?.provider,
      })
    }
  }

  const rank = (role: string) => {
    const idx = ROLE_ORDER.indexOf(role)
    return idx === -1 ? ROLE_ORDER.length : idx
  }

  return [...routes]
    .sort((a, b) => rank(a.role) - rank(b.role))
    .map((route) => {
      const ev = latest.get(route.role)
      let state: RoleState = 'pending'
      if (ev?.type === 'finish') state = 'done'
      else if (ev?.type === 'failed') state = 'failed'
      else if (ev?.type === 'start') state = projectRunning ? 'running' : 'interrupted'
      return {
        ...route,
        provider: ev?.provider || route.provider,
        state,
        lastAt: ev?.at,
      }
    })
}
