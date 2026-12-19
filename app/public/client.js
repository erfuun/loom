import { icon } from './ui.js'
import { init, t, bind, localized, digits, stamp, searchKey, problem } from './locale.js'
init()
const $ = (id) => document.getElementById(id)
const el = (tag, text = '', cls = '') => {
  const n = document.createElement(tag)
  if (['h1', 'p'].includes(tag)) n.dir = 'auto'
  n.className = cls
  if (['pre', 'code'].includes(tag)) n.textContent = text
  else if (text !== '') localized(n, text)
  return n
}
const notice = (text) => {
  localized($('notice'), typeof text === 'function' ? text : () => (text ? problem(text) : ''))
}
const button = (text, fn, cls = '') => {
  const b = el('button', text, cls)
  b.type = 'button'
  b.onclick = async () => {
    b.disabled = true
    try {
      await fn()
    } catch (e) {
      notice(e.message)
      if ($('dialog').open) $('dialog').close()
    } finally {
      b.disabled = false
    }
  }
  return b
}
const panel = (root, title) => {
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
const details = (title, data) => {
  const n = el('details')
  n.append(
    el('summary', title),
    el('pre', typeof data === 'string' ? data : JSON.stringify(data, null, 2)),
  )
  return n
}
let csrf,
  session,
  issues = [],
  selected = '0-42',
  busy = false
window.onunhandledrejection = (e) => notice(e.reason.message)
async function api(path, method = 'GET', body, extra = {}) {
  const r = await fetch('/api/' + path, {
    method,
    headers: { 'x-csrf-token': csrf || '', ...extra },
    body: JSON.stringify(body),
  })
  const x = await r.json()
  if (!r.ok) throw Error(x.code)
  return x
}
function open(title) {
  localized($('heading'), title)
  $('content').removeAttribute('data-localized')
  $('content').replaceChildren()
  if (!$('dialog').open) $('dialog').showModal()
  return $('content')
}
$('dismiss').onclick = () => $('dialog').close()
async function act(c, action, payload = {}, confirmation) {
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
    let job = await api(path + action, action === 'scope' ? 'PUT' : 'POST', payload, {
      'if-match': String(c.version),
      'idempotency-key': crypto.randomUUID(),
      'x-confirmation': confirmation || '',
    })
    while (job.status === 'working') {
      await new Promise((resolve) => setTimeout(resolve, 800))
      job = await api('jobs/' + job.key)
    }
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
        selected = c.id
        document.body.classList.add('open')
        await load()
        $('title').focus()
      },
      c.id === selected ? 'selected' : '',
    )
    b.setAttribute('aria-current', String(c.id === selected))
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
function scope(root, c) {
  const card = panel(root, 'Scope review')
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
  const form = el('form')
  const draft = JSON.parse(sessionStorage.getItem(c.id) || 'null')
  for (const [i, name] of ['outcome', 'exclusions', 'criteria', 'docs', 'rollback'].entries()) {
    const label = el('label')
    label.append(
      icon(name),
      el(
        'span',
        [
          'Outcome',
          'Out of scope',
          'Acceptance tests',
          'Documentation impact',
          'Risk and rollback',
        ][i],
      ),
    )
    const input = el('textarea')
    input.dir = 'auto'
    input.name = name
    input.required = true
    input.maxLength = 4000
    input.rows = 2
    input.value = draft?.[name] ?? c.scope?.[name] ?? ''
    if (!draft && !c.scope && c.id === '0-42') {
      let edited = false
      input.oninput = () => {
        edited = true
      }
      bind(input, (n) => {
        if (!edited) n.value = t(examples[i])
      })
    }
    label.append(input)
    form.append(label)
  }
  const saved = el('small', draft ? 'Draft saved in this tab' : '')
  saved.setAttribute('role', 'status')
  form.oninput = () => {
    sessionStorage.setItem(c.id, JSON.stringify(Object.fromEntries(new FormData(form))))
    localized(saved, 'Draft saved in this tab')
  }
  const submit = el('button', 'Submit scope', 'primary')
  submit.type = 'submit'
  const footer = el('div', '', 'line')
  footer.append(saved, submit)
  form.append(footer)
  form.onsubmit = async (e) => {
    e.preventDefault()
    submit.disabled = true
    try {
      await act(c, 'scope', Object.fromEntries(new FormData(form)))
    } finally {
      submit.disabled = false
    }
  }
  if (c.scope) {
    const edit = el('details')
    edit.append(el('summary', 'Revise scope and reset approval'), form)
    card.append(edit)
  } else card.append(form)
}
async function load() {
  notice('')
  issues = await api('changes')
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
  const c = await api('changes/' + row.id)
  if (c.id !== selected) return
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
  root.append(hero)
  for (const [url, label] of [
    [c.url, 'View issue on GitHub'],
    [c.pr?.url, 'View pull request'],
  ])
    if (url?.startsWith('https://github.com/')) {
      const a = el('a', () => t(label) + ' ↗ ')
      a.href = url
      root.append(a)
    }
  const steps = el('div', '', 'steps')
  const stage = [
    ['intake', 'scoped', 'cancelled'],
    ['approved', 'implementing'],
    ['failed', 'repair', 'blocked', 'passing'],
    ['pr', 'changes', 'reviewed'],
    ['merged', 'verified', 'active', 'rolled back'],
  ].findIndex((a) => a.includes(c.state))
  for (const [i, label] of ['Scope', 'Develop', 'Checks', 'Review', 'Release'].entries()) {
    const step = el('span', '', i < stage ? 'done' : i === stage ? 'current' : '')
    const number = el('b')
    if (i < stage) number.append(icon('check'))
    else localized(number, () => digits(i + 1))
    if (i === stage) step.setAttribute('aria-current', 'step')
    step.append(number, el('span', label))
    steps.append(step)
  }
  root.append(steps)
  const actions = {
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
    const card = panel(root, () => t('Checks') + ' · ⁦' + c.head.slice(0, 9) + '⁩')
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
  for (const e of c.events) {
    const item = el('div', '', 'event')
    item.append(
      el('strong', () => t(e.action) + ' · ' + t(e.actor)),
      el('small', () => stamp(e.at)),
    )
    if (e.body) item.append(el('pre', e.body))
    if (Object.keys(e.detail).length) item.append(details('Evidence', e.detail))
    history.append(item)
  }
  if (!['merged', 'verified', 'active', 'rolled back', 'cancelled'].includes(c.state))
    root.append(button('Cancel change', () => act(c, 'cancel')))
  const releases = await api('releases?repo=' + c.repo)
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
    localized($('content'), () => problem(e.message))
  })
try {
  csrf = (await api('token')).csrf
  session = await api('session')
  $('tracker').href = 'http://127.0.0.1:' + session.trackerPort
  for (const r of await api('repos'))
    $('repo').add(localized(new Option('', r.id), () => (r.id ? r.name : t(r.name))))
  await load()
} catch (e) {
  notice(e.message)
}
