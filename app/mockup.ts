export type MockupViewport = 'desktop' | 'mobile'

export type MockupToken =
  | { type: 'text'; text: string }
  | { type: 'input' }
  | { type: 'meter'; filled: number; total: number }
  | { type: 'warn'; text: string }
  | { type: 'out'; text: string }
  | { type: 'search'; text: string }
  | { type: 'cta'; text: string }
  | { type: 'chip'; text: string }

export type WireframeMockup = {
  caption: string
  header: MockupToken[][]
  columns: MockupToken[][][][]
}

export const MOCKUP_CSP =
  "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src 'self' data:; frame-ancestors 'self'"

export function sanitizeMockupHtml(html: string): string {
  return html
    .replace(/<(script|iframe|object|embed|meta|link|base|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|iframe|object|embed|meta|link|base|noscript)\b[^>]*\/?>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(
      /(href|src|action|formaction)\s*=\s*(?:"\s*(?:javascript:|https?:|\/\/)[^"]*"|'\s*(?:javascript:|https?:|\/\/)[^']*')/gi,
      '$1="#"',
    )
    .replace(/url\(\s*['"]?\s*(?:https?:|\/\/|javascript:)[^)]*\)/gi, 'none')
}

export function buildWorkerMockupHtml(rawMockup: string, language: 'fa' | 'en'): string {
  const clean = sanitizeMockupHtml(rawMockup)
  const dir = language === 'fa' ? 'rtl' : 'ltr'
  return (
    `<!doctype html><html lang="${language}" dir="${dir}"><head>` +
    '<meta charset="utf-8">' +
    `<meta http-equiv="Content-Security-Policy" content="${MOCKUP_CSP}">` +
    '<style>*{box-sizing:border-box}body{margin:0;padding:12px;background:#f5f3ee;color:#162022;font:13px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif}</style>' +
    `</head><body>${clean}</body></html>`
  )
}

export function tokenizeMockupLine(raw: string): MockupToken[] {
  const text = raw.trim()
  if (!text) return []
  const tokens: MockupToken[] = []
  const pattern = /\[([^\]]+)\]|\((Out of stock|Out)\)|\b(OVERDUE)\b/gi
  let last = 0
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0
    const before = text.slice(last, index).trim()
    if (before) tokens.push({ type: 'text', text: before })
    if (match[1] !== undefined) {
      const inner = match[1].trim()
      if (/^_{3,}$/.test(inner)) {
        tokens.push({ type: 'input' })
      } else if (/^[#.]{3,}$/.test(inner)) {
        tokens.push({
          type: 'meter',
          filled: (inner.match(/#/g) ?? []).length,
          total: inner.length,
        })
      } else if (inner === '!' || /overdue/i.test(inner)) {
        tokens.push({ type: 'warn', text: inner })
      } else if (/^search\b/i.test(inner)) {
        tokens.push({ type: 'search', text: inner })
      } else if (
        /^(?:issue|confirm|select|check out|return|mark returned|out|reserve|submit|save)\b/i.test(
          inner,
        )
      ) {
        tokens.push({ type: 'cta', text: inner })
      } else {
        tokens.push({ type: 'chip', text: inner })
      }
    } else if (match[2] !== undefined) {
      tokens.push({ type: 'out', text: match[2] })
    } else if (match[3] !== undefined) {
      tokens.push({ type: 'warn', text: match[3] })
    }
    last = index + match[0].length
  }
  const tail = text.slice(last).trim()
  if (tail) tokens.push({ type: 'text', text: tail })
  return tokens
}

const isBorderLine = (line: string) => /^\s*\+[-+]+\+\s*$/.test(line)
const isDividerLine = (line: string) => /^\s*\|[-+|]+\|\s*$/.test(line)

function splitOuterPipes(line: string): string[] | null {
  const trimmed = line.trim()
  if (!trimmed.startsWith('|') || !trimmed.endsWith('|')) return null
  const inner = trimmed.slice(1, -1)
  const cols: string[] = []
  let depth = 0
  let cur = ''
  for (const ch of inner) {
    if (ch === '[') depth++
    else if (ch === ']' && depth > 0) depth--
    if (ch === '|' && depth === 0) {
      cols.push(cur)
      cur = ''
    } else {
      cur += ch
    }
  }
  cols.push(cur)
  return cols
}

function groupLines(lines: string[]): MockupToken[][][] {
  const groups: MockupToken[][][] = [[]]
  for (const raw of lines) {
    if (raw === '---' || /^[-+\s]+$/.test(raw.trim())) {
      if (groups[groups.length - 1].length) groups.push([])
      continue
    }
    const tokens = tokenizeMockupLine(raw)
    if (tokens.length) groups[groups.length - 1].push(tokens)
  }
  return groups.filter((g) => g.length > 0)
}

export function parseWireframeMockup(wireframe: string, conceptName: string): WireframeMockup {
  const lines = wireframe.replaceAll('\r\n', '\n').split('\n')
  const bodyLines: string[] = []
  let caption = ''
  let sawBox = false

  for (const line of lines) {
    if (isBorderLine(line)) {
      sawBox = true
      bodyLines.push('---BORDER---')
      continue
    }
    if (!sawBox && line.trim()) {
      caption = line.trim()
      continue
    }
    if (sawBox) bodyLines.push(line)
  }

  if (!sawBox) {
    return {
      caption: '',
      header: [[{ type: 'text', text: conceptName }]],
      columns: [groupLines(lines)],
    }
  }

  const sections: string[][] = [[]]
  for (const line of bodyLines) {
    if (line === '---BORDER---') {
      if (sections[sections.length - 1].length) sections.push([])
      continue
    }
    sections[sections.length - 1].push(line)
  }
  const nonEmpty = sections.filter((s) => s.length > 0)
  const headerSection = nonEmpty[0] ?? []
  const contentSections = nonEmpty.slice(1)

  const header = headerSection
    .map((line) => {
      const cols = splitOuterPipes(line)
      return tokenizeMockupLine(cols ? cols.join(' ') : line)
    })
    .filter((row) => row.length > 0)

  let twoColRows = 0
  for (const sec of contentSections) {
    for (const line of sec) {
      if (isDividerLine(line)) continue
      const cols = splitOuterPipes(line)
      if (cols && cols.length === 2) twoColRows++
    }
  }

  if (twoColRows >= 2) {
    const left: string[] = []
    const right: string[] = []
    for (const sec of contentSections) {
      for (const line of sec) {
        if (isDividerLine(line)) {
          left.push('---')
          right.push('---')
          continue
        }
        const cols = splitOuterPipes(line)
        if (cols && cols.length === 2) {
          left.push(cols[0])
          right.push(cols[1])
        } else if (cols) {
          left.push(cols.join(' '))
        }
      }
      left.push('---')
      right.push('---')
    }
    return { caption, header, columns: [groupLines(left), groupLines(right)] }
  }

  const single: string[] = []
  for (const sec of contentSections) {
    for (const line of sec) {
      if (isDividerLine(line)) {
        single.push('---')
        continue
      }
      const cols = splitOuterPipes(line)
      single.push(cols ? cols.join(' ') : line)
    }
    single.push('---')
  }
  return { caption, header, columns: [groupLines(single)] }
}
