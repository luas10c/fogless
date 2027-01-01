import { cn } from '#/lib/cn'
import { motion, useReducedMotion, type Transition } from 'motion/react'
import {
  type ButtonHTMLAttributes,
  createContext,
  type LabelHTMLAttributes,
  type ReactNode,
  type Ref,
  use,
  useCallback,
  useId,
  useState
} from 'react'

const THUMB_SPRING: Transition = {
  type: 'spring',
  stiffness: 520,
  damping: 32,
  mass: 0.9
}

interface SwitchContextValue {
  checked: boolean
  disabled: boolean
  pressed: boolean
  setPressed: (pressed: boolean) => void
  controlId: string
  toggle: () => void
}

const SwitchContext = createContext<SwitchContextValue | null>(null)

function useSwitchContext(component: string): SwitchContextValue {
  const ctx = use(SwitchContext)
  if (!ctx) {
    throw new Error(`<${component}> must be used inside <Switch.Root>`)
  }
  return ctx
}

export interface SwitchRootProps {
  checked?: boolean
  defaultChecked?: boolean
  onCheckedChange?: (checked: boolean) => void
  disabled?: boolean
  className?: string
  children: ReactNode
}

export function SwitchRoot({
  checked: controlledChecked,
  defaultChecked = false,
  onCheckedChange,
  disabled = false,
  className = '',
  children
}: SwitchRootProps) {
  const [uncontrolledChecked, setUncontrolledChecked] = useState(defaultChecked)
  const [pressed, setPressed] = useState(false)
  const controlId = useId()

  const isControlled = controlledChecked !== undefined
  const checked = isControlled ? controlledChecked : uncontrolledChecked

  const toggle = useCallback(() => {
    if (disabled) return
    const next = !checked
    if (!isControlled) {
      setUncontrolledChecked(next)
    }
    onCheckedChange?.(next)
  }, [checked, disabled, isControlled, onCheckedChange])

  return (
    <SwitchContext value={{ checked, disabled, pressed, setPressed, controlId, toggle }}>
      <div
        className={cn(
          'inline-flex items-center gap-2 text-xs font-medium text-muted transition-colors hover:text-foreground',
          disabled && 'pointer-events-none opacity-50',
          className
        )}
      >
        {children}
      </div>
    </SwitchContext>
  )
}

export interface SwitchLabelProps
  extends LabelHTMLAttributes<HTMLLabelElement> {
  ref?: Ref<HTMLLabelElement>
}

export function SwitchLabel({
  className = '',
  ref,
  ...props
}: SwitchLabelProps) {
  const { controlId } = useSwitchContext('Switch.Label')

  return (
    <label
      ref={ref}
      htmlFor={controlId}
      className={`cursor-pointer select-none ${className}`}
      {...props}
    />
  )
}

export interface SwitchControlProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'role'> {
  ref?: Ref<HTMLButtonElement>
}

export function SwitchControl({
  className = '',
  onClick,
  onPointerDown,
  onPointerUp,
  onPointerLeave,
  onPointerCancel,
  onBlur,
  ref,
  ...props
}: SwitchControlProps) {
  const { checked, disabled, setPressed, controlId, toggle }
    = useSwitchContext('Switch.Control')

  return (
    <button
      ref={ref}
      id={controlId}
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={(event) => {
        onClick?.(event)
        if (!event.defaultPrevented) {
          toggle()
        }
      }}
      onPointerDown={(event) => {
        onPointerDown?.(event)
        if (!disabled) setPressed(true)
      }}
      onPointerUp={(event) => {
        onPointerUp?.(event)
        setPressed(false)
      }}
      onPointerLeave={(event) => {
        onPointerLeave?.(event)
        setPressed(false)
      }}
      onPointerCancel={(event) => {
        onPointerCancel?.(event)
        setPressed(false)
      }}
      onBlur={(event) => {
        onBlur?.(event)
        setPressed(false)
      }}
      className={cn(
        'openapi-switch-track relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center justify-start rounded-full border border-border p-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        className
      )}
      {...props}
    />
  )
}

export interface SwitchThumbProps {
  className?: string
}

export function SwitchThumb({ className = '' }: SwitchThumbProps) {
  const { checked, disabled, pressed } = useSwitchContext('Switch.Thumb')
  const prefersReducedMotion = useReducedMotion()

  return (
    <motion.span
      initial={false}
      animate={
        prefersReducedMotion
          ? { x: checked ? 16 : 0, scaleX: 1, scaleY: 1 }
          : {
              x: checked ? 16 : 0,
              scaleX: pressed && !disabled ? 1.15 : 1,
              scaleY: pressed && !disabled ? 0.94 : 1
            }
      }
      transition={prefersReducedMotion ? { duration: 0 } : THUMB_SPRING}
      style={{
        transformOrigin: checked ? 'right center' : 'left center'
      }}
      className={cn(
        'openapi-switch-thumb block size-3.5 rounded-full',
        className
      )}
    />
  )
}

export const Switch = Object.assign(SwitchRoot, {
  Root: SwitchRoot,
  Label: SwitchLabel,
  Control: SwitchControl,
  Thumb: SwitchThumb
})
