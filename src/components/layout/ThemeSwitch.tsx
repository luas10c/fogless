import { motion } from 'motion/react'
import type { FC, SVGProps } from 'react'
import { ReactComponent as MonitorIcon } from '#/assets/monitor.svg'
import { ReactComponent as MoonIcon } from '#/assets/moon.svg'
import { ReactComponent as SunIcon } from '#/assets/sun.svg'
import { cn } from '#/lib/cn'
import { useTheme } from '../../contexts/theme'
import type { ThemePreference } from '../../types'
import { Tooltip } from '../primitives/Tooltip'

export interface ThemeSwitchProps {
  value?: ThemePreference
  onChange?: (theme: ThemePreference) => void
  label: string
  labels: Record<ThemePreference, string>
  variant?: 'compact' | 'labeled'
  layoutId?: string
}

const ITEMS: Array<{
  value: ThemePreference
  Icon: FC<SVGProps<SVGSVGElement>>
}> = [
  { value: 'light', Icon: SunIcon },
  { value: 'dark', Icon: MoonIcon },
  { value: 'system', Icon: MonitorIcon }
]

export function ThemeSwitch({
  value,
  onChange,
  label,
  labels,
  variant = 'compact',
  layoutId = variant === 'labeled'
    ? 'openapi-theme-indicator-labeled'
    : 'openapi-theme-indicator'
}: ThemeSwitchProps) {
  const { theme, setTheme } = useTheme()
  const activeValue = value ?? theme
  const handleChange = onChange ?? setTheme
  const isLabeled = variant === 'labeled'

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="relative z-0 inline-flex items-center gap-0.5 rounded-lg border border-border bg-secondary p-0.5"
    >
      {ITEMS.map(({ value: itemValue, Icon }) => {
        const checked = activeValue === itemValue
        const button = (
          <button
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={labels[itemValue]}
            onClick={() => handleChange(itemValue)}
            className={cn(
              'relative inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent',
              isLabeled ? 'h-7 px-2.5 text-xs font-medium' : 'size-7',
              checked
                ? 'text-foreground'
                : 'text-muted hover:text-foreground'
            )}
          >
            {checked
              ? (
                  <motion.span
                    layoutId={layoutId}
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute inset-0 -z-10 rounded-md bg-card-elevated shadow-xs ring-1 ring-border"
                  />
                )
              : null}
            <Icon
              width={14}
              height={14}
              aria-hidden="true"
              focusable="false"
              className={cn('relative z-10 shrink-0', checked && 'text-accent')}
            />
            {isLabeled
              ? <span className="relative z-10">{labels[itemValue]}</span>
              : null}
          </button>
        )

        if (isLabeled) {
          return <span key={itemValue} className="inline-flex">{button}</span>
        }

        return (
          <Tooltip.Root key={itemValue}>
            <Tooltip.Trigger asChild>{button}</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content side="top">{labels[itemValue]}</Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
        )
      })}
    </div>
  )
}
