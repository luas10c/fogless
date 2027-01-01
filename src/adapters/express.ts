import type { OpenAPIAdapter, OpenAPIHandler } from './types'

export interface ExpressRequestLike {
  method?: string
  path?: string
  url?: string
  headers: Record<string, string | string[] | undefined>
  socket?: unknown
  body?: unknown
}

export interface ExpressResponseLike {
  setHeader(name: string, value: string | number | readonly string[]): unknown
  status(code: number): ExpressResponseLike
  send(body?: unknown): unknown
  type?(contentType: string): ExpressResponseLike
}

export type ExpressNextLike = (error?: unknown) => void

export type ExpressRouteHandler = (
  req: ExpressRequestLike,
  res: ExpressResponseLike,
  next: ExpressNextLike
) => unknown

export interface ExpressAppLike {
  get(path: string, handler: ExpressRouteHandler): unknown
  post?(path: string, handler: ExpressRouteHandler): unknown
}

function bindExpressHandler(handler: OpenAPIHandler): ExpressRouteHandler {
  return (req, res, next) => {
    const rawPath = req.path ?? req.url?.split('?')[0] ?? '/'
    void Promise.resolve(
      handler(
        {
          method: req.method,
          path: rawPath,
          headers: req.headers,
          encrypted:
            typeof req.socket === 'object'
            && req.socket !== null
            && 'encrypted' in req.socket
            && req.socket.encrypted === true,
          body: req.body,
          raw: req
        },
        {
          setHeader(name, value) {
            res.setHeader(name, value)
          },
          status(code) {
            res.status(code)
          },
          send(body) {
            res.send(body)
          },
          html(body) {
            if (typeof res.type === 'function') {
              res.type('text/html; charset=utf-8')
            } else {
              res.setHeader('Content-Type', 'text/html; charset=utf-8')
            }
            res.status(200).send(body)
          }
        },
        () => next()
      )
    ).catch(next)
  }
}

export function expressAdapter(app: ExpressAppLike): OpenAPIAdapter {
  return {
    name: 'express',
    registerRoute(path: string, handler: OpenAPIHandler): void {
      app.get(path, bindExpressHandler(handler))
    },
    registerPostRoute(path: string, handler: OpenAPIHandler): void {
      if (typeof app.post === 'function') {
        app.post(path, bindExpressHandler(handler))
      }
    }
  }
}
