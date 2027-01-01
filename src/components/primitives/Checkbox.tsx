import { AnimatePresence, motion, type HTMLMotionProps } from 'motion/react'
import {
  createContext,
  type LabelHTMLAttributes,
  type ReactNode,
  type Ref,
  use,
  useCallback,
  useId,
  useState
} from 'react'
import { cn } from '#/lib/cn'

interface CheckboxContextValue {
  checked: boolean
  indeterminate: boolean
  disabled: boolean
  controlId: string
  toggle: () => void
}

const CheckboxContext = createContext<CheckboxContextValue | null>(null)

function useCheckboxContext(component: string): CheckboxContextValue {
  const ctx = use(CheckboxContext)
  if (!ctx) {
    throw new Error(`<${component}> must be used inside <Checkbox.Root>`)
  }
  return ctx
}

export interface CheckboxRootProps {
  id?: string
  checked?: boolean
  defaultChecked?: boolean
  indeterminate?: boolean
  onCheckedChange?: (checked: boolean) => void
  disabled?: boolean
  name?: string
  value?: string
  className?: string
  children: ReactNode
}

export function CheckboxRoot({
  id,
  checked: controlledChecked,
  defaultChecked = false,
  indeterminate = false,
  onCheckedChange,
  disabled = false,
  name,
  value,
  className,
  children
}: CheckboxRootProps) {
  const generatedId = useId()
  const controlId = id ?? generatedId
  const [uncontrolledChecked, setUncontrolledChecked] = useState(defaultChecked)

  const isControlled = controlledChecked !== undefined
  const checked = isControlled ? controlledChecked : uncontrolledChecked

  const toggle = useCallback(() => {
    if (disabled) return
    const next = indeterminate ? true : !checked
    if (!isControlled) {
      setUncontrolledChecked(next)
    }
    onCheckedChange?.(next)
  }, [checked, disabled, indeterminate, isControlled, onCheckedChange])

  return (
    <CheckboxContext value={{ checked, indeterminate, disabled, controlId, toggle }}>
      <div
        className={cn(
          'inline-flex items-center gap-2 text-xs text-foreground',
          disabled && 'pointer-events-none opacity-50',
          className
        )}
      >
        {children}
        {name
          ? (
              <input
                type="checkbox"
                name={name}
                value={value ?? 'on'}
                checked={checked}
                disabled={disabled}
                onChange={() => {}}
                tabIndex={-1}
                aria-hidden="true"
                className="sr-only"
              />
            )
          : null}
      </div>
    </CheckboxContext>
  )
}

export interface CheckboxControlProps
  extends Omit<HTMLMotionProps<'button'>, 'children' | 'onChange' | 'ref'> {
  children?: ReactNode
  ref?: Ref<HTMLButtonElement>
}

export function CheckboxControl({
  className,
  onClick,
  children,
  ref,
  ...props
}: CheckboxControlProps) {
  const { checked, indeterminate, disabled, controlId, toggle }
    = useCheckboxContext('Checkbox.Control')
  const isVisualActive = checked || indeterminate

  return (
    <motion.button
      ref={ref}
      id={controlId}
      type="button"
      role="checkbox"
      aria-checked={indeterminate ? 'mixed' : checked}
      data-state={indeterminate ? 'indeterminate' : checked ? 'checked' : 'unchecked'}
      disabled={disabled}
      whileTap={disabled ? undefined : { scale: 0.92 }}
      transition={{ duration: 0.12, ease: 'easeOut' }}
      onClick={(event) => {
        onClick?.(event)
        if (!event.defaultPrevented) {
          toggle()
        }
      }}
      className={cn(
        'relative inline-flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-sm border transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-card focus-visible:outline-none disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50',
        isVisualActive
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-border-strong bg-card-elevated hover:border-primary',
        className
      )}
      {...props}
    >
      {children}
    </motion.button>
  )
}

export function CheckboxIndicator() {
  const { checked, indeterminate } = useCheckboxContext('Checkbox.Indicator')

  return (
    <AnimatePresence initial={false}>
      {indeterminate
        ? (
            <motion.svg
              key="indeterminate"
              viewBox="0 0 12 12"
              fill="none"
              aria-hidden="true"
              focusable="false"
              className="size-3"
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.6 }}
              transition={{ duration: 0.12, ease: 'easeOut' }}
            >
              <motion.path
                d="M2.5 6H9.5"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                exit={{ pathLength: 0 }}
                transition={{ duration: 0.15, ease: 'easeOut' }}
              />
            </motion.svg>
          )
        : checked
          ? (
              <motion.svg
                key="checked"
                viewBox="0 0 12 12"
                fill="none"
                aria-hidden="true"
                focusable="false"
                className="size-3"
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6 }}
                transition={{ duration: 0.14, ease: 'easeOut' }}
              >
                <motion.path
                  d="M2.5 6.2L4.9 8.6L9.5 3.6"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  exit={{ pathLength: 0 }}
                  transition={{ duration: 0.18, ease: 'easeOut' }}
                />
              </motion.svg>
            )
          : null}
    </AnimatePresence>
  )
}

export interface CheckboxLabelProps
  extends LabelHTMLAttributes<HTMLLabelElement> {
  ref?: Ref<HTMLLabelElement>
}

export function CheckboxLabel({
  className,
  ref,
  ...props
}: CheckboxLabelProps) {
  const { controlId } = useCheckboxContext('Checkbox.Label')

  return (
    <label
      ref={ref}
      htmlFor={controlId}
      className={cn(
        'flex cursor-pointer items-center gap-1.5 select-none',
        className
      )}
      {...props}
    />
  )
}

export const Checkbox = {
  Root: CheckboxRoot,
  Control: CheckboxControl,
  Indicator: CheckboxIndicator,
  Label: CheckboxLabel
}
