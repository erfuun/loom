// The showcase has its own bilingual UI. Studio stays a standalone classroom example.
export const messages = {
  fa: {
    title: 'رزرو استودیوی رادیو',
    hint: 'یک ساعت برای فردا انتخاب کنید. زمان‌ها به وقت جهانی هستند.',
    submit: 'رزرو استودیو',
    saved: 'رزرو شد',
    finalize: 'تأیید نهایی',
    confirmed: 'رزرو نهایی شد',
    selected: 'انتخاب شد',
    busy: 'در حال رزرو…',
    taken: 'رزرو شده',
    error: 'وضعیت رزرو را دوباره بررسی کنید.',
  },
  en: {
    title: 'Radio studio booking',
    hint: 'Choose one hour tomorrow. All times are UTC.',
    submit: 'Reserve studio',
    saved: 'Reserved for',
    finalize: 'Confirm reservation',
    confirmed: 'Confirmed for',
    selected: 'Selected',
    busy: 'Reserving…',
    taken: 'Taken',
    error: 'Check availability before trying again.',
  },
}
export const booking = `<!doctype html>
<html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>رزرو استودیوی رادیو</title>
<style>@font-face{font-family:Vazirmatn;src:url('/vazirmatn.woff2') format('woff2')}body{background:#edf0f6;color:#142544}main{max-width:580px;margin:auto;padding:24px 12px}</style></head>
<body><div id="root"></div><script type="module" src="/main.tsx"></script></body></html>`
