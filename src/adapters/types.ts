export interface OpenAPIRequest {
  method?: string
  path: string
  headers: Record<string, string | string[] | undefined>
  encrypted?: boolean
  body?: unknown
  raw?: unknown
}

export interface OpenAPIResponse {
  setHeader(name: string, value: string | number | readonly string[]): void
  status(code: number): void
  send(body: Buffer | string): void
  html(body: string): void
}

export type OpenAPIHandler = (
  request: OpenAPIRequest,
  response: OpenAPIResponse,
  next: () => Promise<void> | void
) => Promise<void> | void

export interface OpenAPIAdapter {
  readonly name: string
  registerRoute(path: string, handler: OpenAPIHandler): void
  registerPostRoute?(path: string, handler: OpenAPIHandler): void
}
