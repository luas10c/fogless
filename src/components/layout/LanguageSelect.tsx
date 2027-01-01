import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'
import { ReactComponent as CaretDownIcon } from '#/assets/caret-down.svg'
import { ReactComponent as CaretUpIcon } from '#/assets/caret-up.svg'
import { ReactComponent as TranslateIcon } from '#/assets/translate.svg'
import { cn } from '#/lib/cn'
import type { LanguageOption, LocaleCode } from '../../types'

export interface LanguageSelectProps {
  languages: LanguageOption[]
  value: LocaleCode
  label: string
  onChange: (locale: LocaleCode) => void
  menuTitle?: string
}

export function LanguageSelect({
  languages,
  value,
  label,
  onChange,
  menuTitle = 'Choose a language'
}: LanguageSelectProps) {
  const [open, setOpen] = useState(false)
  const [activeIdx, setActiveIdx] = useState(0)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([])
  const listboxId = useId()

  useEffect(() => {
    if (!open) return
    const idx = Math.max(0, languages.findIndex((l) => l.code === value))
    setActiveIdx(idx)
    const frame = window.requestAnimationFrame(() => {
      optionRefs.current[idx]?.focus()
    })

    function handleOutsideClick(event: MouseEvent) {
      if (!wrapperRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        setOpen(false)
        triggerRef.current?.focus()
      }
    }

    document.addEventListener('mousedown', handleOutsideClick)
    window.addEventListener('keydown', handleKeyDown, true)
    return () => {
      window.cancelAnimationFrame(frame)
      document.removeEventListener('mousedown', handleOutsideClick)
      window.removeEventListener('keydown', handleKeyDown, true)
    }
  }, [open, languages, value])

  if (languages.length <= 1) return null
  const activeLanguage = languages.find((lang) => lang.code === value) ?? languages[0]

  function handleMenuKeyDown(event: React.KeyboardEvent) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      const next = (activeIdx + 1) % languages.length
      setActiveIdx(next)
      optionRefs.current[next]?.focus()
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      const next = (activeIdx - 1 + languages.length) % languages.length
      setActiveIdx(next)
      optionRefs.current[next]?.focus()
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      const lang = languages[activeIdx]
      if (lang) {
        onChange(lang.code)
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
  }

  return (
    <div ref={wrapperRef} className="relative inline-flex items-center">
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={(event) => {
          if (!open && (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ')) {
            event.preventDefault()
            setOpen(true)
          }
        }}
        className={cn(
          'inline-flex h-[30px] cursor-pointer items-center gap-[6px] rounded-[8px] border-0 px-2 font-sans text-[14px] leading-none font-medium text-muted transition-colors outline-none hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
          open ? 'bg-hover text-foreground' : 'bg-transparent'
        )}
      >
        <TranslateIcon width={16} height={16} aria-hidden="true" focusable="false" className="shrink-0" />
        <span className="whitespace-nowrap">{activeLanguage.label}</span>
        {open
          ? <CaretUpIcon width={14} height={14} aria-hidden="true" focusable="false" className="shrink-0" />
          : <CaretDownIcon width={14} height={14} aria-hidden="true" focusable="false" className="shrink-0" />}
      </button>

      <AnimatePresence>
        {open
          ? (
              <motion.div
                key="language-menu"
                id={listboxId}
                role="listbox"
                aria-label={menuTitle}
                onKeyDown={handleMenuKeyDown}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
                className="absolute top-full left-1/2 z-100 mt-1 w-60 origin-top -translate-x-1/2 rounded-[12px] border border-border bg-card-elevated p-1 shadow-xl"
              >
                <div className="flex h-[34px] items-center px-2 font-sans text-[12px] font-medium text-muted">
                  {menuTitle}
                </div>
                <div className="flex flex-col gap-[2px]">
                  {languages.map((lang, idx) => {
                    const selected = lang.code === value
                    return (
                      <button
                        key={lang.code}
                        ref={(node) => {
                          optionRefs.current[idx] = node
                        }}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onMouseEnter={() => setActiveIdx(idx)}
                        onClick={() => {
                          onChange(lang.code)
                          setOpen(false)
                          triggerRef.current?.focus()
                        }}
                        className={cn(
                          'flex h-8 w-full cursor-pointer items-center rounded-[8px] px-2 text-left font-sans text-[14px] transition-colors outline-none focus-visible:ring-1 focus-visible:ring-ring',
                          selected
                            ? 'bg-accent-soft font-medium text-primary hover:bg-accent-soft hover:text-primary'
                            : 'text-muted hover:bg-hover hover:text-foreground focus:bg-hover focus:text-foreground'
                        )}
                      >
                        {lang.label}
                      </button>
                    )
                  })}
                </div>
              </motion.div>
            )
          : null}
      </AnimatePresence>
    </div>
  )
}
