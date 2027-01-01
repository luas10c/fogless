const REQUEST_DRAFTS_STORAGE_KEY = 'openapi-request-drafts'

export interface RequestDraft {
  serverIdx?: number
  serverVars?: Record<string, string>
  pathValues?: Record<string, string>
  queryValues?: Record<string, string>
  headerValues?: Record<string, string>
  cookieValues?: Record<string, string>
  includedParams?: string[]
  contentType?: string
  bodyText?: string
  formFields?: Array<{ key: string, value: string }>
  bodyValues?: Record<string, string>
  includedOptionalBody?: string[]
  bodyEditorMode?: 'form' | 'json'
}

export function makeRequestDraftKey(apiId: string, operationId: string): string {
  return `${apiId}::${operationId}`
}

function loadAllDrafts(): Record<string, RequestDraft> {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(REQUEST_DRAFTS_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, RequestDraft>)
      : {}
  } catch {
    return {}
  }
}

function writeAllDrafts(all: Record<string, RequestDraft>): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(REQUEST_DRAFTS_STORAGE_KEY, JSON.stringify(all))
  } catch {
    return
  }
}

export function loadRequestDraft(apiId: string, operationId: string): RequestDraft | null {
  const all = loadAllDrafts()
  const key = makeRequestDraftKey(apiId, operationId)
  const draft = all[key]
  return draft && typeof draft === 'object' ? draft : null
}

export function saveRequestDraft(
  apiId: string,
  operationId: string,
  patch: Partial<RequestDraft>
): void {
  const all = loadAllDrafts()
  const key = makeRequestDraftKey(apiId, operationId)
  all[key] = {
    ...(all[key] ?? {}),
    ...patch
  }
  writeAllDrafts(all)
}

export function clearRequestDraft(apiId: string, operationId: string): void {
  const all = loadAllDrafts()
  const key = makeRequestDraftKey(apiId, operationId)
  if (!(key in all)) return
  delete all[key]
  writeAllDrafts(all)
}
