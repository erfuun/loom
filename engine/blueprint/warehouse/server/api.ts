import { Hono } from 'hono'
import { DatabaseSync } from 'node:sqlite'
import { input, orders } from '../contracts/orders.ts'
export function createApp(path: string) {
  const db = new DatabaseSync(path)
  const app = new Hono()
  db.exec(`CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY,available INTEGER NOT NULL,state TEXT DEFAULT 'pending');
 CREATE TABLE IF NOT EXISTS inventory(id TEXT PRIMARY KEY REFERENCES orders(id));
 CREATE TABLE IF NOT EXISTS stations(id TEXT PRIMARY KEY REFERENCES orders(id));
 INSERT OR IGNORE INTO orders(id,available) VALUES('A',1),('B',0),('C',1);`)
  const list = () =>
    orders.parse(
      db
        .prepare(`SELECT id, available,state,
 CASE WHEN id IN (SELECT id FROM inventory) THEN 'reserved' ELSE 'pending' END inventory,
 CASE WHEN id IN (SELECT id FROM stations) THEN 'assigned' ELSE 'pending' END station
 FROM orders ORDER BY id`)
        .all()
        .map((row) => ({ ...row, available: !!row.available })),
    )
  app.get('/api/orders', (c) => c.json(list()))
  const eligible = "SELECT id FROM orders WHERE id=? AND state='allocated' AND available=1"
  const actions = {
    allocate: "UPDATE orders SET state='allocated' WHERE id=? AND state='pending'",
    reserve: 'INSERT OR IGNORE INTO inventory ' + eligible,
    station: 'INSERT OR IGNORE INTO stations ' + eligible,
    release:
      "UPDATE orders SET state='released' WHERE id=? AND state='allocated' AND available=1 AND id IN (SELECT id FROM inventory) AND id IN (SELECT id FROM stations)",
    backorder: "UPDATE orders SET state='queued' WHERE id=? AND state='allocated' AND available=0",
  }
  for (const [action, sql] of Object.entries(actions))
    app.post('/api/' + action, async (c) => {
      const parsed = input.safeParse(await c.req.json().catch(() => null))
      if (!parsed.success) return c.json({ error: 'Invalid order' }, 400)
      if (!db.prepare(sql).run(parsed.data.id).changes)
        return c.json({ error: 'Invalid transition' }, 409)
      return c.json(parsed.data)
    })
  return { app, db }
}
