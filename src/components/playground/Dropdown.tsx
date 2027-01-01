import { AnimatePresence, motion } from 'motion/react'
import {
  type ReactNode,
  useEffect,
  useRef
} from 'react'
import { ReactComponent as CheckIcon } from '#/assets/check.svg'
import { cn } from '#/lib/cn'
import { Scrollable } from '../primitives/Scrollable'

export interface RequestDropdownOption {
  value: string
  label: string
  renderLabel?: ReactNode
}

export interface RequestDropdownProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  options: RequestDropdownOption[]
  value: string
  onSelect: (value: string) => void
  ariaLabel: string
  className?: string
  style?: React.CSSProperties
  width?: number
  align?: 'left' | 'right'
  header?: ReactNode
  footer?: ReactNode
}

export function Dropdown({
  open,
  onOpenChange,
  options,
  value,
  onSelect,
  ariaLabel,
  className = '',
  style,
  width,
  align = 'right',
  header,
  footer
}: RequestDropdownProps) {
  const menuRef = useRef<HTMLDivElement>(null)
  const activeIndexRef = useRef(0)

  useEffect(() => {
    if (!open) return
    const idx = Math.max(0, options.findIndex((o) => o.value === value))
    activeIndexRef.current = idx

    const frame = window.requestAnimationFrame(() => {
      const items = menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]')
      items?.[idx]?.focus()
    })

    function handleMouseDown(event: MouseEvent) {
      const target = event.target as Node | null
      if (!menuRef.current || !target) return
      if (menuRef.current.contains(target)) return
      const triggerEl = (target instanceof Element ? target.closest('[data-req-dropdown-trigger]') : null)
      if (triggerEl) return
      onOpenChange(false)
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        onOpenChange(false)
        return
      }
      const items = menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]')
      if (!items || items.length === 0) return

      if (event.key === 'ArrowDown') {
        event.preventDefault()
        activeIndexRef.current = (activeIndexRef.current + 1) % items.length
        items[activeIndexRef.current]?.focus()
      } else if (event.key === 'ArrowUp') {
        event.preventDefault()
        activeIndexRef.current = (activeIndexRef.current - 1 + items.length) % items.length
        items[activeIndexRef.current]?.focus()
      } else if (event.key === 'Home') {
        event.preventDefault()
        activeIndexRef.current = 0
        items[0]?.focus()
      } else if (event.key === 'End') {
        event.preventDefault()
        activeIndexRef.current = items.length - 1
        items[items.length - 1]?.focus()
      }
    }

    document.addEventListener('mousedown', handleMouseDown)
    window.addEventListener('keydown', handleKeyDown, true)
    return () => {
      window.cancelAnimationFrame(frame)
      document.removeEventListener('mousedown', handleMouseDown)
      window.removeEventListener('keydown', handleKeyDown, true)
    }
  }, [open, onOpenChange, options, value])

  const alignClass = align === 'left' ? 'left-0' : 'right-0'

  return (
    <AnimatePresence>
      {open
        ? (
            <motion.div
              key={ariaLabel}
              ref={menuRef}
              role="menu"
              aria-label={ariaLabel}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              style={{
                width: width ? `${width}px` : undefined,
                boxShadow: '0 12px 32px rgba(0, 0, 0, 0.55)',
                ...style
              }}
              className={cn(
                'z-50 min-w-36 origin-top rounded-lg border border-(--req-border) bg-(--req-dropdown) p-1',
                !style?.position && !className.includes('absolute') && ['absolute top-full mt-1', alignClass],
                className
              )}
            >
              {header}
              <Scrollable fullHeight={false} className="max-h-60">
                <div className="flex flex-col pe-2.5">
                  {options.map((opt, idx) => {
                    const active = opt.value === value
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="menuitemradio"
                        aria-checked={active}
                        onMouseEnter={() => {
                          activeIndexRef.current = idx
                        }}
                        onClick={() => {
                          onSelect(opt.value)
                          onOpenChange(false)
                        }}
                        className={cn(
                          'flex h-7 w-full cursor-pointer items-center justify-between gap-2 rounded-[6px] px-2 text-left font-mono text-[12px] transition-colors outline-none focus:bg-(--req-item-active)',
                          active
                            ? 'bg-(--req-item-active) text-(--req-fg)'
                            : 'text-(--req-fg-secondary) hover:bg-(--req-item-active) hover:text-(--req-fg)'
                        )}
                      >
                        <span className="min-w-0 truncate">
                          {opt.renderLabel ?? opt.label}
                        </span>
                        {active
                          ? (
                              <CheckIcon
                                width={14}
                                height={14}
                                aria-hidden="true"
                                focusable="false"
                                className="shrink-0 text-(--req-accent)"
                              />
                            )
                          : null}
                      </button>
                    )
                  })}
                </div>
              </Scrollable>
              {footer}
            </motion.div>
          )
        : null}
    </AnimatePresence>
  )
}
