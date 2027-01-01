import { ReactComponent as ShapesIcon } from '#/assets/shapes.svg'
import { ReactComponent as SidebarSimpleIcon } from '#/assets/sidebar-simple.svg'
import { IconButton } from '../primitives/IconButton'

export interface SidebarHeaderProps {
  title: string
  logoUrl?: string
  version?: string
  collapseLabel: string
  onCollapse?: () => void
  onHome: () => void
}

export function SidebarHeader({
  title,
  logoUrl,
  version,
  collapseLabel,
  onCollapse,
  onHome
}: SidebarHeaderProps) {
  return (
    <div className="my-2 flex h-14 shrink-0 items-center justify-between gap-2 pr-3 pl-4">
      <button
        type="button"
        onClick={onHome}
        className="flex min-w-0 cursor-pointer items-center gap-2 rounded-control p-1 text-left text-sm font-semibold text-foreground transition-colors hover:bg-card-elevated"
      >
        {logoUrl
          ? (
              <img
                src={logoUrl}
                alt=""
                aria-hidden="true"
                className="size-5 shrink-0 rounded-control object-contain"
              />
            )
          : (
              <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-control bg-accent text-accent-foreground">
                <ShapesIcon width={14} height={14} aria-hidden="true" focusable="false" />
              </span>
            )}
        <span className="truncate">{title}</span>
        {version
          ? (
              <span className="shrink-0 rounded-control border border-border bg-card-elevated px-1.5 py-0.5 font-mono text-xs font-normal text-muted">
                {version}
              </span>
            )
          : null}
      </button>
      {onCollapse
        ? (
            <IconButton
              label={collapseLabel}
              size="sm"
              onClick={onCollapse}
              className="hidden lg:inline-flex"
            >
              <SidebarSimpleIcon width={16} height={16} aria-hidden="true" focusable="false" />
            </IconButton>
          )
        : null}
    </div>
  )
}
