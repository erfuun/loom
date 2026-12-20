export type InlineToken =
  | { type: 'text'; text: string }
  | { type: 'code'; text: string }
  | { type: 'strong'; children: InlineToken[] }
  | { type: 'em'; children: InlineToken[] }
  | { type: 'link'; href: string; children: InlineToken[] }

export type ListItem = { text: string; children: ListItem[]; ordered?: boolean }

export type Block =
  | { type: 'heading'; level: number; text: string }
  | { type: 'code'; text: string }
  | { type: 'hr' }
  | { type: 'quote'; lines: string[] }
  | { type: 'list'; ordered: boolean; items: ListItem[] }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'paragraph'; text: string }

export const safeUrl = (url: string) => /^(https?:|mailto:)/i.test(url.trim())

export function parseInlineTokens(text: string): InlineToken[] {
  const tokens: InlineToken[] = []
  const pushText = (value: string) => {
    const prev = tokens.at(-1)
    if (prev?.type === 'text') prev.text += value
    else tokens.push({ type: 'text', text: value })
  }
  const pattern = /`([^`]+)`|\*\*([^*]+)\*\*|__([^_]+)__|\*([^*\n]+)\*|\[([^\]]+)\]\(([^)\s]+)\)/g
  let last = 0
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0
    if (index > last) pushText(text.slice(last, index))
    if (match[1] !== undefined) {
      tokens.push({ type: 'code', text: match[1] })
    } else if (match[2] !== undefined || match[3] !== undefined) {
      tokens.push({ type: 'strong', children: parseInlineTokens(match[2] ?? match[3]) })
    } else if (match[4] !== undefined) {
      tokens.push({ type: 'em', children: parseInlineTokens(match[4]) })
    } else if (match[5] !== undefined && match[6] !== undefined) {
      const href = match[6]
      if (safeUrl(href)) {
        tokens.push({ type: 'link', href, children: parseInlineTokens(match[5]) })
      } else {
        pushText(match[0])
      }
    }
    last = index + match[0].length
  }
  if (last < text.length) pushText(text.slice(last))
  return tokens
}

const isTableSeparator = (line: string) =>
  /^\s*\|?(?:\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?\s*$/.test(line)

const splitTableRow = (line: string) =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim())

const listMatch = (line: string) => line.match(/^(\s*)(?:([-*+])|(\d+)\.)\s+(.*)$/)

function isBlockStart(lines: string[], index: number) {
  const line = lines[index]
  if (!line.trim()) return true
  if (/^\s*```/.test(line)) return true
  if (/^\s*#{1,6}\s+/.test(line)) return true
  if (/^\s*(?:[-*_]\s*){3,}$/.test(line)) return true
  if (/^\s*>\s?/.test(line)) return true
  if (listMatch(line)) return true
  if (line.includes('|') && index + 1 < lines.length && isTableSeparator(lines[index + 1]))
    return true
  return false
}

export function parseBlocks(source: string): Block[] {
  const lines = source.replaceAll('\r\n', '\n').split('\n')
  const blocks: Block[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]
    if (!line.trim()) {
      i++
      continue
    }

    if (/^\s*```/.test(line)) {
      const codeLines: string[] = []
      i++
      while (i < lines.length && !/^\s*```/.test(lines[i])) {
        codeLines.push(lines[i])
        i++
      }
      if (i < lines.length) i++
      blocks.push({ type: 'code', text: codeLines.join('\n') })
      continue
    }

    const heading = line.match(/^\s*(#{1,6})\s+(.*?)\s*#*$/)
    if (heading) {
      blocks.push({ type: 'heading', level: heading[1].length, text: heading[2] })
      i++
      continue
    }

    if (/^\s*(?:[-*_]\s*){3,}$/.test(line)) {
      blocks.push({ type: 'hr' })
      i++
      continue
    }

    if (/^\s*>\s?/.test(line)) {
      const quoteLines: string[] = []
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ''))
        i++
      }
      blocks.push({ type: 'quote', lines: quoteLines })
      continue
    }

    if (line.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(line)
      i += 2
      const rows: string[][] = []
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        rows.push(splitTableRow(lines[i]))
        i++
      }
      blocks.push({ type: 'table', headers, rows })
      continue
    }

    const firstList = listMatch(line)
    if (firstList) {
      const baseIndent = firstList[1].length
      const ordered = Boolean(firstList[3])
      const items: ListItem[] = []
      while (i < lines.length) {
        const m = listMatch(lines[i])
        if (!m) break
        const indent = m[1].length
        const itemOrdered = Boolean(m[3])
        if (indent <= baseIndent && itemOrdered !== ordered) break
        if (indent > baseIndent && items.length > 0) {
          const parent = items[items.length - 1]
          parent.ordered = itemOrdered
          parent.children.push({ text: m[4], children: [] })
        } else {
          items.push({ text: m[4], children: [] })
        }
        i++
      }
      blocks.push({ type: 'list', ordered, items })
      continue
    }

    const paraLines: string[] = []
    while (i < lines.length && !isBlockStart(lines, i)) {
      paraLines.push(lines[i].trim())
      i++
    }
    if (paraLines.length) blocks.push({ type: 'paragraph', text: paraLines.join(' ') })
  }

  return blocks
}
