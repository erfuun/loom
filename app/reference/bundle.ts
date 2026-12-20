import { build } from 'vite'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
const dir = import.meta.dirname
for (const root of [dir, join(dir, '..')]) {
  const entry = join(root, 'client.tsx')
  if (!existsSync(entry)) continue
  await build({
    logLevel: 'error',
    root,
    configFile: false,
    publicDir: false,
    define: { 'process.env.NODE_ENV': '"production"' },
    build: {
      write: !process.argv.includes('--check'),
      outDir: 'dist/web',
      lib: { entry, formats: ['es'], fileName: () => 'client.js' },
    },
  })
}
