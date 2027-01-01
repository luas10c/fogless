import { AnimatePresence, motion } from 'motion/react'
import { useId, useState } from 'react'
import { ReactComponent as CaretDownIcon } from '#/assets/caret-down.svg'
import { cn } from '#/lib/cn'
import type { NormalizedTagGroup } from '../../types'
import { NavItem } from './NavItem'

export interface NavGroupProps {
  group: NormalizedTagGroup
  basePath: string
  activeOperationId: string | null
  webhookLabel: string
  collapsible?: boolean
  onNavigate: (slug: string) => void
}

export function NavGroup({
  group,
  basePath,
  activeOperationId,
  webhookLabel,
  collapsible = true,
  onNavigate
}: NavGroupProps) {
  const [open, setOpen] = useState(true)
  const contentId = useId()
  const cleanBase = basePath.replace(/\/+$/, '')

  const items = (
    <div className="flex flex-col gap-0.5">
      {group.operations.map((op) => (
        <NavItem
          key={op.id}
          operation={op}
          href={`${cleanBase}/${op.slug}`}
          active={op.id === activeOperationId}
          webhookLabel={webhookLabel}
          onNavigate={onNavigate}
        />
      ))}
    </div>
  )

  return (
    <div className="mt-5">
      {collapsible
        ? (
            <button
              type="button"
              aria-expanded={open}
              aria-controls={contentId}
              onClick={() => setOpen((prev) => !prev)}
              className="mb-1.5 flex w-full cursor-pointer items-center justify-between rounded-[6px] px-2.5 py-1 text-left text-[13px] font-medium text-muted transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <span className="truncate">{group.displayName || group.summary || group.name}</span>
              <CaretDownIcon
                width={12}
                height={12}
                aria-hidden="true"
                focusable="false"
                className={cn(
                  'shrink-0 transition-transform duration-150',
                  !open && '-rotate-90'
                )}
              />
            </button>
          )
        : (
            <div className="mb-1.5 px-2.5 text-[13px] font-medium text-muted">
              {group.displayName || group.summary || group.name}
            </div>
          )}

      {collapsible
        ? (
            <AnimatePresence initial={false}>
              {open
                ? (
                    <motion.div
                      id={contentId}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.16, ease: 'easeOut' }}
                      className="overflow-hidden"
                    >
                      {items}
                    </motion.div>
                  )
                : null}
            </AnimatePresence>
          )
        : items}
    </div>
  )
}
