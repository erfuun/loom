import { readdirSync, copyFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { verifyDocs } from './policy.ts'
for (const path of readdirSync('.', { recursive: true }).map((p) =>
  String(p).replaceAll('\\', '/'),
)) {
  if (/(^|\/)(dist|node_modules|test-results|\.loom)\//.test(path)) continue
  if (/\.[cm]?jsx?$/.test(path)) throw Error('Unchecked application source ' + path)
  if (
    process.argv[2] !== 'check' &&
    (/\.(?:m?js|tsx?|html|css|json|md|svg|woff2)$/.test(path) || path.endsWith('/LICENSE')) &&
    !path.startsWith('test/')
  ) {
    mkdirSync(dirname('dist/' + path), { recursive: true })
    copyFileSync(path, 'dist/' + path)
  }
}
if (process.argv[2] !== 'check') for (const path of ['.', 'reference']) verifyDocs(path)
