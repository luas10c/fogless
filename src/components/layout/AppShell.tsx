import { motion } from 'motion/react'
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { cn } from '#/lib/cn'
import { Drawer } from '../primitives/Drawer'
import { Scrollable } from '../primitives/Scrollable'

export const MIN_SIDEBAR_WIDTH = 268 // 16.75rem (default --spacing-sidebar)
export const MAX_SIDEBAR_WIDTH = 480
const SIDEBAR_WIDTH_STORAGE_KEY = 'openapi-sidebar-width'
const MAX_VIEWPORT_RATIO = 0.4

function getSafeMaxWidth(viewportWidth?: number): number {
  const vw = viewportWidth ?? (typeof window === 'undefined' ? 1440 : window.innerWidth)
  return Math.max(MIN_SIDEBAR_WIDTH, Math.min(MAX_SIDEBAR_WIDTH, Math.floor(vw * MAX_VIEWPORT_RATIO)))
}

function clampSidebarWidth(width: number, viewportWidth?: number): number {
  if (!Number.isFinite(width)) return MIN_SIDEBAR_WIDTH
  return Math.max(MIN_SIDEBAR_WIDTH, Math.min(getSafeMaxWidth(viewportWidth), Math.round(width)))
}

function loadSidebarWidth(): number {
  if (typeof window === 'undefined') return MIN_SIDEBAR_WIDTH
  try {
    const raw = window.localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY)
    if (!raw) return MIN_SIDEBAR_WIDTH
    const parsed = Number(raw)
    return clampSidebarWidth(parsed)
  } catch {
    return MIN_SIDEBAR_WIDTH
  }
}

export interface AppShellProps {
  sidebarCollapsed: boolean
  mobileMenuOpen: boolean
  onCloseMobileMenu: () => void
  sidebar: ReactNode
  topbar: ReactNode
  children: ReactNode
}

export function AppShell({
  sidebarCollapsed,
  mobileMenuOpen,
  onCloseMobileMenu,
  sidebar,
  topbar,
  children
}: AppShellProps) {
  const [sidebarWidth, setSidebarWidth] = useState<number>(MIN_SIDEBAR_WIDTH)
  const [viewportWidth, setViewportWidth] = useState<number>(1440)
  const [isResizing, setIsResizing] = useState(false)
  const hasHydratedWidthRef = useRef(false)

  const maxWidth = getSafeMaxWidth(viewportWidth)
  const effectiveWidth = clampSidebarWidth(sidebarWidth, viewportWidth)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const vw = window.innerWidth
    setViewportWidth(vw)
    setSidebarWidth(clampSidebarWidth(loadSidebarWidth(), vw))
    hasHydratedWidthRef.current = true
    const handleResize = () => setViewportWidth(window.innerWidth)
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined' || !hasHydratedWidthRef.current) return
    try {
      window.localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, String(sidebarWidth))
    } catch {
      return
    }
  }, [sidebarWidth])

  useEffect(() => {
    if (!isResizing) return
    const previousCursor = document.body.style.cursor
    const previousUserSelect = document.body.style.userSelect
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    return () => {
      document.body.style.cursor = previousCursor
      document.body.style.userSelect = previousUserSelect
    }
  }, [isResizing])

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (sidebarCollapsed || event.button !== 0) return
    event.preventDefault()
    if (document.activeElement instanceof HTMLElement && document.activeElement !== event.currentTarget) {
      document.activeElement.blur()
    }
    const startX = event.clientX
    const startWidth = effectiveWidth
    setIsResizing(true)

    const onMove = (moveEvent: globalThis.PointerEvent) => {
      const next = clampSidebarWidth(startWidth + (moveEvent.clientX - startX))
      setSidebarWidth(next)
    }

    const onUp = () => {
      setIsResizing(false)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (sidebarCollapsed) return
    const step = event.shiftKey ? 48 : 16
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      setSidebarWidth(clampSidebarWidth(effectiveWidth + step, viewportWidth))
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      setSidebarWidth(clampSidebarWidth(effectiveWidth - step, viewportWidth))
    } else if (event.key === 'Home') {
      event.preventDefault()
      setSidebarWidth(MIN_SIDEBAR_WIDTH)
    } else if (event.key === 'End') {
      event.preventDefault()
      setSidebarWidth(maxWidth)
    }
  }

  return (
    <div className="flex h-svh overflow-hidden bg-sidebar text-foreground">
      <motion.aside
        initial={false}
        animate={{ width: sidebarCollapsed ? 0 : effectiveWidth }}
        transition={{ duration: isResizing ? 0 : 0.2, ease: 'easeOut' }}
        className="hidden h-full shrink-0 overflow-hidden lg:block"
      >
        <div className="h-full" style={{ width: effectiveWidth }}>{sidebar}</div>
      </motion.aside>

      {!sidebarCollapsed
        ? (
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize sidebar"
              aria-valuemin={MIN_SIDEBAR_WIDTH}
              aria-valuemax={maxWidth}
              aria-valuenow={effectiveWidth}
              tabIndex={0}
              title="Drag to resize sidebar (double-click to reset)"
              onPointerDown={handlePointerDown}
              onDoubleClick={() => setSidebarWidth(MIN_SIDEBAR_WIDTH)}
              onKeyDown={handleKeyDown}
              className="group relative z-10 -mx-1 hidden h-full w-2 shrink-0 cursor-col-resize touch-none items-center justify-center outline-none select-none lg:flex"
            >
              <span
                aria-hidden="true"
                className={cn(
                  'h-16 w-[2px] rounded-full transition-colors group-hover:bg-accent group-focus-visible:bg-accent',
                  isResizing ? 'h-full bg-accent' : 'bg-transparent'
                )}
              />
            </div>
          )
        : null}

      <Drawer
        open={mobileMenuOpen}
        onClose={onCloseMobileMenu}
        title="Navigation"
      >
        {sidebar}
      </Drawer>

      <div className="flex h-full min-w-0 flex-1 flex-col lg:p-2">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-panel lg:rounded-2xl lg:border lg:border-border">
          {topbar}
          <Scrollable className="min-h-0 flex-1" data-main-scroll="">
            <main className="px-4 py-6 lg:px-8">{children}</main>
          </Scrollable>
        </div>
      </div>
    </div>
  )
}
