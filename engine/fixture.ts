import { required } from './policy.ts'
import { read, lanes } from './protocol.ts'
import { booking, messages } from './booking.ts'
const sample = (file: string) => read('../examples/studio/' + file)
export const idea = 'A campus radio booth booking service for tomorrow. Local classroom demo only.'
export const fixture = async (role: string, input: unknown) => {
  const report: { report: string; questions: unknown[]; locale?: Record<string, string> } = {
    report: sample('design/decisions.md'),
    questions: [],
  }
  const versions = JSON.parse(read('../package.json')).devDependencies
  const dependencies = Object.fromEntries(required.map((name) => [name, versions[name]]))
  const journeys = [
    {
      id: 'AC-1',
      routes: [],
      actor: 'student',
      initial: 'free tomorrow',
      read: '/api/slots',
      write: '/api/bookings',
      method: 'POST',
      key: 'slot',
      field: 'available',
      from: 'true',
      to: 'false',
      effects: [
        {
          read: '/api/reservations',
          key: 'slot',
          record: '$selected',
          field: 'state',
          from: '$absent',
          to: 'booked',
        },
      ],
      subsequent: [
        {
          selection: 'same',
          read: '/api/reservations',
          write: '/api/confirmations',
          method: 'POST',
          key: 'slot',
          field: 'state',
          from: 'booked',
          to: 'confirmed',
          effects: [],
          prepare: [],
          submit: '#finalize',
          outcome: '#status',
          error: '[role=alert]',
          fa: 'رزرو نهایی شد',
          en: 'Confirmed for',
        },
      ],
      prepare: [
        { action: 'click', selector: '#slots button:first-child', value: 'first available' },
      ],
      submit: '#confirm',
      outcome: '#status',
      en: 'Reserved for',
      fa: 'رزرو شد',
      error: '[role=alert]',
    },
  ]
  if (role === 'product') {
    report.locale = {
      calendar: 'Gregorian',
      timezone: 'UTC',
      digits: 'Persian in fa, Latin in en',
      pricing: 'none',
      contacts: 'none',
      visibility: 'private',
    }
    return (input as { answers: unknown[] }).answers.length
      ? report
      : {
          ...report,
          questions: [
            {
              question: 'Two students request the same hour. What should the second see?',
              options: ['Decline the duplicate', 'Offer a waitlist'],
              recommendation: 'Decline the duplicate',
              impact: 'A waitlist adds data retention decisions.',
            },
          ],
        }
  }
  if (role === 'experience')
    return {
      ...report,
      report: 'Campus radio booking',
      task: 'Reserve an hour tomorrow',
      recommended: 'Schedule',
      rationale: 'Students can compare free hours between classes.',
      acceptance: ['Available times and reservation result visible without horizontal scrolling'],
      concepts: [
        [
          'Schedule',
          'Hour grid',
          '[Day | hours][Reserve]',
          '[Day] / [hours] / [Reserve]',
          'Choose a free hour',
          'Heavy labels at narrow widths',
          'Bold broadcast sans',
        ],
        [
          'Dial',
          'Frequency dial',
          '[Dial][Time and confirm]',
          '[Time] / [Stepper] / [Confirm]',
          'Step through slots',
          'Harder to compare availability',
          'Tabular digits',
        ],
        [
          'Ticket',
          'Guided form',
          '[Time menu][Ticket preview]',
          '[Select] / [Ticket]',
          'Preview a reservation slip',
          'Adds a confirmation step',
          'Editorial serif',
        ],
      ].map(([name, navigation, desktop, mobile, interaction, tradeoff, typography]) => ({
        name,
        navigation,
        desktop,
        mobile,
        interaction,
        tradeoff,
        typography,
        fa: 'رزرو استودیو',
        en: 'Book studio',
        mockup:
          '<div style="font-family:system-ui,sans-serif;padding:16px;background:#f7f5f0;color:#172121">' +
          `<header style="display:flex;justify-content:space-between;align-items:center;padding-bottom:10px;border-bottom:1px solid #d7d2c8"><strong>${name}</strong><span style="font-size:12px;background:#e0f2ec;color:#0d5c4e;padding:2px 8px;border-radius:99px">رزرو استودیو · Book studio</span></header>` +
          `<div style="margin-top:12px;display:grid;grid-template-columns:1.4fr 1fr;gap:12px"><section style="background:#fff;border:1px solid #d7d2c8;border-radius:10px;padding:12px"><div style="font-size:12px;color:#556">${navigation}</div><div style="margin-top:8px;font-weight:600">${interaction}</div></section><aside style="background:#fff;border:1px solid #d7d2c8;border-radius:10px;padding:12px"><div style="font-size:12px;color:#556">${typography}</div><div style="margin-top:10px;background:#0f6d5e;color:#fff;text-align:center;padding:6px 10px;border-radius:8px;font-size:13px">Reserve</div></aside></div>` +
          '</div>',
      })),
    }
  if (role === 'research')
    return {
      ...report,
      report: sample('design/stack.md'),
      sources: ['https://hono.dev/docs/getting-started/nodejs'],
      packages: Object.entries(dependencies).map(([name, version]) => ({ name, version })),
    }
  if (role === 'lead')
    return {
      journeys,
      spec: sample('design/spec.md'),
      plan: sample('design/plan.md'),
      contract:
        'GET /api/slots, GET /api/reservations, POST /api/bookings, POST /api/confirmations, GET /health, web/index.html',
      risks: 'Anonymous reservations for demonstration only.',
      questions: [],
      criteria: ['Unique time', 'Reject invalid input', 'UTC rollover'].map((scenario, i) => ({
        id: 'AC-' + (i + 1),
        scenario,
        proof: 'tests/test.ts',
      })),
    }
  const files: Record<string, Record<string, string>> = {
    web: {
      'web/main.tsx': read('./blueprint/studio.tsx'),
      'web/index.html': booking,
      'web/messages.json': JSON.stringify(messages),
    },
    server: {
      'server/api.ts':
        "import {booking} from '../contracts/booking.ts'\n" +
        sample('api.ts')
          .replace(
            "app.get('/api/slots'",
            "db.exec('CREATE TABLE IF NOT EXISTS confirmations(slot TEXT PRIMARY KEY)')\napp.post('/api/confirmations',async c=>{const input=booking.safeParse(await c.req.json().catch(()=>null));if(!input.success)return c.json({error:'Invalid slot'},400);const result=db.prepare('INSERT OR IGNORE INTO confirmations SELECT slot FROM sessions WHERE slot=?').run(input.data.slot);if(!result.changes)return c.json({error:'No pending reservation'},409);return c.json(input.data)})\napp.get('/api/reservations',c=>c.json(db.prepare(\"SELECT slot,CASE WHEN slot IN (SELECT slot FROM confirmations) THEN 'confirmed' ELSE 'booked' END AS state FROM sessions\").all()))\napp.get('/api/slots'",
          )
          .replace('if(!body ||', 'if(!booking.safeParse(body).success||!body ||'),
      'server/server.ts': sample('server.ts')
        .replace('./public/', '../web/dist/')
        .replace(
          'import { serve }',
          "import { serveStatic } from '@hono/node-server/serve-static'\nimport { serve }",
        )
        .replace('serve({', "app.use('/assets/*',serveStatic({root:'./web/dist'}))\nserve({")
        .replace(
          "app.get('/',",
          "app.get('/vazirmatn.woff2',c=>c.body(readFileSync(new URL('../web/vazirmatn.woff2',import.meta.url)),200,{'Content-Type':'font/woff2'}))\napp.get('/',",
        ),
    },
    tests: {
      'tests/journey.json': JSON.stringify(journeys),
      'tests/test.ts': sample('test.ts').replace('./api.ts', '../server/api.ts'),
    },
    ops: { 'ops/RUNBOOK.md': sample('design/plan.md') },
    integrate: {
      'contracts/booking.ts':
        "import {z} from 'zod'\nexport const booking=z.strictObject({slot:z.string()})\nexport const slots=z.array(booking.extend({available:z.boolean()}))",
      'package.json': JSON.stringify(
        {
          name: 'studio',
          private: true,
          type: 'module',
          dependencies: dependencies,
          scripts: {
            check: 'node node_modules/typescript/bin/tsc --noEmit',
            test: 'node --test tests/test.ts',
            build: 'node node_modules/vite/bin/vite.js build web',
            start: 'node server/server.ts',
          },
        },
        null,
        2,
      ),
      'README.md':
        'Run npm ci, npm run build and npm start with Node 24. Use DB_PATH for persistent storage.',
    },
  }
  if (role === 'repair')
    files.repair = {
      'server/server.ts': files.server['server/server.ts'].replace(
        "app.get('/',",
        "app.get('/health',c=>c.json({ok:true}))\napp.get('/',",
      ),
    }
  if (lanes.includes(role) || ['integrate', 'repair'].includes(role))
    return {
      summary: role,
      files: Object.entries(files[role]).map(([path, content]) => ({ path, content })),
    }
  if (role === 'visual')
    return {
      comparison: 'Scripted example only. No human visual review.',
      findings: [
        {
          location: 'Schedule',
          severity: 'minor',
          observation: 'Visual judgment outside fixture',
          fix: 'Inspect captures before real delivery',
        },
      ],
    }
  const fail =
    role === 'quality' &&
    !(input as { files: Record<string, string> }).files['server/server.ts'].includes("'/health'")
  return {
    verdict: fail ? 'repair' : 'pass',
    evidence: 'Scripted fixture looking for the health route.',
    issues: fail ? ['server/server.ts missing GET /health'] : [],
  }
}
