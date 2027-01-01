import { AnimatePresence, motion } from 'motion/react'
import { type ReactNode, useEffect } from 'react'

export interface DrawerProps {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}

export function Drawer({ open, onClose, title, children }: DrawerProps) {
  useEffect(() => {
    if (!open) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  return (
    <AnimatePresence initial={false}>
      {open
        ? (
            <motion.div
              key="drawer-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={(event) => {
                if (event.target === event.currentTarget) onClose()
              }}
              className="fixed inset-0 z-50 flex bg-overlay lg:hidden"
            >
              <motion.aside
                role="dialog"
                aria-modal="true"
                aria-label={title}
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                className="flex h-full w-sidebar max-w-full flex-col border-r border-border bg-sidebar text-foreground shadow-xl"
              >
                {children}
              </motion.aside>
            </motion.div>
          )
        : null}
    </AnimatePresence>
  )
}
