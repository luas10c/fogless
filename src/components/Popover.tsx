import { AnimatePresence, motion } from 'motion/react'
import {
  type ButtonHTMLAttributes,
  createContext,
  type ReactNode,
  type Ref,
  use,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore
} from 'react'

const EMPTY_SUBSCRIBE = () => () => {}
const GET_CLIENT_SNAPSHOT = () => true
const GET_SERVER_SNAPSHOT = () => false
import { createPortal } from 'react-dom'
import { Slot } from '#/components/Slot'
import { cn } from '#/lib/cn'

interface PopoverContextValue {
  open: boolean
  setOpen: (next: boolean) => void
  contentId: string
  triggerRef: React.RefObject<HTMLElement | null>
  contentRef: React.RefObject<HTMLDivElement | null>
  registerChildContent: (el: HTMLElement) => () => void
  registerWithParent: (el: HTMLElement) => () => void
  containsNode: (node: Node) => boolean
  hasOpenChild: () => boolean
}

const PopoverContext = createContext<PopoverContextValue | null>(null)

function usePopoverContext(component: string): PopoverContextValue {
  const ctx = use(PopoverContext)
  if (!ctx) {
    throw new Error(`<${component}> must be used inside <Popover.Root>`)
  }
  return ctx
}

export interface PopoverRootProps {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  children: ReactNode
}

export function PopoverRoot({
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  children
}: PopoverRootProps) {
  const parent = use(PopoverContext)
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen)
  const triggerRef = useRef<HTMLElement | null>(null)
  const contentRef = useRef<HTMLDivElement | null>(null)
  const childContentsRef = useRef<Set<HTMLElement>>(new Set())
  const contentId = useId()

  const isControlled = controlledOpen !== undefined
  const open = isControlled ? controlledOpen : uncontrolledOpen

  const setOpen = useCallback(
    (next: boolean) => {
      if (!isControlled) {
        setUncontrolledOpen(next)
      }
      onOpenChange?.(next)
    },
    [isControlled, onOpenChange]
  )

  const registerChildContent = useCallback(
    (el: HTMLElement) => {
      childContentsRef.current.add(el)
      const unregisterParent = parent?.registerChildContent(el)
      return () => {
        childContentsRef.current.delete(el)
        unregisterParent?.()
      }
    },
    [parent]
  )

  const registerWithParent = useCallback(
    (el: HTMLElement) => parent?.registerChildContent(el) ?? (() => {}),
    [parent]
  )

  const containsNode = useCallback((node: Node) => {
    if (contentRef.current?.contains(node)) return true
    if (triggerRef.current?.contains(node)) return true
    for (const childEl of childContentsRef.current) {
      if (childEl.contains(node)) return true
    }
    return false
  }, [])

  const hasOpenChild = useCallback(() => childContentsRef.current.size > 0, [])

  return (
    <PopoverContext
      value={{
        open,
        setOpen,
        contentId,
        triggerRef,
        contentRef,
        registerChildContent,
        registerWithParent,
        containsNode,
        hasOpenChild
      }}
    >
      {children}
    </PopoverContext>
  )
}

export interface PopoverTriggerProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean
  ref?: Ref<HTMLButtonElement>
}

export function PopoverTrigger({
  type = 'button',
  asChild = false,
  onClick,
  ref,
  ...props
}: PopoverTriggerProps) {
  const { open, setOpen, contentId, triggerRef }
    = usePopoverContext('Popover.Trigger')

  const assignRef = (node: HTMLElement | null) => {
    triggerRef.current = node
    if (typeof ref === 'function') ref(node as HTMLButtonElement | null)
    else if (ref) ref.current = node as HTMLButtonElement | null
  }

  const handleClick: ButtonHTMLAttributes<HTMLButtonElement>['onClick'] = (event) => {
    onClick?.(event)
    if (!event.defaultPrevented) {
      setOpen(!open)
    }
  }

  const Component = asChild ? Slot : 'button'

  return (
    <Component
      ref={assignRef}
      type={asChild ? undefined : type}
      aria-expanded={open}
      aria-controls={open ? contentId : undefined}
      onClick={handleClick}
      {...props}
    />
  )
}

export interface PopoverPortalProps {
  container?: Element | DocumentFragment | null
  children: ReactNode
}

export function PopoverPortal({ container, children }: PopoverPortalProps) {
  const mounted = useSyncExternalStore(
    EMPTY_SUBSCRIBE,
    GET_CLIENT_SNAPSHOT,
    GET_SERVER_SNAPSHOT
  )

  if (!mounted) return null

  const target = container ?? document.body

  return createPortal(children, target)
}

export interface PopoverContentProps {
  align?: 'start' | 'end'
  sideOffset?: number
  matchTriggerWidth?: boolean
  className?: string
  children: ReactNode
  ref?: Ref<HTMLDivElement>
}

export function PopoverContent({
  align = 'end',
  sideOffset = 6,
  matchTriggerWidth = false,
  className = '',
  children,
  ref
}: PopoverContentProps) {
  const {
    open,
    setOpen,
    contentId,
    triggerRef,
    contentRef,
    registerWithParent,
    containsNode,
    hasOpenChild
  } = usePopoverContext('Popover.Content')
  const [position, setPosition] = useState<{
    top: number
    left: number
    minWidth: number
  }>({ top: 0, left: 0, minWidth: 160 })

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current
    if (!trigger) return
    const rect = trigger.getBoundingClientRect()
    const contentWidth = contentRef.current?.offsetWidth ?? rect.width
    const viewportW = window.innerWidth
    const viewportH = window.innerHeight

    let left = align === 'start' ? rect.left : rect.right - contentWidth
    left = Math.max(8, Math.min(left, viewportW - contentWidth - 8))

    const contentHeight = contentRef.current?.offsetHeight ?? 0
    const spaceBelow = viewportH - rect.bottom - sideOffset
    const openAbove = contentHeight > 0 && spaceBelow < contentHeight && rect.top > spaceBelow
    const top = openAbove
      ? Math.max(8, rect.top - contentHeight - sideOffset)
      : rect.bottom + sideOffset

    setPosition({
      top,
      left,
      minWidth: matchTriggerWidth ? rect.width : 0
    })
  }, [align, contentRef, matchTriggerWidth, sideOffset, triggerRef])

  useLayoutEffect(() => {
    if (!open) return
    updatePosition()
    const raf = window.requestAnimationFrame(updatePosition)
    return () => window.cancelAnimationFrame(raf)
  }, [open, updatePosition])

  useEffect(() => {
    if (!open) return
    const el = contentRef.current
    if (!el) return
    return registerWithParent(el)
  }, [open, contentRef, registerWithParent])

  useEffect(() => {
    if (!open) return

    function onPointerDown(event: MouseEvent) {
      const target = event.target as Node
      if (!containsNode(target)) {
        setOpen(false)
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        if (hasOpenChild()) return
        event.preventDefault()
        setOpen(false)
        triggerRef.current?.focus()
      }
    }

    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)

    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, setOpen, containsNode, hasOpenChild, triggerRef, updatePosition])

  return (
    <AnimatePresence>
      {open
        ? (
            <motion.div
              key={`${contentId}-overlay`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                  event.stopPropagation()
                  setOpen(false)
                }
              }}
              onWheel={(event) => {
                if (event.target === event.currentTarget) {
                  event.preventDefault()
                  event.stopPropagation()
                }
              }}
              onTouchMove={(event) => {
                if (event.target === event.currentTarget) {
                  event.preventDefault()
                  event.stopPropagation()
                }
              }}
              className="fixed inset-0 z-90 bg-transparent"
            >
              <motion.div
                key={contentId}
                ref={(node) => {
                  contentRef.current = node
                  if (typeof ref === 'function') ref(node)
                  else if (ref) ref.current = node
                }}
                id={contentId}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                style={{
                  top: position.top,
                  left: position.left,
                  minWidth: position.minWidth > 0 ? position.minWidth : undefined
                }}
                className={cn(
                  'fixed z-100 min-w-36 origin-top rounded-card border border-border bg-card-elevated p-1 text-foreground shadow-lg',
                  className
                )}
              >
                {children}
              </motion.div>
            </motion.div>
          )
        : null}
    </AnimatePresence>
  )
}

export interface PopoverCloseProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean
  ref?: Ref<HTMLButtonElement>
}

export function PopoverClose({
  type = 'button',
  asChild = false,
  onClick,
  ref,
  ...props
}: PopoverCloseProps) {
  const { setOpen } = usePopoverContext('Popover.Close')

  const handleClick: ButtonHTMLAttributes<HTMLButtonElement>['onClick'] = (event) => {
    onClick?.(event)
    if (!event.defaultPrevented) {
      setOpen(false)
    }
  }

  const Component = asChild ? Slot : 'button'

  return (
    <Component
      ref={ref}
      type={asChild ? undefined : type}
      onClick={handleClick}
      {...props}
    />
  )
}

export const Popover = Object.assign(PopoverRoot, {
  Root: PopoverRoot,
  Trigger: PopoverTrigger,
  Portal: PopoverPortal,
  Content: PopoverContent,
  Close: PopoverClose
})
