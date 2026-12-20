// Synthetic release backlog. Never seed a persistent database.
const stories = [
  ['Restore focus after closing the photo viewer', 'بازگشت فوکوس پس از بستن گالری'],
  ['Retain filters after signing in', 'حفظ فیلترها بعد از ورود'],
  ['Document how to undo a release', 'راهنمای بازگشت به نسخهٔ قبل'],
  ['Keep postal codes starting with zero', 'حفظ صفر ابتدای کد پستی'],
  ['Handle expired verification links', 'مدیریت پیوندهای تأیید منقضی'],
  ['Make the archive searchable', 'جست‌وجو در بایگانی'],
  ['Compare the two type scales', 'مقایسهٔ دو مقیاس تایپوگرافی'],
  ['Preserve unsent replies offline', 'حفظ پاسخ‌های ارسال‌نشده در حالت آفلاین'],
  ['Improve contrast on map pins', 'بهبود کنتراست نشانگرهای نقشه'],
  ['Test the new year boundary', 'آزمون لحظهٔ تحویل سال'],
  ['Explain the empty inbox', 'راهنمای صندوق ورودی خالی'],
  ['Shorten the notification digest', 'خلاصه‌سازی اعلان‌های هفتگی'],
  ['Verify RTL arrow keys', 'آزمون جهت کلیدها در چیدمان راست‌به‌چپ'],
  ['Localize share previews', 'ترجمهٔ پیش‌نمایش اشتراک‌گذاری'],
  ['Group activity by Tehran date', 'گروه‌بندی فعالیت‌ها بر اساس تاریخ تهران'],
  [
    'Keep changes when the connection drops while switching from the editor to a preview in another language',
    'حفظ تغییرات هنگام قطع اتصال در زمان جابه‌جایی از ویرایشگر به پیش‌نمایش در زبانی دیگر',
  ],
  ['Test sorting by newest comment', 'آزمون مرتب‌سازی بر اساس آخرین دیدگاه'],
  ['Announce search result counts', 'اعلام تعداد نتایج جست‌وجو برای صفحه‌خوان'],
  ['Export a printable itinerary', 'خروجی چاپی برنامهٔ سفر'],
  ['Add a compact calendar', 'طراحی تقویم فشرده'],
  ['Keyboard navigation for tabs', 'پیمایش زبانه‌ها با صفحه‌کلید'],
  ['Fix API timeout in PR #42', 'رفع خطای مهلت پاسخ API در PR #42'],
  ['Use inclusive language in alerts', 'بازنویسی متن هشدارها'],
  ['Refresh the city illustration', 'بازطراحی تصویر شهر'],
  ['Audit mobile tap targets', 'بررسی اندازهٔ دکمه‌ها در موبایل'],
  ['Improve Persian search suggestions', 'بهبود پیشنهادهای جست‌وجوی فارسی'],
  ['Design the saved places map', 'طراحی نقشهٔ مکان‌های ذخیره‌شده'],
  ['Unify profile icons', 'هماهنگ‌سازی آیکون‌های پروفایل'],
  ['Test date picker with Persian digits', 'آزمون انتخاب تاریخ با ارقام فارسی'],
  ['Polish the booking confirmation', 'بهبود صفحهٔ تأیید رزرو'],
  ['Add a night route to the Tehran guide', 'افزودن مسیر شب‌گردی به راهنمای تهران'],
  ['Design a cover for the spring collection', 'طراحی جلد مجموعهٔ بهاری'],
]
const notes = [
  ['Ready for a final check on mobile.', 'برای بازبینی نهایی در موبایل آماده است.'],
  [
    'I added a small-screen example for comparison.',
    'برای مقایسه یک نمونه با صفحهٔ کوچک اضافه کردم.',
  ],
  ['Please check both language versions.', 'لطفاً هر دو نسخهٔ زبانی را بررسی کنید.'],
  ['Approved after the keyboard walkthrough.', 'پس از آزمون با صفحه‌کلید تأیید شد.'],
]
export function populate(db: import('node:sqlite').DatabaseSync) {
  const titles = new Map()
  const comments = new Map()
  const labels = [
    'Accessibility',
    'Bug',
    'Docs',
    'Feature',
    'Bug',
    'Feature',
    'Design',
    'Bug',
    'Accessibility',
    'Feature',
    'Design',
    'Docs',
    'Accessibility',
    'Feature',
    'Feature',
    'Bug',
    'Feature',
    'Accessibility',
    'Feature',
    'Design',
    'Accessibility',
    'Bug',
    'Docs',
    'Design',
    'Accessibility',
    'Feature',
    'Design',
    'Design',
    'Feature',
    'Design',
    'Docs',
    'Design',
  ]
  const insert = db.prepare('INSERT INTO issues VALUES(NULL,?,?,?,?,?,1)')
  const post = db.prepare('INSERT INTO history VALUES(NULL,?,?,?,?)')
  for (const [i, [title, fa]] of stories.entries()) {
    const owner = ['Sam', 'Jo', 'Ada'][i % 3]
    const id = insert.run(
      title,
      ['Done', 'In review', 'In progress', 'Open'][i % 4],
      ['High', 'Low', 'Medium', 'High', 'Medium'][i % 5],
      owner,
      labels[i],
    ).lastInsertRowid
    titles.set(id, fa)
    for (let j = 0; j < 1 + (i % 3); j++) {
      const [msg, translated] = notes[j === i % 3 && i % 4 === 0 ? 3 : (i + j) % 3]

      const event = post.run(
        id,
        j === 0 && i === 0 ? 'Mina' : j % 2 ? 'Ada' : owner,
        msg,
        Date.UTC(2026, 2, 1 + i, 8 + j),
      )
      comments.set(event.lastInsertRowid, translated)
      db.prepare('INSERT INTO activity_type VALUES(?,?)').run(event.lastInsertRowid, 'comment')
    }
  }
  return { titles, comments }
}
