import {
  type ButtonHTMLAttributes,
  createContext,
  type InputHTMLAttributes,
  type ReactNode,
  type Ref,
  use,
  useCallback,
  useMemo,
  useRef,
  useState
} from 'react'
import { ReactComponent as CaretDownIcon } from '#/assets/caret-down.svg'
import { ReactComponent as CaretUpIcon } from '#/assets/caret-up.svg'
import { cn } from '#/lib/cn'

interface NumberFieldContextValue {
  value: string
  min?: number
  max?: number
  step: number
  disabled: boolean
  setRawValue: (next: string) => void
  increment: () => void
  decrement: () => void
  canIncrement: boolean
  canDecrement: boolean
}

const NumberFieldContext = createContext<NumberFieldContextValue | null>(null)

function useNumberFieldContext(component: string): NumberFieldContextValue {
  const ctx = use(NumberFieldContext)
  if (!ctx) {
    throw new Error(`<${component}> must be used inside <NumberField.Root>`)
  }
  return ctx
}

function clamp(val: number, min?: number, max?: number): number {
  let result = val
  if (min !== undefined) result = Math.max(min, result)
  if (max !== undefined) result = Math.min(max, result)
  return result
}

export interface NumberFieldRootProps {
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  min?: number
  max?: number
  step?: number
  disabled?: boolean
  className?: string
  children: ReactNode
}

export function NumberFieldRoot({
  value: controlledValue,
  defaultValue = '',
  onValueChange,
  min,
  max,
  step = 1,
  disabled = false,
  className = '',
  children
}: NumberFieldRootProps) {
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue)
  const isControlled = controlledValue !== undefined
  const value = isControlled ? controlledValue : uncontrolledValue
  const latestValueRef = useRef(value)
  latestValueRef.current = value

  const setRawValue = useCallback(
    (next: string) => {
      latestValueRef.current = next
      if (!isControlled) setUncontrolledValue(next)
      onValueChange?.(next)
    },
    [isControlled, onValueChange]
  )

  const parsed = value.trim() === '' ? undefined : Number(value)
  const isValidNumber = parsed !== undefined && Number.isFinite(parsed)

  const increment = useCallback(() => {
    if (disabled) return
    const current = latestValueRef.current
    const num = current.trim() === '' ? undefined : Number(current)
    const valid = num !== undefined && Number.isFinite(num)
    const base = valid ? num : (min ?? 0) - step
    const next = clamp(Number((base + step).toPrecision(12)), min, max)
    setRawValue(String(next))
  }, [disabled, max, min, setRawValue, step])

  const decrement = useCallback(() => {
    if (disabled) return
    const current = latestValueRef.current
    const num = current.trim() === '' ? undefined : Number(current)
    const valid = num !== undefined && Number.isFinite(num)
    const base = valid ? num : (max ?? 0) + step
    const next = clamp(Number((base - step).toPrecision(12)), min, max)
    setRawValue(String(next))
  }, [disabled, max, min, setRawValue, step])

  const canIncrement = !disabled && (max === undefined || !isValidNumber || parsed < max)
  const canDecrement = !disabled && (min === undefined || !isValidNumber || parsed > min)

  const ctx = useMemo(
    () => ({
      value,
      min,
      max,
      step,
      disabled,
      setRawValue,
      increment,
      decrement,
      canIncrement,
      canDecrement
    }),
    [
      value,
      min,
      max,
      step,
      disabled,
      setRawValue,
      increment,
      decrement,
      canIncrement,
      canDecrement
    ]
  )

  return (
    <NumberFieldContext value={ctx}>
      <div
        className={cn(
          'inline-flex h-8.5 w-full items-stretch overflow-hidden rounded-control border border-border bg-card-elevated transition-colors focus-within:border-border-strong focus-within:outline-2 focus-within:outline-offset-0 focus-within:outline-accent',
          disabled && 'opacity-50',
          className
        )}
      >
        {children}
      </div>
    </NumberFieldContext>
  )
}

export interface NumberFieldInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> {
  ref?: Ref<HTMLInputElement>
}

export function NumberFieldInput({
  className = '',
  onKeyDown,
  ref,
  ...props
}: NumberFieldInputProps) {
  const { value, min, max, step, disabled, setRawValue, increment, decrement }
    = useNumberFieldContext('NumberField.Input')

  return (
    <input
      ref={ref}
      type="text"
      inputMode="decimal"
      role="spinbutton"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value.trim() !== '' && Number.isFinite(Number(value)) ? Number(value) : undefined}
      disabled={disabled}
      value={value}
      onChange={(event) => {
        const next = event.target.value
        if (next === '' || next === '-' || /^-?\d*(?:\.\d*)?$/.test(next)) {
          setRawValue(next)
        }
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event)
        if (event.defaultPrevented) return
        if (event.key === 'ArrowUp') {
          event.preventDefault()
          increment()
        } else if (event.key === 'ArrowDown') {
          event.preventDefault()
          decrement()
        }
      }}
      data-step={step}
      className={`min-w-0 flex-1 bg-transparent px-2.5 font-mono text-sm text-foreground outline-none placeholder:text-muted disabled:cursor-not-allowed ${className}`}
      {...props}
    />
  )
}

export interface NumberFieldControlsProps {
  className?: string
  children?: ReactNode
}

export function NumberFieldControls({
  className = '',
  children
}: NumberFieldControlsProps) {
  return (
    <div
      className={cn(
        'flex w-6 shrink-0 flex-col items-center justify-center bg-transparent pr-1',
        className
      )}
    >
      {children ?? (
        <>
          <NumberFieldIncrement />
          <NumberFieldDecrement />
        </>
      )}
    </div>
  )
}

export interface NumberFieldStepButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  ref?: Ref<HTMLButtonElement>
}

export function NumberFieldIncrement({
  className = '',
  onClick,
  ref,
  ...props
}: NumberFieldStepButtonProps) {
  const { increment, canIncrement }
    = useNumberFieldContext('NumberField.Increment')

  return (
    <button
      ref={ref}
      type="button"
      tabIndex={-1}
      aria-label="Increment"
      disabled={!canIncrement}
      onClick={(event) => {
        onClick?.(event)
        if (!event.defaultPrevented) increment()
      }}
      className={`flex h-3 w-4 cursor-pointer items-center justify-center bg-transparent text-muted transition-colors hover:text-foreground disabled:pointer-events-none disabled:opacity-35 ${className}`}
      {...props}
    >
      <CaretUpIcon width={10} height={10} aria-hidden="true" focusable="false" />
    </button>
  )
}

export function NumberFieldDecrement({
  className = '',
  onClick,
  ref,
  ...props
}: NumberFieldStepButtonProps) {
  const { decrement, canDecrement }
    = useNumberFieldContext('NumberField.Decrement')

  return (
    <button
      ref={ref}
      type="button"
      tabIndex={-1}
      aria-label="Decrement"
      disabled={!canDecrement}
      onClick={(event) => {
        onClick?.(event)
        if (!event.defaultPrevented) decrement()
      }}
      className={`flex h-3 w-4 cursor-pointer items-center justify-center bg-transparent text-muted transition-colors hover:text-foreground disabled:pointer-events-none disabled:opacity-35 ${className}`}
      {...props}
    >
      <CaretDownIcon width={10} height={10} aria-hidden="true" focusable="false" />
    </button>
  )
}

export const NumberField = Object.assign(NumberFieldRoot, {
  Root: NumberFieldRoot,
  Input: NumberFieldInput,
  Controls: NumberFieldControls,
  Increment: NumberFieldIncrement,
  Decrement: NumberFieldDecrement
})
