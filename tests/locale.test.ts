import test from 'node:test'
import assert from 'node:assert/strict'
import { missingLocale, validateCatalog, iranianContact } from '../engine/locale-policy.ts'
import { fixture } from '../engine/fixture.ts'
import { check } from '../engine/protocol.ts'
test('AC-24 scope requires explicit commercial and regional decisions', async () => {
  const p = await fixture('product', { answers: ['fixture'] })
  assert.ok('locale' in p && p.locale)
  assert.deepEqual(missingLocale(p.locale), [])
  assert.deepEqual(missingLocale({ ...p.locale, pricing: 'unknown', contacts: '' }), [
    'pricing',
    'contacts',
  ])
  assert.throws(
    () => check('product', { ...p, locale: { ...p.locale, calendar: 'pending' } }),
    /calendar/,
  )
})
test('AC-24 synthetic contact fields handle international notation and preserve address and postal code', () => {
  assert.equal(iranianContact('phone', '۰۹۱۲ ۰۰۰ ۰۰۰۰'), '+989120000000')
  assert.equal(iranianContact('phone', '+98 912 000 0000'), '+989120000000')
  assert.equal(iranianContact('postalCode', '۰۱۲۳۴۵۶۷۸۹'), '0123456789')
  const address = 'شهر نمونه، کوچهٔ نیم‌فاصله، پلاک ۴'
  assert.equal(iranianContact('address', address), address)
  for (const [key, bad] of [
    ['phone', '123'],
    ['postalCode', '012345'],
    ['address', '  '],
  ])
    assert.throws(() => iranianContact(key, bad))
})
test('AC-25 missing and blank translations block delivery', () => {
  const fa = { save: 'ذخیره' },
    en = { save: 'Save' }
  validateCatalog({ fa, en })
  assert.throws(() => validateCatalog({ fa, en: {} }), /save/)
  assert.throws(() => validateCatalog({ fa: { save: ' ' }, en }), /save/)
})
