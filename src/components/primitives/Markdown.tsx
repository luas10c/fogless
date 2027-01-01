import type { ReactNode } from 'react'

export interface MarkdownProps {
  content: string
  className?: string
}

function isSafeHref(url: string): boolean {
  const trimmed = url.trim().toLowerCase()
  return (
    trimmed.startsWith('https://')
    || trimmed.startsWith('http://')
    || trimmed.startsWith('/')
    || trimmed.startsWith('#')
    || trimmed.startsWith('mailto:')
  )
}

function renderInline(text: string): ReactNode[] {
  const nodes: ReactNode[] = []
  const pattern
    = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g
  let last = 0
  let match = pattern.exec(text)
  let key = 0

  while (match !== null) {
    if (match.index > last) {
      nodes.push(text.slice(last, match.index))
    }
    const raw = match[0]
    if (raw.startsWith('`')) {
      nodes.push(<code key={key++}>{raw.slice(1, -1)}</code>)
    } else if (raw.startsWith('**')) {
      nodes.push(<strong key={key++}>{raw.slice(2, -2)}</strong>)
    } else if (raw.startsWith('*')) {
      nodes.push(<em key={key++}>{raw.slice(1, -1)}</em>)
    } else if (raw.startsWith('[')) {
      const closeBracket = raw.indexOf(']')
      const label = raw.slice(1, closeBracket)
      const href = raw.slice(closeBracket + 2, -1)
      if (isSafeHref(href)) {
        nodes.push(
          <a key={key++} href={href} rel="noopener noreferrer" target="_blank">
            {label}
          </a>
        )
      } else {
        nodes.push(label)
      }
    }
    last = match.index + raw.length
    match = pattern.exec(text)
  }

  if (last < text.length) {
    nodes.push(text.slice(last))
  }
  return nodes
}

export function Markdown({ content, className = '' }: MarkdownProps) {
  if (!content.trim()) return null

  const blocks = content.split(/\n{2,}/)

  return (
    <div className={`openapi-markdown prose prose-sm max-w-none ${className}`}>
      {blocks.map((block, idx) => {
        const trimmed = block.trim()
        if (!trimmed) return null

        if (trimmed.startsWith('```')) {
          const lines = trimmed.split('\n')
          const code = lines.slice(1, lines[lines.length - 1] === '```' ? -1 : undefined).join('\n')
          return (
            <pre key={idx}>
              <code>{code}</code>
            </pre>
          )
        }

        const headingMatch = trimmed.match(/^(#{1,4}) (\S.*)$/)
        if (headingMatch) {
          const level = headingMatch[1].length
          const text = renderInline(headingMatch[2])
          if (level === 1) return <h2 key={idx}>{text}</h2>
          if (level === 2) return <h3 key={idx}>{text}</h3>
          return <h4 key={idx}>{text}</h4>
        }

        if (trimmed.startsWith('> ')) {
          const lines = trimmed.split('\n').map((l) => l.replace(/^>\s?/, '')).join(' ')
          return <blockquote key={idx}>{renderInline(lines)}</blockquote>
        }

        const lines = trimmed.split('\n')
        if (lines.every((l) => /^[-*]\s+/.test(l.trim()))) {
          return (
            <ul key={idx}>
              {lines.map((l, li) => (
                <li key={li}>{renderInline(l.trim().replace(/^[-*]\s+/, ''))}</li>
              ))}
            </ul>
          )
        }

        if (lines.every((l) => /^\d+\.\s+/.test(l.trim()))) {
          return (
            <ol key={idx}>
              {lines.map((l, li) => (
                <li key={li}>{renderInline(l.trim().replace(/^\d+\.\s+/, ''))}</li>
              ))}
            </ol>
          )
        }

        return <p key={idx}>{renderInline(trimmed.replace(/\n/g, ' '))}</p>
      })}
    </div>
  )
}
