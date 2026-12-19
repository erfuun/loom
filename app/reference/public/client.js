import { init, t, bind, localized, digits, stamp, problem } from './locale.js'
init()
const $ = (id) => document.getElementById(id)
let csrf
let current,
  selected,
  seq = 0
function el(tag, text) {
  const e = document.createElement(tag)
  if (['h2', 'strong'].includes(tag)) e.dir = 'auto'
  if (text) localized(e, text)
  return e
}
function button(text, action) {
  const b = el('button', text)
  b.type = 'button'
  b.onclick = action
  return b
}
async function api(path, method = 'GET', body) {
  const r = await fetch('/api/' + path, {
    method,
    headers: { 'x-csrf-token': csrf },
    body: JSON.stringify(body),
  })
  const x = await r.json()
  if (!r.ok) throw Error(x.code)
  return x
}
window.onunhandledrejection = (e) => {
  localized($('message'), () => problem(e.reason.message))
}
function field(root, key, value, options) {
  const label = el('label', '')
  label.append(el('span', key[0].toUpperCase() + key.slice(1)))
  const node = el(options ? 'select' : 'input', '')
  for (const v of options || []) node.add(localized(new Option('', v), v))
  if (!options) node.dir = 'auto'
  node.name = key
  node.value = value
  node.required = true
  label.append(node)
  root.append(label)
}
function edit(title, fields, save) {
  localized($('heading'), title)
  $('fields').replaceChildren()
  for (const f of fields) field($('fields'), ...f)
  $('dialog').showModal()
  $('dialog').querySelector('form').onsubmit = async (e) => {
    e.preventDefault()
    const b = e.submitter
    b.disabled = true
    try {
      await save(Object.fromEntries(new FormData(e.target)))
      $('dialog').close()
      await refresh()
    } catch (err) {
      localized($('heading'), () => problem(err.message))
    } finally {
      b.disabled = false
    }
  }
}
$('close').onclick = () => $('dialog').close()
const attrs = (r) => [
  ['priority', r.priority || 'Medium', ['High', 'Medium', 'Low']],
  ['label', r.label || 'Feature'],
  ['assignee', r.assignee || current.user, current.members],
]
$('add').onclick = () =>
  edit('New issue', [['title', ''], ...attrs({})], async (b) => {
    selected = (await api('issues', 'POST', b)).id
    $('q').value = ''
  })
$('save').onclick = () =>
  edit(
    'Save private view',
    [
      ['name', ''],
      ['filter', $('q').value],
    ],
    (b) => api('views', 'POST', b),
  )
async function refresh() {
  const n = ++seq
  const data = await api('issues?q=' + encodeURIComponent($('q').value))
  if (n !== seq) return
  current = data
  localized($('message'), '')
  $('list').replaceChildren()
  $('views').replaceChildren()
  $('detail').replaceChildren()
  $('team').replaceChildren()
  $('save').hidden = !data.enabled
  if (data.enabled)
    for (const view of await api('views')) {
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
            $('q').value = view.filter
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
  if (!data.rows.some((r) => r.id === selected)) selected = data.rows[0]?.id
  for (const r of data.rows) {
    const row = button('', async () => {
      selected = r.id
      await refresh()
      $('detail').focus()
    })
    row.className = 'row' + (selected === r.id ? ' active' : '')
    row.append(
      el('small', () => '⁦#' + digits(r.id) + '⁩ / ' + t(r.status) + ' · ' + t(r.priority)),
      el('strong', () => (r.id <= 4 ? t(r.title) : r.title)),
      el('small', () => (r.id <= 4 ? t(r.label) : r.label) + ' · ' + r.assignee),
    )
    $('list').append(row)
  }
  if (!selected) {
    localized($('message'), 'No matching issues.')
    return
  }
  const r = await api('issues/' + selected)
  if (n !== seq) return
  const d = $('detail')
  d.tabIndex = -1
  d.append(el('h2', () => (r.id <= 4 ? t(r.title) : r.title)))
  if ([r.assignee, 'Ada'].includes(data.user))
    d.append(
      button('Edit issue', () =>
        edit(
          'Edit issue',
          [['status', r.status, ['Open', 'In progress', 'In review', 'Done']], ...attrs(r)],
          (b) => api('issues/' + r.id, 'PATCH', { ...b, version: r.version }),
        ),
      ),
    )
  d.append(el('h3', 'Activity'))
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
  field(form, 'comment', '')
  const post = el('button', 'Post comment')
  post.type = 'submit'
  form.append(post)
  form.onsubmit = async (e) => {
    e.preventDefault()
    post.disabled = true
    try {
      await api('issues/' + r.id + '/comments', 'POST', { note: form.elements.comment.value })
      await refresh()
    } finally {
      post.disabled = false
    }
  }
  d.append(form)
}
$('q').oninput = refresh
$('user').onchange = async () => {
  await api('session', 'POST', { name: $('user').value })
  selected = null
  await refresh()
}
try {
  csrf = (await (await fetch('/api/token')).json()).csrf
  await $('user').onchange()
} catch (e) {
  localized($('message'), () => problem(e.message))
}
