import './globals.css'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { App, createAppRouter } from './App'
import type { SerializedAppConfig } from './types'

const stateEl = document.getElementById('__OPENAPI_STATE__')
const rootEl = document.getElementById('openapi-root')

if (stateEl?.textContent && rootEl) {
  const config = JSON.parse(stateEl.textContent) as SerializedAppConfig
  const router = createAppRouter(config)
  void router.load().then(() => {
    hydrateRoot(rootEl, <App config={config} router={router} />)
  })
} else if (import.meta.env.DEV && rootEl) {
  // Dev-only fallback when running `npm run dev` without an SSR adapter.
  // Vite tree-shakes this block out of production builds.
  void (async () => {
    const [
      { GITHUB_REPO_URL },
      { DEFAULT_LANGUAGES, detectBrowserLocale },
      { normalizeSpec },
      { buildSearchIndex }
    ] = await Promise.all([
      import('./lib/constants'),
      import('./i18n'),
      import('./spec/normalize'),
      import('./spec/search-index')
    ])

    const initialApi = normalizeSpec({
      openapi: '3.1.0',
      info: { title: 'API Reference', version: '1.0.0' },
      paths: {}
    })

    const config: SerializedAppConfig = {
      basePath: '/',
      initialApiId: initialApi.id,
      initialOperationId: null,
      initialTheme: 'system',
      initialLocale: detectBrowserLocale('en'),
      title: initialApi.title,
      githubUrl: GITHUB_REPO_URL,
      themeBuilder: true,
      showModels: true,
      playgroundEnabled: true,
      showDownloadButton: true,
      languages: DEFAULT_LANGUAGES,
      apis: [initialApi],
      searchIndex: buildSearchIndex([initialApi]),
      highlightedSnippets: {},
      highlightedResponses: {}
    }

    createRoot(rootEl).render(<App config={config} />)
  })()
}
