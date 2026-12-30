import type { Issue, Board, Detail, View } from '../contracts.ts'
type Field = [string, string, string[]?]
import { contract } from '../contracts.ts'
import { Editor, mount, control as $, type Copy } from '../components.tsx'
import { createElement } from 'react'
import { icon } from './ui.ts'
import { init, language, t, bind, localized, digits, stamp, problem } from './locale.ts'
export async function start() {
  init()
  localized($('today'), () => {
    const date = new Date()
    const formatter = new Intl.DateTimeFormat(
      language === 'fa' ? 'fa-IR-u-ca-persian-nu-arabext' : 'en-US',
      { dateStyle: 'full', timeZone: 'Asia/Tehran' },
    )
    if (language === 'en') return formatter.format(date)
    const parts = Object.fromEntries(formatter.formatToParts(date).map((p) => [p.type, p.value]))
    return parts.weekday + '، ' + parts.day + ' ' + parts.month + ' ' + parts.year
  })
  let filter = '',
    board: boolean | undefined,
    limit = 100
  const statuses = ['Open', 'In progress', 'In review', 'Done']
  const titleOf = (r: Issue) =>
    language === 'fa' && r.titleFa ? r.titleFa : r.id <= 4 ? t(r.title) : r.title
  function mode(active: boolean) {
    board = active
    document.body.classList.toggle('board', active)
    $('grid').setAttribute('aria-pressed', String(active))
    $('lines').setAttribute('aria-pressed', String(!active))
    if (active) $('drawer').append($('detail'))
    else document.querySelector('.columns')?.append($('detail'))
  }
  $('grid').onclick = () => {
    mode(true)
    refresh()
  }
  $('lines').onclick = () => {
    mode(false)
    refresh()
  }
  $('more').onclick = () => {
    limit += 100
    refresh()
  }
  $('return').onclick = () => $('drawer').close()
  $('drawer').onclose = () => {
    ;(document.querySelector<HTMLElement>('.row.active') || $('grid')).focus()
  }
  $('locale').onclick = () => document.querySelector<HTMLElement>('header .switch')?.click()
  localized($('locale'), () => (language === 'fa' ? 'English' : 'فارسی'))
  function reset() {
    filter = ''
    limit = 100
  }

  function badge(text: Copy, cls: string) {
    const node = el('span', text)
    node.className = cls
    return node
  }
  function avatar(name: string) {
    const a = badge(() => name[0], 'avatar')
    a.dataset.name = name
    a.title = name
    if (board) a.setAttribute('aria-hidden', 'true')
    else a.setAttribute('aria-label', name)
    return a
  }
  function status(r: Issue) {
    return badge(r.status, 'state ' + r.status.replace(' ', ''))
  }
  const tokens = new Map(),
    drafts = new Map()
  let identified = false
  let csrf: string
  let current: Board | undefined,
    selected: number | undefined,
    seq = 0,
    lastSig = ''
  function el<K extends keyof HTMLElementTagNameMap>(tag: K, text?: Copy) {
    const e = document.createElement(tag)
    if (['h2', 'strong'].includes(tag)) e.dir = 'auto'
    if (text) localized(e, text)
    return e
  }
  function button(text: Copy, action: () => unknown) {
    const b = el('button', text)
    b.type = 'button'
    b.onclick = action
    return b
  }
  async function api<T = unknown>(path: string, method = 'GET', body?: unknown): Promise<T> {
    const [input, output] = contract(path, method)
    if (!input.safeParse(body ?? {}).success) throw Error('INVALID_TEXT')
    const key = JSON.stringify([path, method, body])
    if (method !== 'GET' && !tokens.has(key)) tokens.set(key, crypto.randomUUID())
    const r = await fetch('/api/' + path, {
      method,
      signal: AbortSignal.timeout(15000),
      headers: {
        'x-csrf-token': csrf,
        ...(tokens.has(key) ? { 'idempotency-key': tokens.get(key) } : {}),
      },
      body: JSON.stringify(body),
    })
    const x = await r.json()
    if (!r.ok) throw Error(x.code)
    const result = output.parse(x)
    tokens.delete(key)
    return result as T
  }
  window.onunhandledrejection = (e) => {
    localized($('message'), () => problem(e.reason.message))
  }
  function field(root: HTMLElement, key: string, value: string) {
    const label = el('label', '')
    label.append(el('span', key[0].toUpperCase() + key.slice(1)))
    const node = el('input')
    node.dir = 'auto'
    node.name = key
    node.value = value
    node.required = true
    label.append(node)
    root.append(label)
    return node
  }
  let dispose: undefined | (() => void)
  function edit(
    title: string,
    fields: Field[],
    save: (values: Record<string, string>) => Promise<unknown>,
  ) {
    localized($('heading'), title)
    dispose?.()
    const dialog = $('dialog')
    dispose = mount(
      $('fields'),
      createElement(Editor, {
        fields: fields.map(([name, value, options]) => ({
          name,
          value,
          options,
          label: name[0].toUpperCase() + name.slice(1),
        })),
        cancel: () => {
          dialog.close()
          void refresh()
        },
        save: async (values) => {
          await save(values)
          dialog.close()
          await refresh()
          if ($('drawer').open) $('detail').focus()
        },
      }),
    )
    dialog.onclose = () => {
      dispose?.()
      dispose = undefined
    }
    dialog.showModal()
  }
  const attrs = (r: Partial<Issue>): Field[] => {
    if (!current) throw Error('LOGIN_REQUIRED')
    return [
      ['priority', r.priority || 'Medium', ['High', 'Medium', 'Low']],
      ['label', r.label || 'Feature'],
      ['assignee', r.assignee || current.user, current.members],
    ]
  }
  $('add').onclick = () =>
    edit('New issue', [['title', ''], ...attrs({})], async (b) => {
      selected = (await api<Issue>('issues', 'POST', b)).id
      $('q').value = ''
      reset()
    })
  $('save').onclick = () =>
    edit(
      'Save private view',
      [['name', ''], filter ? ['filter', filter, statuses] : ['filter', $('q').value]],
      (b) => api('views', 'POST', filter ? { ...b, kind: 'status' } : b),
    )
  let refreshing = false
  async function refresh(silent = false) {
    if (!identified || (silent && refreshing)) return
    const n = ++seq
    refreshing = true
    try {
      await loadBoard(n, silent)
    } finally {
      if (n === seq) refreshing = false
    }
  }
  async function loadBoard(n: number, silent: boolean) {
    const url =
      'issues?q=' + encodeURIComponent($('q').value) + '&status=' + encodeURIComponent(filter)
    const data = await api<Board>(url)
    if (n !== seq) return
    if (data.user !== $('user').value) {
      identified = false
      clearIdentity()
      throw Error('LOGIN_REQUIRED')
    }
    if (board === undefined) mode(data.sample)
    const total = Object.values(data.counts).reduce((sum, v) => sum + v, 0)
    const matches = filter ? data.counts[filter] || 0 : total
    const rows = data.rows
    for (let offset = 100; offset < Math.min(limit, matches); offset += 100) {
      const page = await api<Board>(url + '&offset=' + offset)
      if (n !== seq) return
      rows.push(...page.rows)
    }
    const views = data.enabled ? await api<View[]>('views') : []
    if (n !== seq) return
    const sig = JSON.stringify([
      data.members,
      data.counts,
      rows.map((r) => [r.id, r.version, r.activity]),
      views,
    ])
    if (silent && sig === lastSig) return
    lastSig = sig
    $('more').hidden = matches <= rows.length
    const done = data.counts.Done || 0
    const meter = el('progress')
    meter.max = total || 1
    meter.value = done
    bind(meter, (node) => node.setAttribute('aria-label', t('Completed')))
    $('progress').replaceChildren(
      meter,
      badge(() => '⁦' + digits(done) + ' / ' + digits(total) + '⁩ ' + t('Completed'), ''),
    )
    if (data.sample) $('progress').append(badge('Sample workspace', 'demo'))
    $('avatar').dataset.name = data.user
    $('avatar').textContent = data.user[0]
    $('members').hidden = data.user !== 'Ada'
    for (const option of $('user').options) option.disabled = !data.members.includes(option.value)
    $('filters').replaceChildren()
    for (const key of ['', 'Open', 'In progress', 'In review', 'Done']) {
      const b = button('', async () => {
        limit = 100
        filter = key
        await refresh()
        $('filters')
          .querySelector<HTMLElement>('[aria-pressed=true]')
          ?.focus({ preventScroll: true })
      })
      b.setAttribute('aria-pressed', String(filter === key))
      const count = key ? data.counts[key] || 0 : total
      b.append(
        el('span', key || 'All issues'),
        badge(() => digits(count), 'num'),
      )
      $('filters').append(b)
    }
    current = data
    $('add').disabled = false
    localized($('message'), '')
    $('list').replaceChildren()
    $('views').replaceChildren()
    $('detail').replaceChildren()
    $('team').replaceChildren()
    $('save').hidden = !data.enabled
    $('save').disabled = Boolean(filter && $('q').value)
    bind($('save'), (b) => {
      b.title = b.disabled ? t('Save a search or status separately.') : t('Save view')
    })
    if (data.enabled)
      for (const view of views) {
        if (n !== seq) return
        const remove = button('×', async () => {
          await api('views', 'DELETE', { name: view.name })
          await refresh()
        })
        bind(remove, (n) => n.setAttribute('aria-label', t('Delete view') + ' ' + view.name))
        $('views').append(
          button(
            () => view.name,
            () => {
              reset()
              $('q').value = view.kind === 'status' ? '' : view.filter
              if (view.kind === 'status') filter = view.filter
              refresh()
            },
          ),
          remove,
        )
      }
    if (data.user === 'Ada')
      for (const name of ['Sam', 'Jo']) {
        const add = !data.members.includes(name)
        $('team').append(
          button(
            () => t(add ? 'Add' : 'Remove') + ' ' + name,
            async () => {
              await api('members', 'POST', { name, add })
              await refresh()
            },
          ),
        )
      }
    if (!rows.some((r) => r.id === selected)) selected = rows[0]?.id
    const columns = new Map()
    if (board)
      for (const [i, key] of statuses.entries()) {
        if (filter && key !== filter) continue
        const col = el('section')
        col.className = 'lane tone' + i
        const heading = el('h3')
        heading.append(
          el('span', key),
          badge(() => digits(data.counts[key] || 0), 'num'),
        )
        col.append(heading)
        if (!data.counts[key]) col.append(el('small', 'No issues here'))
        $('list').append(col)
        columns.set(key, col)
      }
    for (const r of rows) {
      const row = button('', async () => {
        selected = r.id
        await refresh()
        if (board && !$('drawer').open) $('drawer').showModal()
        $('detail').focus()
      })
      row.className = 'row' + (selected === r.id ? ' active' : '')
      row.setAttribute('aria-current', String(selected === r.id))
      const copy = el('span')
      const meta = badge('', 'meta')
      meta.append(
        badge(() => '⁦#' + digits(r.id) + '⁩', 'id'),
        status(r),
        badge(() => (r.id <= 4 || r.titleFa ? t(r.label) : r.label), 'tag'),
      )
      copy.append(
        el('strong', () => titleOf(r)),
        meta,
      )
      const priority = badge('', 'priority ' + r.priority)
      priority.append(icon('priority'))
      bind(priority, (n) => {
        n.title = t('Priority') + ' · ' + t(r.priority)
        n.setAttribute('aria-label', n.title)
      })
      row.append(copy, priority, avatar(r.assignee))
      if (board) {
        const top = badge('', 'cardTop')
        const foot = badge('', 'foot')
        const conversation = badge('', '')
        bind(conversation, (node) => {
          node.textContent = digits(r.activity)
          node.setAttribute('aria-label', t('Activity') + ' ' + digits(r.activity))
        })
        top.append(meta.firstChild ?? '', meta.lastChild ?? '')
        foot.append(
          avatar(r.assignee),
          badge(() => r.assignee, ''),
          icon('chat'),
          conversation,
          priority,
        )
        row.replaceChildren(top, copy.firstChild ?? '', foot)
        if (r.titleFa && [36, 35, 31, 28].includes(r.id))
          row.prepend(badge('', 'preview art' + r.id))
      }
      ;(columns.get(r.status) || $('list')).append(row)
    }
    if (!selected) {
      if ($('drawer').open) $('drawer').close()
      localized($('message'), 'No matching issues.')
      return
    }
    const r = await api<Detail>('issues/' + selected)
    if (n !== seq) return
    const d = $('detail')
    d.tabIndex = -1
    const line = el('div')
    line.className = 'line'
    line.append(el('strong', () => t('Issue details') + '  ⁦#' + digits(r.id) + '⁩'))
    d.append(
      line,
      el('h2', () => titleOf(r)),
    )
    if ([r.assignee, 'Ada'].includes(data.user))
      line.append(
        button('Edit issue', () =>
          edit(
            'Edit issue',
            [['status', r.status, ['Open', 'In progress', 'In review', 'Done']], ...attrs(r)],
            (b) => api('issues/' + r.id, 'PATCH', { ...b, version: r.version }),
          ),
        ),
      )
    const editButton = line.querySelector('button')
    if (editButton) {
      editButton.removeAttribute('data-localized')
      editButton.replaceChildren(icon('edit'), el('span', 'Edit issue'))
    }
    const props = el('div')
    props.className = 'props'
    for (const [name, value, key] of [
      ['Status', status(r), 'outcome'],
      ['Priority', badge(r.priority, r.priority), 'priority'],
      ['Assignee', badge(() => r.assignee, ''), 'person'],
      ['Label', badge(() => (r.id <= 4 || r.titleFa ? t(r.label) : r.label), 'tag'), 'tag'],
    ] as const) {
      const property = el('div')
      property.append(icon(key), el('small', name), value)
      props.append(property)
    }
    const activity = el('h3')
    activity.append(icon('activity'), el('span', 'Activity'))
    d.append(props, activity)
    if (!r.history.length) d.append(el('small', 'No activity yet'))
    for (const h of r.history) {
      const block = el('p', '')
      const note = el('bdi', () =>
        h.kind === 'create'
          ? t('Created issue')
          : h.kind === 'edit'
            ? h.note
                .split(' · ')
                .map((x, i) => (i === 0 || i === 3 ? t(x) : x))
                .join(' · ')
            : language === 'fa' && h.noteFa
              ? h.noteFa
              : h.note,
      )
      block.append(
        el('small', () => h.actor + ' · ' + stamp(h.at)),
        document.createElement('br'),
        note,
      )
      d.append(block)
    }
    const form = el('form', '')
    const comment = field(form, 'comment', drafts.get(r.id) ?? '')
    form.oninput = () => drafts.set(r.id, comment.value)
    bind(comment, (n) => {
      n.placeholder = t('Write a comment…')
    })
    const post = el('button', 'Post comment')
    post.className = 'primary'
    post.type = 'submit'
    form.append(post)
    form.onsubmit = async (e) => {
      e.preventDefault()
      post.disabled = true
      form.setAttribute('aria-busy', 'true')
      localized(post, 'Saving…')
      const owner = data.user
      try {
        await api('issues/' + r.id + '/comments', 'POST', { note: comment.value })
        if (owner !== current?.user) return
        drafts.delete(r.id)
        await refresh()
      } catch (error) {
        if (owner === current?.user)
          localized($('message'), () =>
            problem(error instanceof Error ? error.message : String(error)),
          )
      } finally {
        form.setAttribute('aria-busy', 'false')
        localized(post, 'Post comment')
        post.disabled = false
      }
    }
    d.append(form)
  }
  $('q').oninput = () => {
    reset()
    return refresh()
  }
  function clearIdentity() {
    identified = false
    $('q').disabled = true
    $('members').hidden = true
    $('progress').replaceChildren()
    $('avatar').textContent = ''
    $('more').hidden = true
    $('dialog').close()
    $('drawer').close()
    ++seq
    refreshing = false
    current = undefined
    selected = undefined
    $('add').disabled = true
    $('save').hidden = true
    drafts.clear()
    tokens.clear()
    $('q').value = ''
    reset()
    for (const id of ['views', 'team', 'detail', 'list', 'filters']) $(id).replaceChildren()
  }
  const login = async () => {
    clearIdentity()
    $('user').disabled = true
    try {
      await api('session', 'POST', { name: $('user').value })
      identified = true
      $('q').disabled = false
    } catch (error) {
      localized($('message'), () => problem(error instanceof Error ? error.message : String(error)))
      return
    } finally {
      $('user').disabled = false
    }
    selected = undefined
    limit = 100
    await refresh()
  }
  try {
    csrf = (await (await fetch('/api/token')).json()).csrf
    $('user').onchange = login
    await login()
    setInterval(() => {
      const tag = document.activeElement?.tagName ?? ''
      if (
        !identified ||
        document.hidden ||
        $('dialog').open ||
        $('drawer').open ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)
      )
        return
      void refresh(true).catch(() => {})
    }, 4000)
  } catch (e) {
    localized($('message'), () => problem(e instanceof Error ? e.message : String(e)))
  }
}
