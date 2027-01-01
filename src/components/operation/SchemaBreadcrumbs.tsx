import { ReactComponent as CaretRightIcon } from '#/assets/caret-right.svg'
import { Dropdown } from '../primitives/Dropdown'

export interface SchemaBreadcrumbItem {
  id: string
  label: string
}

export interface SchemaBreadcrumbsProps {
  items: SchemaBreadcrumbItem[]
  onSelect: (index: number) => void
}

export function SchemaBreadcrumbs({
  items,
  onSelect
}: SchemaBreadcrumbsProps) {
  if (items.length <= 1) return null

  const shouldCollapse = items.length > 3
  const first = items[0]
  const hidden = shouldCollapse ? items.slice(1, items.length - 1) : []
  const tail = shouldCollapse ? [items[items.length - 1]] : items.slice(1)

  return (
    <nav
      aria-label="Schema breadcrumbs"
      className="flex items-center gap-1 overflow-x-auto border-b border-border bg-secondary px-3 py-2 text-xs"
    >
      <button
        type="button"
        onClick={() => onSelect(0)}
        className="shrink-0 cursor-pointer rounded-control px-1.5 py-0.5 font-mono text-muted transition-colors hover:bg-card-elevated hover:text-foreground"
      >
        {first.label}
      </button>

      {shouldCollapse
        ? (
            <>
              <CaretRightIcon width={12} height={12} aria-hidden="true" focusable="false" className="shrink-0 text-muted" />
              <Dropdown
                align="left"
                options={hidden.map((item, idx) => ({
                  value: String(idx + 1),
                  label: item.label
                }))}
                onSelect={(value) => onSelect(Number(value))}
                trigger={(
                  <button
                    type="button"
                    aria-label="More schema levels"
                    className="cursor-pointer rounded-control px-1.5 py-0.5 font-mono text-muted hover:bg-card-elevated hover:text-foreground"
                  >
                    ...
                  </button>
                )}
              />
            </>
          )
        : null}

      {tail.map((item, idx) => {
        const actualIndex = shouldCollapse ? items.length - 1 : idx + 1
        const isLast = actualIndex === items.length - 1
        return (
          <span key={item.id} className="inline-flex shrink-0 items-center gap-1">
            <CaretRightIcon width={12} height={12} aria-hidden="true" focusable="false" className="text-muted" />
            <button
              type="button"
              aria-current={isLast ? 'page' : undefined}
              onClick={() => onSelect(actualIndex)}
              className={`cursor-pointer rounded-control px-1.5 py-0.5 font-mono transition-colors ${isLast ? 'font-semibold text-foreground' : 'text-muted hover:bg-card-elevated hover:text-foreground'}`}
            >
              {item.label}
            </button>
          </span>
        )
      })}
    </nav>
  )
}
