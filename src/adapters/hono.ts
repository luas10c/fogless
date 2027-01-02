import type { OpenAPIAdapter, OpenAPIHandler } from './types'

export interface HonoRequestLike {
  method: string
  url: string
  path?: string
  raw?: Request
}

export interface HonoContextLike {
  req: HonoRequestLike
}

export type HonoNextLike = () => Promise<void>

export type HonoRouteHandler = (
  c: HonoContextLike,
  next: HonoNextLike
) => Promise<Response | void> | Response | void

export interface HonoAppLike {
  get(path: string, handler: HonoRouteHandler): unknown
  post?(path: string, handler: HonoRouteHandler): unknown
}

function headersToRecord(headers: Headers | undefined): Record<string, string | string[] | undefined> {
  const out: Record<string, string | string[] | undefined> = {}
  headers?.forEach((value, key) => {
    out[key] = value
  })
  return out
}

function toResponseBody(body: Buffer | string | undefined): BodyInit | null {
  if (body === undefined) return null
  if (typeof body === 'string') return body
  return new Uint8Array(body)
}

function bindHonoHandler(handler: OpenAPIHandler): HonoRouteHandler {
  return async (c, next) => {
    const parsedUrl = new URL(c.req.url)
    const rawPath = c.req.path ?? parsedUrl.pathname
    const rawReq = c.req.raw
    const method = c.req.method.toUpperCase()
    const contentType = rawReq?.headers.get('content-type') ?? ''

    let body: unknown
    if (rawReq && method !== 'GET' && method !== 'HEAD' && contentType.includes('application/json')) {
      body = await rawReq.clone().json().catch(() => undefined)
    }

    const resHeaders = new Headers()
    let statusCode = 200
    let responseBody: Buffer | string | undefined
    let sent = false
    let calledNext = false

    await handler(
      {
        method: c.req.method,
        path: rawPath,
        headers: headersToRecord(rawReq?.headers),
        encrypted: parsedUrl.protocol === 'https:',
        body,
        raw: rawReq ?? c.req
      },
      {
        setHeader(name, value) {
          if (Array.isArray(value)) {
            resHeaders.delete(name)
            for (const item of value) resHeaders.append(name, String(item))
          } else {
            resHeaders.set(name, String(value))
          }
        },
        status(code) {
          statusCode = code
        },
        send(payload) {
          sent = true
          responseBody = payload
        },
        html(payload) {
          sent = true
          resHeaders.set('Content-Type', 'text/html; charset=utf-8')
          statusCode = 200
          responseBody = payload
        }
      },
      async () => {
        calledNext = true
        await next()
      }
    )

    if (sent) {
      return new Response(toResponseBody(responseBody), {
        status: statusCode,
        headers: resHeaders
      })
    }

    if (calledNext) return undefined
    return new Response(null, { status: 404 })
  }
}

export function honoAdapter(app: HonoAppLike): OpenAPIAdapter {
  return {
    name: 'hono',
    registerRoute(path: string, handler: OpenAPIHandler): void {
      app.get(path, bindHonoHandler(handler))
    },
    registerPostRoute(path: string, handler: OpenAPIHandler): void {
      if (typeof app.post === 'function') {
        app.post(path, bindHonoHandler(handler))
      }
    }
  }
}
