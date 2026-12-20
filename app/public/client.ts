import { change, detail, type Change, type HistoryItem, type Run } from '../changes.ts'
import { Editor, mount, control as $, type Copy } from '../reference/components.tsx'
import { createElement } from 'react'
import { icon } from '../reference/public/ui.ts'
import {
  init,
  language,
  t,
  bind,
  localized,
  digits,
  stamp,
  searchKey,
  problem,
} from '../reference/public/locale.ts'
export async function start() {
  init()
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text: Copy = '', cls = '') => {
    const n = document.createElement(tag)
    if (['h1', 'p'].includes(tag)) n.dir = 'auto'
    n.className = cls
    if (['pre', 'code'].includes(tag)) n.textContent = String(text)
    else if (text !== '') localized(n, text)
    return n
  }
  const notice = (text: Copy) => {
    localized($('notice'), typeof text === 'function' ? text : () => (text ? problem(text) : ''))
  }
  const button = (text: Copy, fn: () => unknown, cls = '') => {
    const b = el('button', text, cls)
    b.type = 'button'
    b.onclick = async () => {
      b.disabled = true
      try {
        await fn()
      } catch (e) {
        notice(e instanceof Error ? e.message : String(e))
        if ($('dialog').open) $('dialog').close()
      } finally {
        b.disabled = false
      }
    }
    return b
  }
  const panel = (root: HTMLElement, title: Copy) => {
    const n = el('section', '', 'panel')
    const heading = el('h2')
    heading.append(
      icon(title === 'Scope review' ? 'scope' : title === 'Activity' ? 'activity' : 'criteria'),
      el('span', title),
    )
    n.append(heading)
    root.append(n)
    return n
  }
  const details = (title: string, data: unknown) => {
    const n = el('details')
    n.append(
      el('summary', title),
      el('pre', typeof data === 'string' ? data : JSON.stringify(data, null, 2)),
    )
    return n
  }
  const pending = new Map()
  let csrf: string,
    session: { writes: boolean; trackerPort: number },
    issues: Change[] = [],
    selected = '0-42',
    busy = false
  window.onunhandledrejection = (e) => notice(e.reason.message)
  async function api(path: string, method = 'GET', body?: unknown, extra = {}) {
    const r = await fetch('/api/' + path, {
      method,
      signal: AbortSignal.timeout(20000),
      headers: { 'x-csrf-token': csrf || '', ...extra },
      body: JSON.stringify(body),
    })
    const x = await r.json()
    if (!r.ok) throw Error(x.code)
    return x
  }
  function open(title: Copy) {
    localized($('heading'), title)
    $('content').removeAttribute('data-localized')
    $('content').replaceChildren()
    if (!$('dialog').open) $('dialog').showModal()
    return $('content')
  }
  $('dismiss').onclick = () => $('dialog').close()
  async function act(c: Change, action: string, payload = {}, confirmation?: string) {
    if (busy) return
    const path = 'changes/' + c.id + '/'
    if (!confirmation && ['publish', 'merge', 'deploy', 'rollback'].includes(action)) {
      const { preview, key } = await api(path + 'preview', 'POST', { action, payload })
      const content = open(() => t('Confirm') + ' ' + t(action))
      content.append(
        el('pre', JSON.stringify(preview, null, 2)),
        button(
          () => t('Confirm') + ' ' + t(action),
          () => {
            $('dialog').close()
            return act(c, action, payload, key)
          },
          'primary',
        ),
      )
      return
    }
    busy = true
    try {
      notice(() => t('Working on') + ' ' + t(action) + '…')
      const retryKey = JSON.stringify([c.id, c.version, action, payload])
      if (!pending.has(retryKey)) pending.set(retryKey, crypto.randomUUID())
      let job = await api(path + action, action === 'scope' ? 'PUT' : 'POST', payload, {
        'if-match': String(c.version),
        'idempotency-key': pending.get(retryKey),
        'x-confirmation': confirmation || '',
      })
      while (job.status === 'working') {
        await new Promise((resolve) => setTimeout(resolve, 800))
        job = await api('jobs/' + job.key)
      }
      pending.delete(retryKey)
      if (job.status !== 'done')
        throw Error(job.result?.code || 'Interrupted. Review the current state before retrying.')
      if (action === 'scope') sessionStorage.removeItem(c.id)
      await load()
    } finally {
      busy = false
    }
  }
  function queue() {
    const term = searchKey($('search').value)
    const list = issues.filter(
      (c) =>
        c.repo === Number($('repo').value) &&
        searchKey(
          [
            c.title,
            c.number,
            c.state,
            ...c.labels,
            ...[c.state, ...c.labels, ...(c.repo ? [] : [c.title])].map((x) => t(x, 'fa')),
          ].join(' '),
        ).includes(term),
    )
    $('queue').replaceChildren()
    localized($('count'), () => digits(list.length))
    for (const c of list) {
      const b = button(
        '',
        async () => {
          const visible = selected === c.id && document.getElementById('title')
          selected = c.id
          if (!visible) $('change').replaceChildren()
          document.body.classList.add('open')
          if (!visible) await load()
          if (selected === c.id) document.getElementById('title')?.focus()
        },
        c.id === selected ? 'selected' : '',
      )
      b.setAttribute('aria-current', String(c.id === selected))
      b.dataset.state = c.state
      b.append(
        el('small', () => '⁦#' + digits(c.number) + '⁩' + ' · ' + t(c.state)),
        el('strong', () => (c.repo ? c.title : t(c.title))),
        ...c.labels.map((x) => el('span', () => (c.repo ? x : t(x)), 'tag')),
      )
      $('queue').append(b)
    }
    if (!list.length) $('queue').append(el('p', 'No matching issues.'))
  }
  const examples = [
    'Save a private “Needs review” filter for the current tracker user.',
    'Sharing filters with other users.',
    'Ada can save a filter. Jo cannot read it. A restart preserves it.',
    'Document private views and empty results in the tracker guide.',
    'Restore the previous verified image and preserve the SQLite volume.',
  ]
  const phases = [
    {
      label: 'Scope',
      events: ['import', 'scope', 'approve', 'cancel'],
      hint: 'Record a scope for this issue.',
      icon: 'scope',
    },
    {
      label: 'Develop',
      events: ['start'],
      hint: 'Approve the scope to start development.',
      icon: 'branch',
    },
    {
      label: 'Checks',
      events: ['check', 'repair'],
      hint: 'Create a worktree and run checks.',
      icon: 'criteria',
    },
    {
      label: 'Review',
      events: ['publish', 'sync'],
      hint: 'Pass checks and publish a pull request.',
      icon: 'chat',
    },
    {
      label: 'Release',
      events: ['merge', 'deploy', 'rollback'],
      hint: 'Obtain independent approval and merge.',
      icon: 'rollback',
    },
  ]
  function eventItem(e: HistoryItem) {
    const item = el('div', '', 'event')
    item.append(
      el('strong', () => t(e.action) + ' · ' + t(e.actor)),
      el('small', () => stamp(e.at)),
    )
    if (e.detail.head) item.append(el('code', e.detail.head.slice(0, 10)))
    if (e.detail.checks) {
      const gates = el('div', '', 'gates')
      for (const g of e.detail.checks) {
        const label = el('span', '', g.ok ? 'good' : 'bad')
        label.append(
          icon(g.ok ? 'check' : 'exclusions'),
          el(
            'span',
            () =>
              t(g.name) +
              ' · ' +
              t(g.ok ? 'Passed' : g.reason?.startsWith('Skipped') ? g.reason : 'Failed'),
          ),
        )
        gates.append(label)
      }
      item.append(gates)
    }
    if (e.body) item.append(el('pre', e.body))
    if (Object.keys(e.detail).length) item.append(details('Evidence', e.detail))
    return item
  }
  function compareRuns(runs: Run[]) {
    const box = el('div', '', 'comparison')
    box.append(el('h3', 'Recorded rehearsal'), el('small', 'Separate from this change'))
    const table = el('table')
    const head = el('tr')
    for (const label of ['Checks', 'Baseline', 'Fault introduced', 'Repair'])
      head.append(el('th', label))
    table.append(head)
    for (const name of ['Commit', ...runs[0].checks.map((g) => g.name)]) {
      const tr = el('tr')
      tr.append(el('th', name))
      for (const run of runs) {
        const g = run.checks.find((x) => x.name === name)
        if (name === 'Commit') {
          const cell = el('td', () => run.head.slice(0, 7))
          cell.dir = 'ltr'
          tr.append(cell)
        } else {
          const skipped = !g || g.reason?.startsWith('Skipped')
          const cell = el(
            'td',
            skipped ? 'Skipped' : g.ok ? 'Passed' : 'Failed',
            skipped ? '' : g.ok ? 'good' : 'bad',
          )
          tr.append(cell)
        }
      }
      table.append(tr)
    }
    box.append(table)
    return box
  }
  function timeline(root: HTMLElement, c: ReturnType<typeof detail.parse>, stage: number) {
    const track = el('div', '', 'steps')
    const dial = el('div', '', 'dial dial' + stage)
    dial.setAttribute('aria-hidden', 'true')
    const face = el('div', '', 'face')
    face.append(
      el('small', 'Stage'),
      el('strong', () => digits(String(stage + 1).padStart(2, '0'))),
      el('small', phases[stage]?.label || ''),
    )
    dial.append(face)
    root.querySelector('.hero')?.append(dial)
    const section = el('section', '', 'panel inspect')
    section.hidden = true
    section.id = 'stage-evidence'
    const close = () => {
      const active = track.querySelector<HTMLElement>('[aria-expanded=true]')
      active?.setAttribute('aria-expanded', 'false')
      section.hidden = true
      active?.focus()
    }
    section.onkeydown = (e) => {
      if (e.key === 'Escape') close()
    }
    for (const [i, phase] of phases.entries()) {
      const records = c.events.filter((e) => phase.events.includes(e.action))
      const step = el('button', '', i < stage ? 'done' : i === stage ? 'current' : '')
      step.type = 'button'
      step.setAttribute('aria-expanded', 'false')
      step.setAttribute('aria-controls', section.id)
      if (i === stage) step.setAttribute('aria-current', 'step')
      const node = el('b')
      node.append(icon(i < stage ? 'check' : phase.icon))
      step.append(node, el('span', phase.label))
      if (i === 2 && c.rehearsal?.length) {
        step.classList.add('hasReplay')
        bind(step, (n) => {
          n.title = t('Recorded rehearsal')
        })
      }
      if (records.length) step.append(el('small', () => digits(records.length)))
      step.onclick = () => {
        const wasOpen = step.getAttribute('aria-expanded') === 'true'
        close()
        if (wasOpen) return
        const head = el('div', '', 'line')
        head.append(
          el('h2', () => t('Stage evidence') + ' · ' + t(phase.label)),
          button('Close evidence', close),
        )
        section.replaceChildren(head, ...records.map(eventItem))
        if (!records.length) section.append(el('p', phase.hint))
        if (i === 2 && c.rehearsal?.length) section.append(compareRuns(c.rehearsal))
        step.setAttribute('aria-expanded', 'true')
        section.hidden = false
        step.focus({ preventScroll: true })
      }
      track.append(step)
    }
    root.append(track, section)
  }
  function scope(root: HTMLElement, c: Change) {
    const card = panel(root, 'Scope review')
    card.classList.add('scopeCard')
    if (c.scope) {
      for (const [k, v] of Object.entries(c.scope))
        card.append(
          el(
            'strong',
            {
              outcome: 'Outcome',
              exclusions: 'Out of scope',
              criteria: 'Acceptance tests',
              docs: 'Documentation impact',
              rollback: 'Risk and rollback',
            }[k],
            'meta',
          ),
          el('p', () => v),
        )
      card.append(el('code', c.digest))
    }
    const form = el('div')
    const labels = [
      'Outcome',
      'Out of scope',
      'Acceptance tests',
      'Documentation impact',
      'Risk and rollback',
    ]
    const fields = (['outcome', 'exclusions', 'criteria', 'docs', 'rollback'] as const).map(
      (name, i) => ({
        name,
        label: labels[i],
        value: c.scope?.[name] ?? '',
        icon: name,
        example: !c.scope && c.id === '0-42' ? examples[i] : undefined,
      }),
    )
    dispose = mount(
      form,
      createElement(Editor, { fields, draft: c.id, save: (values) => act(c, 'scope', values) }),
    )
    if (c.scope) {
      const edit = el('details')
      edit.append(el('summary', 'Revise scope and reset approval'), form)
      card.append(edit)
    } else card.append(form)
  }
  let generation = 0,
    dispose: undefined | (() => void)
  async function load() {
    const now = ++generation
    notice('')
    const list = change.array().parse(await api('changes'))
    if (now !== generation) return
    issues = list
    dispose?.()
    dispose = undefined
    const local = Number($('repo').value) === 0
    $('import').hidden = local
    const root = $('change')
    root.replaceChildren()
    const rows = issues.filter((i) => i.repo === Number($('repo').value))
    const row = rows.find((i) => i.id === selected) || rows[0]
    if (!row) {
      queue()
      root.append(
        el('h1', 'No issues imported'),
        el('p', 'Import an issue from the selected repository.'),
      )
      return
    }
    selected = row.id
    queue()
    const c = detail.parse(await api('changes/' + row.id))
    if (now !== generation || c.id !== selected) return
    const top = el('div', '', 'line')
    top.append(
      el(
        'span',
        () =>
          t(local ? 'LOCAL REHEARSAL' : 'GITHUB') +
          ' / ⁦#' +
          digits(c.number) +
          '⁩ · ' +
          c.labels.map((x) => (local ? t(x) : x)).join(' · '),
        'meta',
      ),
      el('span', c.state, 'pill'),
    )
    const title = el('h1', () => (local ? t(c.title) : c.title))
    title.id = 'title'
    title.tabIndex = -1
    const hero = el('div', '', 'hero')
    hero.append(top, title)
    const last = c.events[0]
    if (last) {
      const latest = el('div', '', 'latest')
      latest.append(
        icon('activity'),
        el('span', () => t('Latest event') + ' · ' + t(last.action) + ' · ' + stamp(last.at)),
      )
      hero.append(latest)
    }
    root.append(hero)
    const linked = el(
      'a',
      () => (language === 'fa' ? 'پروژه‌های هوش مصنوعی مرتبط' : 'Linked AI projects'),
      'linkedAI',
    )
    linked.href = '#projects/issue/' + c.id
    root.append(linked)
    for (const [url, label] of [
      [c.url, 'View issue on GitHub'],
      [c.pr?.url, 'View pull request'],
    ])
      if (url?.startsWith('https://github.com/')) {
        const a = el('a', () => t(label) + ' ↗ ')
        a.href = url
        root.append(a)
      }
    const stage = [
      ['intake', 'scoped', 'cancelled'],
      ['approved', 'implementing'],
      ['failed', 'repair', 'blocked', 'passing'],
      ['pr', 'changes', 'reviewed'],
      ['merged', 'verified', 'active', 'rolled back'],
    ].findIndex((a) => a.includes(c.state))
    timeline(root, c, stage)
    const actions: Record<string, string[]> = {
      scoped: ['Approve scope', 'approve'],
      approved: ['Create worktree', 'start'],
      implementing: ['Run checks', 'check'],
      failed: ['Begin repair', 'repair'],
      repair: ['Recheck repair', 'check'],
      passing: ['Publish PR', 'publish'],
      pr: ['Sync reviews', 'sync'],
      changes: ['Begin repair', 'repair'],
      reviewed: ['Merge PR', 'merge'],
      merged: ['Verify merged commit', 'check'],
      verified: ['Deploy locally', 'deploy'],
      active: ['Roll back', 'rollback'],
    }
    const next = actions[c.state]
    if (next) {
      const card = panel(root, 'Next action')
      const [label, action] = next
      const disabled = (local || !session.writes) && ['publish', 'merge'].includes(action)
      if (disabled)
        card.append(
          el('p', 'Publication is disabled. Use a write-enabled private sandbox to continue.'),
        )
      else {
        if (c.id === '0-42' && action === 'check')
          card.append(
            el(
              'p',
              c.state === 'repair'
                ? 'Commit the corrected filter and rerun all nine checks.'
                : 'Commit the intentionally faulty saved-view change inside this local fixture. The privacy test should fail.',
            ),
          )
        if (action === 'approve')
          card.append(el('p', 'Review the scope below. Approval applies only to this revision.'))
        const reason = el('input')
        bind(reason, (n) => {
          n.placeholder = t('Incident reason')
          n.setAttribute('aria-label', n.placeholder)
        })
        if (action === 'rollback') card.append(reason)
        card.append(
          button(
            label,
            () =>
              act(
                c,
                action,
                action === 'approve'
                  ? { digest: c.digest }
                  : action === 'rollback'
                    ? { reason: reason.value }
                    : {},
              ),
            'primary',
          ),
        )
      }
      if (c.path) card.append(el('pre', c.path))
    }
    if (c.state === 'blocked')
      root.append(el('p', 'Repair limit reached. Review the failures and revise the scope.', 'bad'))
    if (c.checks.length) {
      const card = panel(root, () => t('Checks') + ' · ⁦' + (c.head ?? '').slice(0, 9) + '⁩')
      for (const g of c.checks) {
        const line = el('div', '', 'line')
        line.append(
          el('strong', g.name),
          el(
            'span',
            g.ok
              ? 'Passed'
              : () => (g.reason === g.name + ' failed' ? t('Check failed') : t(g.reason)),
            g.ok ? 'good' : 'bad',
          ),
        )
        card.append(line)
      }
    }
    if (c.diff) root.append(details('Review diff', c.diff))
    if (c.reviews?.length) root.append(details('Independent review', c.reviews))
    scope(root, c)
    const history = panel(root, 'Activity')
    if (!c.events.length) history.append(el('p', 'No activity yet'))
    for (const e of c.events) history.append(eventItem(e))
    if (!['merged', 'verified', 'active', 'rolled back', 'cancelled'].includes(c.state))
      root.append(button('Cancel change', () => act(c, 'cancel')))
    const releases = await api('releases?repo=' + c.repo)
    if (now !== generation) return
    if (releases.length) root.append(details('Release history and incidents', releases))
  }
  async function listRemote(cursor = 1) {
    const box = open('Import issues')
    box.append(el('p', 'Loading GitHub issues…'))
    const result = await api('repos/' + $('repo').value + '/issues?cursor=' + cursor)
    box.replaceChildren()
    if (!result.rows.length) box.append(el('p', 'No issues on this page.'))
    for (const i of result.rows)
      box.append(
        button(
          () => '#' + digits(i.number) + ' ' + i.title,
          async () => {
            const c = await api('repos/' + i.repo + '/import?cursor=' + cursor, 'POST', {
              number: i.number,
            })
            selected = c.id
            $('dialog').close()
            document.body.classList.add('open')
            await load()
          },
        ),
      )
    if (result.next) box.append(button('Next page', () => listRemote(result.next)))
  }
  $('back').onclick = () => document.body.classList.remove('open')
  $('search').oninput = queue
  $('repo').onchange = load
  $('import').onclick = () =>
    listRemote().catch((e) => {
      localized($('content'), () => problem(e instanceof Error ? e.message : String(e)))
    })
  try {
    csrf = (await api('token')).csrf
    session = await api('session')
    $('tracker').href = 'http://127.0.0.1:' + session.trackerPort
    for (const r of await api('repos'))
      $('repo').add(localized(new Option('', r.id), () => (r.id ? r.name : t(r.name))))
    function routeIssue() {
      const match = location.hash.match(/^#issue\/((\d+)-\d+)$/)
      if (!match) return false
      selected = match[1]
      $('repo').value = match[2]
      $('search').value = ''
      document.body.classList.add('open')
      return true
    }
    window.addEventListener('hashchange', () => {
      if (routeIssue()) void load()
    })
    routeIssue()
    await load()
  } catch (e) {
    notice(e instanceof Error ? e.message : String(e))
  }
}
