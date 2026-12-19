# Persian and English delivery rules

## شروع سریع

در نخستین بازدید، زبان پیش‌فرض فارسی است. برای تغییر زبان، دکمهٔ English
یا فارسی را در بالای صفحه یا داخل پنجرهٔ باز انتخاب کنید. انتخاب زبان در مرورگر
برای هر برنامه جداگانه ذخیره می‌شود. هنگام تغییر زبان، متن نوشته‌شده، مورد انتخاب‌شده
و عبارت جست‌وجو حفظ می‌شوند. تاریخ‌های فارسی به تقویم هجری شمسی و تاریخ‌های
انگلیسی به تقویم میلادی، هر دو با ساعت تهران، نمایش داده می‌شوند.

برای جست‌وجو می‌توانید از رقم‌های فارسی، عربی یا لاتین استفاده کنید.
شکل عربی و فارسی ی و ک در جست‌وجو یکسان محسوب می‌شود. متن اصلی و نیم‌فاصله‌ها
هنگام ذخیره تغییر نمی‌کنند. کد و شناسه‌های فنی به زبان اصلی نمایش داده می‌شوند.

## Local controls

Open [Loom](http://127.0.0.1:14310) or [Thread](http://127.0.0.1:14311).
The header and dialogs switch languages without a page reload. The original title,
description, comments, code, API data and Git IDs stay intact. Each origin saves
its own preference. CLI examples follow.

```sh
node app/cli.mjs list --lang fa
node app/cli.mjs list --lang en
npm run loom -- help --lang fa
npm start -- --lang en
```

Interactive commands are for a person at a terminal. Pass --lang again to change
the saved CLI preference. App commands use LOOM_HOME or .loom/workspace. The
workshop CLI uses LOOM_HOME or .loom. PORT overrides a service listener.
Configure TRACKER_PORT on the console to match a different Thread port.
DEPLOY_PORT controls the initial local deployment port, default 14312.

## Scope and checks

Record locale.calendar, timezone, digits, pricing, contacts and visibility in
the product report or the manual brief's locale object. Use public, private or
mixed for visibility. When prices exist, confirm units for display and storage,
precision, labels, conversion and rounding with the owner. Record none when
inapplicable. Do not infer a currency from Persian language. Keep phone,
postal and address fields out of forms unless explicitly needed. Validate strings
on the server and test accepted and rejected inputs. The optional iranianContact
helper normalizes common phone prefixes and digits and checks ten-digit postal text.
It does not verify ownership, postal allocation or actual delivery addresses.

Generated projects supply web/messages.json with flat fa and en objects and
identical nonblank keys. Add a visible data-loom-language control. Host the
included web/vazirmatn.woff2 locally, declare the font as Vazirmatn and retain
the included license. The vendored Arabic variable subset comes from
@fontsource-variable/vazirmatn 5.3.1 under the SIL Open Font License 1.1.
Use HTML language and direction attributes, logical CSS, native controls and
isolated technical strings. For text assertions in tests/journey.json provide
value in English and fa in Persian. Use stable selectors in both languages.

Every check runs on the approved core journey. Both widths and languages require
localized titles and visible text, correct document direction, local Persian font,
no overflow and no serious or critical accessibility findings. Public screens
also need a translated description, canonical URL, separate fa and en alternate
links and a sitemap. Private screens need noindex and access controls.
For mixed visibility, review each route against its intended audience manually.
No crawler rule replaces authorization.

For reference apps, run npm run verify and npm run e2e --prefix app.
Run npm run showcase for generated-site evidence. Screenshots are stored under
app/test-results and .loom/lesson-*/ respectively. Verify reading order,
pronunciation, translation quality, zoom and field error recovery manually.
