import { serve } from '@hono/node-server'
import { readFileSync } from 'node:fs'
import { createApp } from './api.ts'
const {app}=createApp(process.env.DB_PATH ?? 'studio.sqlite')
const html=readFileSync(new URL('./public/index.html',import.meta.url),'utf8')
app.get('/',c=>c.html(html))
serve({fetch:app.fetch,hostname:process.env.HOST ?? '127.0.0.1',port:3000},()=>console.log('Studio on port 3000'))
