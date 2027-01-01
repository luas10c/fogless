import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from 'react'
import { tryHandleOAuthCallback } from '../lib/oauth2'
import type { NormalizedSecurityScheme } from '../types'

const AUTH_STORAGE_KEY = 'openapi-auth'
const GLOBAL_SCOPE = '__global__'

export interface StoredSchemeCredentials {
  bearerToken?: string
  basicUsername?: string
  basicPassword?: string
  apiKeyValue?: string
  oauthToken?: string
  tokenType?: string
  expiresAt?: number
  clientId?: string
  clientSecret?: string
  scopes?: string[]
}

interface PersistedAuthStore {
  persist: boolean
  /** Map of `${apiId}::${scope}` -> schemeName -> credentials */
  entries: Record<string, Record<string, StoredSchemeCredentials>>
}

const DEFAULT_STORE: PersistedAuthStore = {
  persist: true,
  entries: {}
}

function makeScopeKey(apiId: string, scope: string): string {
  return `${apiId}::${scope || GLOBAL_SCOPE}`
}

function isCredentialActive(cred: StoredSchemeCredentials | undefined): boolean {
  if (!cred) return false
  return Boolean(
    cred.bearerToken
    || cred.basicUsername
    || cred.basicPassword
    || cred.apiKeyValue
    || cred.oauthToken
  )
}

function loadInitialStore(): PersistedAuthStore {
  if (typeof window === 'undefined') return DEFAULT_STORE
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY)
    if (!raw) return DEFAULT_STORE
    const parsed = JSON.parse(raw) as Partial<PersistedAuthStore>
    return {
      persist: typeof parsed.persist === 'boolean' ? parsed.persist : true,
      entries: parsed.entries && typeof parsed.entries === 'object' ? parsed.entries : {}
    }
  } catch {
    return DEFAULT_STORE
  }
}

export interface AuthContextValue {
  persist: boolean
  setPersist: (persist: boolean) => void
  getCredentials: (
    apiId: string,
    schemeName: string,
    scope?: string
  ) => StoredSchemeCredentials
  setCredentials: (
    apiId: string,
    schemeName: string,
    next: Partial<StoredSchemeCredentials>,
    scope?: string
  ) => void
  clearScheme: (apiId: string, schemeName: string, scope?: string) => void
  clearAllForApi: (apiId: string, scope?: string) => void
  countConfigured: (
    apiId: string,
    schemes: NormalizedSecurityScheme[],
    scope?: string
  ) => number
  resolvePlaygroundAuth: (
    apiId: string,
    schemeNames: string[],
    schemes: NormalizedSecurityScheme[],
    scope?: string
  ) => {
    bearerToken: string
    basicUsername: string
    basicPassword: string
    apiKeyName: string
    apiKeyIn: 'header' | 'query' | 'cookie'
    apiKeyValue: string
    oauthToken: string
  }
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState<PersistedAuthStore>(loadInitialStore)

  useEffect(() => {
    tryHandleOAuthCallback()
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      if (store.persist) {
        window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(store))
      } else {
        window.localStorage.removeItem(AUTH_STORAGE_KEY)
      }
    } catch {
      return
    }
  }, [store])

  const setPersist = useCallback((persist: boolean) => {
    setStore((prev) => ({ ...prev, persist }))
  }, [])

  const getCredentials = useCallback(
    (
      apiId: string,
      schemeName: string,
      scope: string = GLOBAL_SCOPE
    ): StoredSchemeCredentials => {
      const scoped = store.entries[makeScopeKey(apiId, scope)]?.[schemeName]
      if (scoped && isCredentialActive(scoped)) return scoped
      if (scope !== GLOBAL_SCOPE) {
        return store.entries[makeScopeKey(apiId, GLOBAL_SCOPE)]?.[schemeName] ?? scoped ?? {}
      }
      return scoped ?? {}
    },
    [store.entries]
  )

  const setCredentials = useCallback(
    (
      apiId: string,
      schemeName: string,
      next: Partial<StoredSchemeCredentials>,
      scope: string = GLOBAL_SCOPE
    ) => {
      const key = makeScopeKey(apiId, scope)
      setStore((prev) => {
        const currentApi = prev.entries[key] ?? {}
        const currentScheme = currentApi[schemeName] ?? {}
        return {
          ...prev,
          entries: {
            ...prev.entries,
            [key]: {
              ...currentApi,
              [schemeName]: {
                ...currentScheme,
                ...next
              }
            }
          }
        }
      })
    },
    []
  )

  const clearScheme = useCallback(
    (apiId: string, schemeName: string, scope: string = GLOBAL_SCOPE) => {
      const key = makeScopeKey(apiId, scope)
      setStore((prev) => {
        const currentApi = prev.entries[key]
        if (!currentApi || !(schemeName in currentApi)) return prev
        const nextApi = { ...currentApi }
        delete nextApi[schemeName]
        return {
          ...prev,
          entries: {
            ...prev.entries,
            [key]: nextApi
          }
        }
      })
    },
    []
  )

  const clearAllForApi = useCallback(
    (apiId: string, scope?: string) => {
      setStore((prev) => {
        const nextEntries = { ...prev.entries }
        if (scope) {
          delete nextEntries[makeScopeKey(apiId, scope)]
        } else {
          for (const k of Object.keys(nextEntries)) {
            if (k.startsWith(`${apiId}::`)) {
              delete nextEntries[k]
            }
          }
        }
        return { ...prev, entries: nextEntries }
      })
    },
    []
  )

  const countConfigured = useCallback(
    (
      apiId: string,
      schemes: NormalizedSecurityScheme[],
      scope: string = GLOBAL_SCOPE
    ) => {
      let count = 0
      for (const scheme of schemes) {
        if (isCredentialActive(getCredentials(apiId, scheme.name, scope))) {
          count += 1
        }
      }
      return count
    },
    [getCredentials]
  )

  const resolvePlaygroundAuth = useCallback(
    (
      apiId: string,
      schemeNames: string[],
      schemes: NormalizedSecurityScheme[],
      scope: string = GLOBAL_SCOPE
    ) => {
      const byName = new Map(schemes.map((s) => [s.name, s]))
      const firstApiKey = schemes.find((s) => s.type === 'apiKey')
      const result = {
        bearerToken: '',
        basicUsername: '',
        basicPassword: '',
        apiKeyName: firstApiKey?.paramName ?? 'X-API-Key',
        apiKeyIn: (firstApiKey?.in ?? 'header') as 'header' | 'query' | 'cookie',
        apiKeyValue: '',
        oauthToken: ''
      }

      const activeNames = schemeNames.length > 0
        ? schemeNames
        : schemes.map((s) => s.name)

      for (const name of activeNames) {
        const scheme = byName.get(name)
        if (!scheme) continue
        const cred = getCredentials(apiId, name, scope)
        if (!isCredentialActive(cred)) continue

        if (scheme.type === 'apiKey' && !result.apiKeyValue) {
          result.apiKeyName = scheme.paramName ?? result.apiKeyName
          result.apiKeyIn = scheme.in ?? result.apiKeyIn
          result.apiKeyValue = cred.apiKeyValue ?? ''
        } else if (scheme.type === 'http' && scheme.scheme === 'basic') {
          if (!result.basicUsername && cred.basicUsername) result.basicUsername = cred.basicUsername
          if (!result.basicPassword && cred.basicPassword) result.basicPassword = cred.basicPassword
        } else if (scheme.type === 'oauth2' || scheme.type === 'openIdConnect') {
          if (!result.oauthToken && cred.oauthToken) result.oauthToken = cred.oauthToken
        } else if (!result.bearerToken && cred.bearerToken) {
          result.bearerToken = cred.bearerToken
        }
      }

      return result
    },
    [getCredentials]
  )

  const value = useMemo<AuthContextValue>(
    () => ({
      persist: store.persist,
      setPersist,
      getCredentials,
      setCredentials,
      clearScheme,
      clearAllForApi,
      countConfigured,
      resolvePlaygroundAuth
    }),
    [
      store.persist,
      setPersist,
      getCredentials,
      setCredentials,
      clearScheme,
      clearAllForApi,
      countConfigured,
      resolvePlaygroundAuth
    ]
  )

  return <AuthContext value={value}>{children}</AuthContext>
}

export function useAuth(): AuthContextValue {
  const ctx = use(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return ctx
}

export { GLOBAL_SCOPE, isCredentialActive }
