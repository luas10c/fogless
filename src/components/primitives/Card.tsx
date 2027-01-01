import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '#/lib/cn'

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  elevated?: boolean
  children: ReactNode
}

export function Card({
  elevated = false,
  className = '',
  children,
  ...props
}: CardProps) {
  const bg = elevated ? 'bg-card-elevated' : 'bg-card'
  return (
    <div
      className={cn(
        'overflow-hidden rounded-card border border-border',
        bg,
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}
