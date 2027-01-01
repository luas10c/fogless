import { useEffect, useRef, useState, type SetStateAction } from 'react'
import { buildExample } from '../../spec/examples'
import type { NormalizedApiSpec, NormalizedOperation } from '../../types'
import { buildRequest, resolveServerUrl } from './build-request'
import { clearRequestDraft, loadRequestDraft, saveRequestDraft } from './request-drafts'
import { validateParameters } from './validate'

export interface PlaygroundResponse {
  status: number
  statusText: string
  durationMs: number
  sizeBytes: number
  headers: Array<[string, string]>
  body: string
  isJson: boolean
}

export interface AuthState {
  bearerToken: string
  basicUsername: string
  basicPassword: string
  apiKeyName: string
  apiKeyIn: 'header' | 'query' | 'cookie'
  apiKeyValue: string
  oauthToken: string
}

export interface UsePlaygroundOptions {
  interpolate?: (input: string) => string
  onRecordHistory?: (entry: {
    apiId: string
    operationId: string
    operationSlug: string
    operationSummary: string
    method: NormalizedOperation['method']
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
  }) => void
}

export function usePlayground(
  api: NormalizedApiSpec,
  operation: NormalizedOperation,
  networkErrorMessage: string,
  proxyUrl?: string,
  options?: UsePlaygroundOptions
) {
  const servers = operation.servers.length > 0 ? operation.servers : api.servers
  const [serverIdx, setServerIdx] = useState(0)
  const [serverVars, setServerVars] = useState<Record<string, string>>({})
  const [pathValues, setPathValues] = useState<Record<string, string>>({})
  const [queryValues, setQueryValues] = useState<Record<string, string>>({})
  const [headerValues, setHeaderValues] = useState<Record<string, string>>({})
  const [cookieValues, setCookieValues] = useState<Record<string, string>>({})
  const [contentType, setContentType] = useState(
    operation.requestBody?.content[0]?.contentType ?? 'application/json'
  )
  const [bodyText, setBodyText] = useState('')
  const [formFields, setFormFields] = useState<Array<{ key: string, value: string }>>([
    { key: '', value: '' }
  ])
  const [fileFields, setFileFields] = useState<
    Array<{ key: string, file: File | null, files?: File[], multiple?: boolean }>
  >([])
  const [auth, setAuth] = useState<AuthState>({
    bearerToken: '',
    basicUsername: '',
    basicPassword: '',
    apiKeyName: '',
    apiKeyIn: 'header',
    apiKeyValue: '',
    oauthToken: ''
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [validationErrors, setValidationErrors] = useState<string[]>([])
  const [submitted, setSubmitted] = useState(false)
  const [response, setResponse] = useState<PlaygroundResponse | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const buildDefaults = () => {
    const initialPath: Record<string, string> = {}
    const initialQuery: Record<string, string> = {}
    const initialHeader: Record<string, string> = {}
    const initialCookie: Record<string, string> = {}

    for (const p of operation.parameters) {
      const ex = p.example ?? buildExample(p.schema)
      const val = p.required && ex !== null && ex !== undefined ? String(ex) : ''
      if (p.in === 'path') initialPath[p.name] = val
      else if (p.in === 'query' || p.in === 'querystring') initialQuery[p.name] = val
      else if (p.in === 'header') initialHeader[p.name] = val
      else if (p.in === 'cookie') initialCookie[p.name] = val
    }

    const firstMedia = operation.requestBody?.content[0]
    const defaultContentType = firstMedia?.contentType ?? 'application/json'
    let defaultBodyText = ''
    let defaultFormFields: Array<{ key: string, value: string }> = [{ key: '', value: '' }]
    if (firstMedia) {
      const ex = firstMedia.example ?? buildExample(firstMedia.schema)
      defaultBodyText = ex !== undefined && ex !== null ? JSON.stringify(ex, null, 2) : ''
      if (ex && typeof ex === 'object' && !Array.isArray(ex)) {
        const entries = Object.entries(ex as Record<string, unknown>).map(([key, value]) => ({
          key,
          value:
            value === null || value === undefined
              ? ''
              : typeof value === 'object'
                ? JSON.stringify(value)
                : String(value)
        }))
        defaultFormFields = entries.length > 0 ? entries : [{ key: '', value: '' }]
      }
    }

    const initialServer = servers[0]
    const initialVars: Record<string, string> = {}
    for (const v of initialServer?.variables ?? []) {
      initialVars[v.name] = v.default
    }

    return {
      initialPath,
      initialQuery,
      initialHeader,
      initialCookie,
      defaultContentType,
      defaultBodyText,
      defaultFormFields,
      initialVars
    }
  }

  useEffect(() => {
    const defaults = buildDefaults()
    const draft = loadRequestDraft(api.id, operation.id)

    setPathValues({ ...defaults.initialPath, ...(draft?.pathValues ?? {}) })
    setQueryValues({ ...defaults.initialQuery, ...(draft?.queryValues ?? {}) })
    setHeaderValues({ ...defaults.initialHeader, ...(draft?.headerValues ?? {}) })
    setCookieValues({ ...defaults.initialCookie, ...(draft?.cookieValues ?? {}) })

    const hasDraftContentType = Boolean(
      draft?.contentType
      && operation.requestBody?.content.some((m) => m.contentType === draft.contentType)
    )
    setContentType(hasDraftContentType ? draft!.contentType! : defaults.defaultContentType)
    setBodyText(draft?.bodyText !== undefined ? draft.bodyText : defaults.defaultBodyText)
    setFormFields(
      Array.isArray(draft?.formFields) && draft.formFields.length > 0
        ? draft.formFields
        : defaults.defaultFormFields
    )

    const nextServerIdx = typeof draft?.serverIdx === 'number'
      && draft.serverIdx >= 0
      && draft.serverIdx < servers.length
      ? draft.serverIdx
      : 0
    const nextServer = servers[nextServerIdx]
    const nextServerVars: Record<string, string> = {}
    for (const v of nextServer?.variables ?? []) {
      nextServerVars[v.name] = v.default
    }
    setServerVars({ ...nextServerVars, ...(draft?.serverVars ?? {}) })
    setServerIdx(nextServerIdx)
    setResponse(null)
    setError(null)
    setValidationErrors([])
    setSubmitted(false)
  }, [api.id, operation.id])

  const resolveNext = <T>(action: SetStateAction<T>, prev: T): T =>
    typeof action === 'function' ? (action as (p: T) => T)(prev) : action

  const updateServerIdx = (action: SetStateAction<number>) => {
    setServerIdx((prev) => {
      const next = resolveNext(action, prev)
      saveRequestDraft(api.id, operation.id, { serverIdx: next })
      return next
    })
  }

  const updateServerVars = (action: SetStateAction<Record<string, string>>) => {
    setServerVars((prev) => {
      const next = resolveNext(action, prev)
      saveRequestDraft(api.id, operation.id, { serverVars: next })
      return next
    })
  }

  const updatePathValues = (action: SetStateAction<Record<string, string>>) => {
    setPathValues((prev) => {
      const next = resolveNext(action, prev)
      saveRequestDraft(api.id, operation.id, { pathValues: next })
      return next
    })
  }

  const updateQueryValues = (action: SetStateAction<Record<string, string>>) => {
    setQueryValues((prev) => {
      const next = resolveNext(action, prev)
      saveRequestDraft(api.id, operation.id, { queryValues: next })
      return next
    })
  }

  const updateHeaderValues = (action: SetStateAction<Record<string, string>>) => {
    setHeaderValues((prev) => {
      const next = resolveNext(action, prev)
      saveRequestDraft(api.id, operation.id, { headerValues: next })
      return next
    })
  }

  const updateCookieValues = (action: SetStateAction<Record<string, string>>) => {
    setCookieValues((prev) => {
      const next = resolveNext(action, prev)
      saveRequestDraft(api.id, operation.id, { cookieValues: next })
      return next
    })
  }

  const updateContentType = (action: SetStateAction<string>) => {
    setContentType((prev) => {
      const next = resolveNext(action, prev)
      saveRequestDraft(api.id, operation.id, { contentType: next })
      return next
    })
  }

  const updateBodyText = (action: SetStateAction<string>) => {
    setBodyText((prev) => {
      const next = resolveNext(action, prev)
      saveRequestDraft(api.id, operation.id, { bodyText: next })
      return next
    })
  }

  const updateFormFields = (
    action: SetStateAction<Array<{ key: string, value: string }>>
  ) => {
    setFormFields((prev) => {
      const next = resolveNext(action, prev)
      saveRequestDraft(api.id, operation.id, { formFields: next })
      return next
    })
  }

  const resetToDefaults = () => {
    clearRequestDraft(api.id, operation.id)
    const defaults = buildDefaults()
    setPathValues(defaults.initialPath)
    setQueryValues(defaults.initialQuery)
    setHeaderValues(defaults.initialHeader)
    setCookieValues(defaults.initialCookie)
    setContentType(defaults.defaultContentType)
    setBodyText(defaults.defaultBodyText)
    setFormFields(defaults.defaultFormFields)
    setServerVars(defaults.initialVars)
    setServerIdx(0)
    setFileFields([])
    setResponse(null)
    setError(null)
    setValidationErrors([])
    setSubmitted(false)
  }

  const activeServer = servers[serverIdx]
  const resolvedServerUrl = resolveServerUrl(activeServer, serverVars)

  const interp = options?.interpolate ?? ((s: string) => s)
  const mapRecord = (rec: Record<string, string>) => {
    const out: Record<string, string> = {}
    for (const [k, v] of Object.entries(rec)) out[k] = interp(v)
    return out
  }

  const apiKeyScheme = api.securitySchemes.find((s) => s.type === 'apiKey')
  const built = buildRequest({
    method: operation.method,
    path: operation.path,
    serverUrl: interp(resolvedServerUrl),
    serverVariables: mapRecord(serverVars),
    parameters: operation.parameters,
    pathValues: mapRecord(pathValues),
    queryValues: mapRecord(queryValues),
    headerValues: mapRecord(headerValues),
    cookieValues: mapRecord(cookieValues),
    contentType,
    bodyText: interp(bodyText),
    formFields: formFields.map((f) => ({ key: interp(f.key), value: interp(f.value) })),
    fileFields,
    auth: {
      bearerToken: interp(auth.bearerToken),
      basicUsername: interp(auth.basicUsername),
      basicPassword: interp(auth.basicPassword),
      apiKeyName: auth.apiKeyName || apiKeyScheme?.paramName || 'X-API-Key',
      apiKeyIn: auth.apiKeyIn || apiKeyScheme?.in || 'header',
      apiKeyValue: interp(auth.apiKeyValue),
      oauthToken: interp(auth.oauthToken)
    }
  })

  const allFieldErrors = validateParameters(operation.parameters, {
    path: pathValues,
    query: queryValues,
    querystring: {},
    header: headerValues,
    cookie: cookieValues
  })

  const fieldErrors = (() => {
    if (submitted) return allFieldErrors
    const visible: Record<string, string> = {}
    for (const [key, message] of Object.entries(allFieldErrors)) {
      if (message !== 'Required field') {
        visible[key] = message
      }
    }
    return visible
  })()

  const cancel = () => {
    abortRef.current?.abort()
    abortRef.current = null
    setLoading(false)
  }

  const send = async () => {
    setSubmitted(true)
    const invalidKeys = Object.keys(allFieldErrors)
    if (built.missingRequired.length > 0 || invalidKeys.length > 0) {
      setValidationErrors(
        built.missingRequired.length > 0
          ? built.missingRequired
          : invalidKeys.map((key) => `${key.split(':')[1]} (${allFieldErrors[key]})`)
      )
      return
    }
    setValidationErrors([])
    setError(null)
    setResponse(null)

    const controller = new AbortController()
    abortRef.current = controller
    setLoading(true)
    const start = performance.now()

    try {
      const targetProxyUrl = proxyUrl?.trim() || ''
      let status: number
      let statusText: string
      let durationMs: number
      let sizeBytes: number
      let headers: Array<[string, string]>
      let text: string

      if (targetProxyUrl) {
        let multipart: Array<{
          name: string
          value?: string
          filename?: string
          contentType?: string
          dataBase64?: string
        }> | undefined

        if (built.body instanceof FormData) {
          multipart = []
          for (const [name, entry] of built.body.entries()) {
            if (typeof entry === 'string') {
              multipart.push({ name, value: entry })
            } else {
              const bytes = new Uint8Array(await entry.arrayBuffer())
              let binary = ''
              for (const byte of bytes) binary += String.fromCharCode(byte)
              multipart.push({
                name,
                filename: entry.name,
                contentType: entry.type || 'application/octet-stream',
                dataBase64: btoa(binary)
              })
            }
          }
        }

        const resolvedTargetUrl = built.url.startsWith('/') && typeof window !== 'undefined'
          ? `${window.location.origin}${built.url}`
          : built.url

        const proxyRes = await fetch(targetProxyUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: resolvedTargetUrl,
            method: built.method,
            headers: built.headers,
            body: multipart ? undefined : built.rawBody,
            multipart
          }),
          signal: controller.signal
        })
        const proxyText = await proxyRes.text()
        let payload: {
          error?: string
          status?: number
          statusText?: string
          durationMs?: number
          sizeBytes?: number
          headers?: Array<[string, string]>
          body?: string
        } = {}
        try {
          payload = proxyText ? JSON.parse(proxyText) : {}
        } catch {
          throw new Error(
            proxyRes.ok
              ? 'Proxy did not return valid JSON.'
              : `Proxy request failed (${proxyRes.status}): ${proxyText.slice(0, 160) || proxyRes.statusText}`
          )
        }
        if (!proxyRes.ok || payload.error) {
          throw new Error(payload.error || `Proxy request failed (${proxyRes.status})`)
        }
        status = payload.status ?? 0
        statusText = payload.statusText ?? ''
        durationMs = payload.durationMs ?? Math.round(performance.now() - start)
        text = payload.body ?? ''
        sizeBytes = payload.sizeBytes ?? new TextEncoder().encode(text).byteLength
        headers = Array.isArray(payload.headers) ? payload.headers : []
      } else {
        const res = await fetch(built.url, {
          method: built.method,
          headers: built.headers,
          body: built.body,
          signal: controller.signal
        })
        headers = []
        res.headers.forEach((value, key) => headers.push([key, value]))
        status = res.status
        statusText = res.statusText

        const respContentType = (res.headers.get('content-type') ?? '').toLowerCase()
        const isStreaming = respContentType.includes('text/event-stream')
          || respContentType.includes('application/jsonl')
          || respContentType.includes('application/x-ndjson')
          || respContentType.includes('application/json-seq')

        if (isStreaming && res.body) {
          const reader = res.body.getReader()
          const decoder = new TextDecoder()
          let accumulated = ''
          while (true) {
            const { value, done } = await reader.read()
            if (done) break
            accumulated += decoder.decode(value, { stream: true })
            setResponse({
              status,
              statusText,
              durationMs: Math.round(performance.now() - start),
              sizeBytes: new TextEncoder().encode(accumulated).byteLength,
              headers,
              body: accumulated,
              isJson: false
            })
          }
          accumulated += decoder.decode()
          text = accumulated
          durationMs = Math.round(performance.now() - start)
          sizeBytes = new TextEncoder().encode(text).byteLength
        } else {
          durationMs = Math.round(performance.now() - start)
          text = await res.text()
          sizeBytes = new TextEncoder().encode(text).byteLength
        }
      }

      let formatted = text
      let isJson = false
      try {
        formatted = JSON.stringify(JSON.parse(text), null, 2)
        isJson = true
      } catch {
        isJson = false
      }

      setResponse({
        status,
        statusText,
        durationMs,
        sizeBytes,
        headers,
        body: formatted,
        isJson
      })
      options?.onRecordHistory?.({
        apiId: api.id,
        operationId: operation.id,
        operationSlug: operation.slug,
        operationSummary: operation.summary,
        method: operation.method,
        path: operation.path,
        url: built.url,
        status,
        statusText,
        durationMs,
        sizeBytes,
        requestHeaders: built.headers,
        requestBody: built.rawBody ?? '',
        responseHeaders: headers,
        responsePreview: formatted.slice(0, 4000)
      })
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(
        err instanceof Error && err.message
          ? `${networkErrorMessage} (${err.message})`
          : networkErrorMessage
      )
    } finally {
      abortRef.current = null
      setLoading(false)
    }
  }

  return {
    servers,
    serverIdx,
    setServerIdx: updateServerIdx,
    activeServer,
    serverVars,
    setServerVars: updateServerVars,
    pathValues,
    setPathValues: updatePathValues,
    queryValues,
    setQueryValues: updateQueryValues,
    headerValues,
    setHeaderValues: updateHeaderValues,
    cookieValues,
    setCookieValues: updateCookieValues,
    contentType,
    setContentType: updateContentType,
    bodyText,
    setBodyText: updateBodyText,
    formFields,
    setFormFields: updateFormFields,
    fileFields,
    setFileFields,
    auth,
    setAuth,
    loading,
    error,
    validationErrors,
    fieldErrors,
    response,
    built,
    send,
    cancel,
    resetToDefaults
  }
}
