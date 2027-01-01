import { useMemo, useState } from 'react'
import { buildExample } from '../../spec/examples'
import { highlightCode } from '../../spec/highlight'
import { Card } from '../primitives/Card'
import { CodeBlock } from '../primitives/CodeBlock'
import { Select } from '../Select'
import { Switch } from '../primitives/Switch'
import type { HighlightedCode, NormalizedResponse } from '../../types'

export interface ExampleResponseProps {
  title: string
  responses: NormalizedResponse[]
  activeStatus: string
  onStatusChange: (status: string) => void
  activeContentType?: string
  highlighted: Record<string, HighlightedCode>
  schemaLabel: string
  copyLabel: string
  copiedLabel: string
}

export function ExampleResponse({
  title,
  responses,
  activeStatus,
  onStatusChange,
  activeContentType,
  highlighted,
  schemaLabel,
  copyLabel,
  copiedLabel
}: ExampleResponseProps) {
  const [showSchema, setShowSchema] = useState(false)

  const active = responses.length > 0
    ? (responses.find((r) => r.status === activeStatus) ?? responses[0])
    : null
  const media = active
    ? (active.content.find((m) => m.contentType === activeContentType) ?? active.content[0])
    : undefined

  const code = useMemo(() => {
    if (!active) return null
    if (showSchema && media?.schema) {
      return highlightCode(JSON.stringify(media.schema, null, 2), 'json')
    }
    const isDefaultMedia = !activeContentType || media?.contentType === active.content[0]?.contentType
    if (isDefaultMedia && highlighted[active.status]) {
      return highlighted[active.status]
    }
    const isXml = media?.contentType.includes('xml') ?? false
    if (typeof media?.example === 'string') {
      return highlightCode(media.example, isXml ? 'xml' : 'text')
    }
    const raw = JSON.stringify(
      media?.example ?? buildExample(media?.schema) ?? null,
      null,
      2
    )
    return highlightCode(raw, 'json')
  }, [active, activeContentType, highlighted, media, showSchema])

  if (!active || !code) return null

  return (
    <Card>
      <div className="flex h-10 items-center justify-between gap-2 border-b border-border bg-secondary px-3">
        <span className="text-xs font-semibold text-muted">{title}</span>
        <div className="flex items-center gap-2.5">
          <Switch.Root
            checked={showSchema}
            onCheckedChange={setShowSchema}
          >
            <Switch.Label>{schemaLabel}</Switch.Label>
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
          </Switch.Root>
          {responses.length > 1
            ? (
                <Select.Root
                  value={active.status}
                  onValueChange={onStatusChange}
                >
                  <Select.Trigger aria-label="Response status">
                    <Select.Value />
                  </Select.Trigger>
                  <Select.Content>
                    {responses.map((r) => (
                      <Select.Item key={r.status} value={r.status}>
                        {r.status}
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select.Root>
              )
            : (
                <span className="font-mono text-xs text-muted">
                  {active.status}
                </span>
              )}
        </div>
      </div>
      <CodeBlock
        code={code}
        copyLabel={copyLabel}
        copiedLabel={copiedLabel}
      />
    </Card>
  )
}
