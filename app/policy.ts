import { execFileSync } from 'node:child_process'
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { ensure } from './store.ts'
export function featureGate(paths: string[]) {
  const tests = (p: string) =>
    /(^|\/)(test|tests|__tests__)\/|(^|[./])(test|spec)\.[cm]?[jt]sx?$/.test(p)
  const docs = (p: string) => /(^|\/)(docs\/.*\.md|README.md|RUNBOOK.md|CHANGELOG.md)$/.test(p)
  const source = paths.some((p: string) => !tests(p) && /\.(?:[cm]?[jt]sx?|html|css|sql)$/.test(p))
  return source
    ? [
        !paths.some(tests) && 'Add behavior tests',
        !paths.some(docs) && 'Update the relevant documentation',
      ].filter(Boolean)
    : []
}
export function verifyDocs(root: string) {
  for (const name of ['README.md', 'RUNBOOK.md']) {
    const s = readFileSync(join(root, name), 'utf8')
    ensure(s.trim(), 'EMPTY_DOC')
    for (const [, href] of s.matchAll(/\]\(([^)]+)\)/g)) {
      if (!/^(https?:|#|mailto:)/.test(href))
        ensure(existsSync(join(root, href.split('#')[0])), 'BROKEN_LINK ' + href)
    }
  }
}
if (import.meta.main) {
  const run = (...args: string[]) =>
    execFileSync('git', args, { encoding: 'utf8' }).split('\0').filter(Boolean)
  const base = process.argv[2]
  const paths = base
    ? run('diff', '--name-only', '--diff-filter=ACMR', '-z', base + '...HEAD')
    : run('diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z')
  const failures = featureGate(paths)
  if (failures.length) {
    console.error(failures.join('\n'))
    process.exitCode = 1
  }
}
