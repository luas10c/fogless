import { createContext, use, useCallback, useState, type ReactNode } from 'react'

export type DialogId =
  | 'search'
  | 'settings'
  | 'shortcuts'
  | 'authorize'
  | 'graph'
  | 'environments'
  | 'chains'
  | 'history'
  | 'themeBuilder'
  | 'playground'

export interface DialogsContextValue {
  openDialogs: ReadonlySet<DialogId>
  loadedDialogs: ReadonlySet<DialogId>
  hasAnyOpen: boolean
  isOpen: (id: DialogId) => boolean
  hasLoaded: (id: DialogId) => boolean
  open: (id: DialogId) => void
  close: (id: DialogId) => void
  toggle: (id: DialogId) => void
}

const DialogsContext = createContext<DialogsContextValue | null>(null)

export function DialogsProvider({ children }: { children: ReactNode }) {
  const [openDialogs, setOpenDialogs] = useState<Set<DialogId>>(() => new Set())
  const [loadedDialogs, setLoadedDialogs] = useState<Set<DialogId>>(() => new Set())

  const open = useCallback((id: DialogId) => {
    setOpenDialogs((prev) => {
      if (prev.has(id)) return prev
      const next = new Set(prev)
      next.add(id)
      return next
    })
    setLoadedDialogs((prev) => {
      if (prev.has(id)) return prev
      const next = new Set(prev)
      next.add(id)
      return next
    })
  }, [])

  const close = useCallback((id: DialogId) => {
    setOpenDialogs((prev) => {
      if (!prev.has(id)) return prev
      const next = new Set(prev)
      next.delete(id)
      return next
    })
  }, [])

  const toggle = useCallback((id: DialogId) => {
    setOpenDialogs((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
    setLoadedDialogs((prev) => {
      if (prev.has(id)) return prev
      const next = new Set(prev)
      next.add(id)
      return next
    })
  }, [])

  const isOpen = (id: DialogId) => openDialogs.has(id)
  const hasLoaded = (id: DialogId) => loadedDialogs.has(id)

  return (
    <DialogsContext
      value={{
        openDialogs,
        loadedDialogs,
        hasAnyOpen: openDialogs.size > 0,
        isOpen,
        hasLoaded,
        open,
        close,
        toggle
      }}
    >
      {children}
    </DialogsContext>
  )
}

export function useDialogs(): DialogsContextValue {
  const ctx = use(DialogsContext)
  if (!ctx) {
    throw new Error('useDialogs must be used within a DialogsProvider')
  }
  return ctx
}
