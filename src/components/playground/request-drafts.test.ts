import { beforeEach, describe, expect, it } from 'vitest'
import {
  clearRequestDraft,
  loadRequestDraft,
  makeRequestDraftKey,
  saveRequestDraft
} from './request-drafts'

describe('request-drafts', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('builds scoped keys per api and operation', () => {
    expect(makeRequestDraftKey('auth-api', 'post-login')).toBe('auth-api::post-login')
  })

  it('returns null when no draft exists', () => {
    expect(loadRequestDraft('auth-api', 'post-login')).toBeNull()
  })

  it('saves and merges partial draft patches preserving variable templates', () => {
    saveRequestDraft('auth-api', 'post-login', {
      bodyValues: { email: '{{email}}', password: '{{password}}' },
      includedOptionalBody: ['rememberMe']
    })
    saveRequestDraft('auth-api', 'post-login', {
      queryValues: { tenant: '{{tenantId}}' },
      includedParams: ['query:tenant']
    })

    expect(loadRequestDraft('auth-api', 'post-login')).toEqual({
      bodyValues: { email: '{{email}}', password: '{{password}}' },
      includedOptionalBody: ['rememberMe'],
      queryValues: { tenant: '{{tenantId}}' },
      includedParams: ['query:tenant']
    })
  })

  it('isolates drafts between different operations and clears only the target', () => {
    saveRequestDraft('auth-api', 'post-login', {
      bodyValues: { email: '{{email}}', password: '{{password}}' }
    })
    saveRequestDraft('auth-api', 'get-me', {
      headerValues: { 'X-Tenant': '{{tenant}}' }
    })

    clearRequestDraft('auth-api', 'post-login')

    expect(loadRequestDraft('auth-api', 'post-login')).toBeNull()
    expect(loadRequestDraft('auth-api', 'get-me')).toEqual({
      headerValues: { 'X-Tenant': '{{tenant}}' }
    })
  })

  it('returns null when localStorage contains malformed JSON', () => {
    window.localStorage.setItem('openapi-request-drafts', '{invalid')
    expect(loadRequestDraft('auth-api', 'post-login')).toBeNull()
  })
})
