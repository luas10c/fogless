import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from 'react'
import type { HttpMethodLower } from '../types'

const ENV_STORAGE_KEY = 'openapi-environments'
const HISTORY_STORAGE_KEY = 'openapi-request-history'
const EXTRACTION_STORAGE_KEY = 'openapi-extraction-rules'
const MAX_HISTORY_ENTRIES = 50

export interface ResponseExtractionRule {
  id: string
  operationId: string
  variableName: string
  source: 'body' | 'header' | 'cookie' | 'raw'
  path: string
}

export interface EnvironmentVariable {
  key: string
  value: string
  enabled?: boolean
  secret?: boolean
}

export interface ApiEnvironment {
  id: string
  name: string
  variables: EnvironmentVariable[]
}

export interface RequestHistoryEntry {
  id: string
  timestamp: number
  apiId: string
  operationId: string
  operationSlug: string
  operationSummary: string
  method: HttpMethodLower
  path: string
  url: string
  status: number
  statusText: string
  durationMs: number
  sizeBytes: number
  requestHeaders: Record<string, string>
  requestBody: string
  responseHeaders?: Array<[string, string]>
  responsePreview: string
}

interface EnvironmentsState {
  activeEnvId: string
  environments: ApiEnvironment[]
}

const DEFAULT_ENV_STATE: EnvironmentsState = {
  activeEnvId: 'default',
  environments: [
    {
      id: 'default',
      name: 'Default',
      variables: [
        { key: 'baseUrl', value: '', enabled: true, secret: true },
        { key: 'token', value: '', enabled: true, secret: true }
      ]
    }
  ]
}

function loadEnvironments(): EnvironmentsState {
  if (typeof window === 'undefined') return DEFAULT_ENV_STATE
  try {
    const raw = window.localStorage.getItem(ENV_STORAGE_KEY)
    if (!raw) return DEFAULT_ENV_STATE
    const parsed = JSON.parse(raw) as Partial<EnvironmentsState>
    if (!Array.isArray(parsed.environments) || parsed.environments.length === 0) {
      return DEFAULT_ENV_STATE
    }
    const activeEnvId = typeof parsed.activeEnvId === 'string'
      && parsed.environments.some((e) => e.id === parsed.activeEnvId)
      ? parsed.activeEnvId
      : parsed.environments[0].id
    return {
      activeEnvId,
      environments: parsed.environments
    }
  } catch {
    return DEFAULT_ENV_STATE
  }
}

function loadHistory(): RequestHistoryEntry[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.slice(0, MAX_HISTORY_ENTRIES) : []
  } catch {
    return []
  }
}

function loadExtractionRules(): ResponseExtractionRule[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(EXTRACTION_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

export function normalizeVarName(raw: string): string {
  return raw
    .trim()
    .replace(/^\{\{\s*/, '')
    .replace(/\s*\}\}$/, '')
    .trim()
}

export interface EnvironmentsContextValue {
  environments: ApiEnvironment[]
  activeEnvId: string
  activeEnv: ApiEnvironment
  setActiveEnvId: (id: string) => void
  createEnvironment: (name: string) => string
  renameEnvironment: (id: string, name: string) => void
  deleteEnvironment: (id: string) => void
  setVariables: (envId: string, variables: EnvironmentVariable[]) => void
  upsertVariable: (key: string, value: string, secret?: boolean) => void
  interpolate: (input: string) => string
  extractionRules: ResponseExtractionRule[]
  addExtractionRule: (rule: Omit<ResponseExtractionRule, 'id'>) => ResponseExtractionRule
  updateExtractionRule: (id: string, patch: Partial<Omit<ResponseExtractionRule, 'id'>>) => void
  removeExtractionRule: (id: string) => void
  reorderExtractionRules: (orderedIds: string[]) => void
  history: RequestHistoryEntry[]
  addHistoryEntry: (entry: Omit<RequestHistoryEntry, 'id' | 'timestamp'>) => void
  removeHistoryEntry: (id: string) => void
  clearHistory: (apiId?: string) => void
}

const EnvironmentsContext = createContext<EnvironmentsContextValue | null>(null)

export function EnvironmentsProvider({ children }: { children: ReactNode }) {
  const [envState, setEnvState] = useState<EnvironmentsState>(loadEnvironments)
  const [history, setHistory] = useState<RequestHistoryEntry[]>(loadHistory)
  const [extractionRules, setExtractionRules] = useState<ResponseExtractionRule[]>(loadExtractionRules)

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      window.localStorage.setItem(ENV_STORAGE_KEY, JSON.stringify(envState))
    } catch {
      return
    }
  }, [envState])

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history))
    } catch {
      return
    }
  }, [history])

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      window.localStorage.setItem(EXTRACTION_STORAGE_KEY, JSON.stringify(extractionRules))
    } catch {
      return
    }
  }, [extractionRules])

  const activeEnv = useMemo(
    () =>
      envState.environments.find((e) => e.id === envState.activeEnvId)
      ?? envState.environments[0],
    [envState.activeEnvId, envState.environments]
  )

  const setActiveEnvId = useCallback((id: string) => {
    setEnvState((prev) =>
      prev.environments.some((e) => e.id === id)
        ? { ...prev, activeEnvId: id }
        : prev)
  }, [])

  const createEnvironment = useCallback((name: string) => {
    const id = makeId('env')
    const trimmed = name.trim() || 'New Environment'
    setEnvState((prev) => ({
      activeEnvId: id,
      environments: [
        ...prev.environments,
        { id, name: trimmed, variables: [{ key: '', value: '', enabled: true, secret: true }] }
      ]
    }))
    return id
  }, [])

  const renameEnvironment = useCallback((id: string, name: string) => {
    const trimmed = name.trim()
    if (!trimmed) return
    setEnvState((prev) => ({
      ...prev,
      environments: prev.environments.map((e) =>
        e.id === id ? { ...e, name: trimmed } : e)
    }))
  }, [])

  const deleteEnvironment = useCallback((id: string) => {
    setEnvState((prev) => {
      if (prev.environments.length <= 1) return prev
      const nextEnvs = prev.environments.filter((e) => e.id !== id)
      return {
        activeEnvId: prev.activeEnvId === id ? nextEnvs[0].id : prev.activeEnvId,
        environments: nextEnvs
      }
    })
  }, [])

  const setVariables = useCallback((envId: string, variables: EnvironmentVariable[]) => {
    setEnvState((prev) => ({
      ...prev,
      environments: prev.environments.map((e) =>
        e.id === envId ? { ...e, variables } : e)
    }))
  }, [])

  const upsertVariable = useCallback((key: string, value: string, secret?: boolean) => {
    const trimmedKey = normalizeVarName(key)
    if (!trimmedKey) return
    setEnvState((prev) => ({
      ...prev,
      environments: prev.environments.map((e) => {
        if (e.id !== prev.activeEnvId) return e
        const idx = e.variables.findIndex((v) => normalizeVarName(v.key) === trimmedKey)
        if (idx >= 0) {
          const nextVars = e.variables.map((v, i) =>
            i === idx ? { ...v, value, enabled: true } : v)
          return { ...e, variables: nextVars }
        }
        return {
          ...e,
          variables: [
            ...e.variables,
            {
              key: trimmedKey,
              value,
              enabled: true,
              secret: secret ?? true
            }
          ]
        }
      })
    }))
  }, [])

  const addExtractionRule = useCallback((rule: Omit<ResponseExtractionRule, 'id'>) => {
    const created: ResponseExtractionRule = {
      ...rule,
      id: makeId('ext')
    }
    setExtractionRules((prev) => [
      ...prev.filter(
        (r) => !(r.operationId === rule.operationId && r.variableName === rule.variableName)
      ),
      created
    ])
    return created
  }, [])

  const updateExtractionRule = useCallback(
    (id: string, patch: Partial<Omit<ResponseExtractionRule, 'id'>>) => {
      const normalizedPatch = patch.variableName !== undefined
        ? { ...patch, variableName: normalizeVarName(patch.variableName) }
        : patch
      setExtractionRules((prev) =>
        prev.map((r) => (r.id === id ? { ...r, ...normalizedPatch } : r)))
    },
    []
  )

  const removeExtractionRule = useCallback((id: string) => {
    setExtractionRules((prev) => prev.filter((r) => r.id !== id))
  }, [])

  const reorderExtractionRules = useCallback((orderedIds: string[]) => {
    if (orderedIds.length === 0) return
    setExtractionRules((prev) => {
      const idSet = new Set(orderedIds)
      const byId = new Map(prev.map((r) => [r.id, r]))
      const reordered = orderedIds
        .map((id) => byId.get(id))
        .filter((r): r is ResponseExtractionRule => Boolean(r))
      if (reordered.length !== idSet.size) return prev
      let cursor = 0
      return prev.map((item) => (idSet.has(item.id) ? reordered[cursor++]! : item))
    })
  }, [])

  const interpolate = useCallback(
    (input: string): string => {
      if (!input || !input.includes('{{')) return input
      const map = new Map<string, string>()
      for (const v of activeEnv.variables) {
        if (v.enabled === false) continue
        const k = normalizeVarName(v.key)
        if (k) map.set(k, v.value)
      }
      if (map.size === 0) return input
      return input.replace(/\{\{\s*([^}\s]+)\s*\}\}/g, (match, name: string) =>
        map.has(name) ? (map.get(name) ?? '') : match)
    },
    [activeEnv.variables]
  )

  const addHistoryEntry = useCallback(
    (entry: Omit<RequestHistoryEntry, 'id' | 'timestamp'>) => {
      const next: RequestHistoryEntry = {
        ...entry,
        id: makeId('req'),
        timestamp: Date.now()
      }
      setHistory((prev) => [next, ...prev].slice(0, MAX_HISTORY_ENTRIES))
    },
    []
  )

  const removeHistoryEntry = useCallback((id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const clearHistory = useCallback((apiId?: string) => {
    setHistory((prev) =>
      apiId ? prev.filter((item) => item.apiId !== apiId) : [])
  }, [])

  const value = useMemo<EnvironmentsContextValue>(
    () => ({
      environments: envState.environments,
      activeEnvId: envState.activeEnvId,
      activeEnv,
      setActiveEnvId,
      createEnvironment,
      renameEnvironment,
      deleteEnvironment,
      setVariables,
      upsertVariable,
      interpolate,
      extractionRules,
      addExtractionRule,
      updateExtractionRule,
      removeExtractionRule,
      reorderExtractionRules,
      history,
      addHistoryEntry,
      removeHistoryEntry,
      clearHistory
    }),
    [
      envState.environments,
      envState.activeEnvId,
      activeEnv,
      setActiveEnvId,
      createEnvironment,
      renameEnvironment,
      deleteEnvironment,
      setVariables,
      upsertVariable,
      interpolate,
      extractionRules,
      addExtractionRule,
      updateExtractionRule,
      removeExtractionRule,
      reorderExtractionRules,
      history,
      addHistoryEntry,
      removeHistoryEntry,
      clearHistory
    ]
  )

  return <EnvironmentsContext value={value}>{children}</EnvironmentsContext>
}

export function useEnvironments(): EnvironmentsContextValue {
  const ctx = use(EnvironmentsContext)
  if (!ctx) {
    throw new Error('useEnvironments must be used within an EnvironmentsProvider')
  }
  return ctx
}
