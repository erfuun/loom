import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { catalog, t, searchKey, stamp, digits } from '../reference/public/locale.js'
test('AC-20 both applications translate every static label, prompt and accessible name', () => {
  for (const file of ['../public/index.html', '../reference/public/index.html']) {
    const html = readFileSync(new URL(file, import.meta.url), 'utf8')
    assert.match(html, /<html lang="fa" dir="rtl">/)
    assert.match(html, /name="robots" content="noindex/)
    const screen = readFileSync(
      new URL(file.replace('public/index.html', 'client.tsx'), import.meta.url),
      'utf8',
    )
    assert.match(screen, /data-i18n=/)
    for (const [, key] of screen.matchAll(/data-(?:i18n|hint|label)="([^"]+)"/g)) {
      assert.ok(Object.hasOwn(catalog, key), key)
      assert.equal(t(key, 'en'), key)
      assert.match(t(key, 'fa'), /[\u0600-\u06ff]/, key)
    }
  }
})
test('AC-22 Persian New Year starts at Tehran midnight in both displays', () => {
  const time = '2026-03-20T21:00:00Z'
  assert.match(stamp(time, 'fa'), /۱ فروردین ۱۴۰۵/)
  assert.match(stamp(time, 'en'), /March 21, 2026/)
  assert.match(stamp('2026-03-20T20:29:59Z', 'fa'), /۱۴۰۴/)
  assert.equal(stamp('not a date', 'en'), '—')
  assert.equal(digits('42', 'fa'), '۴۲')
})
test('AC-23 normalized searches leave the original text untouched', () => {
  const q = 'مي‌روم كالا ۱۲٣'
  assert.equal(searchKey(q), searchKey('می روم کالا 123'))
  assert.equal(q, 'مي‌روم كالا ۱۲٣')
})
