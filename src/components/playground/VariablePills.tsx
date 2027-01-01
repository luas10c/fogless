import { Fragment, useState } from 'react'
import { ReactComponent as EyeIcon } from '#/assets/eye.svg'
import { ReactComponent as EyeSlashIcon } from '#/assets/eye-slash.svg'
import { normalizeVarName, useEnvironments } from '#/contexts/environments'
import { cn } from '#/lib/cn'
import { Popover } from '../Popover'
import { IconButton } from '../primitives/IconButton'

const VAR_TOKEN_SPLIT_RE = /(\{\{\s*[^}\s]+\s*\}\})/g
const VAR_TOKEN_EXTRACT_RE = /^\{\{\s*([^}\s]+)\s*\}\}$/

export function extractVariableNames(input: string): string[] {
  if (!input || !input.includes('{{')) return []
  const seen = new Set<string>()
  const names: string[] = []
  for (const part of input.split(VAR_TOKEN_SPLIT_RE)) {
    const match = VAR_TOKEN_EXTRACT_RE.exec(part)
    if (match && match[1] && !seen.has(match[1])) {
      seen.add(match[1])
      names.push(match[1])
    }
  }
  return names
}

function InlineVariableBadge({
  raw,
  name,
  interactive
}: {
  raw: string
  name: string
  interactive: boolean
}) {
  const { activeEnv, extractionRules } = useEnvironments()
  const [revealed, setRevealed] = useState(false)

  const normalizedName = normalizeVarName(name)
  const variable = activeEnv.variables.find(
    (v) => v.enabled !== false && normalizeVarName(v.key) === normalizedName
  )
  const chainRule = !variable
    ? extractionRules.find((r) => normalizeVarName(r.variableName) === normalizedName)
    : undefined
  const isDefined = Boolean(variable)
  const isChained = Boolean(chainRule)
  const isSecret = variable ? variable.secret !== false : false
  const showPlain = !isSecret || revealed

  const badgeClass = cn(
    'rounded-[3px] font-mono text-[13px] leading-none transition-colors',
    isDefined || isChained
      ? 'bg-accent-soft text-primary'
      : 'bg-danger-soft text-danger',
    interactive ? 'pointer-events-auto cursor-pointer hover:underline' : 'pointer-events-none'
  )

  if (!interactive) {
    return <span className={badgeClass}>{raw}</span>
  }

  return (
    <Popover.Root
      onOpenChange={(open) => {
        if (!open) setRevealed(false)
      }}
    >
      <Popover.Trigger asChild>
        <button
          type="button"
          className={badgeClass}
          onMouseDown={(e) => e.stopPropagation()}
        >
          {raw}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="start" className="w-64 p-3">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate font-mono text-xs font-semibold text-primary">
                {`{{${name}}}`}
              </span>
              <span className="shrink-0 rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] text-muted">
                {isChained ? 'chain' : activeEnv.name}
              </span>
            </div>

            {isDefined
              ? (
                  <div className="flex items-center gap-1.5 rounded-md border border-border bg-panel px-2 py-1.5">
                    <span className="min-w-0 flex-1 truncate font-mono text-xs text-foreground">
                      {variable?.value
                        ? (showPlain ? variable.value : '••••••••')
                        : '(empty)'}
                    </span>
                    {isSecret && variable?.value
                      ? (
                          <IconButton
                            label={revealed ? 'Hide value' : 'Show value'}
                            size="sm"
                            onClick={() => setRevealed((prev) => !prev)}
                            className="size-6 shrink-0 text-muted hover:text-foreground"
                          >
                            {revealed
                              ? <EyeSlashIcon width={13} height={13} aria-hidden="true" focusable="false" />
                              : <EyeIcon width={13} height={13} aria-hidden="true" focusable="false" />}
                          </IconButton>
                        )
                      : null}
                  </div>
                )
              : isChained && chainRule
                ? (
                    <p className="m-0 text-xs text-muted">
                      Mapped via chain rule
                      {' '}
                      <code className="rounded bg-secondary px-1 py-0.5 font-mono text-foreground">
                        {chainRule.source === 'header'
                          ? `hdr:${chainRule.path}`
                          : chainRule.source === 'cookie'
                            ? `cookie:${chainRule.path}`
                            : chainRule.source === 'raw'
                              ? 'raw body'
                              : chainRule.path}
                      </code>
                      . Send that request to populate it.
                    </p>
                  )
                : (
                    <p className="m-0 text-xs text-danger">
                      Not defined in
                      {' '}
                      <strong>{activeEnv.name}</strong>
                      .
                    </p>
                  )}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

export interface VariableInputProps {
  id?: string
  type?: string
  value: string
  placeholder?: string
  showActive: boolean
  onChange: (value: string) => void
}

export function VariableInput({
  id,
  type = 'text',
  value,
  placeholder = 'Enter value',
  showActive,
  onChange
}: VariableInputProps) {
  const [focused, setFocused] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const parts = (() => {
    if (!value || !value.includes('{{')) return null
    return value.split(VAR_TOKEN_SPLIT_RE)
  })()

  const hasVars = Boolean(parts && parts.some((p) => VAR_TOKEN_EXTRACT_RE.test(p)))
  const isPasswordField = type === 'password'
  const showOverlay = hasVars
  const showPasswordToggle = isPasswordField && !hasVars
  const effectiveInputType = isPasswordField && !hasVars && !revealed ? 'password' : 'text'

  return (
    <div className="flex min-w-0 flex-1 items-center gap-1.5">
      <div className="relative flex min-w-0 flex-1 items-center overflow-hidden">
        {showOverlay && parts
          ? (
              <div
                aria-hidden={focused}
                className={cn(
                  'flex w-full items-center overflow-hidden font-mono text-[13px] leading-none whitespace-pre',
                  focused ? 'pointer-events-none' : 'pointer-events-auto z-10'
                )}
              >
                {parts.map((part, idx) => {
                  const match = VAR_TOKEN_EXTRACT_RE.exec(part)
                  if (match && match[1]) {
                    return (
                      <InlineVariableBadge
                        key={idx}
                        raw={part}
                        name={match[1]}
                        interactive={!focused}
                      />
                    )
                  }
                  return (
                    <Fragment key={idx}>
                      <span className={showActive ? 'text-(--req-fg)' : 'text-(--req-fg-muted)'}>
                        {part}
                      </span>
                    </Fragment>
                  )
                })}
              </div>
            )
          : null}

        <input
          id={id}
          type={effectiveInputType}
          value={value}
          placeholder={placeholder}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(event) => onChange(event.target.value)}
          spellCheck={false}
          autoComplete="off"
          className={cn(
            'min-w-0 border-0 bg-transparent p-0 font-mono text-[13px] leading-none outline-none placeholder:text-(--req-placeholder)',
            showOverlay
              ? 'absolute inset-0 w-full text-transparent caret-(--req-fg)'
              : cn(
                  'flex-1',
                  showActive ? 'text-(--req-fg)' : 'text-(--req-fg-muted)'
                )
          )}
        />
      </div>

      {showPasswordToggle
        ? (
            <button
              type="button"
              aria-label={revealed ? 'Hide password' : 'Show password'}
              aria-pressed={revealed}
              onClick={() => setRevealed((prev) => !prev)}
              className="inline-flex size-[22px] shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-(--req-fg-muted) transition-colors hover:bg-(--req-item-active) hover:text-(--req-fg) focus-visible:outline-1 focus-visible:outline-(--req-accent)"
            >
              {revealed
                ? <EyeSlashIcon width={13} height={13} aria-hidden="true" focusable="false" />
                : <EyeIcon width={13} height={13} aria-hidden="true" focusable="false" />}
            </button>
          )
        : null}
    </div>
  )
}
