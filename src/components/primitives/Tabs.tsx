export interface TabItem {
  value: string
  label: string
  tone?: 'default' | 'success' | 'warning' | 'danger'
}

export interface TabsProps {
  items: TabItem[]
  value: string
  onValueChange: (value: string) => void
  className?: string
}

const TONE_CLASSES: Record<NonNullable<TabItem['tone']>, string> = {
  default: '',
  success: 'text-method-get',
  warning: 'text-method-put',
  danger: 'text-danger'
}

export function Tabs({
  items,
  value,
  onValueChange,
  className = ''
}: TabsProps) {
  return (
    <div
      role="tablist"
      className={`inline-flex flex-wrap items-center gap-1 ${className}`}
    >
      {items.map((item) => {
        const active = item.value === value
        const toneClass = item.tone ? TONE_CLASSES[item.tone] : ''
        const stateClass = active
          ? 'bg-card-elevated text-foreground border-border'
          : 'bg-transparent text-muted border-transparent hover:text-foreground hover:bg-card-elevated'

        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onValueChange(item.value)}
            className={`cursor-pointer rounded-control border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${stateClass} ${toneClass}`}
          >
            {item.label}
          </button>
        )
      })}
    </div>
  )
}
