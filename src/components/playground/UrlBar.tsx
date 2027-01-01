import type { HttpMethodLower, NormalizedServer } from '../../types'
import { MethodLabel } from '../primitives/MethodLabel'
import { ServerSelect } from './ServerSelect'

export interface UrlBarProps {
  method: HttpMethodLower
  path: string
  servers: NormalizedServer[]
  serverIdx: number
  resolvedUrl: string
  serverVars: Record<string, string>
  serverMenuOpen: boolean
  onServerMenuOpenChange: (open: boolean) => void
  onServerChange: (idx: number) => void
  onServerVarsChange: (next: Record<string, string>) => void
}

export function UrlBar({
  method,
  path,
  servers,
  serverIdx,
  resolvedUrl,
  serverVars,
  serverMenuOpen,
  onServerMenuOpenChange,
  onServerChange,
  onServerVarsChange
}: UrlBarProps) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`

  return (
    <div className="flex h-10 min-w-0 flex-1 items-center rounded-[12px] border border-(--req-border) bg-(--req-surface) pr-3 pl-1">
      <MethodLabel
        method={method}
        badge
        className="h-6 min-w-[45px] justify-center rounded-[6px] px-2 py-0 text-[11px] leading-none font-bold tracking-normal"
      />

      <div className="ml-2 flex min-w-0 flex-1 items-center gap-2 overflow-visible">
        <ServerSelect
          servers={servers}
          serverIdx={serverIdx}
          resolvedUrl={resolvedUrl}
          serverVars={serverVars}
          open={serverMenuOpen}
          onOpenChange={onServerMenuOpenChange}
          onServerChange={onServerChange}
          onServerVarsChange={onServerVarsChange}
        />
        <span className="min-w-0 truncate font-mono text-[13px] leading-none text-(--req-fg)">
          {normalizedPath}
        </span>
      </div>
    </div>
  )
}
