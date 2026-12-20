import { fixture } from './fixture.ts'
import { read } from './protocol.ts'
import { booking } from './booking.ts'

const copy = {
  fa: {
    title: 'مرکز پردازش سفارش',
    hint: 'یک سفارش را برای بررسی موجودی انتخاب کنید.',
    choose: 'انتخاب سفارش',
    allocate: 'بررسی موجودی',
    reserve: 'رزرو کالا',
    station: 'تخصیص میز',
    release: 'ارسال به بسته‌بندی',
    backorder: 'ثبت در صف تأمین',
    allocated: 'موجودی بررسی شد',
    reserved: 'کالا رزرو شد',
    assigned: 'میز آماده است',
    released: 'آمادهٔ بسته‌بندی',
    queued: 'در صف تأمین',
    retry: 'عملیات انجام نشد. دوباره تلاش کنید.',
    ready: 'موجود',
    empty: 'ناموجود',
    pending: 'در انتظار بررسی',
    desk: 'میز بسته‌بندی',
    stock: 'موجودی کالا',
    wait: 'پس از رزرو کالا و تخصیص میز، سفارش را به بسته‌بندی بفرستید.',
    busy: 'در حال ثبت…',
  },
  en: {
    title: 'Order fulfillment',
    hint: 'Choose an order to check stock.',
    choose: 'Select order',
    allocate: 'Check stock',
    reserve: 'Reserve item',
    station: 'Assign station',
    release: 'Release to packing',
    backorder: 'Create backorder',
    allocated: 'Stock checked',
    reserved: 'Item reserved',
    assigned: 'Station assigned',
    released: 'Ready for packing',
    queued: 'Backordered',
    retry: 'Action failed. Please try again.',
    ready: 'In stock',
    empty: 'Out of stock',
    pending: 'Awaiting review',
    desk: 'Packing station',
    stock: 'Inventory',
    wait: 'Reserve the item and assign a station before releasing this order.',
    busy: 'Saving…',
  },
}
function step(action: string, to: keyof typeof copy.en, from = 'allocated', field = 'state') {
  return {
    read: '/api/orders',
    key: 'id',
    field,
    from,
    to,
    method: 'POST',
    write: '/api/' + action,
    prepare: [],
    effects: [],
    submit: '#' + action,
    outcome: '#' + action + '-result',
    error: '#' + action + '-error',
    fa: copy.fa[to],
    en: copy.en[to],
  }
}
const follow = (...args: Parameters<typeof step>) => ({ ...step(...args), selection: 'same' })
const select = (id: string) => [{ selector: '#order-' + id, action: 'click', value: id }]
export const fulfillment = {
  id: 'AC-1',
  actor: 'Warehouse operator',
  initial: 'Two pending orders with different availability',
  ...step('allocate', 'allocated', 'pending'),
  subsequent: [],
  routes: [
    {
      name: 'stock',
      field: 'available',
      equals: 'true',
      prepare: select('A'),
      parallel: [
        follow('reserve', 'reserved', 'pending', 'inventory'),
        follow('station', 'assigned', 'pending', 'station'),
      ],
      finish: [follow('release', 'released')],
    },
    {
      name: 'shortage',
      field: 'available',
      equals: 'false',
      prepare: select('B'),
      parallel: [],
      finish: [follow('backorder', 'queued')],
    },
  ],
}
export async function warehouse(role: string, input: unknown) {
  const base = await fixture(role, input)
  const spec =
    'Allocate orders. Backorder shortages. Require both a reserved item and a packing station before release. Reject duplicates and early release.'
  if (role === 'product')
    return {
      ...base,
      report: spec,
      questions: (input as { answers: unknown[] }).answers.length
        ? []
        : [
            {
              question: 'What blocks release?',
              options: ['Both tasks required', 'Inventory only'],
              recommendation: 'Both tasks required',
              impact: 'Avoid releasing an order without a station.',
            },
          ],
    }
  if (role === 'lead')
    return {
      spec,
      plan: 'Validate stock, exercise concurrent actions and backorders in both languages.',
      journeys: [fulfillment],
      contract:
        'GET /api/orders and POST /api/{allocate,reserve,station,release,backorder} with id. Persist state in SQLite.',
      risks: 'Synthetic local data only.',
      questions: [],
      criteria: [{ id: 'AC-1', scenario: spec, proof: 'tests/test.ts' }],
    }
  if (role === 'experience' && 'concepts' in base && base.concepts)
    return {
      ...base,
      report: spec,
      task: 'Release orders',
      recommended: 'Queue',
      rationale: 'Keep both tasks visible.',
      acceptance: [spec],
      concepts: base.concepts.map((c, i) => ({
        ...c,
        name: ['Queue', 'Board', 'Checklist'][i],
        navigation: ['Select order', 'Select lane', 'Step through list'][i],
        interaction: ['Independent actions', 'Move card', 'Complete tasks'][i],
        desktop: ['List and tasks', 'Columns', 'Task rail'][i],
        mobile: ['Stacked tiles', 'Swipe lanes', 'Task list'][i],
        fa: copy.fa.title,
        en: copy.en.title,
      })),
    }
  if (role === 'visual')
    return {
      comparison: 'Automated warehouse captures',
      findings: [
        {
          location: 'Order queue',
          severity: 'minor',
          observation: 'Synthetic labels only',
          fix: 'Review long order identifiers before live use',
        },
      ],
    }
  if (role === 'ops')
    return {
      summary: role,
      files: [
        {
          path: 'ops/RUNBOOK.md',
          content:
            'Stop service before copying the SQLite file and restoring a backup. Restart and check /health and /api/orders. Synthetic orders only.',
        },
      ],
    }
  if (!('files' in base) || !base.files) return base
  const src = (name: string) => read('./blueprint/warehouse/' + name)
  const files: Record<string, string> = {
    'web/index.html': booking.replace('رزرو استودیوی رادیو', copy.fa.title),
    'web/main.tsx': src('web/main.tsx'),
    'web/messages.json': JSON.stringify(copy),
    'server/api.ts': src('server/api.ts'),
    'tests/test.ts': src('tests/test.ts'),
    'tests/journey.json': JSON.stringify([fulfillment]),
    'contracts/booking.ts': src('contracts/orders.ts'),
  }
  return {
    ...base,
    files: base.files.map(({ path, content }) => ({
      path: path.replace('booking.ts', 'orders.ts'),
      content:
        files[path] ??
        (path === 'package.json' ? content.replace('"studio"', '"warehouse"') : content),
    })),
  }
}
