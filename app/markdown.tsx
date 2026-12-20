import { Fragment, type ReactNode } from 'react'
import {
  parseBlocks,
  parseInlineTokens,
  type InlineToken,
  type ListItem,
} from './markdown-parse.ts'

function renderInline(tokens: InlineToken[], keyPrefix: string): ReactNode[] {
  return tokens.map((token, idx) => {
    const key = keyPrefix + '-' + idx
    if (token.type === 'text') return <Fragment key={key}>{token.text}</Fragment>
    if (token.type === 'code') {
      return (
        <code key={key} className="aiInlineCode" dir="ltr">
          {token.text}
        </code>
      )
    }
    if (token.type === 'strong')
      return <strong key={key}>{renderInline(token.children, key)}</strong>
    if (token.type === 'em') return <em key={key}>{renderInline(token.children, key)}</em>
    return (
      <a key={key} href={token.href} target="_blank" rel="noreferrer">
        {renderInline(token.children, key)}
      </a>
    )
  })
}

const inline = (text: string, keyPrefix: string) => renderInline(parseInlineTokens(text), keyPrefix)

function renderList(items: ListItem[], ordered: boolean, keyPrefix: string): ReactNode {
  const Tag = ordered ? 'ol' : 'ul'
  return (
    <Tag key={keyPrefix} dir="auto">
      {items.map((item, idx) => {
        const key = keyPrefix + '-' + idx
        return (
          <li key={key} dir="auto">
            {inline(item.text, key)}
            {item.children.length > 0 &&
              renderList(item.children, Boolean(item.ordered), key + '-sub')}
          </li>
        )
      })}
    </Tag>
  )
}

export function Markdown({ text }: { text?: string }) {
  if (!text?.trim()) return null
  const blocks = parseBlocks(text)
  return (
    <div className="aiMarkdown">
      {blocks.map((block, index) => {
        const key = block.type + '-' + index
        if (block.type === 'heading') {
          const level = Math.min(block.level + 2, 6)
          const content = inline(block.text, key)
          if (level === 3) {
            return (
              <h3 key={key} dir="auto">
                {content}
              </h3>
            )
          }
          if (level === 4) {
            return (
              <h4 key={key} dir="auto">
                {content}
              </h4>
            )
          }
          if (level === 5) {
            return (
              <h5 key={key} dir="auto">
                {content}
              </h5>
            )
          }
          return (
            <h6 key={key} dir="auto">
              {content}
            </h6>
          )
        }
        if (block.type === 'code') {
          return (
            <pre key={key} className="aiCodeBlock" dir="ltr">
              <code>{block.text}</code>
            </pre>
          )
        }
        if (block.type === 'hr') return <hr key={key} />
        if (block.type === 'quote') {
          return (
            <blockquote key={key} dir="auto">
              {block.lines.map((line, lineIdx) => (
                <Fragment key={key + '-line-' + lineIdx}>
                  {lineIdx > 0 && <br />}
                  {inline(line, key + '-line-' + lineIdx)}
                </Fragment>
              ))}
            </blockquote>
          )
        }
        if (block.type === 'table') {
          return (
            <div key={key} className="aiTableWrap">
              <table>
                <thead>
                  <tr>
                    {block.headers.map((header, cellIdx) => (
                      <th key={key + '-h-' + cellIdx} dir="auto">
                        {inline(header, key + '-h-' + cellIdx)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row, rowIdx) => (
                    <tr key={key + '-r-' + rowIdx}>
                      {row.map((cell, cellIdx) => (
                        <td key={key + '-r-' + rowIdx + '-c-' + cellIdx} dir="auto">
                          {inline(cell, key + '-r-' + rowIdx + '-c-' + cellIdx)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
        if (block.type === 'list') return renderList(block.items, block.ordered, key)
        return (
          <p key={key} dir="auto">
            {inline(block.text, key)}
          </p>
        )
      })}
    </div>
  )
}
