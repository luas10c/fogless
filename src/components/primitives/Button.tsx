import type { ButtonHTMLAttributes, Ref } from 'react'
import { Slot } from '#/components/Slot'
import { cn } from '#/lib/cn'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
export type ButtonSize = 'sm' | 'md'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  asChild?: boolean
  ref?: Ref<HTMLButtonElement>
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-primary-foreground border border-transparent hover:opacity-90',
  secondary:
    'bg-card-elevated text-foreground border border-border hover:bg-card hover:border-border-strong',
  ghost:
    'bg-transparent text-muted border border-transparent hover:bg-card hover:text-foreground',
  danger:
    'bg-danger-soft text-danger border border-danger hover:opacity-90'
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-7 px-2.5 text-xs gap-1.5',
  md: 'h-8.5 px-3 text-sm gap-2'
}

export function Button({
  variant = 'secondary',
  size = 'md',
  type = 'button',
  asChild = false,
  className = '',
  ref,
  ...props
}: ButtonProps) {
  const classes = cn(
    'inline-flex cursor-pointer items-center justify-center rounded-control font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:pointer-events-none disabled:opacity-50',
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    className
  )

  const Component = asChild ? Slot : 'button'

  return (
    <Component
      ref={ref}
      type={asChild ? undefined : type}
      className={classes}
      {...props}
    />
  )
}
