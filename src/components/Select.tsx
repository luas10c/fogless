import { motion } from 'motion/react'
import {
  type ButtonHTMLAttributes,
  createContext,
  type ReactNode,
  type Ref,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState
} from 'react'
import { ReactComponent as CaretDownIcon } from '#/assets/caret-down.svg'
import { ReactComponent as CheckIcon } from '#/assets/check.svg'
import { cn } from '#/lib/cn'
import { Popover } from './Popover'
import { Scrollable } from './primitives/Scrollable'

interface SelectContextValue {
  value: string
  onValueChange: (next: string) => void
  open: boolean
  setOpen: (next: boolean) => void
  labels: Record<string, string>
  registerLabel: (value: string, label: string) => void
}

const SelectContext = createContext<SelectContextValue | null>(null)

function useSelectContext(component: string): SelectContextValue {
  const ctx = use(SelectContext)
  if (!ctx) {
    throw new Error(`<${component}> must be used inside <Select.Root>`)
  }
  return ctx
}

export interface SelectRootProps {
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  children: ReactNode
}

export function SelectRoot({
  value: controlledValue,
  defaultValue = '',
  onValueChange,
  children
}: SelectRootProps) {
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue)
  const [open, setOpen] = useState(false)
  const [labels, setLabels] = useState<Record<string, string>>({})

  const isControlled = controlledValue !== undefined
  const value = isControlled ? controlledValue : uncontrolledValue

  const handleValueChange = useCallback(
    (next: string) => {
      if (!isControlled) {
        setUncontrolledValue(next)
      }
      onValueChange?.(next)
      setOpen(false)
    },
    [isControlled, onValueChange]
  )

  const registerLabel = useCallback((itemValue: string, label: string) => {
    setLabels((prev) =>
      prev[itemValue] === label ? prev : { ...prev, [itemValue]: label })
  }, [])

  const ctx = useMemo(
    () => ({
      value,
      onValueChange: handleValueChange,
      open,
      setOpen,
      labels,
      registerLabel
    }),
    [value, handleValueChange, open, labels, registerLabel]
  )

  return (
    <SelectContext value={ctx}>
      <Popover.Root open={open} onOpenChange={setOpen}>
        {children}
      </Popover.Root>
    </SelectContext>
  )
}

export interface SelectTriggerProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  ref?: Ref<HTMLButtonElement>
}

export function SelectTrigger({
  className = '',
  children,
  ref,
  ...props
}: SelectTriggerProps) {
  const { open } = useSelectContext('Select.Trigger')

  return (
    <Popover.Trigger
      ref={ref}
      role="combobox"
      className={cn(
        'inline-flex h-7 min-w-24 cursor-pointer items-center justify-between gap-2 rounded-control border border-border bg-card-elevated px-2 text-xs font-medium text-foreground transition-colors hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-50',
        className
      )}
      {...props}
    >
      <span className="truncate">{children}</span>
      <motion.span
        animate={{ rotate: open ? 180 : 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="inline-flex shrink-0 text-muted"
      >
        <CaretDownIcon width={12} height={12} aria-hidden="true" focusable="false" />
      </motion.span>
    </Popover.Trigger>
  )
}

export interface SelectValueProps {
  placeholder?: string
  fallbackLabel?: string
}

export function SelectValue({ placeholder = '', fallbackLabel }: SelectValueProps) {
  const { value, labels } = useSelectContext('Select.Value')
  return <>{labels[value] ?? fallbackLabel ?? (value || placeholder)}</>
}

export interface SelectContentProps {
  align?: 'start' | 'end'
  className?: string
  children: ReactNode
}

export function SelectContent({
  align = 'end',
  className = '',
  children
}: SelectContentProps) {
  return (
    <Popover.Portal>
      <Popover.Content
        align={align}
        matchTriggerWidth
        className={cn('min-w-36 overflow-hidden p-0', className)}
      >
        <Scrollable fullHeight={false} className="max-h-72">
          <div role="listbox" className="flex flex-col gap-0.5 py-1 ps-1 pe-2.5">
            {children}
          </div>
        </Scrollable>
      </Popover.Content>
    </Popover.Portal>
  )
}

export interface SelectItemProps {
  value: string
  label?: string
  className?: string
  children: ReactNode
}

export function SelectItem({
  value,
  label,
  className = '',
  children
}: SelectItemProps) {
  const { value: selectedValue, onValueChange, registerLabel }
    = useSelectContext('Select.Item')
  const selected = selectedValue === value

  useEffect(() => {
    const text = label ?? (typeof children === 'string' ? children : value)
    registerLabel(value, text)
  }, [value, label, children, registerLabel])

  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      onClick={() => onValueChange(value)}
      className={cn(
        'flex w-full cursor-pointer items-center justify-between gap-2 rounded-control px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-card',
        selected ? 'bg-accent-soft font-medium text-primary' : 'text-muted hover:text-foreground',
        className
      )}
    >
      <span className="truncate">{children}</span>
      {selected
        ? <CheckIcon width={13} height={13} aria-hidden="true" focusable="false" className="shrink-0 text-accent" />
        : null}
    </button>
  )
}

export const Select = Object.assign(SelectRoot, {
  Root: SelectRoot,
  Trigger: SelectTrigger,
  Value: SelectValue,
  Content: SelectContent,
  Item: SelectItem
})
