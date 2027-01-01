import { describe, expect, it } from 'vitest'
import { detectLocaleFromHeader } from './i18n'

describe('detectLocaleFromHeader', () => {
  it('picks highest weighted supported locale from Accept-Language', () => {
    expect(detectLocaleFromHeader('fr-CA;q=0.5, pt-BR;q=0.9, en;q=0.8')).toBe('pt')
    expect(detectLocaleFromHeader('de-DE, es-AR;q=0.7')).toBe('es')
    expect(detectLocaleFromHeader('zh-CN,zh;q=0.9,en;q=0.8')).toBe('zh')
  })

  it('returns null when no supported locale matches or header is empty', () => {
    expect(detectLocaleFromHeader(undefined)).toBeNull()
    expect(detectLocaleFromHeader('')).toBeNull()
    expect(detectLocaleFromHeader('de-DE, it-IT;q=0.8')).toBeNull()
  })
})
