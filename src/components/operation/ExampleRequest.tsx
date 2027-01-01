import { useSettings } from '../../contexts/settings'
import { highlightCode } from '../../spec/highlight'
import { Card } from '../primitives/Card'
import { CodeBlock } from '../primitives/CodeBlock'
import { Select } from '../Select'
import type { CodeSample, HighlightedCode } from '../../types'

export interface ExampleRequestProps {
  title: string
  samples: CodeSample[]
  highlighted: Record<string, HighlightedCode>
  copyLabel: string
  copiedLabel: string
}

export function ExampleRequest({
  title,
  samples,
  highlighted,
  copyLabel,
  copiedLabel
}: ExampleRequestProps) {
  const { snippetLang, setSnippetLang } = useSettings()

  if (samples.length === 0) return null

  const active = samples.find((s) => s.lang === snippetLang) ?? samples[0]
  const code = highlighted[active.lang] ?? highlightCode(active.source, active.lang)

  return (
    <Card>
      <div className="flex h-10 items-center justify-between gap-2 border-b border-border bg-secondary px-3">
        <span className="text-xs font-semibold text-muted">{title}</span>
        {samples.length > 1
          ? (
              <Select.Root
                value={active.lang}
                onValueChange={setSnippetLang}
              >
                <Select.Trigger aria-label="Code language">
                  <Select.Value fallbackLabel={active.label} />
                </Select.Trigger>
                <Select.Content>
                  {samples.map((s) => (
                    <Select.Item key={s.lang} value={s.lang} label={s.label}>
                      {s.label}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select.Root>
            )
          : <span className="text-xs text-muted">{active.label}</span>}
      </div>
      <CodeBlock
        code={code}
        copyLabel={copyLabel}
        copiedLabel={copiedLabel}
      />
    </Card>
  )
}
