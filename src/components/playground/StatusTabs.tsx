import { Tab } from '../primitives/Tab'

export interface StatusTabsProps {
  statuses: string[]
  activeStatus: string
  onChange: (status: string) => void
}

export function StatusTabs({
  statuses,
  activeStatus,
  onChange
}: StatusTabsProps) {
  if (statuses.length === 0) return null

  return (
    <Tab.Root
      value={activeStatus}
      onValueChange={onChange}
      layoutId="playground-response-status"
    >
      <Tab.List aria-label="Response status">
        {statuses.map((status) => (
          <Tab.Trigger key={status} value={status}>
            {status}
          </Tab.Trigger>
        ))}
      </Tab.List>
    </Tab.Root>
  )
}
