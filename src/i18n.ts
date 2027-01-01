import i18next, { type i18n as I18nInstance } from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './locales/en.json'
import es from './locales/es.json'
import fr from './locales/fr.json'
import ja from './locales/ja.json'
import ko from './locales/ko.json'
import pt from './locales/pt.json'
import ru from './locales/ru.json'
import zh from './locales/zh.json'
import type { LanguageOption, LocaleCode } from './types'

export type Messages = typeof en

export const DICTIONARIES: Record<LocaleCode, Messages> = {
  en,
  pt,
  fr,
  es,
  ru,
  zh,
  ja,
  ko
}

export const SUPPORTED_LOCALES: LocaleCode[] = [
  'en',
  'pt',
  'fr',
  'es',
  'ru',
  'zh',
  'ja',
  'ko'
]

export const DEFAULT_LANGUAGES: LanguageOption[] = [
  { code: 'en', label: 'English' },
  { code: 'pt', label: 'Português' },
  { code: 'fr', label: 'Français' },
  { code: 'es', label: 'Español' },
  { code: 'ru', label: 'Русский' },
  { code: 'zh', label: '中文' },
  { code: 'ja', label: '日本語' },
  { code: 'ko', label: '한국어' }
]

export function isLocaleCode(value: string | null | undefined): value is LocaleCode {
  return typeof value === 'string' && SUPPORTED_LOCALES.includes(value as LocaleCode)
}

function matchLocaleTag(tag: string | null | undefined): LocaleCode | null {
  if (!tag) return null
  const normalized = tag.trim().toLowerCase()
  if (!normalized || normalized === '*') return null
  if (isLocaleCode(normalized)) return normalized
  const base = normalized.split('-')[0]
  return isLocaleCode(base) ? base : null
}

/**
 * Parses an HTTP `Accept-Language` header (respecting `q=` weights) and returns
 * the best supported locale, or `null` if none match.
 */
export function detectLocaleFromHeader(header: string | string[] | undefined): LocaleCode | null {
  if (!header) return null
  const raw = Array.isArray(header) ? header.join(',') : header
  const entries = raw
    .split(',')
    .map((part) => {
      const [tag, ...params] = part.trim().split(';')
      let q = 1
      for (const param of params) {
        const match = param.trim().match(/^q=([0-9.]+)$/i)
        if (match) {
          const parsed = Number.parseFloat(match[1])
          if (Number.isFinite(parsed)) q = parsed
        }
      }
      return { tag: tag?.trim() ?? '', q }
    })
    .filter((item) => item.tag.length > 0 && item.q > 0)
    .sort((a, b) => b.q - a.q)

  for (const entry of entries) {
    const matched = matchLocaleTag(entry.tag)
    if (matched) return matched
  }
  return null
}

/**
 * Detects the best supported locale from `navigator.languages` / `navigator.language`.
 */
export function detectBrowserLocale(fallback: LocaleCode = 'en'): LocaleCode {
  if (typeof navigator === 'undefined') return fallback
  const candidates = Array.isArray(navigator.languages) && navigator.languages.length > 0
    ? navigator.languages
    : [navigator.language]
  for (const tag of candidates) {
    const matched = matchLocaleTag(tag)
    if (matched) return matched
  }
  return fallback
}

export function getMessages(locale: LocaleCode): Messages {
  return DICTIONARIES[locale] ?? en
}

/**
 * Creates an isolated i18next instance initialized synchronously for SSR safety
 * (avoids leaking locale state across concurrent server requests and prevents
 * React hydration mismatches).
 */
export function createI18nInstance(locale: LocaleCode = 'en'): I18nInstance {
  const instance = i18next.createInstance()
  void instance.use(initReactI18next).init({
    lng: isLocaleCode(locale) ? locale : 'en',
    fallbackLng: 'en',
    resources: {
      en: { translation: en },
      pt: { translation: pt },
      fr: { translation: fr },
      es: { translation: es },
      ru: { translation: ru },
      zh: { translation: zh },
      ja: { translation: ja },
      ko: { translation: ko }
    },
    interpolation: {
      escapeValue: false
    },
    initAsync: false
  })
  return instance
}
