import { describe, expect, it } from 'vitest'
import {
  collectSchemaJsonPaths,
  extractByJsonPath,
  extractCookieName,
  extractFromCookie,
  extractFromHeader
} from './json-path'

describe('json-path helpers', () => {
  it('extracts top-level and nested values with JSONPath', () => {
    const data = {
      access_token: 'abc',
      data: {
        user: { id: 42 },
        items: [{ name: 'Earth' }, { name: 'Mars' }]
      }
    }
    expect(extractByJsonPath(data, '$.access_token')).toBe('abc')
    expect(extractByJsonPath(data, '$.data.user.id')).toBe('42')
    expect(extractByJsonPath(data, '$.data.items[1].name')).toBe('Mars')
    expect(extractByJsonPath(data, '$.missing.path')).toBeNull()
  })

  it('extracts headers case-insensitively', () => {
    const headers: Array<[string, string]> = [
      ['X-Auth-Token', 'secret-token'],
      ['Content-Type', 'application/json']
    ]
    expect(extractFromHeader(headers, 'x-auth-token')).toBe('secret-token')
    expect(extractFromHeader(headers, 'X-MISSING')).toBeNull()
  })

  it('extracts cookie names and values from Set-Cookie headers', () => {
    expect(extractCookieName('session_id=xyz123; Path=/; HttpOnly')).toBe('session_id')
    const headers: Array<[string, string]> = [
      ['Set-Cookie', 'access_token=jwt.token.here; Path=/; Secure; HttpOnly'],
      ['Set-Cookie', 'theme=dark; Path=/']
    ]
    expect(extractFromCookie(headers, 'access_token')).toBe('jwt.token.here')
    expect(extractFromCookie(headers, 'theme')).toBe('dark')
    expect(extractFromCookie(headers, 'unknown')).toBeNull()
  })

  it('collects nested JSONPaths from OpenAPI schemas', () => {
    const paths = collectSchemaJsonPaths({
      type: 'object',
      properties: {
        access_token: { type: 'string' },
        data: {
          type: 'object',
          properties: {
            id: { type: 'string' }
          }
        }
      }
    })
    expect(paths).toContain('$.access_token')
    expect(paths).toContain('$.data.id')
  })
})
