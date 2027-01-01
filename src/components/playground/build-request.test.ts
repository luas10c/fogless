import { describe, expect, it } from 'vitest'
import { buildRequest, resolveServerUrl } from './build-request'

describe('build-request', () => {
  it('resolves server URL templates with defaults and overrides', () => {
    const server = {
      url: '{protocol}://{env}.example.com/{path}',
      variables: [
        { name: 'protocol', default: 'https', enum: ['https', 'http'] },
        { name: 'env', default: 'api' },
        { name: 'path', default: 'v1' }
      ]
    }
    expect(resolveServerUrl(server)).toBe('https://api.example.com/v1')
    expect(resolveServerUrl(server, { protocol: 'http', env: 'staging', path: 'v2' })).toBe(
      'http://staging.example.com/v2'
    )
  })

  it('defaults {protocol} to https when omitted from variables metadata', () => {
    expect(resolveServerUrl({ url: '{protocol}://void.scalar.com', variables: [] })).toBe(
      'https://void.scalar.com'
    )
  })

  it('builds URL, headers, bearer auth, and x-www-form-urlencoded body', () => {
    const built = buildRequest({
      method: 'post',
      path: '/planets/{id}',
      serverUrl: 'https://api.example.com',
      parameters: [
        { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        { name: 'verbose', in: 'query', required: false, schema: { type: 'boolean' } },
        { name: 'X-Trace', in: 'header', required: false, schema: { type: 'string' } }
      ],
      pathValues: { id: 'earth' },
      queryValues: { verbose: 'true' },
      headerValues: { 'X-Trace': '123' },
      contentType: 'application/x-www-form-urlencoded',
      formFields: [{ key: 'name', value: 'Earth' }],
      auth: { bearerToken: 'tok_abc' }
    })

    expect(built.method).toBe('POST')
    expect(built.url).toBe('https://api.example.com/planets/earth?verbose=true')
    expect(built.headers.Authorization).toBe('Bearer tok_abc')
    expect(built.headers['X-Trace']).toBe('123')
    expect(built.headers['Content-Type']).toBe('application/x-www-form-urlencoded')
    expect(built.rawBody).toBe('name=Earth')
    expect(built.missingRequired).toEqual([])
  })

  it('builds FormData and preview rawBody for multipart/form-data', () => {
    const built = buildRequest({
      method: 'post',
      path: '/upload',
      serverUrl: 'https://api.example.com',
      parameters: [],
      pathValues: {},
      queryValues: {},
      headerValues: {},
      contentType: 'multipart/form-data',
      formFields: [{ key: 'caption', value: 'orbit' }]
    })

    expect(built.body).toBeInstanceOf(FormData)
    expect(built.rawBody).toBe('caption=orbit')
    expect(built.contentType).toBeUndefined()
  })

  it('appends OpenAPI 3.2 in: "querystring" parameters verbatim', () => {
    const built = buildRequest({
      method: 'get',
      path: '/events',
      serverUrl: 'https://api.example.com',
      parameters: [
        { name: 'filter', in: 'querystring', required: false, schema: { type: 'object' } }
      ],
      queryValues: { filter: 'topic=alerts&limit=10' }
    })

    expect(built.url).toBe('https://api.example.com/events?topic=alerts&limit=10')
  })

  it('serializes RFC 6570 path and query parameter styles (matrix, label, pipeDelimited, deepObject)', () => {
    const built = buildRequest({
      method: 'get',
      path: '/items/{color}{ext}',
      serverUrl: 'https://api.example.com',
      parameters: [
        { name: 'color', in: 'path', required: true, style: 'matrix', explode: true, schema: { type: 'array' } },
        { name: 'ext', in: 'path', required: true, style: 'label', schema: { type: 'string' } },
        { name: 'ids', in: 'query', required: false, style: 'pipeDelimited', explode: false, schema: { type: 'array' } },
        { name: 'filter', in: 'query', required: false, style: 'deepObject', explode: true, schema: { type: 'object' } }
      ],
      pathValues: { color: '["blue","black"]', ext: 'json' },
      queryValues: { ids: '["1","2","3"]', filter: '{"status":"open"}' }
    })

    expect(built.url).toBe(
      'https://api.example.com/items/;color=blue;color=black.json?filter%5Bstatus%5D=open&ids=1|2|3'
    )
  })
})
