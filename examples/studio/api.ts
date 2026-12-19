import { Hono } from 'hono'
import { DatabaseSync } from 'node:sqlite'

export function createApp(path: string, now=()=>new Date()) {
  const db = new DatabaseSync(path)
  db.exec('CREATE TABLE IF NOT EXISTS sessions (slot TEXT PRIMARY KEY)')
  const app = new Hono()
  function schedule() {
    const date = now()
    date.setUTCDate(date.getUTCDate()+1)
    const day = date.toISOString().slice(0,10)
    db.prepare('DELETE FROM sessions WHERE slot < ?').run(day)
    return ['09','10','11','12','13','14','15','16'].map(hour=>day+'T'+hour+':00:00Z')
  }
  app.get('/api/slots', c=>{
    const slots = schedule()
    const booked = new Set(db.prepare('SELECT slot FROM sessions').all().map(row=>row.slot))
    c.header('Cache-Control','no-store')
    return c.json(slots.map(slot=>({slot,available:!booked.has(slot)})))
  })
  app.post('/api/bookings',async c=>{
    if(c.req.header('content-type')?.split(';')[0] !== 'application/json')
      return c.json({error:'Expected JSON'},415)
    const body = await c.req.json().catch(()=>null)
    if(!body || typeof body !== 'object' || !('slot' in body) || typeof body.slot !== 'string' || !schedule().includes(body.slot)) return c.json({error:'Choose a time for tomorrow.'},400)
    const result=db.prepare('INSERT INTO sessions(slot) VALUES (?) ON CONFLICT(slot) DO NOTHING').run(body.slot)
    if(!result.changes) return c.json({error:'Someone just booked that time. Choose another.'},409)
    return c.json({slot:body.slot},201)
  })
  return {app,close:()=>db.close()}
}
