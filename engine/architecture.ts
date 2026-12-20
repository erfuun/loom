import { posix } from 'node:path'
import { isBuiltin } from 'node:module'
import { parseSync } from 'vite'
import { required } from './policy.ts'
export function architecture(files: Record<string, string>) {
  const pkg = JSON.parse(files['package.json'])
  for (const name of required)
    if (!pkg.dependencies?.[name] && !pkg.devDependencies?.[name])
      throw Error('Missing architecture dependency ' + name)
  const sources = Object.keys(files).filter((k) => /\.[cm]?[jt]sx?$/.test(k))
  const graph = new Map<string, string[]>()
  for (const file of Object.keys(files)) {
    if (
      file.endsWith('tsconfig.json') ||
      file.endsWith('.d.ts') ||
      (file.endsWith('.html') && /<script(?![^>]*\bsrc\s*=)|\son\w+\s*=/i.test(files[file]))
    )
      throw Error('Unchecked configuration or inline code ' + file)
  }
  for (const path of sources) {
    const parsed = parseSync(path, files[path])
    if (parsed.errors.length || parsed.module.dynamicImports.length)
      throw Error('Unresolved syntax or dynamic dependency ' + path)
    const edges = [
      ...parsed.module.staticImports.map((i) => i.moduleRequest.value),
      ...parsed.module.staticExports.flatMap((e) =>
        e.entries.flatMap((i) => (i.moduleRequest ? [i.moduleRequest.value] : [])),
      ),
    ]
    graph.set(
      path,
      edges.map((spec) => {
        const lane = path.split('/')[0]
        if (!spec.startsWith('.')) {
          if (
            (lane === 'web' || lane === 'contracts') &&
            (isBuiltin(spec) || spec.startsWith('@hono/node-server'))
          )
            throw Error('Server import in ' + path)
          return spec
        }
        const target = posix.join(posix.dirname(path), spec)
        const group = target.split('/')[0]
        const injected = target === 'loom-locale.ts' && (lane === 'server' || lane === 'tests')
        if (
          (!Object.hasOwn(files, target) && !injected) ||
          !(group === lane || group === 'contracts' || lane === 'tests' || injected)
        )
          throw Error('Invalid feature import ' + path + ' -> ' + target)
        return target
      }),
    )
    const code = files[path]
    if (
      !/\.tsx?$/.test(path) ||
      /@ts-(ignore|nocheck|expect-error)|\b(?:as|:)\s*any\b|\b(?:test|it|describe)\.(?:only|skip|todo)\b/.test(
        code,
      )
    )
      throw Error('Unchecked or skipped source ' + path)
  }
  const stack = new Set<string>(),
    done = new Set<string>()
  function visit(path: string) {
    if (stack.has(path)) throw Error('Circular feature import ' + path)
    if (done.has(path)) return
    stack.add(path)
    for (const next of graph.get(path) ?? []) visit(next)
    stack.delete(path)
    done.add(path)
  }
  for (const path of sources) visit(path)
  for (const [dir, dependency] of [
    ['web/', '@mantine/core'],
    ['server/', 'hono'],
    ['contracts/', 'zod'],
  ]) {
    if (!sources.some((p) => p.startsWith(dir) && graph.get(p)?.includes(dependency)))
      throw Error('Missing ' + dir + dependency)
  }
}
