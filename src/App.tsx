import { HotkeysProvider, useHotkeys } from '@tanstack/react-hotkeys'
import { RouterProvider, useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { MotionConfig } from 'motion/react'
import { NuqsAdapter } from 'nuqs/adapters/tanstack-router'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { I18nextProvider } from 'react-i18next'
import { AuthProvider, useAuth } from './contexts/auth'
import { DialogsProvider, useDialogs } from './contexts/dialogs'
import { EnvironmentsProvider, type RequestHistoryEntry } from './contexts/environments'
import { SettingsProvider } from './contexts/settings'
import { ThemeProvider } from './contexts/theme'
import { createI18nInstance, getMessages, isLocaleCode } from './i18n'
import { createOpenApiRouter, type OpenApiSearch } from './router'
import { AppShell } from './components/layout/AppShell'
import { AuthorizeDialog } from './components/layout/AuthorizeDialog'
import { ChainsDialog } from './components/layout/ChainsDialog'
import { EnvironmentsDialog } from './components/layout/EnvironmentsDialog'
import { HistoryDialog } from './components/layout/HistoryDialog'
import { OverviewPage } from './components/layout/OverviewPage'
import { SearchDialog } from './components/layout/SearchDialog'
import { SettingsDialog } from './components/layout/SettingsDialog'
import { ShortcutsDialog } from './components/layout/ShortcutsDialog'
import { Sidebar } from './components/layout/Sidebar'
import { TopBar } from './components/layout/TopBar'
import { ModelPage } from './components/operation/ModelPage'
import { OperationPage } from './components/operation/OperationPage'
import { Playground } from './components/playground/Playground'

const ApiGraphDialog = lazy(() =>
  import('./components/layout/ApiGraphDialog').then((m) => ({ default: m.ApiGraphDialog })))
const ThemeBuilder = lazy(() =>
  import('./components/layout/ThemeBuilder').then((m) => ({ default: m.ThemeBuilder })))
import type {
  LocaleCode,
  SerializedAppConfig
} from './types'

const LOCALE_STORAGE_KEY = 'locale'

export function createAppRouter(config: SerializedAppConfig) {
  return createOpenApiRouter(config, () => (
    <NuqsAdapter>
      <AuthProvider>
        <EnvironmentsProvider>
          <DialogsProvider>
            <AppInner config={config} />
          </DialogsProvider>
        </EnvironmentsProvider>
      </AuthProvider>
    </NuqsAdapter>
  ))
}

export function App({
  config,
  router: providedRouter
}: {
  config: SerializedAppConfig
  router?: ReturnType<typeof createAppRouter>
}) {
  const router = providedRouter ?? createAppRouter(config)

  return <RouterProvider router={router} />
}

function AppInner({ config }: { config: SerializedAppConfig }) {
  const { countConfigured } = useAuth()
  const dialogs = useDialogs()
  const navigate = useNavigate()
  const params = useParams({ strict: false }) as { _splat?: string }
  const search = useSearch({ strict: false }) as OpenApiSearch
  const activeApiId = search.api && config.apis.some((api) => api.id === search.api)
    ? search.api
    : config.initialApiId
  const activeOpId = params._splat
    ? params._splat.replace(/^\/+|\/+$/g, '') || null
    : null
  const [locale, setLocale] = useState<LocaleCode>(() => {
    if (typeof window === 'undefined') return config.initialLocale
    try {
      const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY)
      if (isLocaleCode(saved)) return saved
    } catch {
      return config.initialLocale
    }
    return config.initialLocale
  })
  const i18n = createI18nInstance(locale)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const searchTriggerRef = useRef<HTMLButtonElement>(null)
  const searchFocusTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (searchFocusTimerRef.current !== null) {
        window.clearTimeout(searchFocusTimerRef.current)
      }
    }
  }, [])

  const messages = getMessages(locale)
  const activeApi
    = config.apis.find((api) => api.id === activeApiId) ?? config.apis[0]
  const opIndex = activeOpId
    ? activeApi.operations.findIndex((op) => op.id === activeOpId)
    : -1
  const showModels = config.showModels ?? true
  const activeOp = opIndex >= 0 ? activeApi.operations[opIndex] : null
  const activeModel = showModels && !activeOp && activeOpId
    ? (activeApi.models?.find((m) => m.slug === activeOpId) ?? null)
    : null
  const previousOp = opIndex > 0 ? activeApi.operations[opIndex - 1] : null
  const nextOp
    = opIndex >= 0 && opIndex < activeApi.operations.length - 1
      ? activeApi.operations[opIndex + 1]
      : null

  const cleanBase = config.basePath.replace(/\/+$/, '') || '/'
  const urlPrefix = cleanBase === '/' ? '' : cleanBase

  const handleNavigate = (slug: string | null) => {
    setMobileMenuOpen(false)
    dialogs.close('playground')
    if (slug) {
      void navigate({
        to: '/$',
        params: { _splat: slug.replace(/^\/+/, '') },
        search: (prev: OpenApiSearch) => prev
      })
    } else {
      void navigate({
        to: '/',
        search: (prev: OpenApiSearch) => prev
      })
    }
    const viewport = document.querySelector('[data-main-scroll] [data-overlayscrollbars-viewport]')
    if (viewport) viewport.scrollTop = 0
    window.scrollTo(0, 0)
  }

  const handleCloseSearch = () => {
    dialogs.close('search')
    if (searchFocusTimerRef.current !== null) {
      window.clearTimeout(searchFocusTimerRef.current)
    }
    searchFocusTimerRef.current = window.setTimeout(() => {
      searchFocusTimerRef.current = null
      searchTriggerRef.current?.focus()
    }, 0)
  }

  const handleLocaleChange = (next: LocaleCode) => {
    setLocale(next)
    void i18n.changeLanguage(next)
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next)
    } catch {
      return
    }
  }

  const handleSelectApi = (apiId: string) => {
    dialogs.close('playground')
    void navigate({
      to: '/',
      search: (prev: OpenApiSearch) => ({ ...prev, api: apiId })
    })
  }

  const noModalOpen = !dialogs.isOpen('search')
    && !dialogs.isOpen('settings')
    && !dialogs.isOpen('shortcuts')
    && !dialogs.isOpen('playground')

  useHotkeys([
    {
      hotkey: 'Mod+K',
      callback: () => dialogs.open('search'),
      options: { ignoreInputs: false, preventDefault: true }
    },
    {
      hotkey: 'Mod+B',
      callback: () => setSidebarCollapsed((v) => !v),
      options: { ignoreInputs: true, preventDefault: true }
    },
    {
      hotkey: 'Mod+,',
      callback: () => dialogs.open('settings'),
      options: { ignoreInputs: true, preventDefault: true }
    },
    {
      hotkey: '?',
      callback: () => dialogs.toggle('shortcuts'),
      options: { enabled: !dialogs.isOpen('playground'), ignoreInputs: true, preventDefault: true }
    },
    {
      hotkey: 'T',
      callback: () => dialogs.open('playground'),
      options: {
        enabled: noModalOpen && Boolean(activeOp) && config.playgroundEnabled && !activeOp?.isWebhook,
        ignoreInputs: true,
        preventDefault: true
      }
    },
    {
      hotkey: 'J',
      callback: () => {
        const target = activeOp ? nextOp : activeApi.operations[0]
        if (target) handleNavigate(target.slug)
      },
      options: { enabled: noModalOpen, ignoreInputs: true }
    },
    {
      hotkey: 'K',
      callback: () => {
        if (previousOp) handleNavigate(previousOp.slug)
      },
      options: { enabled: noModalOpen && Boolean(previousOp), ignoreInputs: true }
    },
    {
      hotkey: ['G', 'O'],
      callback: () => handleNavigate(null),
      options: { enabled: noModalOpen, ignoreInputs: true, timeout: 600 }
    }
  ])

  const authorizedCount = countConfigured(activeApi.id, activeApi.securitySchemes)

  const handleSelectModel = (modelName: string) => {
    const target = activeApi.models?.find((m) => m.name === modelName)
    if (target) {
      handleNavigate(target.slug)
    }
  }

  const sidebar = (
    <Sidebar
      apis={config.apis}
      activeApi={activeApi}
      basePath={cleanBase}
      activeOperationId={activeOp?.id ?? activeModel?.slug ?? null}
      title={config.title}
      logoUrl={config.logoUrl}
      collapsibleGroups={config.collapsibleGroups ?? true}
      showModels={showModels}
      onSelectApi={handleSelectApi}
      onNavigate={handleNavigate}
      onOpenSearch={() => dialogs.open('search')}
      onCollapse={() => setSidebarCollapsed(true)}
      searchTriggerRef={searchTriggerRef}
      labels={messages}
    />
  )

  const topbar = (
    <TopBar
      tag={activeOp?.tag ?? (activeModel ? 'Models' : undefined)}
      title={activeOp ? activeOp.summary : (activeModel ? activeModel.name : activeApi.title)}
      sidebarCollapsed={sidebarCollapsed}
      onExpandSidebar={() => setSidebarCollapsed(false)}
      onOpenMobileMenu={() => setMobileMenuOpen(true)}
      onOpenSettings={() => dialogs.open('settings')}
      onOpenShortcuts={() => dialogs.open('shortcuts')}
      onOpenThemeBuilder={config.themeBuilder ? () => dialogs.open('themeBuilder') : undefined}
      askAiUrl={config.askAiUrl}
      githubUrl={config.githubUrl}
      rawSpecUrl={activeApi.rawUrl}
      showDownloadButton={config.showDownloadButton}
      languages={config.languages}
      locale={locale}
      onLocaleChange={handleLocaleChange}
      labels={messages}
    />
  )

  return (
    <I18nextProvider i18n={i18n}>
      <HotkeysProvider>
        <MotionConfig reducedMotion="user">
          <ThemeProvider defaultTheme={config.initialTheme}>
            <SettingsProvider>
              <AppShell
                sidebarCollapsed={sidebarCollapsed}
                mobileMenuOpen={mobileMenuOpen}
                onCloseMobileMenu={() => setMobileMenuOpen(false)}
                sidebar={sidebar}
                topbar={topbar}
              >
                {activeOp
                  ? (
                      <OperationPage
                        key={`${activeApi.id}:${activeOp.id}`}
                        api={activeApi}
                        operation={activeOp}
                        basePath={cleanBase}
                        previous={previousOp}
                        next={nextOp}
                        playgroundEnabled={config.playgroundEnabled}
                        highlightedSnippets={
                          config.highlightedSnippets[`${activeApi.id}:${activeOp.id}`]
                          ?? {}
                        }
                        highlightedResponses={
                          config.highlightedResponses[`${activeApi.id}:${activeOp.id}`]
                          ?? {}
                        }
                        messages={messages}
                        onNavigate={handleNavigate}
                        onOpenPlayground={() => dialogs.open('playground')}
                        onSelectModel={showModels && activeApi.models && activeApi.models.length > 0 ? handleSelectModel : undefined}
                      />
                    )
                  : activeModel
                    ? (
                        <ModelPage
                          key={`${activeApi.id}:${activeModel.slug}`}
                          model={activeModel}
                          labels={messages}
                          onSelectModel={handleSelectModel}
                        />
                      )
                    : (
                        <OverviewPage
                          api={activeApi}
                          urlPrefix={urlPrefix}
                          authorizedCount={authorizedCount}
                          showDownloadButton={config.showDownloadButton}
                          feedbackUrl={config.feedbackUrl}
                          messages={messages}
                          onOpenAuthorize={() => dialogs.open('authorize')}
                          onOpenEnvironments={() => dialogs.open('environments')}
                          onOpenGraph={() => dialogs.open('graph')}
                          onNavigate={handleNavigate}
                        />
                      )}
              </AppShell>

              <SearchDialog
                open={dialogs.isOpen('search')}
                onClose={handleCloseSearch}
                index={config.searchIndex}
                activeApiId={activeApi.id}
                basePath={urlPrefix}
                placeholder={messages.searchPlaceholder}
                emptyLabel={messages.noResults}
                title={messages.search}
                webhookLabel={messages.webhook}
                onSelect={handleNavigate}
              />

              <SettingsDialog
                open={dialogs.isOpen('settings')}
                onClose={() => dialogs.close('settings')}
                languages={config.languages}
                locale={locale}
                onLocaleChange={handleLocaleChange}
                labels={messages}
              />

              {config.themeBuilder && dialogs.hasLoaded('themeBuilder')
                ? (
                    <Suspense fallback={null}>
                      <ThemeBuilder
                        open={dialogs.isOpen('themeBuilder')}
                        onClose={() => dialogs.close('themeBuilder')}
                      />
                    </Suspense>
                  )
                : null}

              <ShortcutsDialog
                open={dialogs.isOpen('shortcuts')}
                onClose={() => dialogs.close('shortcuts')}
                closeLabel={messages.close}
              />

              <AuthorizeDialog
                open={dialogs.isOpen('authorize')}
                onClose={() => dialogs.close('authorize')}
                api={activeApi}
                proxyUrl={config.proxyUrl}
                requiredSchemeNames={activeOp?.security.flat()}
                onOpenChains={() => dialogs.open('chains')}
              />

              {dialogs.hasLoaded('graph')
                ? (
                    <Suspense fallback={null}>
                      <ApiGraphDialog
                        open={dialogs.isOpen('graph')}
                        onClose={() => dialogs.close('graph')}
                        api={activeApi}
                        onNavigate={handleNavigate}
                      />
                    </Suspense>
                  )
                : null}

              <EnvironmentsDialog
                open={dialogs.isOpen('environments')}
                onClose={() => dialogs.close('environments')}
              />

              <ChainsDialog
                open={dialogs.isOpen('chains')}
                onClose={() => dialogs.close('chains')}
                operations={activeApi.operations}
              />

              <HistoryDialog
                open={dialogs.isOpen('history')}
                onClose={() => dialogs.close('history')}
                apiId={activeApi.id}
                onReplay={(entry: RequestHistoryEntry) => {
                  handleNavigate(entry.operationSlug)
                  dialogs.open('playground')
                }}
              />

              {activeOp && config.playgroundEnabled
                ? (
                    <Playground
                      open={dialogs.isOpen('playground')}
                      onClose={() => dialogs.close('playground')}
                      api={activeApi}
                      operation={activeOp}
                      messages={messages}
                      proxyUrl={config.proxyUrl}
                      onOpenEnvironments={() => dialogs.open('environments')}
                      onOpenChains={() => dialogs.open('chains')}
                      onOpenHistory={() => dialogs.open('history')}
                      onOpenAuthorize={() => dialogs.open('authorize')}
                    />
                  )
                : null}
            </SettingsProvider>
          </ThemeProvider>
        </MotionConfig>
      </HotkeysProvider>
    </I18nextProvider>
  )
}
