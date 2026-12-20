import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { digest } from './protocol.mjs'

export function archive(root, browser, round, attempt) {
  const dir = join(root, 'visual', String(round), String(attempt))
  mkdirSync(dir, { recursive: true })
  const captures = []
  if (!browser?.length) throw Error('Missing visual evidence')
  for (const shot of browser) {
    const { key, width } = shot
    if (!/^(chromium|firefox|webkit)-(fa|en)-(375|768|1440)-AC-[1-9]\d*$/.test(key))
      throw Error('Invalid screenshot name')
    for (const part of ['before', 'after']) {
      const path = shot?.[part]?.path
      if (!path) throw Error('Missing visual evidence ' + key + ' ' + width + ' ' + part)
      const bytes = readFileSync(path)
      if (
        bytes.length < 24 ||
        bytes.toString('hex', 0, 8) !== '89504e470d0a1a0a' ||
        bytes.readUInt32BE(16) !== width
      )
        throw Error('Invalid screenshot ' + path)
      const dest = join(dir, key + '-' + part + '.png')
      writeFileSync(dest, bytes)
      captures.push({ key: key + '-' + part, path: dest, hash: digest(bytes.toString('base64')) })
    }
  }
  return captures
}
export function verifyCaptures(captures) {
  if (!captures.length || captures.length % 36 !== 0) throw Error('Missing visual evidence')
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
export function assess(captures, baseline) {
  const findings = []
  if (baseline) {
    verifyCaptures(baseline)
    const expected = new Set(baseline.map((item) => item.key))
    if (
      expected.size !== baseline.length ||
      captures.length !== expected.size ||
      captures.some((item) => !expected.has(item.key))
    )
      throw Error('Missing accepted visual reference')
  }
  for (const image of captures) {
    const old = baseline?.find((c) => c.key === image.key)
    if (old && old.hash !== image.hash)
      findings.push({
        location: image.key,
        severity: 'blocking',
        observation: 'Unexpected visual difference',
        fix: 'Restore the reviewed layout or revise the design scope',
      })
  }
  return {
    comparison: baseline
      ? 'Compared against accepted layout'
      : 'First render. Stability verified by paired captures.',
    findings,
  }
}
