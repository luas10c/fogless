import { useDebouncedCallback } from '@tanstack/react-pacer'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ReactComponent as CheckIcon } from '#/assets/check.svg'
import { useEnvironments, type ResponseExtractionRule } from '#/contexts/environments'
import {
  collectDataJsonPaths,
  collectSchemaJsonPaths,
  extractByJsonPath,
  extractFromCookie,
  extractFromHeader
} from '#/lib/json-path'
import type { NormalizedResponse } from '../../types'
import { RepeatableGroup } from '../RepeatableGroup'
import { Scrollable } from '../primitives/Scrollable'
import { Select } from '../Select'
import type { PlaygroundResponse } from './usePlayground'

export function applyRuleToResponse(
  rule: ResponseExtractionRule,
  response: PlaygroundResponse
): string | null {
  if (rule.source === 'raw') {
    return response.body || null
  }
  if (rule.source === 'cookie') {
    return extractFromCookie(response.headers, rule.path)
  }
  if (rule.source === 'header') {
    return extractFromHeader(response.headers, rule.path)
  }
  if (!response.body) return null
  try {
    const parsed: unknown = JSON.parse(response.body)
    return extractByJsonPath(parsed, rule.path)
  } catch {
    return null
  }
}

export function useResponseAutoExtract(
  operationId: string | undefined,
  liveResponse: PlaygroundResponse | null
) {
  const { activeEnv, extractionRules, upsertVariable } = useEnvironments()
  const lastResponseRef = useRef<PlaygroundResponse | null>(null)
  const [extractNotice, setExtractNotice] = useState<{ text: string, error?: boolean } | null>(null)

  const rules = useMemo(
    () => (operationId ? extractionRules.filter((r) => r.operationId === operationId) : []),
    [extractionRules, operationId]
  )

  useEffect(() => {
    if (!operationId || !liveResponse || liveResponse === lastResponseRef.current) return
    lastResponseRef.current = liveResponse
    if (rules.length === 0) return

    const updated: string[] = []
    const missed: string[] = []
    for (const rule of rules) {
      if (!rule.variableName.trim()) continue
      if (rule.source !== 'raw' && !rule.path.trim()) continue
      const value = applyRuleToResponse(rule, liveResponse)
      if (value !== null) {
        upsertVariable(rule.variableName, value, true)
        updated.push(rule.variableName)
      } else {
        missed.push(rule.variableName)
      }
    }

    if (updated.length > 0) {
      setExtractNotice({ text: `Updated ${updated.map((n) => `{{${n}}}`).join(', ')} in ${activeEnv.name}` })
      const timer = window.setTimeout(() => setExtractNotice(null), 4000)
      return () => window.clearTimeout(timer)
    }
    if (missed.length > 0) {
      setExtractNotice({ text: `Path not found for ${missed.map((n) => `{{${n}}}`).join(', ')}`, error: true })
      const timer = window.setTimeout(() => setExtractNotice(null), 4000)
      return () => window.clearTimeout(timer)
    }
    return undefined
  }, [operationId, liveResponse, rules, upsertVariable, activeEnv.name])

  return { rules, extractNotice, setExtractNotice }
}

function ExtractionRuleRow({
  rule,
  bodySuggestions,
  headerSuggestions,
  onCommit
}: {
  rule: ResponseExtractionRule
  bodySuggestions: string[]
  headerSuggestions: string[]
  onCommit: (patch: Partial<Pick<ResponseExtractionRule, 'variableName' | 'source' | 'path'>>) => void
}) {
  const [nameDraft, setNameDraft] = useState(rule.variableName)
  const [pathDraft, setPathDraft] = useState(rule.path)
  const [suggestOpen, setSuggestOpen] = useState(false)
  const [dropdownRect, setDropdownRect] = useState<{
    top: number
    left: number
    width: number
    maxHeight: number
  } | null>(null)
  const pathInputRef = useRef<HTMLInputElement>(null)

  const syncDropdownRect = () => {
    const el = pathInputRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const availableBelow = window.innerHeight - rect.bottom - 12
    setDropdownRect({
      top: rect.bottom + 4,
      left: rect.left,
      width: rect.width,
      maxHeight: Math.max(48, Math.min(180, availableBelow))
    })
  }

  useEffect(() => {
    setNameDraft(rule.variableName)
  }, [rule.variableName])

  useEffect(() => {
    setPathDraft(rule.path)
  }, [rule.path])

  const commitName = useDebouncedCallback(
    (next: string) => {
      const trimmed = next.trim()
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

  const allSuggestions = rule.source === 'header' ? headerSuggestions : bodySuggestions
  const filteredSuggestions = useMemo(() => {
    const q = pathDraft.trim().toLowerCase()
    if (!q) return allSuggestions
    return allSuggestions.filter((item) => item.toLowerCase().includes(q))
  }, [allSuggestions, pathDraft])

  return (
    <div className="grid min-w-0 grid-cols-[7rem_auto_5.5rem_minmax(0,1fr)] items-center gap-1.5">
      <input
        type="text"
        value={nameDraft}
        onChange={(e) => {
          setNameDraft(e.target.value)
          commitName(e.target.value)
        }}
        placeholder="variable"
        aria-label="Variable name"
        className="h-8 min-w-0 rounded-[6px] border border-(--req-border) bg-(--req-bg) px-2 font-mono text-[12px] text-(--req-fg) outline-none focus:border-primary"
      />
      <span className="font-mono text-[12px] text-(--req-fg-muted)">←</span>
      <Select.Root
        value={rule.source}
        onValueChange={(v) => onCommit({ source: v as 'body' | 'header' })}
      >
        <Select.Trigger aria-label="Extraction source" className="h-8 w-full font-mono text-[12px]">
          <Select.Value fallbackLabel={rule.source} />
        </Select.Trigger>
        <Select.Content align="start">
          <Select.Item value="body" label="body">body</Select.Item>
          <Select.Item value="header" label="header">header</Select.Item>
        </Select.Content>
      </Select.Root>
      <div className="relative min-w-0">
        <input
          ref={pathInputRef}
          type="text"
          value={pathDraft}
          onFocus={() => {
            syncDropdownRect()
            setSuggestOpen(true)
          }}
          onBlur={() => setSuggestOpen(false)}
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
          placeholder={rule.source === 'body' ? '$.access_token' : 'x-auth-token'}
          aria-label="Extraction path"
          autoComplete="off"
          className="h-8 w-full min-w-0 rounded-[6px] border border-(--req-border) bg-(--req-bg) px-2 font-mono text-[12px] text-(--req-fg) outline-none focus:border-primary"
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
                className="overflow-hidden rounded-[8px] border border-border bg-card-elevated shadow-xl"
              >
                <Scrollable
                  fullHeight={false}
                  style={{ maxHeight: dropdownRect.maxHeight }}
                >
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
                        className="w-full cursor-pointer truncate rounded-[5px] px-2 py-1 text-left font-mono text-[11px] text-foreground transition-colors hover:bg-accent-soft hover:text-primary"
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
    </div>
  )
}

export interface ResponseExtractBarProps {
  operationId: string
  responses?: NormalizedResponse[]
  liveResponse: PlaygroundResponse | null
}

export function ResponseExtractBar({
  operationId,
  responses = [],
  liveResponse
}: ResponseExtractBarProps) {
  const {
    activeEnv,
    extractionRules,
    addExtractionRule,
    updateExtractionRule,
    removeExtractionRule,
    reorderExtractionRules,
    upsertVariable
  } = useEnvironments()

  const rules = useMemo(
    () => extractionRules.filter((r) => r.operationId === operationId),
    [extractionRules, operationId]
  )

  const [feedback, setFeedback] = useState<{ text: string, error?: boolean } | null>(null)
  const feedbackTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current)
      }
    }
  }, [])

  const showFeedback = (text: string, error = false) => {
    setFeedback({ text, error })
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current)
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      feedbackTimerRef.current = null
      setFeedback(null)
    }, 4000)
  }

  const bodySuggestions = useMemo(() => {
    const out = new Set<string>()
    if (liveResponse?.body) {
      try {
        const parsed: unknown = JSON.parse(liveResponse.body)
        for (const p of collectDataJsonPaths(parsed)) out.add(p)
      } catch {
        // Ignore non-JSON bodies
      }
    }
    for (const res of responses) {
      for (const media of res.content) {
        if (media.schema) {
          for (const p of collectSchemaJsonPaths(media.schema)) out.add(p)
        }
      }
    }
    return Array.from(out)
  }, [liveResponse, responses])

  const headerSuggestions = useMemo(() => {
    const out = new Set<string>()
    for (const [k] of liveResponse?.headers ?? []) out.add(k)
    for (const res of responses) {
      for (const h of res.headers ?? []) out.add(h.name)
    }
    return Array.from(out)
  }, [liveResponse, responses])

  const handleAddRule = () => {
    const defaultPath = bodySuggestions[0] ?? '$.access_token'
    const newRule = addExtractionRule({
      operationId,
      variableName: `var${rules.length + 1}`,
      source: 'body',
      path: defaultPath
    })
    if (liveResponse) {
      const val = applyRuleToResponse(newRule, liveResponse)
      if (val !== null) {
        upsertVariable(newRule.variableName, val, true)
        showFeedback(`Saved {{${newRule.variableName}}} to ${activeEnv.name}`)
      }
    }
  }

  const handleCommitRule = (
    rule: ResponseExtractionRule,
    patch: Partial<Pick<ResponseExtractionRule, 'variableName' | 'source' | 'path'>>
  ) => {
    updateExtractionRule(rule.id, patch)
    const nextRule: ResponseExtractionRule = { ...rule, ...patch }
    if (liveResponse && nextRule.variableName.trim() && nextRule.path.trim()) {
      const val = applyRuleToResponse(nextRule, liveResponse)
      if (val !== null) {
        upsertVariable(nextRule.variableName, val, true)
        showFeedback(`Updated {{${nextRule.variableName}}} in ${activeEnv.name}`)
      }
    }
  }

  return (
    <Scrollable overflowX="hidden" overflowY="scroll" className="min-h-0 flex-1">
      <div className="flex flex-col gap-3 px-4 py-[14px]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="m-0 text-xs text-(--req-fg-muted)">
            Extract values from this response into
            {' '}
            <span className="font-mono text-(--req-fg)">{activeEnv.name}</span>
            {' '}
            and reuse as
            {' '}
            <code className="rounded bg-secondary px-1 py-0.5 font-mono text-primary">{'{{variable}}'}</code>
            .
          </p>
          {feedback
            ? (
                <span
                  className={
                    feedback.error
                      ? 'inline-flex items-center gap-1 font-mono text-[11px] text-danger'
                      : 'inline-flex items-center gap-1 font-mono text-[11px] text-method-get'
                  }
                >
                  {feedback.error ? null : <CheckIcon width={11} height={11} aria-hidden="true" focusable="false" />}
                  {feedback.text}
                </span>
              )
            : null}
        </div>

        <RepeatableGroup
          count={rules.length}
          onAdd={handleAddRule}
          onRemove={(idx) => {
            const target = rules[idx]
            if (target) removeExtractionRule(target.id)
          }}
          showRemove={() => true}
          reorderKeys={rules.map((r) => r.id)}
          onReorder={reorderExtractionRules}
          addLabel="Add extraction rule"
          removeLabel="Remove rule"
          renderRow={(idx) => {
            const rule = rules[idx]
            if (!rule) return null
            return (
              <ExtractionRuleRow
                key={rule.id}
                rule={rule}
                bodySuggestions={bodySuggestions}
                headerSuggestions={headerSuggestions}
                onCommit={(patch) => handleCommitRule(rule, patch)}
              />
            )
          }}
        />
      </div>
    </Scrollable>
  )
}
