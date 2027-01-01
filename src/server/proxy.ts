import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'
import type { OpenAPIRequest, OpenAPIResponse } from '../adapters/types'

export interface ProxyMultipartPart {
  name: string
  value?: string
  filename?: string
  contentType?: string
  dataBase64?: string
}

export interface ProxyRequestPayload {
  url: string
  method: string
  headers?: Record<string, string>
  body?: string
  multipart?: ProxyMultipartPart[]
}

export interface ProxyResponsePayload {
  status: number
  statusText: string
  durationMs: number
  sizeBytes: number
  headers: Array<[string, string]>
  body: string
}

export interface ProxyOptions {
  enabled?: boolean
  allowedOrigins?: string[]
  allowedHosts?: string[]
  allowPrivateNetworks?: boolean
  maxResponseBytes?: number
  timeoutMs?: number
}

const HOP_BY_HOP_HEADERS = new Set([
  'host',
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'content-length',
  'accept-encoding'
])

const ALLOWED_METHODS = new Set([
  'GET',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'HEAD',
  'OPTIONS',
  'QUERY'
])

const MAX_BODY_BYTES = 10 * 1024 * 1024
const MAX_REDIRECTS = 5
const DEFAULT_PROXY_TIMEOUT_MS = 30_000
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308])

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => Number.parseInt(p, 10))
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true
  }
  const [a, b] = parts
  if (a === 0) return true // 0.0.0.0/8
  if (a === 10) return true // 10.0.0.0/8
  if (a === 127) return true // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true // 169.254.0.0/16 link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true // 172.16.0.0/12
  if (a === 192 && b === 168) return true // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true // 100.64.0.0/10 CGNAT
  return false
}

function isPrivateIp(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase()
  const version = isIP(ip)
  if (version === 4) return isPrivateIpv4(ip)
  if (version === 6) {
    if (ip === '::' || ip === '::1') return true
    if (ip.startsWith('::ffff:')) {
      const mapped = ip.slice(7)
      if (isIP(mapped) === 4) return isPrivateIpv4(mapped)
    }
    if (ip.startsWith('fc') || ip.startsWith('fd')) return true // fc00::/7 ULA
    if (ip.startsWith('fe8') || ip.startsWith('fe9') || ip.startsWith('fea') || ip.startsWith('feb')) {
      return true // fe80::/10 link-local
    }
    return false
  }
  return true
}

async function assertSafeTarget(target: URL, options?: ProxyOptions): Promise<void> {
  if (target.protocol !== 'http:' && target.protocol !== 'https:') {
    throw new Error('Only http and https URLs are allowed')
  }
  if (!isTargetAllowed(target, options)) {
    throw new Error(`Target host is not allowed by proxy policy: ${target.origin}`)
  }
  if (options?.allowPrivateNetworks) {
    return
  }

  const hostname = target.hostname.toLowerCase().replace(/^\[|\]$/g, '')
  if (!hostname || hostname === 'localhost' || hostname.endsWith('.localhost')) {
    throw new Error('Requests to localhost or private networks are blocked by proxy policy')
  }

  if (isIP(hostname) !== 0) {
    if (isPrivateIp(hostname)) {
      throw new Error('Requests to private or loopback IP addresses are blocked by proxy policy')
    }
    return
  }

  let addresses: Array<{ address: string }>
  try {
    addresses = await lookup(hostname, { all: true })
  } catch {
    throw new Error(`Unable to resolve host: ${hostname}`)
  }

  if (addresses.length === 0 || addresses.some((entry) => isPrivateIp(entry.address))) {
    throw new Error('Target host resolves to a private or loopback IP address')
  }
}

async function readResponseWithLimit(
  upstream: Response,
  maxBytes: number
): Promise<{ text: string, sizeBytes: number }> {
  const declaredLength = upstream.headers.get('content-length')
  if (declaredLength) {
    const parsed = Number.parseInt(declaredLength, 10)
    if (Number.isFinite(parsed) && parsed > maxBytes) {
      throw new Error(`Upstream response exceeds maximum size (${maxBytes} bytes)`)
    }
  }

  if (!upstream.body) {
    return { text: '', sizeBytes: 0 }
  }

  const reader = upstream.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (!value) continue
      total += value.byteLength
      if (total > maxBytes) {
        await reader.cancel()
        throw new Error(`Upstream response exceeds maximum size (${maxBytes} bytes)`)
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }

  const merged = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.byteLength
  }
  return {
    text: new TextDecoder().decode(merged),
    sizeBytes: total
  }
}

function sendJson(response: OpenAPIResponse, status: number, payload: unknown): void {
  response.setHeader('Content-Type', 'application/json; charset=utf-8')
  response.status(status)
  response.send(JSON.stringify(payload))
}

function isAsyncIterable(value: unknown): value is AsyncIterable<Uint8Array | string> {
  return (
    typeof value === 'object'
    && value !== null
    && Symbol.asyncIterator in value
    && typeof (value as AsyncIterable<unknown>)[Symbol.asyncIterator] === 'function'
  )
}

async function readRequestBody(request: OpenAPIRequest): Promise<string> {
  if (typeof request.body === 'string') {
    return request.body
  }
  if (request.body && typeof request.body === 'object') {
    return JSON.stringify(request.body)
  }

  const stream = request.raw
  if (!isAsyncIterable(stream)) {
    return ''
  }

  const chunks: Uint8Array[] = []
  let total = 0
  const encoder = new TextEncoder()

  for await (const chunk of stream) {
    const bytes = typeof chunk === 'string' ? encoder.encode(chunk) : chunk
    total += bytes.byteLength
    if (total > MAX_BODY_BYTES) {
      throw new Error('Proxy request payload exceeds maximum size')
    }
    chunks.push(bytes)
  }

  const merged = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.byteLength
  }
  return new TextDecoder().decode(merged)
}

function sanitizeHeaders(input: Record<string, string> | undefined): Record<string, string> {
  const out: Record<string, string> = {}
  if (!input || typeof input !== 'object') return out
  for (const [key, value] of Object.entries(input)) {
    if (typeof key !== 'string' || typeof value !== 'string') continue
    if (HOP_BY_HOP_HEADERS.has(key.toLowerCase())) continue
    out[key] = value
  }
  return out
}

function isTargetAllowed(target: URL, options?: ProxyOptions): boolean {
  if (!options) return true
  const hasOrigins = Array.isArray(options.allowedOrigins) && options.allowedOrigins.length > 0
  const hasHosts = Array.isArray(options.allowedHosts) && options.allowedHosts.length > 0

  if (hasOrigins) {
    const normalized = options.allowedOrigins!.map((o) => o.replace(/\/+$/, '').toLowerCase())
    if (normalized.includes(target.origin.toLowerCase())) return true
  }

  if (hasHosts) {
    const host = target.hostname.toLowerCase()
    const matched = options.allowedHosts!.some((entry) => {
      const normalized = entry.trim().toLowerCase()
      if (!normalized) return false
      if (normalized.startsWith('*.')) {
        const suffix = normalized.slice(1)
        return host.endsWith(suffix)
      }
      return host === normalized
    })
    if (matched) return true
  }

  return !hasOrigins && !hasHosts
}

function buildMultipartBody(parts: ProxyMultipartPart[]): FormData {
  const formData = new FormData()
  for (const part of parts) {
    if (!part || typeof part.name !== 'string' || part.name === '') continue
    if (typeof part.dataBase64 === 'string') {
      const bytes = Buffer.from(part.dataBase64, 'base64')
      const blob = new Blob([bytes], {
        type: part.contentType || 'application/octet-stream'
      })
      formData.append(part.name, blob, part.filename || 'file')
    } else if (typeof part.value === 'string') {
      formData.append(part.name, part.value)
    }
  }
  return formData
}

export async function executeProxyRequest(
  payload: ProxyRequestPayload,
  options?: ProxyOptions
): Promise<ProxyResponsePayload> {
  if (!payload || typeof payload.url !== 'string' || payload.url.trim() === '') {
    throw new Error('Missing target URL')
  }

  let target: URL
  try {
    target = new URL(payload.url)
  } catch {
    throw new Error('Invalid target URL')
  }

  await assertSafeTarget(target, options)

  let method = (payload.method || 'GET').toUpperCase()
  if (!ALLOWED_METHODS.has(method)) {
    throw new Error(`Unsupported HTTP method: ${method}`)
  }

  let headers = sanitizeHeaders(payload.headers)
  const canHaveBody = method !== 'GET' && method !== 'HEAD'
  let body: string | FormData | undefined

  if (canHaveBody) {
    if (Array.isArray(payload.multipart) && payload.multipart.length > 0) {
      // Remove any manual Content-Type so fetch sets multipart boundary automatically
      for (const key of Object.keys(headers)) {
        if (key.toLowerCase() === 'content-type') delete headers[key]
      }
      body = buildMultipartBody(payload.multipart)
    } else if (typeof payload.body === 'string') {
      body = payload.body
    }
  }

  const timeoutMs = options?.timeoutMs ?? DEFAULT_PROXY_TIMEOUT_MS
  const maxResponseBytes = options?.maxResponseBytes ?? MAX_BODY_BYTES
  const start = performance.now()

  let currentUrl = target
  let upstream: Response | null = null

  for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects += 1) {
    upstream = await fetch(currentUrl.toString(), {
      method,
      headers,
      body,
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs)
    })

    if (!REDIRECT_STATUSES.has(upstream.status)) {
      break
    }

    const location = upstream.headers.get('location')
    if (!location) break
    if (redirects === MAX_REDIRECTS) {
      throw new Error('Too many redirects')
    }

    let nextUrl: URL
    try {
      nextUrl = new URL(location, currentUrl)
    } catch {
      throw new Error('Invalid redirect location')
    }

    await assertSafeTarget(nextUrl, options)

    // Strip credentials when crossing origins
    if (nextUrl.origin !== currentUrl.origin) {
      const nextHeaders: Record<string, string> = {}
      for (const [k, v] of Object.entries(headers)) {
        const lower = k.toLowerCase()
        if (lower === 'authorization' || lower === 'cookie') continue
        nextHeaders[k] = v
      }
      headers = nextHeaders
    }

    if (upstream.status === 303 || ((upstream.status === 301 || upstream.status === 302) && method === 'POST')) {
      method = 'GET'
      body = undefined
      for (const key of Object.keys(headers)) {
        if (key.toLowerCase() === 'content-type') delete headers[key]
      }
    }

    currentUrl = nextUrl
  }

  if (!upstream) {
    throw new Error('No upstream response received')
  }

  const durationMs = Math.round(performance.now() - start)
  const { text, sizeBytes } = await readResponseWithLimit(upstream, maxResponseBytes)

  const responseHeaders: Array<[string, string]> = []
  upstream.headers.forEach((value, key) => {
    responseHeaders.push([key, value])
  })

  return {
    status: upstream.status,
    statusText: upstream.statusText,
    durationMs,
    sizeBytes,
    headers: responseHeaders,
    body: text
  }
}

export async function handleProxyRequest(
  request: OpenAPIRequest,
  response: OpenAPIResponse,
  options?: ProxyOptions
): Promise<void> {
  if (options?.enabled === false) {
    sendJson(response, 403, { error: 'Proxy is disabled' })
    return
  }

  const method = (request.method || 'POST').toUpperCase()
  if (method !== 'POST') {
    sendJson(response, 405, { error: 'Method not allowed' })
    return
  }

  let payload: ProxyRequestPayload
  try {
    const raw = await readRequestBody(request)
    if (!raw) {
      sendJson(response, 400, { error: 'Empty proxy request body' })
      return
    }
    payload = JSON.parse(raw) as ProxyRequestPayload
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid JSON payload'
    sendJson(response, 400, { error: message })
    return
  }

  try {
    const result = await executeProxyRequest(payload, options)
    sendJson(response, 200, result)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Upstream request failed'
    const status = message.includes('not allowed by proxy policy') ? 403 : 502
    sendJson(response, status, { error: message })
  }
}
