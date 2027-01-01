import type { ButtonHTMLAttributes, Ref } from 'react'
import { cn } from '#/lib/cn'
import { Tooltip } from './Tooltip'

export interface IconButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string
  active?: boolean
  size?: 'sm' | 'md'
  showTooltip?: boolean
  ref?: Ref<HTMLButtonElement>
}

export function IconButton({
  label,
  active = false,
  size = 'md',
  type = 'button',
  showTooltip = true,
  className = '',
  ref,
  ...props
}: IconButtonProps) {
  const sizeClass = size === 'sm' ? 'h-7 w-7' : 'h-8 w-8'
  const stateClass = active
    ? 'bg-card-elevated text-foreground border-border'
    : 'bg-transparent text-muted border-transparent hover:bg-card hover:text-foreground'

  const button = (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      className={cn(
        'inline-flex cursor-pointer items-center justify-center rounded-control border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:pointer-events-none disabled:opacity-50',
        sizeClass,
        stateClass,
        className
      )}
      {...props}
    />
  )

  if (!showTooltip) return button

  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{button}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content side="bottom">{label}</Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}
