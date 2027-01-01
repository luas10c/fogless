import type { HTMLAttributes, Ref } from 'react'
import { cn } from '#/lib/cn'

export type SeparatorOrientation = 'horizontal' | 'vertical'

export interface SeparatorProps extends HTMLAttributes<HTMLDivElement> {
  orientation?: SeparatorOrientation
  decorative?: boolean
  ref?: Ref<HTMLDivElement>
}

export function Separator({
  orientation = 'horizontal',
  decorative = true,
  className = '',
  ref,
  ...props
}: SeparatorProps) {
  const isHorizontal = orientation === 'horizontal'

  return (
    <div
      ref={ref}
      role={decorative ? 'none' : 'separator'}
      aria-orientation={decorative ? undefined : orientation}
      className={cn(
        'shrink-0 bg-border',
        isHorizontal ? 'h-px w-full' : 'h-full w-px',
        className
      )}
      {...props}
    />
  )
}
