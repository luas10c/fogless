import { type ReactNode, useState } from 'react'
import { ReactComponent as CheckIcon } from '#/assets/check.svg'
import { Popover } from '../Popover'

export interface DropdownOption {
  value: string
  label: string
  description?: string
  href?: string
}

export interface DropdownProps {
  options: DropdownOption[]
  value?: string
  onSelect?: (value: string) => void
  trigger: ReactNode
  align?: 'left' | 'right'
  className?: string
}

export function Dropdown({
  options,
  value,
  onSelect,
  trigger,
  align = 'right',
  className = ''
}: DropdownProps) {
  const [open, setOpen] = useState(false)

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <div className={`inline-block ${className}`}>
        <Popover.Trigger asChild>{trigger}</Popover.Trigger>
      </div>
      <Popover.Portal>
        <Popover.Content align={align === 'left' ? 'start' : 'end'}>
          <div role="menu" className="flex flex-col gap-0.5">
            {options.map((opt) => {
              const active = opt.value === value
              if (opt.href) {
                return (
                  <a
                    key={opt.value}
                    href={opt.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    role="menuitem"
                    onClick={() => setOpen(false)}
                    className="flex items-center justify-between gap-2 rounded-control px-2.5 py-1.5 text-left text-xs font-medium text-foreground transition-colors hover:bg-card"
                  >
                    <span>{opt.label}</span>
                  </a>
                )
              }
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onSelect?.(opt.value)
                    setOpen(false)
                  }}
                  className={`flex cursor-pointer items-center justify-between gap-2 rounded-control px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-card ${active ? 'bg-card font-medium text-foreground' : 'text-muted'}`}
                >
                  <span className="flex flex-col">
                    <span className="text-foreground">{opt.label}</span>
                    {opt.description
                      ? <span className="text-xs text-muted">{opt.description}</span>
                      : null}
                  </span>
                  {active
                    ? <CheckIcon width={14} height={14} aria-hidden="true" focusable="false" className="text-accent" />
                    : null}
                </button>
              )
            })}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
