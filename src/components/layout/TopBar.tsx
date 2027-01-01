import { ReactComponent as ChatCircleIcon } from '#/assets/chat-circle.svg'
import { ReactComponent as GearIcon } from '#/assets/gear.svg'
import { ReactComponent as GithubLogoIcon } from '#/assets/github-logo.svg'
import { ReactComponent as ListIcon } from '#/assets/list.svg'
import { ReactComponent as PaintBrushBroadIcon } from '#/assets/paint-brush-broad.svg'
import { ReactComponent as SidebarSimpleIcon } from '#/assets/sidebar-simple.svg'
import { Breadcrumb } from '../primitives/Breadcrumb'
import { IconButton } from '../primitives/IconButton'
import type { LanguageOption, LocaleCode } from '../../types'
import { LanguageSelect } from './LanguageSelect'

export interface TopBarProps {
  tag?: string
  title: string
  sidebarCollapsed: boolean
  onExpandSidebar: () => void
  onOpenMobileMenu: () => void
  onOpenSettings: () => void
  onOpenShortcuts?: () => void
  onOpenThemeBuilder?: () => void
  askAiUrl?: string
  githubUrl?: string
  rawSpecUrl?: string
  showDownloadButton?: boolean
  languages: LanguageOption[]
  locale: LocaleCode
  onLocaleChange: (locale: LocaleCode) => void
  labels: {
    openMenu: string
    expandSidebar: string
    askAi: string
    language: string
    github: string
    more: string
    settings: string
    openapiJson: string
  }
}

export function TopBar({
  tag,
  title,
  sidebarCollapsed,
  onExpandSidebar,
  onOpenMobileMenu,
  onOpenSettings,
  onOpenShortcuts,
  onOpenThemeBuilder,
  askAiUrl,
  githubUrl,
  languages,
  locale,
  onLocaleChange,
  labels
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 flex h-topbar items-center justify-between gap-3 border-b border-border bg-panel px-4 lg:px-6">
      <div className="flex min-w-0 items-center gap-2">
        <IconButton
          label={labels.openMenu}
          size="sm"
          onClick={onOpenMobileMenu}
          className="lg:hidden"
        >
          <ListIcon width={18} height={18} aria-hidden="true" focusable="false" />
        </IconButton>
        {sidebarCollapsed
          ? (
              <IconButton
                label={labels.expandSidebar}
                size="sm"
                onClick={onExpandSidebar}
                className="hidden lg:inline-flex"
              >
                <SidebarSimpleIcon width={16} height={16} aria-hidden="true" focusable="false" />
              </IconButton>
            )
          : null}
        <Breadcrumb.Root>
          <Breadcrumb.List>
            {tag
              ? (
                  <>
                    <Breadcrumb.Item>
                      <span className="truncate text-muted">{tag}</span>
                    </Breadcrumb.Item>
                    <Breadcrumb.Separator />
                  </>
                )
              : null}
            <Breadcrumb.Item>
              <Breadcrumb.Page>{title}</Breadcrumb.Page>
            </Breadcrumb.Item>
          </Breadcrumb.List>
        </Breadcrumb.Root>
      </div>

      {/* Right actions: Ask AI, Language, GitHub, Shortcuts, Settings */}
      <div className="flex shrink-0 items-center">
        {askAiUrl
          ? (
              <a
                href={askAiUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mr-[10px] hidden h-[30px] items-center gap-[6px] rounded-[8px] px-2 font-sans text-[14px] leading-none font-medium text-muted transition-colors hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:inline-flex"
              >
                <ChatCircleIcon width={16} height={16} aria-hidden="true" focusable="false" className="shrink-0" />
                <span>{labels.askAi}</span>
              </a>
            )
          : null}

        <LanguageSelect
          languages={languages}
          value={locale}
          label={labels.language}
          onChange={onLocaleChange}
        />

        {githubUrl
          ? (
              <a
                href={githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="GitHub"
                className="ml-[2px] inline-flex size-[30px] shrink-0 items-center justify-center rounded-[8px] text-muted transition-colors hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <GithubLogoIcon width={18} height={18} aria-hidden="true" focusable="false" />
              </a>
            )
          : null}

        {onOpenShortcuts
          ? (
              <IconButton
                label="Keyboard shortcuts (?)"
                size="sm"
                onClick={onOpenShortcuts}
                className="ml-[2px] hidden size-[30px] rounded-[8px] font-mono text-xs font-semibold text-muted hover:bg-hover hover:text-foreground sm:inline-flex"
              >
                ?
              </IconButton>
            )
          : null}

        {onOpenThemeBuilder
          ? (
              <IconButton
                label="Theme Builder"
                size="sm"
                onClick={onOpenThemeBuilder}
                className="ml-[2px] hidden size-[30px] rounded-[8px] hover:bg-hover sm:inline-flex"
              >
                <PaintBrushBroadIcon width={16} height={16} aria-hidden="true" focusable="false" className="text-method-patch" />
              </IconButton>
            )
          : null}

        <IconButton
          label={labels.settings}
          size="sm"
          onClick={onOpenSettings}
          className="ml-[2px] hidden size-[30px] rounded-[8px] text-muted hover:bg-hover hover:text-foreground sm:inline-flex"
        >
          <GearIcon width={16} height={16} aria-hidden="true" focusable="false" />
        </IconButton>
      </div>
    </header>
  )
}
