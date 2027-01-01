import { AnimatePresence, motion } from 'motion/react'
import {
  type ButtonHTMLAttributes,
  Children,
  createContext,
  type HTMLAttributes,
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

const EMPTY_SUBSCRIBE = () => () => {}
const GET_CLIENT_SNAPSHOT = () => true
const GET_SERVER_SNAPSHOT = () => false
import { createPortal } from 'react-dom'
import { Slot } from '#/components/Slot'

interface DialogContextValue {
  open: boolean
  setOpen: (next: boolean) => void
  titleId: string
  descriptionId: string
  hasDescription: boolean
  setHasDescription: (value: boolean) => void
  triggerRef: React.RefObject<HTMLButtonElement | null>
}

const DialogContext = createContext<DialogContextValue | null>(null)

function useDialogContext(component: string): DialogContextValue {
  const ctx = use(DialogContext)
  if (!ctx) {
    throw new Error(`<${component}> must be used inside <Dialog.Root>`)
  }
  return ctx
}

export interface DialogRootProps {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  children: ReactNode
}

export function DialogRoot({
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  children
}: DialogRootProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen)
  const [hasDescription, setHasDescription] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const onOpenChangeRef = useRef(onOpenChange)
  const titleId = useId()
  const descriptionId = useId()

  onOpenChangeRef.current = onOpenChange

  const isControlled = controlledOpen !== undefined
  const open = isControlled ? controlledOpen : uncontrolledOpen

  const setOpen = useCallback(
    (next: boolean) => {
      if (!isControlled) {
        setUncontrolledOpen(next)
      }
      onOpenChangeRef.current?.(next)
    },
    [isControlled]
  )

  return (
    <DialogContext
      value={{
        open,
        setOpen,
        titleId,
        descriptionId,
        hasDescription,
        setHasDescription,
        triggerRef
      }}
    >
      {children}
    </DialogContext>
  )
}

export interface DialogTriggerProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean
  ref?: Ref<HTMLButtonElement>
}

export function DialogTrigger({
  type = 'button',
  asChild = false,
  onClick,
  ref,
  ...props
}: DialogTriggerProps) {
  const { open, setOpen, triggerRef } = useDialogContext('Dialog.Trigger')

  const assignRef = (node: HTMLElement | null) => {
    triggerRef.current = node as HTMLButtonElement | null
    if (typeof ref === 'function') ref(node as HTMLButtonElement | null)
    else if (ref) ref.current = node as HTMLButtonElement | null
  }

  const handleClick: ButtonHTMLAttributes<HTMLButtonElement>['onClick'] = (event) => {
    onClick?.(event)
    if (!event.defaultPrevented) {
      setOpen(true)
    }
  }

  const Component = asChild ? Slot : 'button'

  return (
    <Component
      ref={assignRef}
      type={asChild ? undefined : type}
      aria-haspopup="dialog"
      aria-expanded={open}
      onClick={handleClick}
      {...props}
    />
  )
}

export interface DialogPortalProps {
  container?: Element | DocumentFragment | null
  children: ReactNode
}

export function DialogPortal({ container, children }: DialogPortalProps) {
  const { open } = useDialogContext('Dialog.Portal')
  const mounted = useSyncExternalStore(
    EMPTY_SUBSCRIBE,
    GET_CLIENT_SNAPSHOT,
    GET_SERVER_SNAPSHOT
  )

  if (!mounted) return null

  const target = container ?? document.body

  return createPortal(
    <AnimatePresence>
      {open ? Children.toArray(children) : null}
    </AnimatePresence>,
    target
  )
}

export interface DialogOverlayProps {
  className?: string
  ref?: Ref<HTMLDivElement>
}

export function DialogOverlay({ className = '', ref }: DialogOverlayProps) {
  const { setOpen } = useDialogContext('Dialog.Overlay')

  return (
    <motion.div
      ref={ref}
      key="dialog-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      onClick={() => setOpen(false)}
      aria-hidden="true"
      className={`fixed inset-0 z-50 bg-overlay ${className}`}
    />
  )
}

export interface DialogContentProps {
  size?: 'md' | 'lg' | 'wide'
  className?: string
  children: ReactNode
  ref?: Ref<HTMLDivElement>
}

export function DialogContent({
  size = 'md',
  className = '',
  children,
  ref
}: DialogContentProps) {
  const { open, setOpen, titleId, descriptionId, hasDescription, triggerRef }
    = useDialogContext('Dialog.Content')
  const previousActiveRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!open) return

    previousActiveRef.current = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        setOpen(false)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    const triggerEl = triggerRef.current
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
      const restoreTarget = triggerEl ?? previousActiveRef.current
      restoreTarget?.focus()
    }
  }, [open, setOpen, triggerRef])

  const sizeClass = size === 'lg'
    ? 'h-full w-full md:h-playground md:max-w-playground md:rounded-panel'
    : size === 'wide'
      ? 'w-full max-w-5xl rounded-panel'
      : 'w-full max-w-dialog rounded-panel'

  return (
    <motion.div
      key="dialog-content-wrapper"
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-0 md:p-4"
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={hasDescription ? descriptionId : undefined}
        className={`pointer-events-auto flex flex-col overflow-hidden border border-border bg-panel text-foreground shadow-xl ${sizeClass} ${className}`}
      >
        {children}
      </div>
    </motion.div>
  )
}

export interface DialogHeaderProps extends HTMLAttributes<HTMLDivElement> {
  ref?: Ref<HTMLDivElement>
}

export function DialogHeader({
  className = '',
  ref,
  ...props
}: DialogHeaderProps) {
  return (
    <div
      ref={ref}
      className={`flex items-center justify-between gap-2 border-b border-border bg-card px-4 py-3 ${className}`}
      {...props}
    />
  )
}

export interface DialogTitleProps extends HTMLAttributes<HTMLHeadingElement> {
  ref?: Ref<HTMLHeadingElement>
}

export function DialogTitle({
  className = '',
  ref,
  ...props
}: DialogTitleProps) {
  const { titleId } = useDialogContext('Dialog.Title')

  return (
    <h2
      ref={ref}
      id={titleId}
      className={`m-0 truncate text-sm font-semibold text-foreground ${className}`}
      {...props}
    />
  )
}

export interface DialogDescriptionProps
  extends HTMLAttributes<HTMLParagraphElement> {
  ref?: Ref<HTMLParagraphElement>
}

export function DialogDescription({
  className = '',
  ref,
  ...props
}: DialogDescriptionProps) {
  const { descriptionId, setHasDescription }
    = useDialogContext('Dialog.Description')

  useEffect(() => {
    setHasDescription(true)
    return () => setHasDescription(false)
  }, [setHasDescription])

  return (
    <p
      ref={ref}
      id={descriptionId}
      className={`m-0 text-xs text-muted ${className}`}
      {...props}
    />
  )
}

export interface DialogBodyProps extends HTMLAttributes<HTMLDivElement> {
  ref?: Ref<HTMLDivElement>
}

export function DialogBody({
  className = '',
  ref,
  ...props
}: DialogBodyProps) {
  return (
    <div
      ref={ref}
      className={`flex-1 overflow-y-auto p-4 ${className}`}
      {...props}
    />
  )
}

export interface DialogFooterProps extends HTMLAttributes<HTMLDivElement> {
  ref?: Ref<HTMLDivElement>
}

export function DialogFooter({
  className = '',
  ref,
  ...props
}: DialogFooterProps) {
  return (
    <div
      ref={ref}
      className={`flex items-center justify-end gap-2 border-t border-border bg-card px-4 py-3 ${className}`}
      {...props}
    />
  )
}

export interface DialogCloseProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean
  ref?: Ref<HTMLButtonElement>
}

export function DialogClose({
  type = 'button',
  asChild = false,
  onClick,
  className = '',
  ref,
  ...props
}: DialogCloseProps) {
  const { setOpen } = useDialogContext('Dialog.Close')

  const handleClick: ButtonHTMLAttributes<HTMLButtonElement>['onClick'] = (event) => {
    onClick?.(event)
    if (!event.defaultPrevented) {
      setOpen(false)
    }
  }

  const classes = `inline-flex items-center justify-center rounded-control text-muted transition-colors hover:bg-card hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent cursor-pointer ${className}`

  const Component = asChild ? Slot : 'button'

  return (
    <Component
      ref={ref}
      type={asChild ? undefined : type}
      onClick={handleClick}
      className={classes}
      {...props}
    />
  )
}

export const Dialog = Object.assign(DialogRoot, {
  Root: DialogRoot,
  Trigger: DialogTrigger,
  Portal: DialogPortal,
  Overlay: DialogOverlay,
  Content: DialogContent,
  Header: DialogHeader,
  Title: DialogTitle,
  Description: DialogDescription,
  Body: DialogBody,
  Footer: DialogFooter,
  Close: DialogClose
})
