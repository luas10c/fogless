import { useFormatForAria, useFormatForDisplay } from '@tanstack/react-hotkeys'
import { ReactComponent as ArrowLeftIcon } from '#/assets/arrow-left.svg'
import { ReactComponent as ArrowRightIcon } from '#/assets/arrow-right.svg'
import { Kbd } from '../primitives/Kbd'
import { MethodLabel } from '../primitives/MethodLabel'
import { Separator } from '../primitives/Separator'
import type { NormalizedOperation } from '../../types'

export interface PaginationProps {
  basePath: string
  previous: NormalizedOperation | null
  next: NormalizedOperation | null
  previousLabel: string
  nextLabel: string
  onNavigate: (slug: string) => void
}

export function Pagination({
  basePath,
  previous,
  next,
  previousLabel,
  nextLabel,
  onNavigate
}: PaginationProps) {
  const formatForDisplay = useFormatForDisplay()
  const formatForAria = useFormatForAria()

  if (!previous && !next) return null
  const cleanBase = basePath.replace(/\/+$/, '')

  return (
    <>
      <Separator className="mt-10" />
      <nav className="grid grid-cols-1 gap-3 pt-6 sm:grid-cols-2">
        {previous
          ? (
              <a
                href={`${cleanBase}/${previous.slug}`}
                aria-keyshortcuts={formatForAria('K')}
                onClick={(event) => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
                    return
                  }
                  event.preventDefault()
                  onNavigate(previous.slug)
                }}
                className="flex flex-col gap-1.5 rounded-card border border-border bg-card p-3.5 transition-colors hover:border-border-strong hover:bg-card-elevated"
              >
                <span className="flex items-center justify-between gap-2 text-xs text-muted">
                  <span className="inline-flex items-center gap-1">
                    <ArrowLeftIcon width={12} height={12} aria-hidden="true" focusable="false" />
                    <span>{previousLabel}</span>
                  </span>
                  <Kbd>{formatForDisplay('K')}</Kbd>
                </span>
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium text-foreground">
                    {previous.summary}
                  </span>
                  <MethodLabel method={previous.method} />
                </span>
              </a>
            )
          : <div className="hidden sm:block" />}

        {next
          ? (
              <a
                href={`${cleanBase}/${next.slug}`}
                aria-keyshortcuts={formatForAria('J')}
                onClick={(event) => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
                    return
                  }
                  event.preventDefault()
                  onNavigate(next.slug)
                }}
                className="flex flex-col gap-1.5 rounded-card border border-border bg-card p-3.5 text-right transition-colors hover:border-border-strong hover:bg-card-elevated"
              >
                <span className="flex items-center justify-between gap-2 text-xs text-muted">
                  <Kbd>{formatForDisplay('J')}</Kbd>
                  <span className="inline-flex items-center gap-1">
                    <span>{nextLabel}</span>
                    <ArrowRightIcon width={12} height={12} aria-hidden="true" focusable="false" />
                  </span>
                </span>
                <span className="flex items-center justify-between gap-2">
                  <MethodLabel method={next.method} />
                  <span className="truncate text-sm font-medium text-foreground">
                    {next.summary}
                  </span>
                </span>
              </a>
            )
          : null}
      </nav>
    </>
  )
}
