import { fileURLToPath } from 'node:url'
import { consoleServer } from './controller.ts'
export { consoleServer }
if (import.meta.main) {
  const port = Number(process.env.PORT || 14310)
  const root =
    process.env.LOOM_HOME || fileURLToPath(new URL('../.loom/workspace/', import.meta.url))
  consoleServer(root).listen(port, process.env.CONTAINER === '1' ? '0.0.0.0' : '127.0.0.1', () =>
    console.log(JSON.stringify({ event: 'ready', url: 'http://127.0.0.1:' + port })),
  )
}
