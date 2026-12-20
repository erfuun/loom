import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildWorkerMockupHtml,
  MOCKUP_CSP,
  parseWireframeMockup,
  sanitizeMockupHtml,
} from '../mockup.ts'

test('sanitizes worker mockup HTML by stripping scripts, iframes, event handlers, and external URLs', () => {
  const dirty =
    '<div onclick="alert(1)" style="background:url(https://evil.test/bg.png)">' +
    '<script>alert(2)</script><iframe src="https://evil.test"></iframe>' +
    '<a href="javascript:alert(3)">Click</a><strong>Safe</strong></div>'
  const clean = sanitizeMockupHtml(dirty)
  assert.doesNotMatch(clean, /<script/i)
  assert.doesNotMatch(clean, /<iframe/i)
  assert.doesNotMatch(clean, /onclick=/i)
  assert.doesNotMatch(clean, /javascript:/i)
  assert.doesNotMatch(clean, /https:\/\/evil\.test/i)
  assert.match(clean, /<strong>Safe<\/strong>/)
})

test('parses two-column desktop wireframe and single-column mobile wireframe with pipes inside brackets', () => {
  const desktop = [
    'Desktop 1280px',
    '+-------------------------------------------+',
    '| MEDIA LAB DESK   [!] 1 Overdue  [EN / فا] |',
    '+------------------------+------------------+',
    '| [Equipment (12)]       | CHECK-OUT SLIP   |',
    '| [Search gear...]       | [______________] |',
    '| Sony A7 IV [Select ->] | [ Issue Item ]   |',
    '+------------------------+------------------+',
  ].join('\n')

  const parsedDesktop = parseWireframeMockup(desktop, 'Counter Workbench')
  assert.equal(parsedDesktop.caption, 'Desktop 1280px')
  assert.equal(parsedDesktop.header.length, 1)
  assert.equal(parsedDesktop.columns.length, 2)

  const mobile = [
    'Mobile 375px',
    '+-----------------------------------+',
    '| MEDIA LAB DESK    [14:25] [EN/فا] |',
    '+-----------------------------------+',
    '| Sony A7 IV Kit             #CAM1  |',
    '| [##.] 2 / 3 avail      [Select]   |',
    '+-----------------------------------+',
    '| [ Sony A7 IV (#CAM1) | Check Out ]|',
    '+-----------------------------------+',
  ].join('\n')

  const parsedMobile = parseWireframeMockup(mobile, 'Counter Workbench')
  assert.equal(parsedMobile.columns.length, 1)
  assert.equal(parsedMobile.columns[0].length, 2)
})

test('buildWorkerMockupHtml wraps worker HTML with strict CSP and locale direction', () => {
  const doc = buildWorkerMockupHtml('<section>Hi</section>', 'fa')
  assert.ok(doc.includes(MOCKUP_CSP))
  assert.match(doc, /dir="rtl"/)
  assert.match(doc, /<section>Hi<\/section>/)
})
