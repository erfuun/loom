import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { digest } from './protocol.mjs'

export function archive(root, browser, round, attempt) {
  const dir = join(root, 'visual', String(round), String(attempt))
  mkdirSync(dir, { recursive: true })
  const captures = []
  for (const lang of ['fa', 'en'])
    for (const width of [375, 768, 1440]) {
      const shot = browser?.find((b) => b.lang === lang && b.width === width)
      for (const part of ['before', 'after']) {
        const path = shot?.[part]?.path
        if (!path) throw Error('Missing visual evidence ' + lang + ' ' + width + ' ' + part)
        const bytes = readFileSync(path)
        if (
          bytes.length < 24 ||
          bytes.toString('hex', 0, 8) !== '89504e470d0a1a0a' ||
          bytes.readUInt32BE(16) !== width
        )
          throw Error('Invalid screenshot ' + path)
        const dest = join(dir, lang + '-' + width + '-' + part + '.png')
        writeFileSync(dest, bytes)
        captures.push({ path: dest, hash: digest(bytes.toString('base64')) })
      }
    }
  return captures
}
export function verifyCaptures(captures) {
  if (captures.length !== 12) throw Error('Missing visual evidence')
  for (const c of captures)
    if (digest(readFileSync(c.path).toString('base64')) !== c.hash)
      throw Error('Changed screenshot ' + c.path)
}
// Text only. Concept copy comes from an untrusted worker.
export function conceptSheet(experience) {
  const { task, concepts, recommended, rationale, acceptance } = experience
  return [
    'طراحی تجربه · Design review',
    task,
    ...concepts.map((c, i) =>
      [
        '─'.repeat(48),
        i + 1 + '  ' + c.name + (recommended === c.name ? '   ★ پیشنهاد · Recommended' : ''),
        c.fa,
        c.en,
        'مسیر · Navigation',
        c.navigation,
        'نمای دسکتاپ · Desktop',
        c.desktop,
        'نمای موبایل · Mobile',
        c.mobile,
        'تعامل · Interaction',
        c.interaction,
        'تایپوگرافی · Typography',
        c.typography,
        'محدودیت · Tradeoff',
        c.tradeoff,
      ].join('\n'),
    ),
    '─'.repeat(48),
    'پیشنهاد · Recommendation',
    recommended,
    rationale,
    'معیار پذیرش · Acceptance',
    ...acceptance,
  ]
    .join('\n')
    .replace(/\p{Cc}/gu, (c) => (c === '\n' ? c : ' '))
}
