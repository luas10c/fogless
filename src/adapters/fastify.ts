import type { OpenAPIAdapter, OpenAPIHandler } from './types'

export interface FastifyRequestLike {
  method?: string
  url?: string
  headers: Record<string, string | string[] | undefined>
  protocol?: string
  body?: unknown
  raw?: unknown
}

export interface FastifyReplyLike {
  header(name: string, value: string | number | readonly string[]): FastifyReplyLike
  code(statusCode: number): FastifyReplyLike
  send(payload?: unknown): unknown
  type?(contentType: string): FastifyReplyLike
}

export type FastifyRouteHandler = (
  request: FastifyRequestLike,
  reply: FastifyReplyLike
) => unknown

export interface FastifyAppLike {
  get(path: string, handler: FastifyRouteHandler): unknown
  post?(path: string, handler: FastifyRouteHandler): unknown
}

function bindFastifyHandler(handler: OpenAPIHandler): FastifyRouteHandler {
  return async (request, reply) => {
    const rawPath = request.url?.split('?')[0] || '/'
    let statusCode = 200
    let sent = false

    await handler(
      {
        method: request.method,
        path: rawPath,
        headers: request.headers,
        encrypted: request.protocol === 'https',
        body: request.body,
        raw: request.raw ?? request
      },
      {
        setHeader(name, value) {
          reply.header(name, value)
        },
        status(code) {
          statusCode = code
          reply.code(code)
        },
        send(body) {
          sent = true
          void reply.code(statusCode).send(body)
        },
        html(body) {
          sent = true
          if (typeof reply.type === 'function') {
            reply.type('text/html; charset=utf-8')
          } else {
            reply.header('Content-Type', 'text/html; charset=utf-8')
          }
          void reply.code(200).send(body)
        }
      },
      () => {
        if (!sent) {
          sent = true
          void reply.code(404).send()
        }
      }
    )

    return reply
  }
}

export function fastifyAdapter(app: FastifyAppLike): OpenAPIAdapter {
  return {
    name: 'fastify',
    registerRoute(path: string, handler: OpenAPIHandler): void {
      app.get(path, bindFastifyHandler(handler))
    },
    registerPostRoute(path: string, handler: OpenAPIHandler): void {
      if (typeof app.post === 'function') {
        app.post(path, bindFastifyHandler(handler))
      }
    }
  }
}
