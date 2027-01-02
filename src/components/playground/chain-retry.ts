import type { ResponseExtractionRule, EnvironmentVariable } from '#/contexts/environments'
import { normalizeVarName } from '#/contexts/environments'
import type { NormalizedApiSpec } from '../../types'
import { buildRequest, resolveServerUrl } from './build-request'
import { loadRequestDraft } from './request-drafts'
import { applyRuleToResponse } from './ResponseExtractBar'
import { computeDefaults } from './usePlayground'

export type Interpolator = (input: string) => string

export function makeInterpolator(vars: Map<string, string>): Interpolator {
  return (input) => {
    if (!input || !input.includes('{{')) return input
    return input.replace(/\{\{\s*([^}\s]+)\s*\}\}/g, (match, name: string) =>
      vars.has(name) ? (vars.get(name) ?? '') : match)
  }
}

export interface RefreshOptions {
  api: NormalizedApiSpec
  currentOperationId: string
  /** Serialized request inputs of the failing request, used to find which {{vars}} it depends on */
  referenced: string
  rules: ResponseExtractionRule[]
  variables: EnvironmentVariable[]
  upsertVariable: (key: string, value: string, secret?: boolean) => void
  /** Status of the response that triggered the retry */
  status: number
  /** 1-based number of the retry attempt being prepared */
  attempt: number
  signal?: AbortSignal
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve()
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms)
    signal?.addEventListener('abort', () => {
      clearTimeout(timer)
      resolve()
    }, { once: true })
  })
}

/**
 * When a request gets a status listed in a rule's `retryOnStatus` (default 401), re-run the operations (e.g. /login) that produce
 * the variables the request depends on (via extraction rules / chains), store
 * the fresh values and return an interpolator that already sees them.
 * Returns null when nothing could be refreshed.
 */
export async function retryChainOnStatus(opts: RefreshOptions): Promise<Interpolator | null> {
  const vars = new Map<string, string>()
  for (const v of opts.variables) {
    if (v.enabled === false) continue
    const k = normalizeVarName(v.key)
    if (k) vars.set(k, v.value)
  }

  const used = new Set<string>()
  for (const m of opts.referenced.matchAll(/\{\{\s*([^}\s]+)\s*\}\}/g)) used.add(m[1]!)

  const matching = opts.rules.filter((rule) =>
    rule.operationId !== opts.currentOperationId
    && rule.retryEnabled !== false
    && (rule.retryOnStatus ?? [401]).includes(opts.status)
    && used.has(normalizeVarName(rule.variableName)))
  if (matching.length === 0) return null

  const maxAttempts = Math.max(...matching.map((r) => r.retryMaxAttempts ?? 1))
  if (opts.attempt > maxAttempts) return null

  const delay = Math.max(...matching.map((r) => {
    const base = r.retryDelayMs ?? 0
    return r.retryBackoff === 'exponential' ? base * 2 ** (opts.attempt - 1) : base
  }))
  await sleep(delay, opts.signal)
  if (opts.signal?.aborted) return null

  const sourceIds: string[] = []
  for (const rule of matching) {
    if ((rule.retryAction ?? 'refresh') !== 'refresh') continue
    if (!sourceIds.includes(rule.operationId)) sourceIds.push(rule.operationId)
  }
  if (sourceIds.length === 0) return makeInterpolator(vars)

  let refreshed = false
  for (const opId of sourceIds) {
    const op = opts.api.operations.find((o) => o.id === opId)
    if (!op) continue
    const servers = op.servers.length > 0 ? op.servers : opts.api.servers
    const defaults = computeDefaults(op, servers)
    const draft = loadRequestDraft(opts.api.id, op.id)
    const interp = makeInterpolator(vars)
    const rec = (r: Record<string, string>) => {
      const out: Record<string, string> = {}
      for (const [k, v] of Object.entries(r)) out[k] = interp(v)
      return out
    }
    const serverIdx = typeof draft?.serverIdx === 'number' && draft.serverIdx < servers.length
      ? draft.serverIdx
      : 0
    const serverVars = { ...defaults.initialVars, ...(draft?.serverVars ?? {}) }
    const contentType = draft?.contentType
      && op.requestBody?.content.some((m) => m.contentType === draft.contentType)
      ? draft.contentType
      : defaults.defaultContentType
    const built = buildRequest({
      method: op.method,
      path: op.path,
      serverUrl: interp(resolveServerUrl(servers[serverIdx], serverVars)),
      serverVariables: rec(serverVars),
      parameters: op.parameters,
      pathValues: rec({ ...defaults.initialPath, ...(draft?.pathValues ?? {}) }),
      queryValues: rec({ ...defaults.initialQuery, ...(draft?.queryValues ?? {}) }),
      headerValues: rec({ ...defaults.initialHeader, ...(draft?.headerValues ?? {}) }),
      cookieValues: rec({ ...defaults.initialCookie, ...(draft?.cookieValues ?? {}) }),
      contentType,
      bodyText: interp(draft?.bodyText ?? defaults.defaultBodyText),
      formFields: (draft?.formFields ?? defaults.defaultFormFields)
        .map((f) => ({ key: interp(f.key), value: interp(f.value) })),
      fileFields: []
    })
    if (built.missingRequired.length > 0) continue

    try {
      const res = await fetch(built.url, {
        method: built.method,
        headers: built.headers,
        body: built.body,
        signal: opts.signal
      })
      const text = await res.text()
      if (!res.ok) continue
      const headers: Array<[string, string]> = []
      res.headers.forEach((value, key) => headers.push([key, value]))
      let body = text
      let isJson = false
      try {
        body = JSON.stringify(JSON.parse(text), null, 2)
        isJson = true
      } catch { /* keep raw text */ }
      const response = {
        status: res.status,
        statusText: res.statusText,
        durationMs: 0,
        sizeBytes: text.length,
        headers,
        body,
        isJson
      }
      for (const rule of opts.rules) {
        if (rule.operationId !== op.id || !rule.variableName.trim()) continue
        if (rule.source !== 'raw' && !rule.path.trim()) continue
        const value = applyRuleToResponse(rule, response)
        if (value === null) continue
        const name = normalizeVarName(rule.variableName)
        vars.set(name, value)
        opts.upsertVariable(name, value, true)
        refreshed = true
      }
    } catch {
      if (opts.signal?.aborted) return null
    }
  }
  return refreshed ? makeInterpolator(vars) : null
}
