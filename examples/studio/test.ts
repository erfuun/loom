import test from 'node:test'
import assert from 'node:assert/strict'
import {createApp} from './api.ts'
test('AC-1 only one reservation wins, AC-2 invalid slots fail, AC-3 date rolls over',async t=>{
  let day='2026-12-31'
  const {app,close}=createApp(':memory:',()=>new Date(day))
  t.after(close)
  const list=async()=>await (await app.request('/api/slots')).json() as {slot:string,available:boolean}[]
  const book=(slot:string)=>app.request('/api/bookings',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({slot})})
  const slots=await list()
  assert.equal(slots.length,8)
  const {slot}=slots[0]
  assert.equal(slot,'2027-01-01T09:00:00Z')
  assert.equal((await book('invalid')).status,400)
  const responses=await Promise.all([book(slot),book(slot)])
  assert.deepEqual(responses.map(r=>r.status).sort(),[201,409])
  assert.equal((await list())[0].available,false)
  day='2027-01-01'
  assert.equal((await book(slot)).status,400)
  assert.ok((await list()).every(s=>s.available))
})
