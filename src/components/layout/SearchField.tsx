import { useState } from 'react'
import { ReactComponent as MagnifyingGlassIcon } from '#/assets/magnifying-glass.svg'
import { Kbd } from '../primitives/Kbd'

export interface SearchFieldProps {
  label: string
  onOpen: () => void
  triggerRef?: React.Ref<HTMLButtonElement>
}

export function SearchField({ label, onOpen, triggerRef }: SearchFieldProps) {
  const [isMac] = useState(() =>
    typeof navigator !== 'undefined'
    && /mac/i.test(navigator.platform || navigator.userAgent))

  return (
    <div className="px-3 pb-2">
      <button
        ref={triggerRef}
        type="button"
        onClick={onOpen}
        className="flex h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-border bg-card-elevated px-2.5 text-xs text-muted transition-colors hover:border-border-strong hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <span className="inline-flex items-center gap-2">
          <MagnifyingGlassIcon width={14} height={14} aria-hidden="true" focusable="false" />
          <span>{label}</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <Kbd>{isMac ? '⌘K' : 'Ctrl K'}</Kbd>
        </span>
      </button>
    </div>
  )
}
