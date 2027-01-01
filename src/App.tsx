import { HotkeysProvider, useHotkeys } from '@tanstack/react-hotkeys'
import { RouterProvider, useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { MotionConfig } from 'motion/react'
import { NuqsAdapter } from 'nuqs/adapters/tanstack-router'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { I18nextProvider } from 'react-i18next'
import { AuthProvider, useAuth } from './contexts/auth'
import { EnvironmentsProvider, type RequestHistoryEntry } from './contexts/environments'
import { SettingsProvider } from './contexts/settings'
import { ThemeProvider } from './contexts/theme'
import { createI18nInstance, getMessages, isLocaleCode } from './i18n'
import { createOpenApiRouter, type OpenApiSearch } from './router'
import { AppShell } from './components/layout/AppShell'
import { OverviewPage } from './components/layout/OverviewPage'
import { SearchDialog } from './components/layout/SearchDialog'
import { SettingsDialog } from './components/layout/SettingsDialog'
import { ShortcutsDialog } from './components/layout/ShortcutsDialog'
import { Sidebar } from './components/layout/Sidebar'
import { TopBar } from './components/layout/TopBar'
import { ModelPage } from './components/operation/ModelPage'
import { OperationPage } from './components/operation/OperationPage'

const ApiGraphDialog = lazy(() =>
  import('./components/layout/ApiGraphDialog').then((m) => ({ default: m.ApiGraphDialog })))
const AuthorizeDialog = lazy(() =>
  import('./components/layout/AuthorizeDialog').then((m) => ({ default: m.AuthorizeDialog })))
const ChainsDialog = lazy(() =>
  import('./components/layout/ChainsDialog').then((m) => ({ default: m.ChainsDialog })))
const EnvironmentsDialog = lazy(() =>
  import('./components/layout/EnvironmentsDialog').then((m) => ({ default: m.EnvironmentsDialog })))
const HistoryDialog = lazy(() =>
  import('./components/layout/HistoryDialog').then((m) => ({ default: m.HistoryDialog })))
const ThemeBuilder = lazy(() =>
  import('./components/layout/ThemeBuilder').then((m) => ({ default: m.ThemeBuilder })))
const Playground = lazy(() =>
  import('./components/playground/Playground').then((m) => ({ default: m.Playground })))
import type {
  LocaleCode,
  SerializedAppConfig
} from './types'

const LOCALE_STORAGE_KEY = 'locale'

export function App({ config }: { config: SerializedAppConfig }) {
  const router = useMemo(
    () =>
      createOpenApiRouter(config, () => (
        <NuqsAdapter>
          <AuthProvider>
            <EnvironmentsProvider>
              <AppInner config={config} />
            </EnvironmentsProvider>
          </AuthProvider>
        </NuqsAdapter>
      )),
    [config]
  )

  return <RouterProvider router={router} />
}

function AppInner({ config }: { config: SerializedAppConfig }) {
  const { countConfigured } = useAuth()
  const [authorizeOpen, setAuthorizeOpen] = useState(false)
  const [graphOpen, setGraphOpen] = useState(false)
  const [environmentsOpen, setEnvironmentsOpen] = useState(false)
  const [chainsOpen, setChainsOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const navigate = useNavigate()
  const params = useParams({ strict: false }) as { _splat?: string }
  const search = useSearch({ strict: false }) as OpenApiSearch
  const [themeBuilderOpen, setThemeBuilderOpen] = useState(false)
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
  const i18n = useMemo(() => createI18nInstance(locale), [locale])
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [playgroundOpen, setPlaygroundOpen] = useState(false)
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

  const handleNavigate = useCallback(
    (slug: string | null) => {
      setMobileMenuOpen(false)
      setPlaygroundOpen(false)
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
    },
    [navigate]
  )

  const handleCloseSearch = useCallback(() => {
    setSearchOpen(false)
    if (searchFocusTimerRef.current !== null) {
      window.clearTimeout(searchFocusTimerRef.current)
    }
    searchFocusTimerRef.current = window.setTimeout(() => {
      searchFocusTimerRef.current = null
      searchTriggerRef.current?.focus()
    }, 0)
  }, [])

  const handleLocaleChange = useCallback((next: LocaleCode) => {
    setLocale(next)
    void i18n.changeLanguage(next)
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next)
    } catch {
      return
    }
  }, [i18n])

  const handleSelectApi = useCallback(
    (apiId: string) => {
      setPlaygroundOpen(false)
      void navigate({
        to: '/',
        search: (prev: OpenApiSearch) => ({ ...prev, api: apiId })
      })
    },
    [navigate]
  )

  const noModalOpen = !searchOpen && !settingsOpen && !shortcutsOpen && !playgroundOpen

  useHotkeys([
    {
      hotkey: 'Mod+K',
      callback: () => setSearchOpen(true),
      options: { ignoreInputs: false, preventDefault: true }
    },
    {
      hotkey: 'Mod+B',
      callback: () => setSidebarCollapsed((v) => !v),
      options: { ignoreInputs: true, preventDefault: true }
    },
    {
      hotkey: 'Mod+,',
      callback: () => setSettingsOpen(true),
      options: { ignoreInputs: true, preventDefault: true }
    },
    {
      hotkey: '?',
      callback: () => setShortcutsOpen((v) => !v),
      options: { enabled: !playgroundOpen, ignoreInputs: true, preventDefault: true }
    },
    {
      hotkey: 'T',
      callback: () => setPlaygroundOpen(true),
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

  const handleSelectModel = useCallback(
    (modelName: string) => {
      const target = activeApi.models?.find((m) => m.name === modelName)
      if (target) {
        handleNavigate(target.slug)
      }
    },
    [activeApi.models, handleNavigate]
  )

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
      onOpenSearch={() => setSearchOpen(true)}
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
      onOpenSettings={() => setSettingsOpen(true)}
      onOpenShortcuts={() => setShortcutsOpen(true)}
      onOpenThemeBuilder={config.themeBuilder ? () => setThemeBuilderOpen(true) : undefined}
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
                        onOpenPlayground={() => setPlaygroundOpen(true)}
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
                          onOpenAuthorize={() => setAuthorizeOpen(true)}
                          onOpenEnvironments={() => setEnvironmentsOpen(true)}
                          onOpenGraph={() => setGraphOpen(true)}
                          onNavigate={handleNavigate}
                        />
                      )}
              </AppShell>

              <SearchDialog
                open={searchOpen}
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
                open={settingsOpen}
                onClose={() => setSettingsOpen(false)}
                languages={config.languages}
                locale={locale}
                onLocaleChange={handleLocaleChange}
                labels={messages}
              />

              {config.themeBuilder && themeBuilderOpen
                ? (
                    <Suspense fallback={null}>
                      <ThemeBuilder
                        open={themeBuilderOpen}
                        onClose={() => setThemeBuilderOpen(false)}
                      />
                    </Suspense>
                  )
                : null}

              <ShortcutsDialog
                open={shortcutsOpen}
                onClose={() => setShortcutsOpen(false)}
                closeLabel={messages.close}
              />

              {authorizeOpen
                ? (
                    <Suspense fallback={null}>
                      <AuthorizeDialog
                        open={authorizeOpen}
                        onClose={() => setAuthorizeOpen(false)}
                        api={activeApi}
                        proxyUrl={config.proxyUrl}
                        requiredSchemeNames={activeOp?.security.flat()}
                        onOpenChains={() => setChainsOpen(true)}
                      />
                    </Suspense>
                  )
                : null}

              {graphOpen
                ? (
                    <Suspense fallback={null}>
                      <ApiGraphDialog
                        open={graphOpen}
                        onClose={() => setGraphOpen(false)}
                        api={activeApi}
                        onNavigate={handleNavigate}
                      />
                    </Suspense>
                  )
                : null}

              {environmentsOpen
                ? (
                    <Suspense fallback={null}>
                      <EnvironmentsDialog
                        open={environmentsOpen}
                        onClose={() => setEnvironmentsOpen(false)}
                      />
                    </Suspense>
                  )
                : null}

              {chainsOpen
                ? (
                    <Suspense fallback={null}>
                      <ChainsDialog
                        open={chainsOpen}
                        onClose={() => setChainsOpen(false)}
                        operations={activeApi.operations}
                      />
                    </Suspense>
                  )
                : null}

              {historyOpen
                ? (
                    <Suspense fallback={null}>
                      <HistoryDialog
                        open={historyOpen}
                        onClose={() => setHistoryOpen(false)}
                        apiId={activeApi.id}
                        onReplay={(entry: RequestHistoryEntry) => {
                          handleNavigate(entry.operationSlug)
                          setPlaygroundOpen(true)
                        }}
                      />
                    </Suspense>
                  )
                : null}

              {activeOp && config.playgroundEnabled && playgroundOpen
                ? (
                    <Suspense fallback={null}>
                      <Playground
                        open={playgroundOpen}
                        onClose={() => setPlaygroundOpen(false)}
                        api={activeApi}
                        operation={activeOp}
                        messages={messages}
                        proxyUrl={config.proxyUrl}
                        onOpenEnvironments={() => setEnvironmentsOpen(true)}
                        onOpenChains={() => setChainsOpen(true)}
                        onOpenHistory={() => setHistoryOpen(true)}
                        onOpenAuthorize={() => setAuthorizeOpen(true)}
                      />
                    </Suspense>
                  )
                : null}
            </SettingsProvider>
          </ThemeProvider>
        </MotionConfig>
      </HotkeysProvider>
    </I18nextProvider>
  )
}
