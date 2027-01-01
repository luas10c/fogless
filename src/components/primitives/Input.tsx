import type { InputHTMLAttributes, Ref } from 'react'
import { cn } from '#/lib/cn'

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  ref?: Ref<HTMLInputElement>
}

export function Input({ className = '', ref, ...props }: InputProps) {
  return (
    <input
      ref={ref}
      className={cn(
        'h-8.5 w-full rounded-control border border-border bg-card-elevated px-2.5 text-sm text-foreground transition-colors placeholder:text-muted focus-visible:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent disabled:opacity-50',
        className
      )}
      {...props}
    />
  )
}
