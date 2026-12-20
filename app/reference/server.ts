import { tracker } from './tracker.ts'
export { tracker }
if (import.meta.main)
  tracker(
    process.argv.includes('--sample') ? ':memory:' : process.env.DB_PATH || 'tracker.sqlite',
    process.argv.includes('--sample'),
  ).listen(
    Number(process.env.PORT || (process.argv.includes('--sample') ? 14312 : 14311)),
    process.env.CONTAINER === '1' ? '0.0.0.0' : '127.0.0.1',
    () => console.log('Tracker ready'),
  )
