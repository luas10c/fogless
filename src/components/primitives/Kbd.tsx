import type { ReactNode } from 'react'

export interface KbdProps {
  children: ReactNode
  className?: string
}

export function Kbd({ children, className = '' }: KbdProps) {
  return (
    <kbd
      className={`inline-flex items-center rounded-control border border-border bg-card-elevated px-1.5 py-0.5 font-mono text-xs leading-none text-muted ${className}`}
    >
      {children}
    </kbd>
  )
}
