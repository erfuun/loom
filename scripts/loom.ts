import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
import { spawnSync } from 'node:child_process'

import { fileURLToPath } from 'node:url'
import { missingLocale } from '../engine/locale-policy.ts'
import { terminal } from '../engine/terminal.ts'
const prompts = {
  goal: 'What do you want to build, and what would success look like?',
  audience: 'Who will use it? What can each role do?',
  journey: 'What is the most important action, from start to finish?',
  policy: 'What business rule must always hold? What should happen on failure?',
  data: 'What data may be stored, who can see it, and when should it expire?',
  constraints: 'What are your budget, hosting and deadline constraints?',
  design: 'What should it feel like? Any devices, examples or access needs?',
  excluded: 'What can wait until a later release?',
}
const regional = {
  calendar: 'Which calendar should each language use?',
  timezone: 'Which time zone applies?',
  digits: 'Which digits should each language use?',
  pricing:
    'Prices, display and storage currency, precision, conversion, rounding and labels, or none?',
  contacts: 'Which Iranian phone, address or postal fields and retention rules apply, or none?',
  visibility: 'Choose site visibility (public, private or mixed).',
}
const files = ['brief.json', 'decisions.md', 'stack.md', 'spec.md', 'plan.md']
const read = (name: string) => readFileSync('design/' + name, 'utf8')
const save = (name: string, value: unknown) =>
  writeFileSync('design/' + name, JSON.stringify(value, null, 2) + '\n')
function review() {
  const missing = files.filter((f) => !existsSync('design/' + f))
  if (missing.length) throw Error('Still needed in design/ — ' + missing.join(', '))
  const docs = files.map(read)
  const brief = JSON.parse(docs[0])
  for (const field of Object.keys(prompts))
    if (typeof brief[field] !== 'string' || !brief[field].trim()) throw Error('Missing ' + field)
  for (const [i, doc] of docs.entries())
    if (!doc.trim() || /\b(TBD|TODO|UNRESOLVED)\b/i.test(doc))
      throw Error('Resolve open items in ' + files[i])
  if (!/https?:\/\//.test(docs[2])) throw Error('Add source links to stack.md')
  if (!/AC-1\b/.test(docs[3]) || !/AC-1\b/.test(docs[4])) throw Error('Trace AC-1 in spec and plan')
  const digest = createHash('sha256').update(JSON.stringify(docs)).digest('hex')
  // Existing approved briefs predate the structured fields. Any revision needs them.
  const historical =
    existsSync('design/approval.json') && JSON.parse(read('approval.json')).digest === digest
  const studio = process.cwd() === fileURLToPath(new URL('../examples/studio', import.meta.url))
  if (brief.locale || (!historical && !studio)) {
    const missing = missingLocale(brief.locale || {})
    if (missing.length) throw Error('Missing locale settings: ' + missing.join(', '))
  }
  return digest
}
function gate() {
  const digest = review()
  if (!existsSync('design/approval.json') || JSON.parse(read('approval.json')).digest !== digest)
    throw Error('Approval missing or outdated. Review the current documents with the owner.')
  console.log('Approved scope matches ' + digest.slice(0, 12))
}
function run(dir: string, task: string) {
  const npm = process.env.npm_execpath
  const result = spawnSync(
    npm ? process.execPath : 'npm',
    npm ? [npm, 'run', task] : ['run', task],
    {
      cwd: dir,
      stdio: 'inherit',
      shell: !npm && process.platform === 'win32',
    },
  )
  if (result.status !== 0) throw Error(dir + ' failed ' + task)
}
async function main([command, code, ...name]: string[]) {
  switch (command) {
    case 'interview': {
      const { say, fa } = terminal()
      mkdirSync('design', { recursive: true })
      const brief = existsSync('design/brief.json') ? JSON.parse(read('brief.json')) : {}
      const io = createInterface({ input: process.stdin, output: process.stdout })
      try {
        brief.locale ??= {}
        for (const [key, question] of Object.entries({ ...prompts, ...regional })) {
          const target = Object.hasOwn(regional, key) ? brief.locale : brief
          let answer: string
          do {
            answer =
              (
                await io.question(
                  say(question) +
                    (target[key]
                      ? fa
                        ? ' [برای حفظ مقدار قبلی Enter را بزنید]'
                        : ' [Enter to keep ' + target[key] + ']'
                      : '') +
                    ' ',
                )
              ).trim() || target[key]
          } while (!answer)
          target[key] = answer
          save('brief.json', brief)
        }
      } finally {
        io.close()
      }
      console.log(
        'Open your coding assistant and say “Use $web-delivery to refine my brief and prepare a review.”',
      )
      break
    }
    case 'review': {
      const digest = review()
      for (const file of files) console.log('\n—— ' + file + ' ——\n' + read(file))
      console.log('Review ID ' + digest.slice(0, 12))
      break
    }
    case 'approve': {
      const digest = review()
      if (code !== digest.slice(0, 12) || !name.join(' ').trim())
        throw Error('Use npm run approve -- REVIEW_ID OWNER')
      save('approval.json', { digest, owner: name.join(' '), at: new Date().toISOString() })
      gate()
      break
    }
    case 'gate':
      gate()
      break
    case 'verify':
      for (const task of ['check', 'test']) run('examples/studio', task)
      if (existsSync('app') || existsSync('design/approval.json')) {
        gate()
        for (const path of ['app/README.md', 'app/RUNBOOK.md'])
          if (!readFileSync(path, 'utf8').trim()) throw Error('Missing documentation ' + path)
        for (const task of ['format:check', 'lint', 'check', 'test', 'build']) run('app', task)
      }
      break
    default:
      throw Error('Expected interview, review, approve, gate or verify')
  }
}
main(process.argv.slice(2)).catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
