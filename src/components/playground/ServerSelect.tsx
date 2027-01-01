import { AnimatePresence, motion } from 'motion/react'
import { Fragment, useEffect, useMemo, useRef } from 'react'
import { ReactComponent as CaretDownIcon } from '#/assets/caret-down.svg'
import { ReactComponent as CheckIcon } from '#/assets/check.svg'
import { cn } from '#/lib/cn'
import type { NormalizedServer, NormalizedServerVariable } from '../../types'
import { Select } from '../Select'

export interface ServerSelectProps {
  servers: NormalizedServer[]
  serverIdx: number
  resolvedUrl: string
  serverVars: Record<string, string>
  open: boolean
  onOpenChange: (open: boolean) => void
  onServerChange: (idx: number) => void
  onServerVarsChange: (next: Record<string, string>) => void
}

const TEMPLATE_VAR_RE = /\{([^}\s]+)\}/g

function extractServerVariables(server: NormalizedServer | undefined): NormalizedServerVariable[] {
  if (!server) return []
  const byName = new Map(server.variables.map((v) => [v.name, v]))
  const result: NormalizedServerVariable[] = []
  const seen = new Set<string>()

  let match = TEMPLATE_VAR_RE.exec(server.url)
  while (match !== null) {
    const name = match[1]
    if (name && !seen.has(name)) {
      seen.add(name)
      const existing = byName.get(name)
      if (existing) {
        result.push(existing)
      } else if (name === 'protocol') {
        result.push({ name: 'protocol', default: 'https', enum: ['https', 'http'] })
      } else {
        result.push({ name, default: '' })
      }
    }
    match = TEMPLATE_VAR_RE.exec(server.url)
  }
  TEMPLATE_VAR_RE.lastIndex = 0

  for (const v of server.variables) {
    if (!seen.has(v.name)) {
      seen.add(v.name)
      result.push(v)
    }
  }
  return result
}

function renderTemplateUrl(url: string, active: boolean) {
  const parts = url.split(/(\{[^}\s]+\})/g)
  return parts.map((part, idx) => {
    if (/^\{[^}\s]+\}$/.test(part)) {
      return (
        <span
          key={idx}
          className={cn(
            'rounded-[4px] px-[3px] py-px font-mono text-[12px]',
            active
              ? 'bg-(--req-chip) text-(--req-accent)'
              : 'bg-(--req-chip)/70 text-(--req-fg-secondary)'
          )}
        >
          {part}
        </span>
      )
    }
    return <Fragment key={idx}>{part}</Fragment>
  })
}

export function ServerSelect({
  servers,
  serverIdx,
  resolvedUrl,
  serverVars,
  open,
  onOpenChange,
  onServerChange,
  onServerVarsChange
}: ServerSelectProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const activeServer = servers[serverIdx] ?? servers[0]
  const activeVars = useMemo(() => extractServerVariables(activeServer), [activeServer])

  useEffect(() => {
    if (!open) return

    function handleMouseDown(event: MouseEvent) {
      const target = event.target as Node | null
      if (!target) return
      if (containerRef.current?.contains(target)) return
      // Keep popover open when interacting with portaled Select menus
      if (target instanceof Element && (target.closest('[role="listbox"]') || target.closest('[data-popover-content]'))) {
        return
      }
      onOpenChange(false)
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        onOpenChange(false)
      }
    }

    document.addEventListener('mousedown', handleMouseDown)
    window.addEventListener('keydown', handleKeyDown, true)
    return () => {
      document.removeEventListener('mousedown', handleMouseDown)
      window.removeEventListener('keydown', handleKeyDown, true)
    }
  }, [open, onOpenChange])

  return (
    <div ref={containerRef} className="relative flex min-w-0 shrink-0 items-center">
      <button
        type="button"
        data-req-dropdown-trigger="server"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => onOpenChange(!open)}
        className="inline-flex h-8 cursor-pointer items-center gap-[6px] rounded-[7px] bg-(--req-chip) px-[9px] font-mono text-[13px] leading-none whitespace-nowrap text-(--req-fg) transition-colors outline-none hover:bg-(--req-item-active) focus-visible:ring-1 focus-visible:ring-(--req-accent)"
      >
        <span>{resolvedUrl || '/'}</span>
        <CaretDownIcon
          width={12}
          height={12}
          aria-hidden="true"
          focusable="false"
          className={cn(
            'shrink-0 text-(--req-fg-muted) transition-transform duration-200',
            open ? 'rotate-180' : 'rotate-0'
          )}
        />
      </button>

      <AnimatePresence>
        {open
          ? (
              <motion.div
                key="server-url-popover"
                role="dialog"
                aria-label="Server URL"
                initial={{ opacity: 0, y: -4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.98 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="absolute top-full left-0 z-50 mt-[5px] w-104 max-w-[calc(100vw-2rem)] rounded-[12px] border border-(--req-border) bg-(--req-dropdown) p-[7px] shadow-xl"
              >
                <div className="mb-[6px] px-[9px] pt-[2px] text-[12px] font-medium text-(--req-fg-muted)">
                  Server URL
                </div>

                <div className="flex flex-col gap-[2px]">
                  {servers.map((server, idx) => {
                    const active = idx === serverIdx
                    const hasDesc = Boolean(server.description)
                    return (
                      <button
                        key={`${idx}-${server.url}`}
                        type="button"
                        onClick={() => onServerChange(idx)}
                        className={cn(
                          'flex w-full cursor-pointer items-center justify-between gap-[10px] rounded-[7px] px-[9px] text-left transition-colors outline-none',
                          hasDesc ? 'min-h-14 py-2' : 'min-h-[34px] py-[6px]',
                          active
                            ? 'bg-(--req-item-active) text-(--req-fg)'
                            : 'text-(--req-fg-secondary) hover:bg-(--req-item-active)/60 hover:text-(--req-fg)'
                        )}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-mono text-[13px] leading-tight">
                            {renderTemplateUrl(server.url, active)}
                          </div>
                          {server.description
                            ? (
                                <div className="mt-[3px] truncate text-[11px] leading-tight text-(--req-fg-muted)">
                                  {server.description}
                                </div>
                              )
                            : null}
                        </div>

                        {active
                          ? (
                              <CheckIcon
                                width={16}
                                height={16}
                                aria-hidden="true"
                                focusable="false"
                                className="shrink-0 text-(--req-fg)"
                              />
                            )
                          : null}
                      </button>
                    )
                  })}
                </div>

                <AnimatePresence initial={false}>
                  {activeVars.length > 0
                    ? (
                        <motion.div
                          key={`vars-${serverIdx}`}
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                          className="overflow-hidden"
                        >
                          <div className="mt-2 border-t border-(--req-border) px-[9px] pt-[10px] pb-[6px]">
                            <div className="mb-3 text-[12px] font-medium text-(--req-fg-muted)">
                              Variables
                            </div>

                            <div className="flex flex-col gap-[10px]">
                              {activeVars.map((variable) => {
                                const value = serverVars[variable.name] ?? variable.default
                                const enumOptions = variable.enum && variable.enum.length > 0
                                  ? variable.enum
                                  : variable.name === 'protocol'
                                    ? ['https', 'http']
                                    : null

                                return (
                                  <div key={variable.name} className="flex items-center gap-[10px]">
                                    <label
                                      htmlFor={`server-var-${variable.name}`}
                                      className="w-[40%] shrink-0 truncate font-mono text-[13px] text-(--req-fg-secondary)"
                                    >
                                      {variable.name}
                                    </label>

                                    <div className="min-w-0 flex-1">
                                      {enumOptions
                                        ? (
                                            <Select.Root
                                              value={value || enumOptions[0]}
                                              onValueChange={(next) =>
                                                onServerVarsChange({
                                                  ...serverVars,
                                                  [variable.name]: next
                                                })}
                                            >
                                              <Select.Trigger
                                                id={`server-var-${variable.name}`}
                                                aria-label={variable.name}
                                                className="h-[34px] w-full rounded-[7px] border border-(--req-border) bg-(--req-bg) px-[9px] font-mono text-[13px] text-(--req-fg)"
                                              >
                                                <Select.Value />
                                              </Select.Trigger>
                                              <Select.Content align="start">
                                                {enumOptions.map((opt) => (
                                                  <Select.Item key={opt} value={opt} label={opt}>
                                                    <span className="font-mono text-[13px]">{opt}</span>
                                                  </Select.Item>
                                                ))}
                                              </Select.Content>
                                            </Select.Root>
                                          )
                                        : (
                                            <input
                                              id={`server-var-${variable.name}`}
                                              type="text"
                                              value={value}
                                              placeholder="Enter Value"
                                              onChange={(event) =>
                                                onServerVarsChange({
                                                  ...serverVars,
                                                  [variable.name]: event.target.value
                                                })}
                                              className="h-[34px] w-full rounded-[7px] border border-(--req-border) bg-(--req-bg) px-[9px] font-mono text-[13px] text-(--req-fg) transition-colors outline-none placeholder:text-(--req-placeholder) focus:border-(--req-accent)"
                                            />
                                          )}
                                    </div>
                                  </div>
                                )
                              })}
                            </div>
                          </div>
                        </motion.div>
                      )
                    : null}
                </AnimatePresence>
              </motion.div>
            )
          : null}
      </AnimatePresence>
    </div>
  )
}
