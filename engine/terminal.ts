import { existsSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const words = {
  'Project ID (lowercase letters, digits and hyphens, starting with a letter)?':
    'شناسهٔ پروژه را با حرف کوچک لاتین شروع کنید و فقط از حروف کوچک لاتین، رقم و خط تیره استفاده کنید.',
  'Which provider should handle the work? codex / claude / antigravity / opencode / handoff':
    'کدام ابزار را برای انجام کار انتخاب می‌کنید؟ codex / claude / antigravity / opencode / handoff',
  'What do you want to build, who is it for, and what do they need to accomplish?':
    'چه چیزی برای چه کسانی می‌سازید و کاربر باید چه کاری انجام دهد؟',
  'What do you want to build, for whom, and what should they do first?':
    'چه چیزی برای چه کسانی می‌سازید و نخستین کارشان چیست؟',
  'Type run to continue. Configured providers may use paid credits. Enter pauses.':
    'برای ادامه run را بنویسید. ابزارها ممکن است اعتبار مصرف کنند. برای توقف Enter را بزنید.',
  'Answer the questions or revise scope. Enter pauses.':
    'به پرسش‌ها پاسخ دهید یا محدوده را اصلاح کنید. برای توقف Enter را بزنید.',
  'Your name or team alias?': 'نام شما یا نام مستعار تیم چیست؟',
  'What do you want to build, and what would success look like?': 'چه می‌سازید و معیار موفقیت چیست؟',
  'Who will use it? What can each role do?':
    'چه کسانی از آن استفاده می‌کنند و هر نقش چه اختیاراتی دارد؟',
  'What is the most important action, from start to finish?':
    'مهم‌ترین کار کاربر از ابتدا تا پایان چیست؟',
  'What business rule must always hold? What should happen on failure?':
    'کدام قانون باید همیشه رعایت شود؟ در صورت خطا چه اتفاقی بیفتد؟',
  'What data may be stored, who can see it, and when should it expire?':
    'چه داده‌هایی ذخیره شوند، چه کسی آن‌ها را ببیند و چه زمانی حذف شوند؟',
  'What are your budget, hosting and deadline constraints?':
    'چه محدودیت‌هایی برای بودجه، میزبانی و زمان دارید؟',
  'What should it feel like? Any devices, examples or access needs?':
    'چه طراحی، دستگاه‌ها و نیازهای دسترس‌پذیری مدنظر دارید؟',
  'What can wait until a later release?': 'چه مواردی به نسخه‌های بعدی موکول شود؟',
  'Which calendar should each language use?': 'برای هر زبان از چه تقویمی استفاده شود؟',
  'Which time zone applies?': 'منطقهٔ زمانی چیست؟',
  'Which digits should each language use?': 'اعداد هر زبان با کدام رقم‌ها نمایش داده شوند؟',
  'Prices, display and storage currency, precision, conversion, rounding and labels, or none?':
    'اگر قیمت دارید، واحد نمایش و ذخیره، دقت، تبدیل، گرد کردن و برچسب‌ها را تعیین کنید. در غیر این صورت none را بنویسید.',
  'Which Iranian phone, address or postal fields and retention rules apply, or none?':
    'کدام اطلاعات تماس ایرانی، نشانی یا کد پستی لازم است و تا چه زمانی نگهداری می‌شود؟ اگر لازم نیست none را بنویسید.',
  'Choose site visibility (public, private or mixed).':
    'وضعیت دسترسی را با یکی از گزینه‌های public، private یا mixed وارد کنید.',
  'Invalid project ID': 'شناسهٔ پروژه نامعتبر است.',
  'Paused. Run npm start with this ID to resume.':
    'متوقف شد. برای ادامه npm start را با همین شناسه اجرا کنید.',
}
export function terminal(args = process.argv.slice(2)) {
  const dir = process.env.LOOM_HOME || '.loom'
  const pref = join(dir, 'language')
  let lang = existsSync(pref) ? readFileSync(pref, 'utf8') : 'fa'
  const index = args.indexOf('--lang')
  if (index >= 0) {
    lang = args[index + 1]
    if (!['fa', 'en'].includes(lang)) throw Error('--lang fa | en')
    args.splice(index, 2)
    mkdirSync(dir, { recursive: true })
    writeFileSync(pref, lang)
  }
  const fa = lang === 'fa'
  return {
    args,
    fa,
    say: (message: string) =>
      fa && Object.hasOwn(words, message) ? words[message as keyof typeof words] : message,
  }
}
