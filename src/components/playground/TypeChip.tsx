import { ReactComponent as PlusIcon } from '#/assets/plus.svg'
import { Tooltip } from '../primitives/Tooltip'

export interface TypeChipProps {
  type: string
  onAdd?: () => void
  title?: string
}

export function TypeChip({ type, onAdd, title }: TypeChipProps) {
  const label = title ?? `Include ${type} field`

  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <button
          type="button"
          onClick={onAdd}
          aria-label={label}
          className="inline-flex h-6 shrink-0 cursor-pointer items-center gap-3 rounded-[6px] border border-(--req-border) bg-(--req-chip) px-2 font-mono text-[12px] leading-none text-(--req-fg-muted) transition-colors hover:border-(--req-fg-muted) hover:text-(--req-fg-secondary) focus-visible:outline-1 focus-visible:outline-(--req-accent)"
        >
          <span>{type}</span>
          <PlusIcon
            width={12}
            height={12}
            aria-hidden="true"
            focusable="false"
            className="shrink-0"
          />
        </button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content side="left">{label}</Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}
