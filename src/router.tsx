import {
  createBrowserHistory,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet
} from '@tanstack/react-router'
import type { ReactNode } from 'react'
import type { SerializedAppConfig } from './types'

export interface OpenApiSearch {
  api?: string
  status?: string
  playground?: boolean
}

export function validateOpenApiSearch(search: Record<string, unknown>): OpenApiSearch {
  const result: OpenApiSearch = {}
  if (typeof search.api === 'string' && search.api.trim() !== '') {
    result.api = search.api
  }
  if (typeof search.status === 'string' && search.status.trim() !== '') {
    result.status = search.status
  }
  if (search.playground === true || search.playground === 'true') {
    result.playground = true
  }
  return result
}

export function buildInitialEntry(config: SerializedAppConfig): string {
  const cleanBase = config.basePath.replace(/\/+$/, '') || ''
  if (config.initialOperationId) {
    return `${cleanBase}/${config.initialOperationId}`
  }
  return cleanBase ? `${cleanBase}/` : '/'
}

export function createOpenApiRouter(
  config: SerializedAppConfig,
  renderShell: () => ReactNode
) {
  const cleanBase = config.basePath.replace(/\/+$/, '') || '/'

  const rootRoute = createRootRoute({
    validateSearch: validateOpenApiSearch,
    component: () => (
      <>
        {renderShell()}
        <Outlet />
      </>
    )
  })

  const indexRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/',
    component: () => null
  })

  const slugRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/$',
    component: () => null
  })

  const routeTree = rootRoute.addChildren([indexRoute, slugRoute])

  const history = typeof window === 'undefined'
    ? createMemoryHistory({
        initialEntries: [buildInitialEntry(config)]
      })
    : createBrowserHistory()

  const router = createRouter({
    routeTree,
    history,
    basepath: cleanBase,
    defaultNotFoundComponent: () => null,
    scrollRestoration: false
  })

  // Keep server and client Suspense boundaries aligned during manual SSR hydration.
  // TanStack Router only sets `router.ssr` automatically inside its own Start/hydrate helpers.
  router.ssr = { manifest: undefined }

  return router
}

export type OpenApiRouter = ReturnType<typeof createOpenApiRouter>
