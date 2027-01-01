import { AnimatePresence, motion } from 'motion/react'
import {
  createContext,
  type InputHTMLAttributes,
  type ReactNode,
  type Ref,
  use,
  useCallback,
  useId,
  useState
} from 'react'
import { ReactComponent as EyeIcon } from '#/assets/eye.svg'
import { ReactComponent as EyeSlashIcon } from '#/assets/eye-slash.svg'
import { cn } from '#/lib/cn'

interface PasswordFieldContextValue {
  visible: boolean
  disabled: boolean
  inputId: string
  toggle: () => void
}

const PasswordFieldContext = createContext<PasswordFieldContextValue | null>(null)

function usePasswordFieldContext(component: string): PasswordFieldContextValue {
  const ctx = use(PasswordFieldContext)
  if (!ctx) {
    throw new Error(`<${component}> must be used inside <PasswordField.Root>`)
  }
  return ctx
}

export interface PasswordFieldRootProps {
  id?: string
  visible?: boolean
  defaultVisible?: boolean
  onVisibleChange?: (visible: boolean) => void
  disabled?: boolean
  className?: string
  children: ReactNode
}

export function PasswordFieldRoot({
  id,
  visible: controlledVisible,
  defaultVisible = false,
  onVisibleChange,
  disabled = false,
  className,
  children
}: PasswordFieldRootProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const [uncontrolledVisible, setUncontrolledVisible] = useState(defaultVisible)

  const isControlled = controlledVisible !== undefined
  const visible = isControlled ? controlledVisible : uncontrolledVisible

  const toggle = useCallback(() => {
    if (disabled) return
    const next = !visible
    if (!isControlled) {
      setUncontrolledVisible(next)
    }
    onVisibleChange?.(next)
  }, [disabled, isControlled, onVisibleChange, visible])

  return (
    <PasswordFieldContext value={{ visible, disabled, inputId, toggle }}>
      <div
        data-visible={visible ? 'true' : 'false'}
        className={cn(
          'relative flex h-9 w-full items-center rounded-lg border border-border bg-card-elevated shadow-xs transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-accent-soft focus-within:ring-inset hover:border-border-strong',
          disabled && 'pointer-events-none opacity-50',
          className
        )}
      >
        {children}
      </div>
    </PasswordFieldContext>
  )
}

export interface PasswordFieldInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  ref?: Ref<HTMLInputElement>
}

export function PasswordFieldInput({
  id,
  disabled,
  className,
  ref,
  ...props
}: PasswordFieldInputProps) {
  const ctx = usePasswordFieldContext('PasswordField.Input')
  const isDisabled = disabled ?? ctx.disabled

  return (
    <input
      ref={ref}
      id={id ?? ctx.inputId}
      type={ctx.visible ? 'text' : 'password'}
      disabled={isDisabled}
      className={cn(
        'h-full min-w-0 flex-1 border-0 bg-transparent px-3 text-sm text-foreground outline-none placeholder:text-muted disabled:cursor-not-allowed',
        className
      )}
      {...props}
    />
  )
}

export interface PasswordFieldToggleProps {
  showLabel?: string
  hideLabel?: string
  className?: string
  ref?: Ref<HTMLButtonElement>
}

export function PasswordFieldToggle({
  showLabel = 'Show password',
  hideLabel = 'Hide password',
  className,
  ref
}: PasswordFieldToggleProps) {
  const { visible, disabled, toggle } = usePasswordFieldContext('PasswordField.Toggle')

  return (
    <motion.button
      ref={ref}
      type="button"
      disabled={disabled}
      aria-label={visible ? hideLabel : showLabel}
      aria-pressed={visible}
      whileTap={disabled ? undefined : { scale: 0.92 }}
      transition={{ type: 'spring', stiffness: 420, damping: 26 }}
      onClick={toggle}
      className={cn(
        'me-1 inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted transition-colors duration-200 hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50',
        className
      )}
    >
      <span className="relative inline-flex size-4 items-center justify-center">
        <AnimatePresence initial={false}>
          {visible
            ? (
                <motion.span
                  key="hide"
                  className="absolute inset-0 inline-flex items-center justify-center"
                  initial={{ opacity: 0, scale: 0.82, filter: 'blur(2px)' }}
                  animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, scale: 0.82, filter: 'blur(2px)' }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                >
                  <EyeSlashIcon width={15} height={15} aria-hidden="true" focusable="false" />
                </motion.span>
              )
            : (
                <motion.span
                  key="show"
                  className="absolute inset-0 inline-flex items-center justify-center"
                  initial={{ opacity: 0, scale: 0.82, filter: 'blur(2px)' }}
                  animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, scale: 0.82, filter: 'blur(2px)' }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                >
                  <EyeIcon width={15} height={15} aria-hidden="true" focusable="false" />
                </motion.span>
              )}
        </AnimatePresence>
      </span>
    </motion.button>
  )
}

export const PasswordField = {
  Root: PasswordFieldRoot,
  Input: PasswordFieldInput,
  Toggle: PasswordFieldToggle
}
