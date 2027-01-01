import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { Drawer } from '../primitives/Drawer'
import { Scrollable } from '../primitives/Scrollable'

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
  return (
    <div className="flex h-svh overflow-hidden bg-sidebar text-foreground">
      <motion.aside
        initial={false}
        animate={{ width: sidebarCollapsed ? 0 : '16.75rem' }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        className="hidden h-full shrink-0 overflow-hidden lg:block"
      >
        <div className="h-full w-sidebar">{sidebar}</div>
      </motion.aside>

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
