import type { OpenAPIAdapter, OpenAPIHandler } from './types'

export interface HyperinRequestLike {
  method?: string
  path?: string
  headers: Record<string, string | string[] | undefined>
  socket?: unknown
  body?: unknown
  raw?: unknown
}

export interface HyperinResponseLike {
  setHeader(name: string, value: string | number | readonly string[]): unknown
  status(code: number): HyperinResponseLike
  send(body?: unknown): unknown
  html(body: string): unknown
}

export interface HyperinContextLike {
  request: HyperinRequestLike
  response: HyperinResponseLike
  next: (error?: Error) => Promise<void> | void
}

export type HyperinRouteHandler = (context: HyperinContextLike) => Promise<void> | void

export interface HyperinAppLike {
  get(path: string, handler: HyperinRouteHandler): unknown
  post?(path: string, handler: HyperinRouteHandler): unknown
}

function bindHyperinHandler(handler: OpenAPIHandler): HyperinRouteHandler {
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

export function hyperinAdapter(app: HyperinAppLike): OpenAPIAdapter {
  return {
    name: 'hyperin',
    registerRoute(path: string, handler: OpenAPIHandler): void {
      app.get(path, bindHyperinHandler(handler))
    },
    registerPostRoute(path: string, handler: OpenAPIHandler): void {
      if (typeof app.post === 'function') {
        app.post(path, bindHyperinHandler(handler))
      }
    }
  }
}
