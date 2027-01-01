import {
  createContext,
  use,
  useCallback,
  useEffect,
  useState,
  type ReactNode
} from 'react'

export type LayoutDensity = 'comfortable' | 'compact'

export interface SettingsState {
  density: LayoutDensity
  snippetLang: string
  codeWrap: boolean
}

export interface SettingsContextValue extends SettingsState {
  setDensity: (density: LayoutDensity) => void
  setSnippetLang: (lang: string) => void
  setCodeWrap: (wrap: boolean) => void
}

const SETTINGS_STORAGE_KEY = 'openapi-settings'
const DEFAULT_SETTINGS: SettingsState = {
  density: 'comfortable',
  snippetLang: 'curl',
  codeWrap: false
}

const SettingsContext = createContext<SettingsContextValue | null>(null)

function applySettingsToDocument(settings: SettingsState) {
  const root = document.documentElement
  root.dataset.density = settings.density
  root.dataset.codeWrap = settings.codeWrap ? 'true' : 'false'
}

function getInitialSettings(): SettingsState {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY)
    if (!raw) return DEFAULT_SETTINGS
    const parsed = JSON.parse(raw) as Partial<SettingsState>
    return {
      density:
        parsed.density === 'compact' || parsed.density === 'comfortable'
          ? parsed.density
          : DEFAULT_SETTINGS.density,
      snippetLang:
        typeof parsed.snippetLang === 'string' && parsed.snippetLang.length > 0
          ? parsed.snippetLang
          : DEFAULT_SETTINGS.snippetLang,
      codeWrap:
        typeof parsed.codeWrap === 'boolean'
          ? parsed.codeWrap
          : DEFAULT_SETTINGS.codeWrap
    }
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<SettingsState>(() => {
    const initial = getInitialSettings()
    if (typeof document !== 'undefined') {
      applySettingsToDocument(initial)
    }
    return initial
  })

  useEffect(() => {
    applySettingsToDocument(settings)
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings))
    } catch {
      return
    }
  }, [settings])

  const setDensity = useCallback((density: LayoutDensity) => {
    setSettings((prev) => ({ ...prev, density }))
  }, [])

  const setSnippetLang = useCallback((snippetLang: string) => {
    setSettings((prev) => ({ ...prev, snippetLang }))
  }, [])

  const setCodeWrap = useCallback((codeWrap: boolean) => {
    setSettings((prev) => ({ ...prev, codeWrap }))
  }, [])

  return (
    <SettingsContext
      value={{
        ...settings,
        setDensity,
        setSnippetLang,
        setCodeWrap
      }}
    >
      {children}
    </SettingsContext>
  )
}

export function useSettings(): SettingsContextValue {
  const context = use(SettingsContext)
  if (!context) {
    throw new Error('useSettings must be used within a SettingsProvider')
  }
  return context
}
