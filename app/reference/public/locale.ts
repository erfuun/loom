export function searchKey(text: unknown) {
  return String(text)
    .normalize('NFC')
    .toLowerCase()
    .replace(/[يى]/g, 'ی')
    .replaceAll('ك', 'ک')
    .replace(/[۰-۹٠-٩]/g, (c) => String(c.charCodeAt(0) & 15))
    .replace(/[\s\u200c]+/gu, '')
}
export let language = 'fa'
export function digits(v: unknown, lang = language) {
  return lang === 'fa' ? String(v).replace(/\d/g, (c) => '۰۱۲۳۴۵۶۷۸۹'[Number(c)]) : String(v)
}
const dates = Object.fromEntries(
  ['en', 'fa'].map((lang) => [
    lang,
    new Intl.DateTimeFormat(
      lang === 'fa' ? 'fa-IR-u-ca-persian-nu-arabext' : 'en-US-u-ca-gregory-nu-latn',
      { timeZone: 'Asia/Tehran', dateStyle: 'long', timeStyle: 'short' },
    ),
  ]),
)
export function stamp(value: string | number, lang = language) {
  const d = new Date(value)
  return value == null || !Number.isFinite(d.getTime()) ? '—' : dates[lang].format(d)
}
export const catalog: Record<string, string> = {
  'Recorded rehearsal': 'گزارش تمرین ثبت‌شده',
  'Separate from this change': 'نتایج تمرین محلی، مستقل از وضعیت این درخواست',
  Baseline: 'نسخهٔ پایه',
  'Fault introduced': 'پس از خطا',
  Repair: 'اصلاح',
  Skipped: 'اجرا نشد',
  Commit: 'کامیت',
  Stage: 'مرحله',
  Board: 'تابلو',
  List: 'فهرست',
  Design: 'طراحی',
  'Load more': 'نمایش بیشتر',
  'Back to board': 'بازگشت به تابلو',
  'No issues here': 'درخواستی در این ستون نیست',
  'Sample workspace': 'فضای کار نمونه',
  Completed: 'تکمیل‌شده',
  'Stage evidence': 'شواهد مرحله',
  'No records yet': 'هنوز رویدادی ثبت نشده است',
  'Select an issue': 'یک درخواست انتخاب کنید',
  'Approve the scope to start development.': 'برای شروع توسعه، محدودهٔ کار را تأیید کنید.',
  'Create a worktree and run checks.': 'یک شاخهٔ کاری بسازید و آزمون‌ها را اجرا کنید.',
  'Pass checks and publish a pull request.':
    'آزمون‌ها را با موفقیت اجرا و درخواست ادغام را منتشر کنید.',
  'Obtain independent approval and merge.': 'تأیید مستقل بگیرید و تغییرات را ادغام کنید.',
  'Record a scope for this issue.': 'محدودهٔ این درخواست را ثبت کنید.',
  'Close evidence': 'بستن شواهد',
  'Latest event': 'آخرین رویداد',
  Failed: 'ناموفق',
  'Activity history': 'تاریخچهٔ فعالیت‌ها',
  'Inspect stages': 'بررسی مراحل',
  'Save a search or status separately.': 'جست‌وجو و وضعیت را جداگانه ذخیره کنید.',
  local: 'محلی',
  'All issues': 'همه',
  'Manage team': 'مدیریت تیم',
  'Draft saved in this tab': 'پیش‌نویس در این زبانه ذخیره شد',
  'No activity yet': 'هنوز فعالیتی ثبت نشده است.',
  'Write a comment…': 'دیدگاه خود را بنویسید…',
  'Loom · Change workspace': 'لوم · فضای کار تغییرات',
  'Thread · Project tracker': 'ترد · پیگیری پروژه',
  'Change workspace': 'فضای کار تغییرات',
  'Open tracker ↗': 'پیگیری پروژه ↖',
  Local: 'محلی',
  REPOSITORY: 'مخزن',
  'Import GitHub issues': 'دریافت درخواست‌ها از گیت‌هاب',
  Issues: 'درخواست‌ها',
  'Filter issues': 'جست‌وجوی درخواست‌ها',
  'Search issues or labels': 'جست‌وجوی درخواست یا برچسب',
  'Issue list': 'فهرست درخواست‌ها',
  '← All issues': 'همهٔ درخواست‌ها →',
  'Loading workspace…': 'در حال بارگذاری فضای کار…',
  'Review action': 'بررسی عملیات',
  Close: 'بستن',
  'Local rehearsal': 'تمرین محلی',
  'LOCAL REHEARSAL': 'تمرین محلی',
  GITHUB: 'گیت‌هاب',
  'No matching issues.': 'درخواستی با این مشخصات پیدا نشد.',
  'No issues imported': 'درخواستی دریافت نشده است',
  'Import an issue from the selected repository.': 'از مخزن انتخاب‌شده یک درخواست دریافت کنید.',
  'Save my Needs review filter': 'ذخیرهٔ فیلتر «نیازمند بررسی»',
  'Restore focus after editing an issue': 'بازگرداندن تمرکز پس از ویرایش درخواست',
  'Keep comments after a restart': 'حفظ دیدگاه‌ها پس از راه‌اندازی دوباره',
  'Document recovery after a failed rollout': 'مستندسازی بازیابی پس از انتشار ناموفق',
  'Save a private “Needs review” filter for the current tracker user.':
    'کاربر بتواند فیلتر «نیازمند بررسی» را به‌صورت خصوصی ذخیره کند.',
  'Sharing filters with other users.': 'اشتراک‌گذاری فیلترها با دیگران.',
  'Ada can save a filter. Jo cannot read it. A restart preserves it.':
    'آدا بتواند فیلتر ذخیره کند. جو آن را نبیند. فیلتر پس از راه‌اندازی دوباره باقی بماند.',
  'Document private views and empty results in the tracker guide.':
    'نماهای خصوصی و حالت بدون نتیجه را در راهنمای پیگیری پروژه توضیح دهید.',
  'Restore the previous verified image and preserve the SQLite volume.':
    'نسخهٔ تأییدشدهٔ قبلی را بازیابی کنید و داده‌های SQLite را نگه دارید.',
  'Scope review': 'بررسی محدودهٔ کار',
  Outcome: 'نتیجهٔ مورد انتظار',
  'Out of scope': 'خارج از محدوده',
  'Acceptance tests': 'آزمون‌های پذیرش',
  'Documentation impact': 'تغییرات مستندات',
  'Risk and rollback': 'ریسک و بازگشت به نسخهٔ قبل',
  'Submit scope': 'ثبت محدودهٔ کار',
  'Revise scope and reset approval': 'اصلاح محدوده و لغو تأیید قبلی',
  'View issue on GitHub': 'مشاهدهٔ درخواست در گیت‌هاب',
  'View pull request': 'مشاهدهٔ درخواست ادغام',
  Scope: 'محدوده',
  Develop: 'توسعه',
  Checks: 'آزمون‌ها',
  Review: 'بررسی',
  Release: 'انتشار',
  'Next action': 'گام بعدی',
  'Approve scope': 'تأیید محدوده',
  'Create worktree': 'ایجاد شاخهٔ کاری',
  'Run checks': 'اجرای آزمون‌ها',
  'Begin repair': 'شروع اصلاح',
  'Recheck repair': 'آزمون دوباره پس از اصلاح',
  'Publish PR': 'ایجاد درخواست ادغام',
  'Sync reviews': 'به‌روزرسانی بررسی‌ها',
  'Merge PR': 'ادغام تغییرات',
  'Verify merged commit': 'بررسی تغییرات ادغام‌شده',
  'Deploy locally': 'اجرای نسخهٔ محلی',
  'Roll back': 'بازگشت به نسخهٔ قبل',
  'Publication is disabled. Use a write-enabled private sandbox to continue.':
    'انتشار غیرفعال است. برای ادامه به مخزن آزمایشی خصوصی با دسترسی نوشتن نیاز دارید.',
  'Commit the corrected filter and rerun all nine checks.':
    'اصلاح فیلتر را ثبت کنید و هر ۹ آزمون را دوباره اجرا کنید.',
  'Commit the intentionally faulty saved-view change inside this local fixture. The privacy test should fail.':
    'در این تمرین محلی، نسخه‌ای با خطای عمدی ثبت می‌شود. آزمون حریم خصوصی باید خطا را تشخیص دهد.',
  'Review the scope below. Approval applies only to this revision.':
    'محدودهٔ زیر را بررسی کنید. تأیید فقط برای همین نسخه است.',
  'Incident reason': 'دلیل رخداد',
  'Repair limit reached. Review the failures and revise the scope.':
    'تعداد مجاز اصلاحات به پایان رسید. خطاها را بررسی و محدوده را بازبینی کنید.',
  Passed: 'موفق',
  'Review diff': 'مشاهدهٔ تفاوت‌ها',
  'Independent review': 'بررسی مستقل',
  Activity: 'فعالیت‌ها',
  Evidence: 'شواهد',
  'Cancel change': 'لغو تغییر',
  'Release history and incidents': 'تاریخچهٔ انتشار و رخدادها',
  'Import issues': 'دریافت درخواست‌ها',
  'Loading GitHub issues…': 'در حال دریافت درخواست‌های گیت‌هاب…',
  'No issues on this page.': 'در این صفحه درخواستی وجود ندارد.',
  'Next page': 'صفحهٔ بعد',
  intake: 'دریافت‌شده',
  scoped: 'آمادهٔ تأیید',
  approved: 'تأییدشده',
  implementing: 'در حال توسعه',
  failed: 'ناموفق',
  repair: 'اصلاح',
  blocked: 'متوقف',
  passing: 'آزمون‌ها موفق',
  pr: 'درخواست ادغام',
  changes: 'نیازمند تغییر',
  reviewed: 'بررسی‌شده',
  merged: 'ادغام‌شده',
  verified: 'تأیید نهایی',
  active: 'فعال',
  'rolled back': 'بازگردانی‌شده',
  cancelled: 'لغوشده',
  scope: 'محدوده',
  approve: 'تأیید',
  start: 'شروع',
  check: 'آزمون',
  publish: 'انتشار',
  sync: 'همگام‌سازی',
  merge: 'ادغام',
  deploy: 'استقرار',
  rollback: 'بازگردانی',
  cancel: 'لغو',
  import: 'دریافت',
  'Local operator': 'مسئول محلی',
  format: 'قالب‌بندی',
  lint: 'تحلیل کد',
  syntax: 'نحو',
  tests: 'آزمون‌ها',
  build: 'ساخت',
  audit: 'ممیزی',
  docs: 'مستندات',
  browser: 'مرورگر',
  accessibility: 'دسترس‌پذیری',
  'Design team': 'تیم طراحی',
  'Demo identity': 'کاربر آزمایشی',
  'WORKSPACE / PROJECT 01': 'فضای کار / پروژهٔ ۰۱',
  'Team issues': 'درخواست‌های تیم',
  'Search issues': 'جست‌وجوی درخواست‌ها',
  'Search title, status, label or person': 'جست‌وجوی عنوان، وضعیت، برچسب یا فرد',
  'Save view': 'ذخیرهٔ نما',
  '+ New issue': '+ درخواست جدید',
  'Issue details': 'جزئیات درخواست',
  Edit: 'ویرایش',
  Cancel: 'لغو',
  Save: 'ذخیره',
  'New issue': 'درخواست جدید',
  'Edit issue': 'ویرایش درخواست',
  'Save private view': 'ذخیرهٔ نمای خصوصی',
  Name: 'نام',
  Filter: 'فیلتر',
  Label: 'برچسب',
  Assignee: 'مسئول',
  Status: 'وضعیت',
  Priority: 'اولویت',
  Title: 'عنوان',
  Comment: 'دیدگاه',
  'Post comment': 'ارسال دیدگاه',
  'Created issue': 'ایجاد درخواست',
  Open: 'باز',
  'In progress': 'در حال انجام',
  'In review': 'در حال بررسی',
  Done: 'انجام‌شده',
  High: 'زیاد',
  Medium: 'متوسط',
  Low: 'کم',
  Feature: 'قابلیت',
  Accessibility: 'دسترس‌پذیری',
  Bug: 'خطا',
  Docs: 'مستندات',
  Reliability: 'پایداری',
  'Add a saved Needs review view': 'افزودن نمای ذخیره‌شدهٔ «نیازمند بررسی»',
  'Verify keyboard navigation': 'بررسی پیمایش با صفحه‌کلید',
  'Keep filters after refresh': 'حفظ فیلترها پس از بارگذاری مجدد',
  'Document the backup procedure': 'مستندسازی فرایند پشتیبان‌گیری',
  'Delete view': 'حذف نما',
  Add: 'افزودن',
  Remove: 'حذف',
  Confirm: 'تأیید',
  'Saving…': 'در حال ذخیره…',
  'Working on': 'در حال انجام',
  'Refresh to retry.': 'برای تلاش دوباره صفحه را تازه کنید.',
  'Interactive confirmation required': 'تأیید تعاملی لازم است',
  Cancelled: 'لغو شد',
  Type: 'بنویسید',
  'to confirm': 'برای تأیید',
  'Invalid entry': 'مقدار نامعتبر است',
  'Connection failed': 'ارتباط برقرار نشد',
  'Action failed': 'عملیات انجام نشد',
  'Complete this field.': 'این قسمت را تکمیل کنید.',
  'Review required fields.': 'قسمت‌های الزامی را بررسی کنید.',
  'Add behavior tests': 'آزمون رفتاری اضافه کنید',
  'Update the relevant documentation': 'مستندات مرتبط را به‌روز کنید',
  'Check failed': 'آزمون ناموفق بود',
  'Skipped because browser check failed': 'به دلیل خطای آزمون مرورگر اجرا نشد',
}
const errors: Record<string, string[]> = {
  DUPLICATE_NAME: ['This name is already in use.', 'این نام قبلاً استفاده شده است.'],
  INVALID_TEXT: ['Enter valid text.', 'متن معتبر وارد کنید.'],
  INVALID_OPTION: ['Select a valid option.', 'یک گزینهٔ معتبر انتخاب کنید.'],
  LOGIN_REQUIRED: ['Select a user.', 'کاربر را انتخاب کنید.'],
  STALE_VERSION: [
    'Another edit was saved. Refresh to retry.',
    'تغییر دیگری ذخیره شد. صفحه را تازه کنید.',
  ],
  DENIED: ['Access denied.', 'دسترسی مجاز نیست.'],
  STALE_SCOPE: ['Scope changed. Review it again.', 'محدوده تغییر کرده است. دوباره بررسی کنید.'],
  RATE_LIMITED: [
    'Rate limit reached. Try again later.',
    'تعداد درخواست‌ها بیش از حد مجاز است. بعداً تلاش کنید.',
  ],
  GITHUB_UNAVAILABLE: ['GitHub unavailable.', 'گیت‌هاب در دسترس نیست.'],
  BUSY: ['A job is running.', 'عملیاتی در حال انجام است.'],
  NO_COMPATIBLE_RELEASE: [
    'No compatible release or missing reason.',
    'نسخهٔ سازگاری وجود ندارد یا دلیل وارد نشده است.',
  ],
}
export function t(key = '', lang = language) {
  return lang === 'fa' && Object.hasOwn(catalog, key) ? catalog[key] : key
}
export function problem(code = '', lang = language) {
  if (code?.startsWith('REQUIRED ')) return t('Review required fields.', lang)
  const pair = errors[code]
  if (Array.isArray(pair)) return pair[lang === 'fa' ? 1 : 0]
  return (
    t(/^[A-Z_]+$/.test(code) ? 'Action failed' : 'Connection failed', lang) +
    ' ' +
    (/^[A-Z_]+$/.test(code) ? code : '') +
    ' ' +
    t('Refresh to retry.', lang)
  )
}
const renders = new WeakMap<HTMLElement, () => void>()
export function bind<T extends HTMLElement>(node: T, render: (node: T) => void) {
  renders.set(node, () => render(node))
  node.dataset.localized = ''
  render(node)
  return node
}
export function localized<T extends HTMLElement>(node: T, key: string | (() => string)) {
  return bind(node, (n) => {
    n.textContent = typeof key === 'function' ? key() : t(key)
  })
}
export function init() {
  const apply = (lang: string) => {
    for (const input of document.querySelectorAll<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >('input,textarea,select'))
      input.setCustomValidity('')
    language = lang
    const html = document.documentElement
    html.lang = lang
    document.dispatchEvent(new Event('localechange'))
    html.dir = lang === 'fa' ? 'rtl' : 'ltr'
    for (const n of document.querySelectorAll<HTMLElement>('[data-i18n]'))
      n.textContent = t(n.dataset.i18n)
    for (const n of document.querySelectorAll<HTMLElement>('[data-label]'))
      n.setAttribute('aria-label', t(n.dataset.label))
    for (const n of document.querySelectorAll<HTMLInputElement>('[data-hint]'))
      n.placeholder = t(n.dataset.hint)
    for (const n of document.querySelectorAll<HTMLElement>('[data-localized]')) renders.get(n)?.()
    for (const b of document.querySelectorAll<HTMLElement>('.switch')) {
      b.textContent = lang === 'fa' ? 'English' : 'فارسی'
      b.lang = lang === 'fa' ? 'en' : 'fa'
    }
  }
  for (const b of document.querySelectorAll<HTMLElement>('.switch'))
    b.onclick = () => {
      const next = language === 'fa' ? 'en' : 'fa'
      localStorage.setItem('language', next)
      apply(next)
    }
  document.addEventListener(
    'invalid',
    (event) => {
      if (
        event.target instanceof HTMLElement &&
        'validity' in event.target &&
        (event.target as HTMLInputElement).validity.valueMissing
      )
        (event.target as HTMLInputElement).setCustomValidity(t('Complete this field.'))
    },
    true,
  )
  document.addEventListener('input', (event) =>
    (event.target as HTMLInputElement).setCustomValidity?.(''),
  )
  apply(localStorage.getItem('language') === 'en' ? 'en' : 'fa')
}
