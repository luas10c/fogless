import { ReactComponent as CaretUpDownIcon } from '#/assets/caret-up-down.svg'
import { ReactComponent as ShapesIcon } from '#/assets/shapes.svg'
import { Dropdown } from '../primitives/Dropdown'
import type { NormalizedApiSpec } from '../../types'

export interface ApiSelectorProps {
  apis: NormalizedApiSpec[]
  activeApiId: string
  label: string
  onSelect: (apiId: string) => void
}

export function ApiSelector({
  apis,
  activeApiId,
  label,
  onSelect
}: ApiSelectorProps) {
  if (apis.length <= 1) return null
  const active = apis.find((a) => a.id === activeApiId) ?? apis[0]

  return (
    <div className="px-3 pb-2">
      <Dropdown
        align="left"
        value={active.id}
        onSelect={onSelect}
        className="w-full"
        options={apis.map((api) => ({
          value: api.id,
          label: api.title,
          description: api.version ? `v${api.version}` : undefined
        }))}
        trigger={(
          <button
            type="button"
            aria-label={label}
            className="flex h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-border bg-card-elevated px-2.5 text-left text-xs font-medium text-foreground transition-colors hover:border-border-strong"
          >
            <span className="flex min-w-0 items-center gap-2">
              <ShapesIcon width={14} height={14} aria-hidden="true" focusable="false" className="shrink-0 text-muted" />
              <span className="truncate">{active.title}</span>
            </span>
            <CaretUpDownIcon width={14} height={14} aria-hidden="true" focusable="false" className="shrink-0 text-muted" />
          </button>
        )}
      />
    </div>
  )
}
