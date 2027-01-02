import type {
  OpenAPIAdapter,
  OpenAPIHandler,
  OpenAPIRequest,
  OpenAPIResponse
} from '../adapters/types'
import { DEFAULT_LANGUAGES, detectLocaleFromHeader } from '../i18n'
import { buildExample } from '../spec/examples'
import { highlightCode } from '../spec/highlight'
import { type ApiSourceInput, loadApiSpecs } from '../spec/load'
import { buildSearchIndex } from '../spec/search-index'
import { buildSnippets } from '../spec/snippets'
import type {
  HighlightedCode,
  LanguageOption,
  LocaleCode,
  NormalizedApiSpec,
  SerializedAppConfig,
  ThemePreference
} from '../types'
import { readAsset } from './assets'
import { render } from './render'

export interface HttpRequestLike {
  method?: string
  path?: string
  headers: Record<string, string | string[] | undefined>
  socket?: unknown
  body?: unknown
  raw?: unknown
}

export interface HttpResponseLike {
  setHeader(name: string, value: string | number | readonly string[]): unknown
  status(code: number): HttpResponseLike
  send(body?: unknown): unknown
  html(body: string): unknown
}

export interface MiddlewareContext {
  request: HttpRequestLike
  response: HttpResponseLike
  next: (error?: Error) => Promise<void> | void
}

export type Middleware = (context: MiddlewareContext) => Promise<void> | void

export interface PluginOptions extends Options {
  adapter: OpenAPIAdapter
}

function normalizePath(path: string | undefined, fallback: string): string {
  if (!path) return fallback
  const trimmed = path.trim()
  if (!trimmed) return fallback
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`
}

export type Theme = ThemePreference

export type DocumentContent = Record<string, unknown>

export interface PlaygroundOptions {
  enabled?: boolean
}

export interface Options {
  path?: string
  url?: string
  content?: DocumentContent
  sources?: ApiSourceInput[]
  title?: string
  description?: string
  logoUrl?: string
  theme?: Theme
  locale?: LocaleCode
  languages?: LanguageOption[]
  askAiUrl?: string
  githubUrl?: string
  cspNonce?: string | (() => string)
  playground?: boolean | PlaygroundOptions
  baseServerURL?: string
  /** Show the OpenAPI JSON/YAML download button (defaults to true). */
  showDownloadButton?: boolean
  collapsibleGroups?: boolean
  /** Enable the interactive live Theme Builder panel (defaults to false in production). */
  themeBuilder?: boolean
  /** Show the global Models / Schemas section in the sidebar (defaults to true). */
  showModels?: boolean
  /** Backend handler invoked on POST `<basePath>/__feedback` with `{ request, response }` where `request.body` is `{ sentiment, content }`. */
  feedback?: FeedbackHandler
  /** Custom stylesheet URL injected after the base theme CSS (e.g. `/theme.css`). */
  cssUrl?: string
  /** Additional stylesheet URLs injected after the base theme CSS. */
  stylesheets?: string[]
  /**
   * @deprecated Presets were removed. Only `light`, `dark`, and `system` themes exist.
   */
  preset?: string
}

export type FeedbackSentiment = 'good' | 'bad'

export interface FeedbackBody {
  sentiment: FeedbackSentiment
  content: string
}

export interface FeedbackContext {
  request: Omit<OpenAPIRequest, 'body'> & { body: FeedbackBody }
  response: OpenAPIResponse
}

export type FeedbackHandler = (
  ctx: FeedbackContext
) => Promise<{ githubUrl?: string } | void> | { githubUrl?: string } | void

const MAX_FEEDBACK_BYTES = 64 * 1024

function sendJson(response: OpenAPIResponse, status: number, payload: unknown): void {
  response.setHeader('Content-Type', 'application/json; charset=utf-8')
  response.status(status)
  response.send(JSON.stringify(payload))
}

async function readFeedbackPayload(request: OpenAPIRequest): Promise<unknown> {
  if (request.body && typeof request.body === 'object') {
    return request.body
  }
  if (typeof request.body === 'string') {
    return JSON.parse(request.body)
  }
  const stream = request.raw
  if (
    typeof stream !== 'object'
    || stream === null
    || !(Symbol.asyncIterator in stream)
    || typeof (stream as AsyncIterable<unknown>)[Symbol.asyncIterator] !== 'function'
  ) {
    return null
  }
  const chunks: Uint8Array[] = []
  let total = 0
  const encoder = new TextEncoder()
  for await (const chunk of stream as AsyncIterable<Uint8Array | string>) {
    const bytes = typeof chunk === 'string' ? encoder.encode(chunk) : chunk
    total += bytes.byteLength
    if (total > MAX_FEEDBACK_BYTES) {
      throw new Error('Feedback payload exceeds maximum size')
    }
    chunks.push(bytes)
  }
  const merged = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.byteLength
  }
  const text = new TextDecoder().decode(merged)
  return text ? JSON.parse(text) : null
}

function isFeedbackBody(value: unknown): value is FeedbackBody {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const obj = value as Record<string, unknown>
  if (obj.sentiment !== 'good' && obj.sentiment !== 'bad') return false
  if (typeof obj.content !== 'string') return false
  return true
}

let presetWarningEmitted = false

function warnRemovedPreset(preset: string | undefined): void {
  if (preset !== undefined && !presetWarningEmitted) {
    presetWarningEmitted = true
    console.warn(
      `[fogless] The "preset" option ("${preset}") has been removed. Only "light", "dark", and "system" themes are supported.`
    )
  }
}

function resolvePlaygroundEnabled(
  playground: Options['playground']
): boolean {
  if (typeof playground === 'boolean') return playground
  return playground?.enabled ?? true
}

function buildHighlights(apis: NormalizedApiSpec[], baseServerURL?: string): {
  highlightedSnippets: Record<string, Record<string, HighlightedCode>>
  highlightedResponses: Record<string, Record<string, HighlightedCode>>
} {
  const highlightedSnippets: Record<string, Record<string, HighlightedCode>> = {}
  const highlightedResponses: Record<string, Record<string, HighlightedCode>> = {}

  for (const api of apis) {
    for (const op of api.operations) {
      const key = `${api.id}:${op.id}`
      const snippets = buildSnippets(op, api, baseServerURL)
      const snippetMap: Record<string, HighlightedCode> = {}
      for (const s of snippets) {
        snippetMap[s.lang] = highlightCode(s.source, s.lang)
      }
      highlightedSnippets[key] = snippetMap

      const respMap: Record<string, HighlightedCode> = {}
      for (const r of op.responses) {
        const media = r.content[0]
        if (!media) continue
        const example = media.example ?? buildExample(media.schema)
        if (example === undefined) continue
        const source = typeof example === 'string'
          ? example
          : JSON.stringify(example, null, 2)
        respMap[r.status] = highlightCode(
          source,
          typeof example === 'string' ? 'plain' : 'json'
        )
      }
      highlightedResponses[key] = respMap
    }
  }

  return { highlightedSnippets, highlightedResponses }
}

function resolveSources(options?: Options): ApiSourceInput[] {
  if (options?.sources && options.sources.length > 0) {
    return options.sources
  }
  return [
    {
      title: options?.title,
      url: options?.content ? undefined : (options?.url ?? '/openapi.json'),
      content: options?.content
    }
  ]
}

export function createOpenAPIHandler(
  options: Options = {}
): OpenAPIHandler {
  warnRemovedPreset(options.preset)
  const basePath = normalizePath(options.path, '/docs')
  const cleanBase = basePath.replace(/\/+$/, '') || '/'
  const sources = resolveSources(options)
  const playgroundEnabled = resolvePlaygroundEnabled(options.playground)
  const initialTheme: ThemePreference = options.theme ?? 'system'
  const languages = options.languages ?? DEFAULT_LANGUAGES

  const hasOnlyInlineContent = sources.every(
    (src) => src.content && typeof src.content === 'object'
  )
  let cachedSpecsPromise: Promise<NormalizedApiSpec[]> | null = null

  function getSpecs(origin?: string): Promise<NormalizedApiSpec[]> {
    if (hasOnlyInlineContent) {
      if (!cachedSpecsPromise) {
        cachedSpecsPromise = loadApiSpecs(sources, options.title, origin)
      }
      return cachedSpecsPromise
    }
    return loadApiSpecs(sources, options.title, origin)
  }

  return async (request, response, next) => {
    const reqPath = (request.path || '/').replace(/\/+$/, '') || '/'
    const isBase = reqPath === cleanBase
    const isChild = cleanBase === '/'
      ? true
      : reqPath.startsWith(`${cleanBase}/`)

    if (!isBase && !isChild) {
      await next()
      return
    }

    const relative = isBase
      ? ''
      : reqPath.slice(cleanBase === '/' ? 1 : cleanBase.length + 1)

    if (relative === '__feedback') {
      if (!options.feedback) {
        await next()
        return
      }
      if ((request.method || 'GET').toUpperCase() !== 'POST') {
        sendJson(response, 405, { error: 'Method not allowed' })
        return
      }
      let parsed: unknown
      try {
        parsed = await readFeedbackPayload(request)
      } catch {
        sendJson(response, 400, { error: 'Invalid JSON payload' })
        return
      }
      if (!isFeedbackBody(parsed)) {
        sendJson(response, 400, { error: 'Expected { sentiment: "good" | "bad", content: string }' })
        return
      }
      let responseSent = false
      let responseStatus = 200
      const trackedResponse: OpenAPIResponse = {
        setHeader(name, value) {
          response.setHeader(name, value)
        },
        status(code) {
          responseStatus = code
          response.status(code)
        },
        send(body) {
          responseSent = true
          response.send(body)
        },
        html(body) {
          responseSent = true
          response.html(body)
        }
      }
      try {
        const feedbackBody: FeedbackBody = {
          sentiment: parsed.sentiment,
          content: parsed.content
        }
        const result = await options.feedback({
          request: {
            ...request,
            body: feedbackBody
          },
          response: trackedResponse
        })
        if (!responseSent) {
          if (responseStatus >= 400) {
            sendJson(response, responseStatus, {
              ok: false,
              error: 'Failed to submit feedback'
            })
          } else {
            sendJson(response, responseStatus, {
              ok: true,
              ...(result && typeof result.githubUrl === 'string'
                ? { githubUrl: result.githubUrl }
                : {})
            })
          }
        }
      } catch (err) {
        console.error('[fogless] Feedback handler failed:', err)
        if (!responseSent) {
          sendJson(response, 500, {
            error: err instanceof Error && err.message
              ? err.message
              : 'Failed to submit feedback'
          })
        }
      }
      return
    }

    if (relative.startsWith('__assets/')) {
      const filename = relative.slice('__assets/'.length)
      const asset = readAsset(filename)
      if (!asset) {
        await next()
        return
      }
      response.setHeader('Content-Type', asset.contentType)
      response.setHeader('Cache-Control', asset.cacheControl)
      response.status(200)
      response.send(asset.content)
      return
    }

    const host = request.headers.host
    const proto = request.encrypted ? 'https' : 'http'
    const origin = typeof host === 'string' && host !== ''
      ? `${proto}://${host}`
      : undefined

    const apis = await getSpecs(origin)
    const activeApi = apis[0]
    const showModels = options.showModels ?? true
    const matchedOp = relative
      ? activeApi.operations.find((op) => op.slug === relative) ?? null
      : null
    const matchedModel = !matchedOp && relative && showModels
      ? activeApi.models?.find((m) => m.slug === relative) ?? null
      : null

    if (relative && !matchedOp && !matchedModel) {
      await next()
      return
    }

    const { highlightedSnippets, highlightedResponses } = buildHighlights(
      apis,
      options.baseServerURL
    )
    const searchIndex = buildSearchIndex(apis)

    const feedbackUrl = options.feedback
      ? (cleanBase === '/' ? '/__feedback' : `${cleanBase}/__feedback`)
      : undefined

    const initialLocale: LocaleCode = options.locale
      ?? detectLocaleFromHeader(request.headers['accept-language'])
      ?? 'en'

    const config: SerializedAppConfig = {
      basePath: cleanBase,
      ...(feedbackUrl ? { feedbackUrl } : {}),
      initialApiId: activeApi.id,
      initialOperationId: matchedOp?.id ?? matchedModel?.slug ?? null,
      initialTheme,
      initialLocale,
      title: options.title ?? activeApi.title,
      ...(options.logoUrl ? { logoUrl: options.logoUrl } : {}),
      ...(options.askAiUrl ? { askAiUrl: options.askAiUrl } : {}),
      ...(options.githubUrl ? { githubUrl: options.githubUrl } : {}),
      playgroundEnabled,
      showDownloadButton: options.showDownloadButton ?? true,
      collapsibleGroups: options.collapsibleGroups ?? true,
      themeBuilder: options.themeBuilder ?? false,
      showModels,
      languages,
      apis,
      searchIndex,
      highlightedSnippets,
      highlightedResponses
    }

    const pageTitle = matchedOp
      ? `${matchedOp.summary} - ${config.title}`
      : matchedModel
        ? `${matchedModel.name} - ${config.title}`
        : config.title
    const description = matchedOp?.description
      || matchedModel?.schema.description
      || options.description
      || activeApi.description
    const nonce = typeof options.cspNonce === 'function'
      ? options.cspNonce()
      : options.cspNonce

    const stylesheets = [
      ...(options.cssUrl ? [options.cssUrl] : []),
      ...(options.stylesheets ?? [])
    ]

    const html = render({
      config,
      pageTitle,
      description,
      cspNonce: nonce,
      stylesheets
    })

    response.html(html)
  }
}

export function createOpenAPIMiddleware(
  options: Options = {}
): Middleware {
  const handler = createOpenAPIHandler(options)

  return async ({ request, response, next }) => {
    await handler(
      {
        method: request.method,
        path: request.path || '/',
        headers: request.headers,
        encrypted:
          typeof request.socket === 'object'
          && request.socket !== null
          && 'encrypted' in request.socket
          && request.socket.encrypted === true,
        body: request.body,
        raw: request.raw ?? request
      },
      {
        setHeader(name, value) {
          response.setHeader(name, value)
        },
        status(code) {
          response.status(code)
        },
        send(body) {
          response.send(body)
        },
        html(body) {
          response.html(body)
        }
      },
      () => next()
    )
  }
}

export function fogless(options: PluginOptions): OpenAPIAdapter {
  const { adapter, ...rest } = options
  const basePath = normalizePath(rest.path, '/docs')
  const cleanBase = basePath.replace(/\/+$/, '') || '/'
  const handler = createOpenAPIHandler({ ...rest, path: cleanBase })

  adapter.registerRoute(cleanBase, handler)
  adapter.registerRoute(`${cleanBase}/*`, handler)
  if (rest.feedback) {
    const feedbackPath = cleanBase === '/' ? '/__feedback' : `${cleanBase}/__feedback`
    adapter.registerPostRoute?.(feedbackPath, handler)
  }

  return adapter
}
