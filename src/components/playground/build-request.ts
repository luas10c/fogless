import type {
  HttpMethodLower,
  NormalizedParameter,
  NormalizedServer
} from '../../types'

export interface RequestInput {
  method: HttpMethodLower
  path: string
  serverUrl: string
  serverVariables?: Record<string, string>
  parameters: NormalizedParameter[]
  pathValues?: Record<string, string>
  queryValues?: Record<string, string>
  headerValues?: Record<string, string>
  cookieValues?: Record<string, string>
  contentType?: string
  bodyText?: string
  formFields?: Array<{ key: string, value: string }>
  fileFields?: Array<{ key: string, file: File | null, files?: File[] }>
  auth?: {
    bearerToken?: string
    basicUsername?: string
    basicPassword?: string
    apiKeyName?: string
    apiKeyIn?: 'header' | 'query' | 'cookie'
    apiKeyValue?: string
    oauthToken?: string
  }
}

export interface BuiltRequest {
  url: string
  method: string
  headers: Record<string, string>
  body: string | FormData | undefined
  rawBody: string | undefined
  contentType: string | undefined
  missingRequired: string[]
}

export function resolveServerUrl(
  server: NormalizedServer | undefined,
  variables?: Record<string, string>
): string {
  if (!server) return ''
  const defaults = new Map(server.variables.map((v) => [v.name, v.default]))
  const resolved = server.url.replace(/\{([^}\s]+)\}/g, (match, name: string) => {
    const val = variables?.[name] ?? defaults.get(name)
    if (val !== undefined) return val
    if (name === 'protocol') return 'https'
    return match
  })
  return resolved.replace(/\/+$/, '')
}

function encodeBase64(value: string): string {
  if (typeof btoa === 'function') {
    const bytes = new TextEncoder().encode(value)
    let binary = ''
    for (const byte of bytes) binary += String.fromCharCode(byte)
    return btoa(binary)
  }
  return Buffer.from(value, 'utf8').toString('base64')
}

function encodeParamValue(value: string, allowReserved?: boolean): string {
  return allowReserved ? encodeURI(value) : encodeURIComponent(value)
}

function parseStructuredValue(raw: string): unknown {
  const trimmed = raw.trim()
  if (
    (trimmed.startsWith('[') && trimmed.endsWith(']'))
    || (trimmed.startsWith('{') && trimmed.endsWith('}'))
  ) {
    try {
      return JSON.parse(trimmed)
    } catch {
      return raw
    }
  }
  return raw
}

function serializePathParam(param: NormalizedParameter, raw: string): string {
  const style = param.style ?? 'simple'
  const explode = param.explode ?? false
  const parsed = parseStructuredValue(raw)

  if (Array.isArray(parsed)) {
    const items = parsed.map((v) => encodeParamValue(String(v), param.allowReserved))
    if (style === 'label') return `.${items.join(explode ? '.' : ',')}`
    if (style === 'matrix') {
      return explode
        ? items.map((v) => `;${param.name}=${v}`).join('')
        : `;${param.name}=${items.join(',')}`
    }
    return items.join(',')
  }

  if (parsed && typeof parsed === 'object') {
    const entries = Object.entries(parsed as Record<string, unknown>).map(([k, v]) => [
      k,
      encodeParamValue(String(v), param.allowReserved)
    ] as const)
    if (style === 'label') {
      return `.${entries.map(([k, v]) => (explode ? `${k}=${v}` : `${k},${v}`)).join(explode ? '.' : ',')}`
    }
    if (style === 'matrix') {
      return explode
        ? entries.map(([k, v]) => `;${k}=${v}`).join('')
        : `;${param.name}=${entries.map(([k, v]) => `${k},${v}`).join(',')}`
    }
    return entries.map(([k, v]) => (explode ? `${k}=${v}` : `${k},${v}`)).join(',')
  }

  const encoded = encodeParamValue(raw, param.allowReserved)
  if (style === 'label') return `.${encoded}`
  if (style === 'matrix') return `;${param.name}=${encoded}`
  return encoded
}

function appendQueryParam(
  param: NormalizedParameter,
  raw: string,
  query: URLSearchParams,
  rawQueryStrings: string[]
): void {
  if (param.in === 'querystring') {
    rawQueryStrings.push(raw.replace(/^\?/, ''))
    return
  }

  const style = param.style ?? 'form'
  const explode = param.explode ?? (style === 'form')
  const parsed = parseStructuredValue(raw)

  if (Array.isArray(parsed)) {
    const items = parsed.map((v) => String(v))
    if (style === 'pipeDelimited' && !explode) {
      rawQueryStrings.push(
        `${encodeURIComponent(param.name)}=${items.map((v) => encodeParamValue(v, param.allowReserved)).join('|')}`
      )
      return
    }
    if (style === 'spaceDelimited' && !explode) {
      rawQueryStrings.push(
        `${encodeURIComponent(param.name)}=${items.map((v) => encodeParamValue(v, param.allowReserved)).join('%20')}`
      )
      return
    }
    if (explode) {
      for (const v of items) query.append(param.name, v)
    } else {
      rawQueryStrings.push(
        `${encodeURIComponent(param.name)}=${items.map((v) => encodeParamValue(v, param.allowReserved)).join(',')}`
      )
    }
    return
  }

  if (parsed && typeof parsed === 'object') {
    const entries = Object.entries(parsed as Record<string, unknown>)
    if (style === 'deepObject') {
      for (const [k, v] of entries) {
        query.append(`${param.name}[${k}]`, String(v))
      }
      return
    }
    if (explode) {
      for (const [k, v] of entries) query.append(k, String(v))
      return
    }
    rawQueryStrings.push(
      `${encodeURIComponent(param.name)}=${entries
        .map(([k, v]) => `${encodeURIComponent(k)},${encodeParamValue(String(v), param.allowReserved)}`)
        .join(',')}`
    )
    return
  }

  if (param.allowReserved) {
    rawQueryStrings.push(`${encodeURIComponent(param.name)}=${encodeParamValue(raw, true)}`)
  } else {
    query.append(param.name, raw)
  }
}

export function buildRequest(input: RequestInput): BuiltRequest {
  const missingRequired: string[] = []
  let urlPath = input.path

  for (const param of input.parameters) {
    if (param.in !== 'path') continue
    const raw = input.pathValues?.[param.name] ?? ''
    if (param.required && raw === '') {
      missingRequired.push(param.name)
    }
    const value = raw !== '' ? serializePathParam(param, raw) : `{${param.name}}`
    urlPath = urlPath.replace(`{${param.name}}`, value)
  }

  const query = new URLSearchParams()
  const rawQueryStrings: string[] = []
  for (const param of input.parameters) {
    if (param.in !== 'query' && param.in !== 'querystring') continue
    const raw = input.queryValues?.[param.name] ?? ''
    if (param.required && raw === '') {
      missingRequired.push(param.name)
    }
    if (raw !== '') {
      appendQueryParam(param, raw, query, rawQueryStrings)
    }
  }

  const headers: Record<string, string> = {}
  for (const param of input.parameters) {
    if (param.in !== 'header') continue
    const raw = input.headerValues?.[param.name] ?? ''
    if (param.required && raw === '') {
      missingRequired.push(param.name)
    }
    if (raw !== '') {
      headers[param.name] = raw
    }
  }

  const cookies: string[] = []
  for (const param of input.parameters) {
    if (param.in !== 'cookie') continue
    const raw = input.cookieValues?.[param.name] ?? ''
    if (param.required && raw === '') {
      missingRequired.push(param.name)
    }
    if (raw !== '') {
      cookies.push(`${encodeURIComponent(param.name)}=${encodeURIComponent(raw)}`)
    }
  }

  const auth = input.auth
  if (auth) {
    if (auth.bearerToken) {
      headers.Authorization = `Bearer ${auth.bearerToken}`
    } else if (auth.oauthToken) {
      headers.Authorization = `Bearer ${auth.oauthToken}`
    } else if (auth.basicUsername || auth.basicPassword) {
      const creds = `${auth.basicUsername ?? ''}:${auth.basicPassword ?? ''}`
      headers.Authorization = `Basic ${encodeBase64(creds)}`
    }
    if (auth.apiKeyName && auth.apiKeyValue) {
      if (auth.apiKeyIn === 'query') {
        query.append(auth.apiKeyName, auth.apiKeyValue)
      } else if (auth.apiKeyIn === 'cookie') {
        cookies.push(
          `${encodeURIComponent(auth.apiKeyName)}=${encodeURIComponent(auth.apiKeyValue)}`
        )
      } else {
        headers[auth.apiKeyName] = auth.apiKeyValue
      }
    }
  }

  if (cookies.length > 0) {
    headers.Cookie = cookies.join('; ')
  }

  const base = input.serverUrl.replace(/\/+$/, '')
  const normalizedPath = urlPath.startsWith('/') ? urlPath : `/${urlPath}`
  const queryParts = [query.toString(), ...rawQueryStrings].filter(Boolean)
  const queryString = queryParts.join('&')
  const url = `${base}${normalizedPath}${queryString ? `?${queryString}` : ''}`

  const method = input.method.toUpperCase()
  const supportsBody
    = method === 'POST'
      || method === 'PUT'
      || method === 'PATCH'
      || method === 'DELETE'
      || method === 'QUERY'
  let body: string | FormData | undefined
  let rawBody: string | undefined
  let contentType = input.contentType

  if (supportsBody) {
    if (contentType?.includes('multipart/form-data') || contentType?.includes('application/form-data')) {
      const formData = new FormData()
      const previewParts: string[] = []
      for (const field of input.formFields ?? []) {
        if (field.key) {
          formData.append(field.key, field.value)
          previewParts.push(`${field.key}=${field.value}`)
        }
      }
      for (const field of input.fileFields ?? []) {
        if (!field.key) continue
        if (field.files && field.files.length > 0) {
          for (const file of field.files) {
            formData.append(field.key, file)
            previewParts.push(`${field.key}=@${file.name}`)
          }
        } else if (field.file) {
          formData.append(field.key, field.file)
          previewParts.push(`${field.key}=@${field.file.name}`)
        }
      }
      body = formData
      rawBody = previewParts.length > 0 ? previewParts.join('&') : undefined
      contentType = undefined
    } else if (contentType?.includes('application/x-www-form-urlencoded')) {
      const params = new URLSearchParams()
      for (const field of input.formFields ?? []) {
        if (field.key) params.append(field.key, field.value)
      }
      rawBody = params.toString()
      body = rawBody
      headers['Content-Type'] = 'application/x-www-form-urlencoded'
    } else if (input.bodyText && input.bodyText.trim() !== '') {
      rawBody = input.bodyText
      body = rawBody
      const resolvedType = contentType || 'application/json'
      headers['Content-Type'] = resolvedType
      contentType = resolvedType
    }
  }

  return {
    url,
    method,
    headers,
    body,
    rawBody,
    contentType,
    missingRequired
  }
}
