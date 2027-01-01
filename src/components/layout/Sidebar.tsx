import { useState } from 'react'
import { ReactComponent as CaretDownIcon } from '#/assets/caret-down.svg'
import { cn } from '#/lib/cn'
import type { NormalizedApiSpec } from '../../types'
import { ApiSelector } from './ApiSelector'
import { NavGroup } from './NavGroup'
import { SearchField } from './SearchField'
import { SidebarHeader } from './SidebarHeader'
import { ThemeSwitch } from './ThemeSwitch'
import { Scrollable } from '../primitives/Scrollable'
import { Separator } from '../primitives/Separator'

export interface SidebarProps {
  apis: NormalizedApiSpec[]
  activeApi: NormalizedApiSpec
  basePath: string
  activeOperationId: string | null
  title: string
  logoUrl?: string
  collapsibleGroups?: boolean
  showModels?: boolean
  onSelectApi: (apiId: string) => void
  onNavigate: (slug: string | null) => void
  onOpenSearch: () => void
  onCollapse?: () => void
  searchTriggerRef?: React.Ref<HTMLButtonElement>
  labels: {
    overview: string
    search: string
    selectApi: string
    collapseSidebar: string
    webhook: string
    webhooks?: string
    models?: string
    theme: string
    themeSystem: string
    themeLight: string
    themeDark: string
  }
}

export function Sidebar({
  apis,
  activeApi,
  basePath,
  activeOperationId,
  title,
  logoUrl,
  collapsibleGroups = true,
  showModels = true,
  onSelectApi,
  onNavigate,
  onOpenSearch,
  onCollapse,
  searchTriggerRef,
  labels
}: SidebarProps) {
  const cleanBase = basePath.replace(/\/+$/, '') || '/'
  const urlPrefix = cleanBase === '/' ? '' : cleanBase
  const models = showModels ? (activeApi.models ?? []) : []
  const webhooks = activeApi.operations.filter((op) => op.isWebhook)
  const endpointGroups = activeApi.groups
    .filter((group) => !group.kind || group.kind === 'nav')
    .map((group) => ({
      ...group,
      operations: group.operations.filter((op) => !op.isWebhook)
    }))
    .filter((group) => group.operations.length > 0)

  const renderGroupTree = (groups: typeof endpointGroups) => {
    const byName = new Map(groups.map((g) => [g.name, g]))
    const childrenByParent = new Map<string, typeof endpointGroups>()
    const roots: typeof endpointGroups = []

    for (const group of groups) {
      if (group.parent && byName.has(group.parent) && group.parent !== group.name) {
        const list = childrenByParent.get(group.parent) ?? []
        list.push(group)
        childrenByParent.set(group.parent, list)
      } else {
        roots.push(group)
      }
    }

    const renderNode = (group: (typeof endpointGroups)[number], depth: number): React.ReactNode => {
      const children = childrenByParent.get(group.name) ?? []
      return (
        <div key={group.name} className={depth > 0 ? 'ml-3 border-l border-border pl-2' : undefined}>
          <NavGroup
            group={group}
            basePath={basePath}
            activeOperationId={activeOperationId}
            webhookLabel={labels.webhook}
            collapsible={collapsibleGroups}
            onNavigate={(slug) => onNavigate(slug)}
          />
          {children.map((child) => renderNode(child, depth + 1))}
        </div>
      )
    }

    return roots.map((root) => renderNode(root, 0))
  }
  const [webhooksOpen, setWebhooksOpen] = useState(true)
  const [modelsOpen, setModelsOpen] = useState(true)

  return (
    <div className="flex h-full flex-col bg-sidebar">
      <SidebarHeader
        title={title || activeApi.title}
        logoUrl={logoUrl}
        version={activeApi.version ? `v${activeApi.version}` : undefined}
        collapseLabel={labels.collapseSidebar}
        onCollapse={onCollapse}
        onHome={() => onNavigate(null)}
      />

      <ApiSelector
        apis={apis}
        activeApiId={activeApi.id}
        label={labels.selectApi}
        onSelect={onSelectApi}
      />

      <SearchField
        label={labels.search}
        onOpen={onOpenSearch}
        triggerRef={searchTriggerRef}
      />

      <Scrollable className="flex-1">
        <nav className="px-3 pt-3 pb-6">
          <a
            href={cleanBase}
            aria-current={activeOperationId === null ? 'page' : undefined}
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
                return
              }
              event.preventDefault()
              onNavigate(null)
            }}
            className={cn(
              'flex h-9 items-center rounded-[8px] px-2.5 py-2 text-[14px] transition-colors',
              activeOperationId === null
                ? 'bg-accent-soft font-medium text-accent'
                : 'text-muted hover:bg-hover hover:text-foreground'
            )}
          >
            {labels.overview}
          </a>

          {activeApi.tagGroups && activeApi.tagGroups.length > 0
            ? (() => {
                const byName = new Map(endpointGroups.map((g) => [g.name, g]))
                const used = new Set<string>()
                const sections = activeApi.tagGroups.map((tg) => {
                  const matched = tg.tags
                    .map((t) => byName.get(t))
                    .filter((g): g is NonNullable<typeof g> => {
                      if (!g) return false
                      used.add(g.name)
                      return true
                    })
                  return { name: tg.name, groups: matched }
                }).filter((s) => s.groups.length > 0)
                const remaining = endpointGroups.filter((g) => !used.has(g.name))

                return (
                  <>
                    {sections.map((section) => (
                      <div key={section.name} className="mt-5">
                        <div className="mb-1 px-2.5 text-[11px] font-semibold tracking-wide text-muted uppercase">
                          {section.name}
                        </div>
                        {renderGroupTree(section.groups)}
                      </div>
                    ))}
                    {renderGroupTree(remaining)}
                  </>
                )
              })()
            : renderGroupTree(endpointGroups)}

          {webhooks.length > 0
            ? (
                <div className="mt-5">
                  {collapsibleGroups
                    ? (
                        <button
                          type="button"
                          onClick={() => setWebhooksOpen((prev) => !prev)}
                          aria-expanded={webhooksOpen}
                          className="flex h-8 w-full cursor-pointer items-center justify-between rounded-[8px] px-2.5 text-[12px] font-semibold tracking-wide text-muted uppercase transition-colors hover:bg-hover hover:text-foreground"
                        >
                          <span>{labels.webhooks ?? 'Webhooks'}</span>
                          <CaretDownIcon
                            width={14}
                            height={14}
                            aria-hidden="true"
                            focusable="false"
                            className={cn(
                              'shrink-0 transition-transform duration-150',
                              webhooksOpen ? 'rotate-0' : '-rotate-90'
                            )}
                          />
                        </button>
                      )
                    : (
                        <div className="flex h-8 items-center px-2.5 text-[12px] font-semibold tracking-wide text-muted uppercase">
                          {labels.webhooks ?? 'Webhooks'}
                        </div>
                      )}

                  {(!collapsibleGroups || webhooksOpen)
                    ? (
                        <div className="mt-1 flex flex-col gap-0.5">
                          {webhooks.map((hook) => {
                            const active = activeOperationId === hook.id
                            return (
                              <a
                                key={hook.id}
                                href={`${urlPrefix}/${hook.slug}`}
                                aria-current={active ? 'page' : undefined}
                                onClick={(event) => {
                                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
                                    return
                                  }
                                  event.preventDefault()
                                  onNavigate(hook.slug)
                                }}
                                className={cn(
                                  'flex h-9 items-center justify-between gap-2 rounded-[8px] px-2.5 text-[14px] transition-colors',
                                  active
                                    ? 'bg-accent-soft font-medium text-accent'
                                    : 'text-muted hover:bg-hover hover:text-foreground'
                                )}
                              >
                                <span className="truncate">{hook.summary}</span>
                                <span className="inline-flex shrink-0 items-center rounded-[6px] border border-current px-1 py-0 text-[10px] leading-4 font-normal opacity-80">
                                  {labels.webhook}
                                </span>
                              </a>
                            )
                          })}
                        </div>
                      )
                    : null}
                </div>
              )
            : null}

          {models.length > 0
            ? (
                <div className="mt-5">
                  {collapsibleGroups
                    ? (
                        <button
                          type="button"
                          onClick={() => setModelsOpen((prev) => !prev)}
                          aria-expanded={modelsOpen}
                          className="flex h-8 w-full cursor-pointer items-center justify-between rounded-[8px] px-2.5 text-[12px] font-semibold tracking-wide text-muted uppercase transition-colors hover:bg-hover hover:text-foreground"
                        >
                          <span>{labels.models ?? 'Models'}</span>
                          <CaretDownIcon
                            width={14}
                            height={14}
                            aria-hidden="true"
                            focusable="false"
                            className={cn(
                              'shrink-0 transition-transform duration-150',
                              modelsOpen ? 'rotate-0' : '-rotate-90'
                            )}
                          />
                        </button>
                      )
                    : (
                        <div className="flex h-8 items-center px-2.5 text-[12px] font-semibold tracking-wide text-muted uppercase">
                          {labels.models ?? 'Models'}
                        </div>
                      )}

                  {(!collapsibleGroups || modelsOpen)
                    ? (
                        <div className="mt-1 flex flex-col gap-0.5">
                          {models.map((model) => {
                            const active = activeOperationId === model.slug
                            return (
                              <a
                                key={model.slug}
                                href={`${urlPrefix}/${model.slug}`}
                                aria-current={active ? 'page' : undefined}
                                onClick={(event) => {
                                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
                                    return
                                  }
                                  event.preventDefault()
                                  onNavigate(model.slug)
                                }}
                                className={cn(
                                  'flex h-8 items-center gap-2 rounded-[8px] px-2.5 font-mono text-[13px] transition-colors',
                                  active
                                    ? 'bg-accent-soft font-medium text-accent'
                                    : 'text-muted hover:bg-hover hover:text-foreground'
                                )}
                              >
                                <span className="truncate">{model.name}</span>
                              </a>
                            )
                          })}
                        </div>
                      )
                    : null}
                </div>
              )
            : null}
        </nav>
      </Scrollable>

      <Separator />
      <div className="flex shrink-0 items-center justify-between px-3 py-2.5">
        <span className="text-xs text-muted">{labels.theme}</span>
        <ThemeSwitch
          label={labels.theme}
          labels={{
            system: labels.themeSystem,
            light: labels.themeLight,
            dark: labels.themeDark
          }}
        />
      </div>
    </div>
  )
}
