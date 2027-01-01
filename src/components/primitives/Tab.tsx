import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import {
  type ButtonHTMLAttributes,
  createContext,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
  use,
  useCallback,
  useId,
  useState
} from 'react'
import { cn } from '#/lib/cn'

export type TabVariant = 'pill' | 'underline'

interface TabContextValue {
  value: string
  onValueChange: (value: string) => void
  layoutId: string
  variant: TabVariant
}

const TabContext = createContext<TabContextValue | null>(null)

function useTabContext(component: string): TabContextValue {
  const ctx = use(TabContext)
  if (!ctx) {
    throw new Error(`<${component}> must be used inside <Tab.Root>`)
  }
  return ctx
}

export interface TabRootProps {
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  layoutId?: string
  variant?: TabVariant
  className?: string
  children: ReactNode
}

export function TabRoot({
  value: controlledValue,
  defaultValue = '',
  onValueChange,
  layoutId: providedLayoutId,
  variant = 'pill',
  className,
  children
}: TabRootProps) {
  const generatedId = useId()
  const layoutId = providedLayoutId ?? `tab-indicator-${generatedId}`
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue)

  const isControlled = controlledValue !== undefined
  const value = isControlled ? controlledValue : uncontrolledValue

  const handleChange = useCallback(
    (next: string) => {
      if (!isControlled) {
        setUncontrolledValue(next)
      }
      onValueChange?.(next)
    },
    [isControlled, onValueChange]
  )

  return (
    <LayoutGroup id={layoutId}>
      <TabContext value={{ value, onValueChange: handleChange, layoutId, variant }}>
        {className ? <div className={className}>{children}</div> : children}
      </TabContext>
    </LayoutGroup>
  )
}

export interface TabListProps extends HTMLAttributes<HTMLDivElement> {
  ref?: Ref<HTMLDivElement>
}

export function TabList({
  className,
  children,
  ref,
  ...props
}: TabListProps) {
  const { variant } = useTabContext('Tab.List')

  return (
    <div
      ref={ref}
      role="tablist"
      className={cn(
        'relative z-0 inline-flex max-w-full items-center overflow-x-auto',
        variant === 'pill'
          ? 'h-7 rounded-lg bg-secondary p-0.5 font-mono text-xs font-medium ring-1 ring-border dark:bg-panel'
          : 'gap-4 border-b border-border text-xs font-medium',
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}

export interface TabTriggerProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'value'> {
  value: string
  ref?: Ref<HTMLButtonElement>
}

export function TabTrigger({
  value,
  className,
  children,
  onClick,
  ref,
  ...props
}: TabTriggerProps) {
  const ctx = useTabContext('Tab.Trigger')
  const active = ctx.value === value

  return (
    <button
      ref={ref}
      type="button"
      role="tab"
      aria-selected={active}
      data-state={active ? 'active' : 'inactive'}
      onClick={(event) => {
        onClick?.(event)
        if (!event.defaultPrevented) {
          ctx.onValueChange(value)
        }
      }}
      className={cn(
        'relative inline-flex shrink-0 cursor-pointer items-center justify-center whitespace-nowrap transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50',
        ctx.variant === 'pill'
          ? cn(
              'h-6 rounded-md px-2 font-mono text-xs font-medium',
              active ? 'text-foreground' : 'text-muted hover:text-foreground'
            )
          : cn(
              'h-8 px-1 text-xs font-medium',
              active ? 'text-foreground' : 'text-muted hover:text-foreground'
            ),
        className
      )}
      {...props}
    >
      {active
        ? (
            <motion.span
              layoutId="active-tab-indicator"
              transition={{ type: 'spring', stiffness: 320, damping: 24, mass: 0.9 }}
              className={cn(
                'pointer-events-none absolute z-0',
                ctx.variant === 'pill'
                  ? 'inset-0 rounded-md bg-card-elevated shadow-xs ring-1 ring-border dark:bg-secondary'
                  : 'inset-x-0 bottom-0 h-0.5 rounded-full bg-primary'
              )}
            />
          )
        : null}
      <span className="relative z-10">{children}</span>
    </button>
  )
}

export interface TabPanelProps {
  value: string
  className?: string
  children: ReactNode
}

export function TabPanel({ value, className, children }: TabPanelProps) {
  const ctx = useTabContext('Tab.Panel')

  return (
    <AnimatePresence mode="wait" initial={false}>
      {ctx.value === value
        ? (
            <motion.div
              key={value}
              role="tabpanel"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className={className}
            >
              {children}
            </motion.div>
          )
        : null}
    </AnimatePresence>
  )
}

export const Tab = {
  Root: TabRoot,
  List: TabList,
  Trigger: TabTrigger,
  Panel: TabPanel
}
