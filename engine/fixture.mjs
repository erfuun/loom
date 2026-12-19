import { read, lanes } from './protocol.mjs'
import { booking, messages } from './booking.mjs'
const sample = (file) => read('../examples/studio/' + file)
export const idea = 'A campus radio booth booking service for tomorrow. Local classroom demo only.'
export const fixture = async (role, input) => {
  const report = { report: sample('design/decisions.md'), questions: [] }
  const pkg = JSON.parse(sample('package.json'))
  if (role === 'product') {
    report.locale = {
      calendar: 'Gregorian',
      timezone: 'UTC',
      digits: 'Persian in fa, Latin in en',
      pricing: 'none',
      contacts: 'none',
      visibility: 'private',
    }
    return input.answers.length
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
      })),
    }
  if (role === 'research')
    return {
      ...report,
      report: sample('design/stack.md'),
      sources: ['https://hono.dev/docs/getting-started/nodejs'],
      packages: Object.entries(pkg.dependencies).map(([name, version]) => ({ name, version })),
    }
  if (role === 'lead')
    return {
      spec: sample('design/spec.md'),
      plan: sample('design/plan.md'),
      contract: 'GET /api/slots, POST /api/bookings, GET /health, web/index.html',
      risks: 'Anonymous reservations for demonstration only.',
      questions: [],
      criteria: ['Unique time', 'Reject invalid input', 'UTC rollover'].map((scenario, i) => ({
        id: 'AC-' + (i + 1),
        scenario,
        proof: 'tests/test.ts',
      })),
    }
  const files = {
    web: { 'web/index.html': booking, 'web/messages.json': JSON.stringify(messages) },
    server: {
      'server/api.ts': sample('api.ts'),
      'server/server.ts': sample('server.ts')
        .replace('./public/', '../web/')
        .replace(
          "app.get('/',",
          "app.get('/vazirmatn.woff2',c=>c.body(readFileSync(new URL('../web/vazirmatn.woff2',import.meta.url)),200,{'Content-Type':'font/woff2'}))\napp.get('/',",
        ),
    },
    tests: {
      'tests/journey.json': JSON.stringify([
        { action: 'click', selector: '#slots button:first-child' },
        { action: 'click', selector: '#confirm' },
        { action: 'text', selector: '#status', value: 'Reserved for', fa: 'رزرو شد' },
      ]),
      'tests/test.ts': sample('test.ts').replace('./api.ts', '../server/api.ts'),
    },
    ops: { 'ops/RUNBOOK.md': sample('design/plan.md') },
    integrate: {
      'package.json': JSON.stringify(
        {
          name: 'studio',
          private: true,
          type: 'module',
          dependencies: pkg.dependencies,
          scripts: {
            check: 'node --check server/server.ts && node --check server/api.ts',
            test: 'node --test tests/test.ts',
            build: 'node build.mjs',
            start: 'node server/server.ts',
          },
        },
        null,
        2,
      ),
      'build.mjs':
        "import {readFileSync,writeFileSync} from 'node:fs';writeFileSync('web/index.html',readFileSync('web/index.html','utf8').trim())",
      'README.md': 'Run npm ci and npm start with Node 24. Use DB_PATH for persistent storage.',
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
  const fail = role === 'quality' && !input.files['server/server.ts'].includes("'/health'")
  return {
    verdict: fail ? 'repair' : 'pass',
    evidence: 'Scripted fixture looking for the health route.',
    issues: fail ? ['server/server.ts missing GET /health'] : [],
  }
}
