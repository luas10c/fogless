import { cn } from '#/lib/cn'
import { MethodLabel } from '../primitives/MethodLabel'
import type { NormalizedOperation } from '../../types'

export interface NavItemProps {
  operation: NormalizedOperation
  href: string
  active: boolean
  webhookLabel: string
  onNavigate: (slug: string) => void
}

export function NavItem({
  operation,
  href,
  active,
  webhookLabel,
  onNavigate
}: NavItemProps) {
  return (
    <a
      href={href}
      aria-current={active ? 'page' : undefined}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
          return
        }
        event.preventDefault()
        onNavigate(operation.slug)
      }}
      className={cn(
        'flex h-9 items-center justify-between gap-3 rounded-[8px] px-2.5 py-2 text-[14px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        active
          ? 'bg-accent-soft font-medium text-accent'
          : 'text-muted hover:bg-hover hover:text-foreground',
        operation.deprecated && 'line-through opacity-70'
      )}
    >
      <span className="min-w-0 truncate">{operation.summary}</span>
      {operation.isWebhook
        ? (
            <span className="inline-flex shrink-0 items-center rounded-[8px] border border-current px-1 py-0 text-[12px] leading-[18px] font-normal text-muted">
              {webhookLabel}
            </span>
          )
        : <MethodLabel method={operation.method} />}
    </a>
  )
}
