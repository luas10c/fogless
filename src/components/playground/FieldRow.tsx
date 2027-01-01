import type { ReactNode } from 'react'
import { ReactComponent as XIcon } from '#/assets/x.svg'
import { cn } from '#/lib/cn'
import { Tooltip } from '../primitives/Tooltip'
import { TypeChip } from './TypeChip'
import { VariableInput } from './VariablePills'

export interface FieldRowProps {
  name: string
  required?: boolean
  included?: boolean
  typeLabel?: string
  value: string
  placeholder?: string
  inputType?: string
  prefix?: string
  onChange: (value: string) => void
  onInclude?: () => void
  onRemove?: () => void
  rightSlot?: ReactNode
  inputId?: string
}

export function FieldRow({
  name,
  required = false,
  included = true,
  typeLabel,
  value,
  placeholder = 'Enter value',
  inputType = 'text',
  prefix,
  onChange,
  onInclude,
  onRemove,
  rightSlot,
  inputId
}: FieldRowProps) {
  const showActive = required || included

  return (
    <div className="flex h-[41px] shrink-0 items-center border-b border-(--req-border)">
      <label
        htmlFor={inputId}
        className={cn(
          'flex w-60 shrink-0 items-center truncate pr-2 pl-4 font-mono text-[13px] leading-none',
          showActive ? 'text-(--req-fg)' : 'text-(--req-fg-secondary)'
        )}
      >
        <span className="truncate">{name}</span>
        {required
          ? (
              <span
                aria-hidden="true"
                className="ml-[2px] translate-y-[-2px] font-mono text-[13px] text-(--req-required)"
              >
                *
              </span>
            )
          : null}
      </label>

      <div className="flex min-w-0 flex-1 items-center gap-3 self-stretch pr-4">
        {prefix
          ? (
              <span className="shrink-0 font-mono text-[13px] leading-none text-(--req-fg-secondary)">
                {prefix}
              </span>
            )
          : null}

        <VariableInput
          id={inputId}
          type={inputType}
          value={value}
          placeholder={placeholder}
          showActive={showActive}
          onChange={(nextValue) => {
            if (!included && onInclude) onInclude()
            onChange(nextValue)
          }}
        />

        {rightSlot}

        {!required && included && onRemove
          ? (
              <Tooltip.Root>
                <Tooltip.Trigger asChild>
                  <button
                    type="button"
                    aria-label={`Remove ${name}`}
                    onClick={onRemove}
                    className="inline-flex size-[22px] shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-(--req-fg-muted) transition-colors hover:bg-(--req-item-active) hover:text-(--req-fg) focus-visible:outline-1 focus-visible:outline-(--req-accent)"
                  >
                    <XIcon width={12} height={12} aria-hidden="true" focusable="false" />
                  </button>
                </Tooltip.Trigger>
                <Tooltip.Portal>
                  <Tooltip.Content side="left">{`Remove ${name}`}</Tooltip.Content>
                </Tooltip.Portal>
              </Tooltip.Root>
            )
          : null}

        {!required && !included && typeLabel
          ? (
              <TypeChip
                type={typeLabel}
                onAdd={onInclude}
                title={`Add ${name}`}
              />
            )
          : null}
      </div>
    </div>
  )
}
