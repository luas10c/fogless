import { useMemo, useState } from 'react'
import { buildExample } from '../../spec/examples'
import { highlightCode } from '../../spec/highlight'
import { Card } from '../primitives/Card'
import { CodeBlock } from '../primitives/CodeBlock'
import { Select } from '../Select'
import type { NormalizedRequestBody } from '../../types'

export interface WebhookExamplesProps {
  title?: string
  requestBody: NormalizedRequestBody | null
  copyLabel: string
  copiedLabel: string
}

export function WebhookExamples({
  title = 'Example Requests',
  requestBody,
  copyLabel,
  copiedLabel
}: WebhookExamplesProps) {
  const [contentType, setContentType] = useState(
    requestBody?.content[0]?.contentType ?? ''
  )

  const activeMedia = requestBody && requestBody.content.length > 0
    ? (requestBody.content.find((m) => m.contentType === contentType)
      ?? requestBody.content[0])
    : null
  const payload = useMemo(() => {
    if (!activeMedia) return null
    return activeMedia.example ?? buildExample(activeMedia.schema) ?? {}
  }, [activeMedia])
  const formatted = payload === null
    ? ''
    : typeof payload === 'string'
      ? payload
      : JSON.stringify(payload, null, 2)
  const highlighted = useMemo(() => {
    if (!activeMedia || !formatted) return ''
    const isJson = typeof payload !== 'string' || activeMedia.contentType.includes('json')
    return highlightCode(formatted, isJson ? 'json' : 'plain')
  }, [activeMedia, formatted, payload])

  if (!requestBody || !activeMedia) return null

  return (
    <Card>
      <div className="flex h-10 items-center justify-between gap-2 border-b border-border bg-secondary px-3">
        <span className="text-xs font-semibold text-muted">{title}</span>
        {requestBody.content.length > 1
          ? (
              <Select.Root
                value={activeMedia.contentType}
                onValueChange={setContentType}
              >
                <Select.Trigger aria-label="Content-Type">
                  <Select.Value />
                </Select.Trigger>
                <Select.Content>
                  {requestBody.content.map((m) => (
                    <Select.Item key={m.contentType} value={m.contentType}>
                      {m.contentType}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select.Root>
            )
          : (
              <span className="font-mono text-xs text-muted">
                {activeMedia.contentType}
              </span>
            )}
      </div>
      <CodeBlock
        code={highlighted}
        copyLabel={copyLabel}
        copiedLabel={copiedLabel}
      />
    </Card>
  )
}
