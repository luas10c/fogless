import type { ReactNode } from 'react'

export interface SectionHeaderProps {
  icon: ReactNode
  title: string
  count?: number
  right?: ReactNode
  className?: string
}

export function SectionHeader({
  icon,
  title,
  count,
  right,
  className = ''
}: SectionHeaderProps) {
  return (
    <div
      className={`flex h-[41px] shrink-0 items-center justify-between border-b border-(--req-border) pr-3 pl-4 ${className}`}
    >
      <div className="flex min-w-0 items-center gap-2">
        <span className="inline-flex size-[14px] shrink-0 items-center justify-center text-(--req-accent)">
          {icon}
        </span>
        <span className="truncate font-sans text-[13px] leading-none font-medium text-(--req-fg)">
          {title}
        </span>
        {count !== undefined
          ? (
              <span className="inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full bg-secondary px-1.5 font-mono text-[11px] leading-none font-medium text-muted">
                {count}
              </span>
            )
          : null}
      </div>
      {right ? <div className="relative flex shrink-0 items-center">{right}</div> : null}
    </div>
  )
}
