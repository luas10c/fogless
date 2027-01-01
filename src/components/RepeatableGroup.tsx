import { Reorder, useDragControls } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { ReactComponent as DotsSixVerticalIcon } from '#/assets/dots-six-vertical.svg'
import { ReactComponent as PlusIcon } from '#/assets/plus.svg'
import { ReactComponent as XIcon } from '#/assets/x.svg'
import { cn } from '#/lib/cn'
import { Popover } from './Popover'
import { IconButton } from './primitives/IconButton'

export interface RepeatableAddOption {
  value: string
  label: string
  icon?: ReactNode
}

export interface RepeatableGroupProps {
  count: number
  max?: number
  onAdd: (type?: string) => void
  addOptions?: RepeatableAddOption[]
  onRemove?: (index: number) => void
  showRemove?: (index: number) => boolean
  reorderKeys?: string[]
  onReorder?: (orderedKeys: string[]) => void
  renderRow: (index: number) => ReactNode
  addLabel: string
  removeLabel?: string
  dragLabel?: string
  className?: string
  rowClassName?: string
}

function ReorderableRow({
  itemKey,
  canRemove,
  removeLabel,
  dragLabel,
  rowClassName,
  onRemove,
  children
}: {
  itemKey: string
  canRemove: boolean
  removeLabel: string
  dragLabel: string
  rowClassName?: string
  onRemove?: () => void
  children: ReactNode
}) {
  const dragControls = useDragControls()

  return (
    <Reorder.Item
      value={itemKey}
      dragListener={false}
      dragControls={dragControls}
      whileDrag={{ scale: 1.01, zIndex: 20 }}
      transition={{ duration: 0.16, ease: 'easeOut' }}
      className={cn('relative flex items-center gap-1.5', rowClassName)}
    >
      <button
        type="button"
        aria-label={dragLabel}
        title={dragLabel}
        onPointerDown={(event) => dragControls.start(event)}
        className="inline-flex h-6 w-4 shrink-0 cursor-grab touch-none items-center justify-center rounded-sm text-muted/60 transition-colors hover:text-foreground active:cursor-grabbing"
      >
        <DotsSixVerticalIcon width={14} height={14} aria-hidden="true" focusable="false" />
      </button>
      <div className="min-w-0 flex-1">{children}</div>
      {canRemove
        ? (
            <IconButton
              label={removeLabel}
              size="sm"
              onClick={onRemove}
            >
              <XIcon width={14} height={14} aria-hidden="true" focusable="false" />
            </IconButton>
          )
        : null}
    </Reorder.Item>
  )
}

export function RepeatableGroup({
  count,
  max = 50,
  onAdd,
  addOptions,
  onRemove,
  showRemove,
  reorderKeys,
  onReorder,
  renderRow,
  addLabel,
  removeLabel = 'Remove',
  dragLabel = 'Drag to reorder',
  className,
  rowClassName
}: RepeatableGroupProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const visibleCount = Math.min(Math.max(count, 0), Math.max(max, 1))
  const canAdd = visibleCount < max
  const canReorder = Boolean(
    reorderKeys
    && onReorder
    && reorderKeys.length === visibleCount
    && visibleCount > 1
  )

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {canReorder && reorderKeys && onReorder
        ? (
            <Reorder.Group
              axis="y"
              values={reorderKeys}
              onReorder={onReorder}
              className="m-0 flex list-none flex-col gap-2 p-0"
            >
              {reorderKeys.map((itemKey, index) => {
                const canRemove = Boolean(onRemove) && (showRemove ? showRemove(index) : visibleCount > 1)
                return (
                  <ReorderableRow
                    key={itemKey}
                    itemKey={itemKey}
                    canRemove={canRemove}
                    removeLabel={removeLabel}
                    dragLabel={dragLabel}
                    rowClassName={rowClassName}
                    onRemove={() => onRemove?.(index)}
                  >
                    {renderRow(index)}
                  </ReorderableRow>
                )
              })}
            </Reorder.Group>
          )
        : Array.from({ length: visibleCount }, (_, index) => {
            const canRemove = Boolean(onRemove) && (showRemove ? showRemove(index) : visibleCount > 1)
            return (
              <div
                key={reorderKeys?.[index] ?? index}
                className={cn('flex items-center gap-2', rowClassName)}
              >
                <div className="min-w-0 flex-1">{renderRow(index)}</div>
                {canRemove
                  ? (
                      <IconButton
                        label={removeLabel}
                        size="sm"
                        onClick={() => onRemove?.(index)}
                      >
                        <XIcon width={14} height={14} aria-hidden="true" focusable="false" />
                      </IconButton>
                    )
                  : null}
              </div>
            )
          })}

      {canAdd
        ? addOptions && addOptions.length > 0
          ? (
              <Popover.Root open={menuOpen} onOpenChange={setMenuOpen}>
                <Popover.Trigger asChild>
                  <button
                    type="button"
                    className="flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-control border border-dashed border-border text-xs font-medium text-muted transition-colors outline-none hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <PlusIcon width={14} height={14} aria-hidden="true" focusable="false" />
                    <span>{addLabel}</span>
                  </button>
                </Popover.Trigger>
                <Popover.Portal>
                  <Popover.Content align="start" className="min-w-40 p-1">
                    <div className="flex flex-col">
                      {addOptions.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            setMenuOpen(false)
                            onAdd(opt.value)
                          }}
                          className="flex cursor-pointer items-center gap-2 rounded-control px-2.5 py-1.5 text-left text-xs font-medium text-foreground transition-colors hover:bg-card-elevated focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent"
                        >
                          {opt.icon ? <span className="text-muted">{opt.icon}</span> : null}
                          <span>{opt.label}</span>
                        </button>
                      ))}
                    </div>
                  </Popover.Content>
                </Popover.Portal>
              </Popover.Root>
            )
          : (
              <button
                type="button"
                onClick={() => onAdd()}
                className="flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-control border border-dashed border-border text-xs font-medium text-muted transition-colors outline-none hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <PlusIcon width={14} height={14} aria-hidden="true" focusable="false" />
                <span>{addLabel}</span>
              </button>
            )
        : null}
    </div>
  )
}
