import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '#/lib/cn'

export type BadgeTone = 'neutral' | 'accent' | 'danger' | 'success' | 'warning'

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone
  children: ReactNode
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-card text-muted border-border',
  accent: 'bg-accent-soft text-foreground border-border',
  danger: 'bg-danger-soft text-danger border-danger',
  success: 'bg-method-get-soft text-method-get border-border',
  warning: 'bg-method-put-soft text-method-put border-border'
}

export function Badge({
  tone = 'neutral',
  className = '',
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-control border px-1.5 py-0.5 font-mono text-xs leading-none font-medium',
        TONE_CLASSES[tone],
        className
      )}
      {...props}
    >
      {children}
    </span>
  )
}
