import test from 'node:test'
import assert from 'node:assert/strict'
import { parseBlocks, parseInlineTokens } from '../markdown-parse.ts'

test('parses headings, bullet lists, nested lists, ordered lists, code blocks, and tables', () => {
  const sample = [
    '# Risks, Mitigations & Rollback',
    '',
    '- **Concurrent last-unit race**: Mitigated by SQLite `BEGIN IMMEDIATE` transaction.',
    '  - Nested check `available_count > 0`',
    '- **Rollback**: Restore `/data` backup.',
    '',
    '1. First step',
    '2. Second step',
    '',
    '```sql',
    'BEGIN IMMEDIATE;',
    '```',
    '',
    '| Column | Type |',
    '| --- | --- |',
    '| code | TEXT |',
  ].join('\n')

  const blocks = parseBlocks(sample)
  assert.equal(blocks[0]?.type, 'heading')
  assert.deepEqual(blocks[0], {
    type: 'heading',
    level: 1,
    text: 'Risks, Mitigations & Rollback',
  })
  assert.equal(blocks[1]?.type, 'list')
  if (blocks[1]?.type === 'list') {
    assert.equal(blocks[1].ordered, false)
    assert.equal(blocks[1].items.length, 2)
    assert.equal(blocks[1].items[0]?.children.length, 1)
    assert.equal(blocks[1].items[0]?.children[0]?.text, 'Nested check `available_count > 0`')
  }
  assert.equal(blocks[2]?.type, 'list')
  if (blocks[2]?.type === 'list') {
    assert.equal(blocks[2].ordered, true)
    assert.equal(blocks[2].items.length, 2)
  }
  assert.deepEqual(blocks[3], { type: 'code', text: 'BEGIN IMMEDIATE;' })
  assert.deepEqual(blocks[4], {
    type: 'table',
    headers: ['Column', 'Type'],
    rows: [['code', 'TEXT']],
  })
})

test('parses inline bold, italic, code, and safe links while rejecting unsafe URL schemes', () => {
  const tokens = parseInlineTokens(
    'Use **SQLite** with `available_count > 0`, *strict* [docs](https://example.com) and [bad](javascript:alert(1))',
  )
  assert.deepEqual(tokens, [
    { type: 'text', text: 'Use ' },
    { type: 'strong', children: [{ type: 'text', text: 'SQLite' }] },
    { type: 'text', text: ' with ' },
    { type: 'code', text: 'available_count > 0' },
    { type: 'text', text: ', ' },
    { type: 'em', children: [{ type: 'text', text: 'strict' }] },
    { type: 'text', text: ' ' },
    {
      type: 'link',
      href: 'https://example.com',
      children: [{ type: 'text', text: 'docs' }],
    },
    { type: 'text', text: ' and [bad](javascript:alert(1))' },
  ])
})
