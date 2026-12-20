// Each setting must come from discovery. Do not infer business rules from the UI language.
export const localeFields = {
  calendar: 'Which calendar should each language display?',
  timezone: 'Which IANA timezone should be used?',
  digits: 'Which numeral system should each language display?',
  pricing:
    'Are there prices? Specify display and storage currencies, precision, rounding, conversion and labels, or none.',
  contacts:
    'Which Iranian contact fields are needed and what formats and retention apply, or none?',
  visibility: 'Classify page visibility. Use exactly public, private or mixed.',
}
export function missingLocale(settings: Record<string, string> = {}) {
  return Object.keys(localeFields).filter(
    (k) =>
      typeof settings[k] !== 'string' ||
      !settings[k].trim() ||
      (k === 'visibility' && !['private', 'public', 'mixed'].includes(settings[k])) ||
      (k === 'pricing' && /^(rial|toman|irr|irt|ریال|تومان|yes|بله)$/i.test(settings[k].trim())) ||
      /^(unknown|pending|unspecified|unresolved|tbd|نامشخص)$/i.test(settings[k].trim()),
  )
}
export function validateCatalog(data: Record<string, Record<string, unknown>>) {
  const { fa, en } = data
  if (
    !fa ||
    !en ||
    Array.isArray(fa) ||
    Array.isArray(en) ||
    typeof fa !== 'object' ||
    typeof en !== 'object'
  )
    throw Error('Provide fa and en catalogs')
  const keys = new Set([...Object.keys(fa), ...Object.keys(en)])
  if (!keys.size) throw Error('Empty locale catalog')
  for (const k of keys)
    for (const lang of ['fa', 'en']) {
      const v = data[lang][k]
      if (typeof v !== 'string' || !v.trim())
        throw Error('Missing ' + lang + ' translation for ' + k)
    }
}
export function latinDigits(value: unknown) {
  return String(value).replace(/[۰-۹٠-٩]/g, (c) => String(c.charCodeAt(0) & 15))
}
export function iranianContact(field: string, value: unknown) {
  if (typeof value !== 'string') throw Error('Contact fields require text')
  const input = latinDigits(value.trim())
  if (field === 'phone') {
    const normalized = input.replace(/[\s()-]/g, '').replace(/^(?:0098|\+98|0)/, '+98')
    if (/^\+98[1-9]\d{9}$/.test(normalized)) return normalized
  }
  if (field === 'postalCode' && /^\d{10}$/.test(input)) return input
  if (field === 'address' && value.trim() && value.length <= 500 && !/\p{Cc}/u.test(value))
    return value
  throw Error('Invalid ' + field)
}
