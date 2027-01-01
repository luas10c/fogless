import { ReactComponent as PlayFillIcon } from '#/assets/play-fill.svg'
import { Button } from '../primitives/Button'
import { CopyButton } from '../primitives/CopyButton'
import { MethodLabel } from '../primitives/MethodLabel'
import type { HttpMethodLower } from '../../types'

export interface EndpointBarProps {
  method: HttpMethodLower
  path: string
  serverUrl: string
  deprecated?: boolean
  playgroundEnabled: boolean
  tryLabel: string
  copyLabel: string
  copiedLabel: string
  onOpenPlayground: () => void
}

function FormattedRoute({
  route,
  deprecated
}: {
  route: string
  deprecated?: boolean
}) {
  return (
    <div
      className={`flex min-w-0 flex-1 items-center overflow-x-auto font-mono text-xs whitespace-nowrap ${deprecated ? 'line-through opacity-75' : ''}`}
    >
      {route.split(/(\{[^}]*\}|\/)/).map((part, index) => {
        if (index % 2 === 0) return part
        if (part === '/') {
          return (
            <span key={index} className="text-muted">
              /
            </span>
          )
        }
        return (
          <span
            key={index}
            className="rounded-control bg-accent-soft px-1 text-accent"
          >
            {part}
          </span>
        )
      })}
    </div>
  )
}

export function EndpointBar({
  method,
  path,
  serverUrl,
  deprecated = false,
  playgroundEnabled,
  tryLabel,
  copyLabel,
  copiedLabel,
  onOpenPlayground
}: EndpointBarProps) {
  const cleanServer = serverUrl.replace(/\/+$/, '')
  const fullUrl = `${cleanServer}${path}`

  return (
    <div className="mb-8 flex min-h-11 flex-wrap items-center gap-3 rounded-card border border-border bg-card p-1.5 ps-3.5 text-sm">
      <MethodLabel method={method} badge />
      <FormattedRoute route={path} deprecated={deprecated} />
      <CopyButton text={fullUrl} label={copyLabel} copiedLabel={copiedLabel} />
      {playgroundEnabled
        ? (
            <Button variant="primary" size="sm" onClick={onOpenPlayground}>
              <PlayFillIcon width={12} height={12} aria-hidden="true" focusable="false" />
              <span>{tryLabel}</span>
            </Button>
          )
        : null}
    </div>
  )
}
