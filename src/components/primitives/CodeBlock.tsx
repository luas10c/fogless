import type { HighlightedCode } from '../../types'
import { CopyButton } from './CopyButton'
import { Scrollable } from './Scrollable'

export interface CodeBlockProps {
  code: HighlightedCode | string
  copyLabel?: string
  copiedLabel?: string
  className?: string
}

export function CodeBlock({
  code,
  copyLabel = 'Copy',
  copiedLabel = 'Copied',
  className = ''
}: CodeBlockProps) {
  const source = typeof code === 'string' ? code : code.source

  return (
    <div className={`relative bg-code ${className}`}>
      <div className="absolute top-2 right-2 z-10">
        <CopyButton text={source} label={copyLabel} copiedLabel={copiedLabel} />
      </div>
      <Scrollable
        fullHeight={false}
        overflowX="scroll"
        overflowY="scroll"
        className="max-h-96 w-full"
      >
        {typeof code === 'string'
          ? (
              <pre className="openapi-code-pre m-0 w-max min-w-full p-4 pr-12 font-mono text-xs leading-relaxed whitespace-pre text-foreground">
                <code>{code}</code>
              </pre>
            )
          : (
              <div
                className="th-container w-max min-w-full"
                dangerouslySetInnerHTML={{ __html: code.html }}
              />
            )}
      </Scrollable>
    </div>
  )
}
