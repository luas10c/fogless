import { AnimatePresence, motion } from 'motion/react'
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState
} from 'react'
import { createPortal } from 'react-dom'
import { ReactComponent as ArrowDownIcon } from '#/assets/arrow-down.svg'
import { ReactComponent as ArrowElbowDownLeftIcon } from '#/assets/arrow-elbow-down-left.svg'
import { ReactComponent as ArrowUpIcon } from '#/assets/arrow-up.svg'
import { ReactComponent as CaretDownIcon } from '#/assets/caret-down.svg'
import { ReactComponent as MagnifyingGlassIcon } from '#/assets/magnifying-glass.svg'
import { cn } from '#/lib/cn'
import { filterSearchIndex } from '../../spec/search-index'
import type { SearchDocument } from '../../types'
import { Badge } from '../primitives/Badge'
import { MethodLabel } from '../primitives/MethodLabel'
import { Scrollable } from '../primitives/Scrollable'

export interface SearchDialogProps {
  open: boolean
  onClose: () => void
  index: SearchDocument[]
  activeApiId: string
  basePath?: string
  placeholder?: string
  emptyLabel: string
  title: string
  webhookLabel: string
  onSelect: (slug: string) => void
}

interface FilterOption {
  value: string
  label: string
  description?: string
}

export function SearchDialog({
  open,
  onClose,
  index,
  activeApiId,
  basePath = '',
  emptyLabel,
  title,
  webhookLabel,
  onSelect
}: SearchDialogProps) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [filterOpen, setFilterOpen] = useState(false)
  const [activeIdx, setActiveIdx] = useState(0)
  const [filterActiveIdx, setFilterActiveIdx] = useState(0)
  const [mounted, setMounted] = useState(false)

  const inputRef = useRef<HTMLInputElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const previousActiveRef = useRef<HTMLElement | null>(null)
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([])
  const isKeyboardNavRef = useRef(false)
  const keyboardNavTimerRef = useRef<number | null>(null)

  const listboxId = useId()
  const filterListboxId = useId()
  const optionIdPrefix = useId()
  const cleanPrefix = basePath.replace(/\/+$/, '')

  useEffect(() => {
    setMounted(true)
    return () => {
      if (keyboardNavTimerRef.current !== null) {
        window.clearTimeout(keyboardNavTimerRef.current)
      }
    }
  }, [])

  const categories = useMemo<FilterOption[]>(() => {
    const scoped = index.filter((item) => item.apiId === activeApiId)
    const uniqueTags = Array.from(new Set(scoped.map((item) => item.tag).filter(Boolean)))
    return [
      { value: 'all', label: 'All' },
      ...uniqueTags.map((tag) => ({
        value: tag,
        label: tag,
        description: `Only results about ${tag}`
      }))
    ]
  }, [index, activeApiId])

  const activeCategory = categories.find((c) => c.value === category) ?? categories[0]

  const results = useMemo(
    () => filterSearchIndex(index, query, activeApiId, category),
    [index, query, activeApiId, category]
  )

  const activeOptionId = results[activeIdx]
    ? `${optionIdPrefix}-${activeIdx}`
    : undefined

  const markKeyboardNav = useCallback(() => {
    isKeyboardNavRef.current = true
    if (keyboardNavTimerRef.current !== null) {
      window.clearTimeout(keyboardNavTimerRef.current)
    }
    keyboardNavTimerRef.current = window.setTimeout(() => {
      isKeyboardNavRef.current = false
      keyboardNavTimerRef.current = null
    }, 150)
  }, [])

  useEffect(() => {
    if (!open) return
    previousActiveRef.current = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null
    setQuery('')
    setCategory('all')
    setFilterOpen(false)
    setActiveIdx(0)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const frame = window.requestAnimationFrame(() => {
      inputRef.current?.focus()
    })

    return () => {
      window.cancelAnimationFrame(frame)
      document.body.style.overflow = prevOverflow
      previousActiveRef.current?.focus()
    }
  }, [open])

  useEffect(() => {
    if (!open || results.length === 0) return
    if (!isKeyboardNavRef.current) return
    optionRefs.current[activeIdx]?.scrollIntoView({ block: 'nearest' })
  }, [activeIdx, open, results.length])

  const selectCategory = useCallback((value: string) => {
    setCategory(value)
    setFilterOpen(false)
    setActiveIdx(0)
    window.requestAnimationFrame(() => {
      inputRef.current?.focus()
    })
  }, [])

  const openDocument = useCallback(
    (doc: SearchDocument, newTab: boolean) => {
      if (newTab) {
        const href = `${cleanPrefix}/${doc.slug}`
        window.open(href, '_blank', 'noopener,noreferrer')
        return
      }
      onSelect(doc.slug)
      onClose()
    },
    [cleanPrefix, onClose, onSelect]
  )

  useEffect(() => {
    if (!open) return

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        if (filterOpen) {
          setFilterOpen(false)
          inputRef.current?.focus()
        } else {
          onClose()
        }
        return
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
        if (focusables.length === 0) return
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown, true)
    return () => window.removeEventListener('keydown', handleKeyDown, true)
  }, [open, filterOpen, onClose])

  useEffect(() => {
    if (!filterOpen) return
    const idx = Math.max(0, categories.findIndex((c) => c.value === category))
    setFilterActiveIdx(idx)

    function handleOutsideClick(event: MouseEvent) {
      const target = event.target as Node
      if (
        dropdownRef.current?.contains(target)
        || triggerRef.current?.contains(target)
      ) {
        return
      }
      setFilterOpen(false)
    }

    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [filterOpen, categories, category])

  function handleInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return

    if (filterOpen) {
      if (event.key === 'ArrowDown') {
        event.preventDefault()
        setFilterActiveIdx((i) => (i + 1) % categories.length)
      } else if (event.key === 'ArrowUp') {
        event.preventDefault()
        setFilterActiveIdx((i) => (i - 1 + categories.length) % categories.length)
      } else if (event.key === 'Enter') {
        event.preventDefault()
        const opt = categories[filterActiveIdx]
        if (opt) selectCategory(opt.value)
      }
      return
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (results.length > 0) {
        markKeyboardNav()
        setActiveIdx((i) => (i + 1) % results.length)
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (results.length > 0) {
        markKeyboardNav()
        setActiveIdx((i) => (i - 1 + results.length) % results.length)
      }
    } else if (event.key === 'Enter') {
      const doc = results[activeIdx]
      if (!doc) return
      event.preventDefault()
      openDocument(doc, event.metaKey || event.ctrlKey)
    }
  }

  function handleFilterKeyDown(event: React.KeyboardEvent) {
    if (event.nativeEvent.isComposing) return

    if (!filterOpen) {
      if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        setFilterOpen(true)
      }
      return
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setFilterActiveIdx((i) => (i + 1) % categories.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setFilterActiveIdx((i) => (i - 1 + categories.length) % categories.length)
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      const opt = categories[filterActiveIdx]
      if (opt) selectCategory(opt.value)
    }
  }

  if (!mounted) return null

  return createPortal(
    <AnimatePresence>
      {open
        ? (
            <motion.div
              key="search-palette-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                  if (filterOpen) {
                    setFilterOpen(false)
                    inputRef.current?.focus()
                  } else {
                    onClose()
                  }
                }
              }}
              className="fixed inset-0 z-50 flex items-start justify-center bg-[rgba(10,10,10,0.75)] px-4 pt-[12vh] backdrop-blur-sm"
            >
              <motion.div
                key="search-palette-dialog"
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-label={title}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.25, ease: 'easeOut' }}
                className="relative w-160 max-w-[calc(100vw-32px)] overflow-visible rounded-[12px] border border-border bg-card shadow-2xl"
              >
                {/* Live region for screen readers */}
                <div aria-live="polite" className="sr-only">
                  {results.length === 1 ? '1 result' : `${results.length} results`}
                </div>

                {/* Header: 54px */}
                <div className="flex h-[54px] items-center gap-[10px] rounded-t-[11px] bg-card px-3">
                  <MagnifyingGlassIcon
                    width={18}
                    height={18}
                    aria-hidden="true"
                    focusable="false"
                    className="shrink-0 text-muted"
                  />
                  <input
                    ref={inputRef}
                    type="text"
                    role="combobox"
                    aria-expanded={results.length > 0}
                    aria-controls={listboxId}
                    aria-activedescendant={activeOptionId}
                    aria-autocomplete="list"
                    aria-label="Search"
                    value={query}
                    onChange={(event) => {
                      setQuery(event.target.value)
                      setActiveIdx(0)
                    }}
                    onKeyDown={handleInputKeyDown}
                    placeholder="Search"
                    className="min-w-0 flex-1 border-0 bg-transparent p-0 font-sans text-[18px] leading-none text-foreground outline-none placeholder:text-muted"
                  />
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close search"
                    className="inline-flex h-[30px] w-10 shrink-0 cursor-pointer items-center justify-center rounded-[8px] border border-border bg-transparent font-mono text-[12px] leading-none text-muted transition-colors outline-none hover:bg-hover hover:text-foreground focus-visible:border-primary"
                  >
                    ESC
                  </button>
                </div>

                {/* Filter row: above results */}
                <div className="relative flex h-[41px] items-center border-t border-border bg-secondary pr-3 pl-[6px]">
                  <div className="relative">
                    <button
                      ref={triggerRef}
                      type="button"
                      aria-haspopup="listbox"
                      aria-expanded={filterOpen}
                      aria-controls={filterListboxId}
                      onClick={() => setFilterOpen((prev) => !prev)}
                      onKeyDown={handleFilterKeyDown}
                      className={cn(
                        'inline-flex h-7 cursor-pointer items-center rounded-[6px] px-2 font-sans text-[12px] leading-none transition-colors outline-none hover:bg-hover',
                        filterOpen ? 'bg-hover' : 'bg-transparent'
                      )}
                    >
                      <span className="text-muted">Filter</span>
                      <span className="ml-3 font-medium text-foreground">
                        {activeCategory?.label ?? 'All'}
                      </span>
                      <CaretDownIcon
                        width={12}
                        height={12}
                        aria-hidden="true"
                        focusable="false"
                        className="ml-[6px] shrink-0 text-muted"
                      />
                    </button>

                    <AnimatePresence>
                      {filterOpen
                        ? (
                            <motion.div
                              key="search-filter-dropdown"
                              ref={dropdownRef}
                              id={filterListboxId}
                              role="listbox"
                              aria-label="Filter by category"
                              onKeyDown={handleFilterKeyDown}
                              initial={{ opacity: 0, scale: 0.95 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.95 }}
                              transition={{ duration: 0.16, ease: 'easeOut' }}
                              className="absolute top-full left-0 z-50 mt-1 flex w-60 origin-top-left flex-col gap-1 rounded-[8px] border border-border bg-card-elevated/95 p-1 shadow-xl backdrop-blur-sm"
                            >
                              {categories.map((opt, idx) => {
                                const selected = opt.value === category
                                const focused = idx === filterActiveIdx
                                const isAll = opt.value === 'all'
                                return (
                                  <button
                                    key={opt.value}
                                    type="button"
                                    role="option"
                                    aria-selected={selected}
                                    onMouseEnter={() => setFilterActiveIdx(idx)}
                                    onClick={() => selectCategory(opt.value)}
                                    className={cn(
                                      'flex w-full cursor-pointer flex-col justify-center rounded-[6px] px-2 text-left transition-colors outline-none',
                                      isAll ? 'h-8' : 'h-[50px]',
                                      selected
                                        ? 'bg-accent-soft text-primary'
                                        : focused
                                          ? 'bg-hover text-foreground'
                                          : 'text-foreground hover:bg-hover'
                                    )}
                                  >
                                    <span className="font-sans text-[14px] leading-5 font-medium">
                                      {opt.label}
                                    </span>
                                    {opt.description
                                      ? (
                                          <span
                                            className={cn(
                                              'truncate font-sans text-[12px] leading-5',
                                              selected ? 'text-primary/80' : 'text-muted'
                                            )}
                                          >
                                            {opt.description}
                                          </span>
                                        )
                                      : null}
                                  </button>
                                )
                              })}
                            </motion.div>
                          )
                        : null}
                    </AnimatePresence>
                  </div>
                </div>

                {/* Results */}
                <div className="border-t border-border bg-card">
                  <Scrollable fullHeight={false} className="max-h-90">
                    <div id={listboxId} role="listbox" className="p-2">
                      {results.length === 0
                        ? (
                            <div className="py-10 text-center text-sm text-muted">
                              {emptyLabel}
                            </div>
                          )
                        : results.map((doc, idx) => {
                            const active = idx === activeIdx
                            return (
                              <button
                                key={doc.id}
                                ref={(node) => {
                                  optionRefs.current[idx] = node
                                }}
                                id={`${optionIdPrefix}-${idx}`}
                                type="button"
                                role="option"
                                aria-selected={active}
                                tabIndex={-1}
                                onMouseMove={() => {
                                  if (!isKeyboardNavRef.current && activeIdx !== idx) {
                                    setActiveIdx(idx)
                                  }
                                }}
                                onClick={(event) => {
                                  openDocument(doc, event.metaKey || event.ctrlKey)
                                }}
                                className={cn(
                                  'flex w-full cursor-pointer items-center justify-between gap-3 rounded-[6px] px-3 py-2 text-left transition-colors',
                                  active
                                    ? 'bg-accent-soft text-primary'
                                    : 'text-foreground hover:bg-hover'
                                )}
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2">
                                    <span className="truncate text-sm font-medium">
                                      {doc.title}
                                    </span>
                                    {doc.isWebhook
                                      ? <Badge tone="accent">{webhookLabel}</Badge>
                                      : null}
                                  </div>
                                  <div
                                    className={cn(
                                      'truncate font-mono text-xs',
                                      active ? 'text-primary/80' : 'text-muted'
                                    )}
                                  >
                                    {doc.tag}
                                    {' · '}
                                    {doc.path}
                                  </div>
                                </div>
                                <MethodLabel method={doc.method} />
                              </button>
                            )
                          })}
                    </div>
                  </Scrollable>
                </div>

                {/* Hint bar: 30px inner + 1px divider = 31px border-box -> total empty palette 128px */}
                <div className="pointer-events-none flex h-[31px] items-center rounded-b-[11px] border-t border-border bg-secondary pl-[13px] font-sans text-[13px] leading-none font-medium text-muted select-none">
                  <span className="inline-flex items-center">
                    <ArrowUpIcon width={14} height={14} aria-hidden="true" focusable="false" className="shrink-0" />
                    <ArrowDownIcon width={14} height={14} aria-hidden="true" focusable="false" className="shrink-0" />
                    <span className="sr-only">Use Up and Down arrow keys to</span>
                  </span>
                  <span className="ml-[6px]">Navigate</span>

                  <span className="ml-3 inline-flex items-center">
                    <ArrowElbowDownLeftIcon width={14} height={14} aria-hidden="true" focusable="false" className="shrink-0" />
                    <span className="sr-only">Press Enter to</span>
                  </span>
                  <span className="ml-1">Select</span>
                </div>
              </motion.div>
            </motion.div>
          )
        : null}
    </AnimatePresence>,
    document.body
  )
}
