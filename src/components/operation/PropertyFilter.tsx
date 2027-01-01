import { ReactComponent as FunnelIcon } from '#/assets/funnel.svg'
import { Input } from '../primitives/Input'

export interface PropertyFilterProps {
  value: string
  onChange: (value: string) => void
  placeholder: string
}

export function PropertyFilter({
  value,
  onChange,
  placeholder
}: PropertyFilterProps) {
  return (
    <div className="relative">
      <FunnelIcon
        width={13}
        height={13}
        aria-hidden="true"
        focusable="false"
        className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-muted"
      />
      <Input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="h-8 pl-8 text-xs"
      />
    </div>
  )
}
