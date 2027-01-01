import type { Ref, TextareaHTMLAttributes } from 'react'
import { cn } from '#/lib/cn'

export interface TextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  ref?: Ref<HTMLTextAreaElement>
}

export function Textarea({ className = '', ref, ...props }: TextareaProps) {
  return (
    <textarea
      ref={ref}
      className={cn(
        'min-h-18 w-full resize-none rounded-lg border border-border-strong bg-secondary p-3 font-sans text-base leading-snug text-foreground transition-colors outline-none placeholder:text-muted focus-visible:border-border-strong focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-inset disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      {...props}
    />
  )
}
