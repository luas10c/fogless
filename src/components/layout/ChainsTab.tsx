import { useDebouncedCallback } from '@tanstack/react-pacer'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { normalizeVarName, useEnvironments, type ResponseExtractionRule } from '#/contexts/environments'
import { collectSchemaJsonPaths, extractCookieName } from '#/lib/json-path'
import type { NormalizedOperation } from '../../types'
import { RepeatableGroup } from '../RepeatableGroup'
import { Scrollable } from '../primitives/Scrollable'
import { Select } from '../Select'
import { Switch } from '../primitives/Switch'

const STATUS_LABELS: Record<number, string> = {
  401: 'Unauthorized',
  403: 'Forbidden',
  408: 'Request Timeout',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
  502: 'Bad Gateway',
  503: 'Service Unavailable',
  504: 'Gateway Timeout'
}

function ChainRuleRow({
  rule,
  operations,
  onCommit
}: {
  rule: ResponseExtractionRule
  operations: NormalizedOperation[]
  onCommit: (patch: Partial<Omit<ResponseExtractionRule, 'id'>>) => void
}) {
  const { history } = useEnvironments()
  const [nameDraft, setNameDraft] = useState(rule.variableName)
  const [pathDraft, setPathDraft] = useState(rule.path)
  const retryEnabled = rule.retryEnabled !== false
  const retryStatuses = rule.retryOnStatus ?? [401]
  const [customStatus, setCustomStatus] = useState('')
  const setRetryStatuses = (next: number[]) =>
    onCommit({ retryOnStatus: Array.from(new Set(next)).sort((x, y) => x - y) })
  const statusOptions = Array.from(new Set(retryStatuses)).sort((x, y) => x - y)
  const [suggestOpen, setSuggestOpen] = useState(false)
  const [dropdownRect, setDropdownRect] = useState<{
    top: number
    left: number
    width: number
    maxHeight: number
  } | null>(null)
  const pathInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setNameDraft(rule.variableName)
  }, [rule.variableName])

  useEffect(() => {
    setPathDraft(rule.path)
  }, [rule.path])

  const selectedOp = operations.find((op) => op.id === rule.operationId) ?? operations[0]

  const bodySuggestions = (() => {
    if (!selectedOp) return []
    const out = new Set<string>()
    for (const res of selectedOp.responses) {
      for (const media of res.content) {
        if (media.schema) {
          for (const p of collectSchemaJsonPaths(media.schema)) out.add(p)
        }
      }
    }
    return Array.from(out)
  })()

  const headerSuggestions = (() => {
    if (!selectedOp) return []
    const out = new Set<string>()
    for (const res of selectedOp.responses) {
      for (const h of res.headers ?? []) out.add(h.name)
    }
    for (const entry of history) {
      if (entry.operationId !== selectedOp.id) continue
      for (const [k] of entry.responseHeaders ?? []) out.add(k)
    }
    return Array.from(out)
  })()

  const cookieSuggestions = (() => {
    if (!selectedOp) return []
    const out = new Set<string>()
    // 1. Spec response.headers['Set-Cookie'] example / schema.example
    for (const res of selectedOp.responses) {
      for (const h of res.headers ?? []) {
        if (h.name.toLowerCase() !== 'set-cookie') continue
        for (const candidate of [h.example, h.schema.example, h.schema.default]) {
          if (typeof candidate === 'string') {
            const name = extractCookieName(candidate)
            if (name) out.add(name)
          } else if (Array.isArray(candidate)) {
            for (const item of candidate) {
              if (typeof item === 'string') {
                const name = extractCookieName(item)
                if (name) out.add(name)
              }
            }
          }
        }
      }
    }
    // 2. Real Set-Cookie headers recorded from the last responses in history
    for (const entry of history) {
      if (entry.operationId !== selectedOp.id) continue
      for (const [k, v] of entry.responseHeaders ?? []) {
        if (k.toLowerCase() !== 'set-cookie') continue
        const name = extractCookieName(v)
        if (name) out.add(name)
      }
    }
    return Array.from(out)
  })()

  const allSuggestions = rule.source === 'header'
    ? headerSuggestions
    : rule.source === 'cookie'
      ? cookieSuggestions
      : bodySuggestions
  const filteredSuggestions = (() => {
    const q = pathDraft.trim().toLowerCase()
    if (!q) return allSuggestions
    return allSuggestions.filter((item) => item.toLowerCase().includes(q))
  })()

  const syncDropdownRect = () => {
    const el = pathInputRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const availableBelow = window.innerHeight - rect.bottom - 12
    setDropdownRect({
      top: rect.bottom + 4,
      left: rect.left,
      width: rect.width,
      maxHeight: Math.max(48, Math.min(160, availableBelow))
    })
  }

  const commitName = useDebouncedCallback(
    (next: string) => {
      const trimmed = normalizeVarName(next)
      if (trimmed) onCommit({ variableName: trimmed })
    },
    { wait: 250 }
  )

  const commitPath = useDebouncedCallback(
    (next: string) => {
      const trimmed = next.trim()
      if (trimmed) onCommit({ path: trimmed })
    },
    { wait: 250 }
  )

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border bg-panel p-2.5">
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_13rem] items-center gap-2">
        <Select.Root
          value={selectedOp?.id ?? rule.operationId}
          onValueChange={(nextOpId) => onCommit({ operationId: nextOpId })}
        >
          <Select.Trigger aria-label="Source request" className="h-8 w-full font-mono text-xs">
            <Select.Value
              fallbackLabel={
                selectedOp
                  ? `${selectedOp.method.toUpperCase()} ${selectedOp.path}`
                  : rule.operationId
              }
            />
          </Select.Trigger>
          <Select.Content align="start">
            {operations.map((op) => {
              const label = `${op.method.toUpperCase()} ${op.path}`
              return (
                <Select.Item key={op.id} value={op.id} label={label}>
                  {label}
                </Select.Item>
              )
            })}
          </Select.Content>
        </Select.Root>

        <input
          type="text"
          value={nameDraft}
          onChange={(e) => {
            setNameDraft(e.target.value)
            commitName(e.target.value)
          }}
          onBlur={() => {
            const trimmed = normalizeVarName(nameDraft)
            if (trimmed && trimmed !== rule.variableName) {
              setNameDraft(trimmed)
              onCommit({ variableName: trimmed })
            }
          }}
          placeholder="variableName"
          aria-label="Target variable name"
          className="h-8 min-w-0 rounded-lg border border-border bg-card-elevated px-2.5 font-mono text-xs text-foreground transition-colors outline-none focus-visible:border-primary"
        />
      </div>

      <div className="grid min-w-0 grid-cols-[6rem_minmax(0,1fr)] items-center gap-2">
        <Select.Root
          value={rule.source}
          onValueChange={(v) => onCommit({ source: v as ResponseExtractionRule['source'] })}
        >
          <Select.Trigger aria-label="Extraction source" className="h-8 w-full font-mono text-xs">
            <Select.Value fallbackLabel={rule.source} />
          </Select.Trigger>
          <Select.Content align="start">
            <Select.Item value="body" label="body">body</Select.Item>
            <Select.Item value="header" label="header">header</Select.Item>
            <Select.Item value="cookie" label="cookie">cookie</Select.Item>
            <Select.Item value="raw" label="raw">raw</Select.Item>
          </Select.Content>
        </Select.Root>

        {rule.source === 'raw'
          ? (
              <div className="flex h-8 items-center rounded-lg border border-dashed border-border bg-card px-2.5 font-mono text-xs text-muted">
                Entire response body as plain text
              </div>
            )
          : (
              <div className="relative min-w-0">
                <input
                  ref={pathInputRef}
                  type="text"
                  value={pathDraft}
                  onFocus={() => {
                    syncDropdownRect()
                    setSuggestOpen(true)
                  }}
                  onBlur={() => {
                    setSuggestOpen(false)
                    const trimmed = pathDraft.trim()
                    if (trimmed && trimmed !== rule.path) {
                      onCommit({ path: trimmed })
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      e.stopPropagation()
                      setSuggestOpen(false)
                    }
                  }}
                  onChange={(e) => {
                    setPathDraft(e.target.value)
                    syncDropdownRect()
                    setSuggestOpen(true)
                    commitPath(e.target.value)
                  }}
                  placeholder={
                    rule.source === 'body'
                      ? '$.access_token'
                      : rule.source === 'cookie'
                        ? 'session_id'
                        : 'x-auth-token'
                  }
                  aria-label="Extraction path"
                  autoComplete="off"
                  className="h-8 w-full min-w-0 rounded-lg border border-border bg-card-elevated px-2.5 font-mono text-xs text-foreground transition-colors outline-none focus-visible:border-primary"
                />
                {suggestOpen && filteredSuggestions.length > 0 && dropdownRect && typeof document !== 'undefined'
                  ? createPortal(
                      <div
                        role="listbox"
                        aria-label="Path suggestions"
                        style={{
                          position: 'fixed',
                          top: dropdownRect.top,
                          left: dropdownRect.left,
                          width: dropdownRect.width,
                          zIndex: 100
                        }}
                        className="overflow-hidden rounded-lg border border-border bg-card-elevated shadow-xl"
                      >
                        <Scrollable fullHeight={false} style={{ maxHeight: dropdownRect.maxHeight }}>
                          <div className="flex flex-col gap-0.5 p-1">
                            {filteredSuggestions.map((option) => (
                              <button
                                key={option}
                                type="button"
                                role="option"
                                aria-selected={option === pathDraft}
                                onMouseDown={(e) => {
                                  e.preventDefault()
                                  setPathDraft(option)
                                  setSuggestOpen(false)
                                  onCommit({ path: option })
                                }}
                                className="w-full cursor-pointer truncate rounded px-2 py-1 text-left font-mono text-xs text-foreground transition-colors hover:bg-accent-soft hover:text-primary"
                              >
                                {option}
                              </button>
                            ))}
                          </div>
                        </Scrollable>
                      </div>,
                      document.body
                    )
                  : null}
              </div>
            )}
      </div>

      <div className="flex items-center justify-between gap-2 pt-0.5">
        <Switch.Root
          checked={retryEnabled}
          onCheckedChange={(checked) => onCommit({ retryEnabled: checked })}
        >
          <Switch.Control aria-label="Enable auto-retry">
            <Switch.Thumb />
          </Switch.Control>
          <Switch.Label className="text-xs text-muted">Auto-retry</Switch.Label>
        </Switch.Root>
      </div>

      {retryEnabled
        ? (
            <div className="grid min-w-0 grid-cols-[6rem_minmax(0,1fr)] items-start gap-2">
              <span className="pt-1.5 text-xs text-muted">Retry on</span>
              <div className="flex flex-wrap items-center gap-1.5">
                <Select.Root value="statusCode" onValueChange={() => {}}>
                  <Select.Trigger aria-label="Retry condition" className="h-8 w-28 font-mono text-xs">
                    <Select.Value fallbackLabel="statusCode" />
                  </Select.Trigger>
                  <Select.Content align="start">
                    <Select.Item value="statusCode" label="statusCode">statusCode</Select.Item>
                  </Select.Content>
                </Select.Root>
                {statusOptions.map((code) => {
                  const active = retryStatuses.includes(code)
                  return (
                    <button
                      key={code}
                      type="button"
                      aria-pressed={active}
                      title={STATUS_LABELS[code]}
                      onClick={() => setRetryStatuses(
                        active ? retryStatuses.filter((c) => c !== code) : [...retryStatuses, code]
                      )}
                      className={`h-7 cursor-pointer rounded-md border px-2 font-mono text-xs transition-colors ${
                        active
                          ? 'border-primary bg-accent-soft text-primary'
                          : 'border-border bg-card-elevated text-muted hover:text-foreground'
                      }`}
                    >
                      {code}
                    </button>
                  )
                })}
                <input
                  type="text"
                  inputMode="numeric"
                  value={customStatus}
                  onChange={(e) => setCustomStatus(e.target.value.replace(/\D/g, '').slice(0, 3))}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter') return
                    e.preventDefault()
                    const code = Number(customStatus)
                    if (code >= 100 && code <= 599 && !retryStatuses.includes(code)) {
                      setRetryStatuses([...retryStatuses, code])
                    }
                    setCustomStatus('')
                  }}
                  placeholder="+ code"
                  aria-label="Add custom status code"
                  className="h-7 w-20 rounded-md border border-dashed border-border bg-card-elevated px-2 font-mono text-xs text-foreground outline-none focus-visible:border-primary"
                />
                {retryStatuses.length === 0
                  ? <span className="text-xs text-muted">never retries</span>
                  : null}
              </div>
            </div>
          )
        : null}
    </div>
  )
}

export function ChainsTab({ operations }: { operations: NormalizedOperation[] }) {
  const {
    activeEnv,
    extractionRules,
    addExtractionRule,
    updateExtractionRule,
    removeExtractionRule,
    reorderExtractionRules
  } = useEnvironments()

  const handleAddRule = () => {
    const firstOp = operations[0]
    if (!firstOp) return
    addExtractionRule({
      operationId: firstOp.id,
      variableName: `token${extractionRules.length > 0 ? extractionRules.length + 1 : ''}`,
      source: 'body',
      path: '$.access_token'
    })
  }

  return (
    <Scrollable fullHeight={false} className="max-h-[55vh]">
      <div className="flex flex-col gap-3 p-4">
        <p className="m-0 text-xs text-muted">
          Choose which request produces a value and extract it automatically into
          {' '}
          <span className="font-mono text-foreground">{activeEnv.name}</span>
          {' '}
          for use as
          {' '}
          <code className="rounded bg-secondary px-1 py-0.5 font-mono text-primary">{'{{variable}}'}</code>
          .
        </p>

        {operations.length === 0
          ? (
              <p className="m-0 text-xs text-muted">No operations available in this API.</p>
            )
          : (
              <RepeatableGroup
                count={extractionRules.length}
                onAdd={handleAddRule}
                onRemove={(idx) => {
                  const target = extractionRules[idx]
                  if (target) removeExtractionRule(target.id)
                }}
                showRemove={() => true}
                reorderKeys={extractionRules.map((r) => r.id)}
                onReorder={reorderExtractionRules}
                addLabel="Add chain rule"
                removeLabel="Remove chain rule"
                renderRow={(idx) => {
                  const rule = extractionRules[idx]
                  if (!rule) return null
                  return (
                    <ChainRuleRow
                      key={rule.id}
                      rule={rule}
                      operations={operations}
                      onCommit={(patch) => updateExtractionRule(rule.id, patch)}
                    />
                  )
                }}
              />
            )}
      </div>
    </Scrollable>
  )
}
