import { AnimatePresence, motion } from 'motion/react'
import {
  type ButtonHTMLAttributes,
  createContext,
  type FocusEvent,
  type MouseEvent,
  type ReactNode,
  type Ref,
  use,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore
} from 'react'
import { createPortal } from 'react-dom'
import { Slot } from '#/components/Slot'
import { cn } from '#/lib/cn'

interface TooltipContextValue {
  open: boolean
  setOpen: (open: boolean) => void
  openTooltip: () => void
  closeTooltip: () => void
  triggerId: string
  contentId: string
}

const TooltipContext = createContext<TooltipContextValue | null>(null)

function useTooltipContext(component: string): TooltipContextValue {
  const context = use(TooltipContext)
  if (!context) {
    throw new Error(`<${component}> must be used inside <Tooltip.Root>`)
  }
  return context
}

export interface TooltipRootProps {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  delayDuration?: number
  children: ReactNode
}

export function TooltipRoot({
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  delayDuration = 200,
  children
}: TooltipRootProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen)
  const uniqueId = useId().replace(/:/g, '')
  const triggerId = `tooltip-trigger-${uniqueId}`
  const contentId = `tooltip-content-${uniqueId}`
  const openTimeoutRef = useRef<number | null>(null)
  const closeTimeoutRef = useRef<number | null>(null)
  const onOpenChangeRef = useRef(onOpenChange)

  onOpenChangeRef.current = onOpenChange

  const isControlled = controlledOpen !== undefined
  const open = isControlled ? controlledOpen : uncontrolledOpen

  const clearTimers = useCallback(() => {
    if (openTimeoutRef.current !== null) {
      window.clearTimeout(openTimeoutRef.current)
      openTimeoutRef.current = null
    }
    if (closeTimeoutRef.current !== null) {
      window.clearTimeout(closeTimeoutRef.current)
      closeTimeoutRef.current = null
    }
  }, [])

  const setOpen = useCallback(
    (nextOpen: boolean) => {
      clearTimers()
      if (!isControlled) {
        setUncontrolledOpen(nextOpen)
      }
      onOpenChangeRef.current?.(nextOpen)
    },
    [clearTimers, isControlled]
  )

  const openTooltip = useCallback(() => {
    clearTimers()
    openTimeoutRef.current = window.setTimeout(() => {
      setOpen(true)
    }, delayDuration)
  }, [clearTimers, delayDuration, setOpen])

  const closeTooltip = useCallback(() => {
    clearTimers()
    closeTimeoutRef.current = window.setTimeout(() => {
      setOpen(false)
    }, 100)
  }, [clearTimers, setOpen])

  useEffect(() => clearTimers, [clearTimers])

  return (
    <TooltipContext
      value={{
        open,
        setOpen,
        openTooltip,
        closeTooltip,
        triggerId,
        contentId
      }}
    >
      {children}
    </TooltipContext>
  )
}

export interface TooltipTriggerProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean
  ref?: Ref<HTMLButtonElement>
}

export function TooltipTrigger({
  type = 'button',
  asChild = false,
  id,
  onMouseEnter,
  onMouseLeave,
  onFocus,
  onBlur,
  ref,
  ...props
}: TooltipTriggerProps) {
  const { open, openTooltip, closeTooltip, setOpen, triggerId, contentId }
    = useTooltipContext('Tooltip.Trigger')
  const Component = asChild ? Slot : 'button'

  return (
    <Component
      ref={ref}
      id={id ?? triggerId}
      type={asChild ? undefined : type}
      aria-describedby={open ? contentId : undefined}
      onMouseEnter={(event: MouseEvent<HTMLButtonElement>) => {
        onMouseEnter?.(event)
        openTooltip()
      }}
      onMouseLeave={(event: MouseEvent<HTMLButtonElement>) => {
        onMouseLeave?.(event)
        closeTooltip()
      }}
      onFocus={(event: FocusEvent<HTMLButtonElement>) => {
        onFocus?.(event)
        if (asChild) {
          openTooltip()
        } else {
          setOpen(true)
        }
      }}
      onBlur={(event: FocusEvent<HTMLButtonElement>) => {
        onBlur?.(event)
        closeTooltip()
      }}
      {...props}
    />
  )
}

export interface TooltipPortalProps {
  children: ReactNode
}

const emptySubscribe = () => () => {}

export function TooltipPortal({ children }: TooltipPortalProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )

  if (!mounted) return null

  return createPortal(children, document.body)
}

export type TooltipSide = 'top' | 'bottom' | 'left' | 'right'
export type TooltipAlign = 'start' | 'center' | 'end'

export interface TooltipContentProps {
  side?: TooltipSide
  align?: TooltipAlign
  sideOffset?: number
  className?: string
  children: ReactNode
  ref?: Ref<HTMLDivElement>
}

export function TooltipContent({
  side = 'top',
  align = 'center',
  sideOffset = 8,
  className = '',
  children,
  ref
}: TooltipContentProps) {
  const { open, setOpen, triggerId, contentId }
    = useTooltipContext('Tooltip.Content')
  const contentRef = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<{ top: number, left: number } | null>(null)

  const updatePosition = useCallback(() => {
    const trigger = document.getElementById(triggerId)
    const content = contentRef.current
    if (!trigger || !content) return

    const triggerRect = trigger.getBoundingClientRect()
    const contentWidth = content.offsetWidth
    const contentHeight = content.offsetHeight
    const margin = 8

    let top: number
    let left: number

    if (side === 'bottom') {
      top = triggerRect.bottom + sideOffset
      left = align === 'center'
        ? triggerRect.left + triggerRect.width / 2 - contentWidth / 2
        : align === 'end'
          ? triggerRect.right - contentWidth
          : triggerRect.left
    } else if (side === 'top') {
      top = triggerRect.top - contentHeight - sideOffset
      left = align === 'center'
        ? triggerRect.left + triggerRect.width / 2 - contentWidth / 2
        : align === 'end'
          ? triggerRect.right - contentWidth
          : triggerRect.left
    } else if (side === 'right') {
      left = triggerRect.right + sideOffset
      top = align === 'center'
        ? triggerRect.top + triggerRect.height / 2 - contentHeight / 2
        : align === 'end'
          ? triggerRect.bottom - contentHeight
          : triggerRect.top
    } else {
      left = triggerRect.left - contentWidth - sideOffset
      top = align === 'center'
        ? triggerRect.top + triggerRect.height / 2 - contentHeight / 2
        : align === 'end'
          ? triggerRect.bottom - contentHeight
          : triggerRect.top
    }

    left = Math.min(
      Math.max(left, margin),
      Math.max(window.innerWidth - contentWidth - margin, margin)
    )
    top = Math.max(top, margin)

    setPosition({ top, left })
  }, [triggerId, align, side, sideOffset])

  useEffect(() => {
    if (!open) return

    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)

    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [open, updatePosition])

  useEffect(() => {
    if (!open) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [open, setOpen])

  return (
    <AnimatePresence>
      {open
        ? (
            <motion.div
              key={contentId}
              ref={(node) => {
                contentRef.current = node
                if (typeof ref === 'function') ref(node)
                else if (ref) ref.current = node
              }}
              role="tooltip"
              id={contentId}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.15, ease: 'easeOut' }}
              style={{
                position: 'fixed',
                top: position?.top ?? 0,
                left: position?.left ?? 0,
                visibility: position ? 'visible' : 'hidden'
              }}
              className={cn(
                'z-100 rounded-md border border-border bg-card-elevated px-2.5 py-1 text-xs font-medium whitespace-nowrap text-foreground shadow-lg',
                side === 'bottom' ? 'origin-top' : side === 'top' ? 'origin-bottom' : 'origin-center',
                className
              )}
            >
              {children}
            </motion.div>
          )
        : null}
    </AnimatePresence>
  )
}

export const Tooltip = Object.assign(TooltipRoot, {
  Root: TooltipRoot,
  Trigger: TooltipTrigger,
  Portal: TooltipPortal,
  Content: TooltipContent
})
