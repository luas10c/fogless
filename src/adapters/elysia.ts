import type { OpenAPIAdapter, OpenAPIHandler } from './types'

export interface ElysiaContextLike {
  request: Request
  body?: unknown
}

export type ElysiaRouteHandler = (
  context: ElysiaContextLike
) => Promise<Response | undefined> | Response | undefined

export interface ElysiaAppLike {
  get(path: string, handler: ElysiaRouteHandler): unknown
  post?(path: string, handler: ElysiaRouteHandler): unknown
}

function headersToRecord(headers: Headers): Record<string, string | string[] | undefined> {
  const out: Record<string, string | string[] | undefined> = {}
  headers.forEach((value, key) => {
    out[key] = value
  })
  return out
}

function toResponseBody(body: Buffer | string | undefined): BodyInit | null {
  if (body === undefined) return null
  if (typeof body === 'string') return body
  return new Uint8Array(body)
}

function bindElysiaHandler(handler: OpenAPIHandler): ElysiaRouteHandler {
  return async ({ request, body }) => {
    const parsedUrl = new URL(request.url)
    const resHeaders = new Headers()
    let statusCode = 200
    let responseBody: Buffer | string | undefined
    let sent = false

    await handler(
      {
        method: request.method,
        path: parsedUrl.pathname,
        headers: headersToRecord(request.headers),
        encrypted: parsedUrl.protocol === 'https:',
        body,
        raw: request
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
      () => undefined
    )

    if (sent) {
      return new Response(toResponseBody(responseBody), {
        status: statusCode,
        headers: resHeaders
      })
    }

    return new Response(null, { status: 404 })
  }
}

export function elysiaAdapter(app: ElysiaAppLike): OpenAPIAdapter {
  return {
    name: 'elysia',
    registerRoute(path: string, handler: OpenAPIHandler): void {
      app.get(path, bindElysiaHandler(handler))
    },
    registerPostRoute(path: string, handler: OpenAPIHandler): void {
      if (typeof app.post === 'function') {
        app.post(path, bindElysiaHandler(handler))
      }
    }
  }
}
