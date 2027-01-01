import {
  createContext,
  use,
  useEffect,
  useState,
  type ReactNode
} from 'react'
import type { ThemePreference } from '../types'

const THEME_STORAGE_KEY = 'theme'

export interface ThemeContextValue {
  theme: ThemePreference
  setTheme: (theme: ThemePreference) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

function isThemePreference(value: string | null): value is ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system'
}

function applyThemeToDocument(theme: ThemePreference) {
  const root = document.documentElement
  if (theme === 'dark') {
    root.classList.add('dark')
  } else if (theme === 'light') {
    root.classList.remove('dark')
  } else {
    const prefersDark
      = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
    root.classList.toggle('dark', prefersDark)
  }
}

export interface ThemeProviderProps {
  defaultTheme?: ThemePreference
  children: ReactNode
}

function getInitialTheme(fallback: ThemePreference): ThemePreference {
  if (typeof window === 'undefined') return fallback
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (isThemePreference(saved)) return saved
  } catch {
    return fallback
  }
  return fallback
}

export function ThemeProvider({
  defaultTheme = 'system',
  children
}: ThemeProviderProps) {
  const [theme, setTheme] = useState<ThemePreference>(() =>
    getInitialTheme(defaultTheme))

  useEffect(() => {
    applyThemeToDocument(theme)
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme)
    } catch {
      return
    }
    if (theme !== 'system' || !window.matchMedia) return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyThemeToDocument('system')
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [theme])

  return (
    <ThemeContext value={{ theme, setTheme }}>
      {children}
    </ThemeContext>
  )
}

export function useTheme(): ThemeContextValue {
  const context = use(ThemeContext)
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider')
  }
  return context
}
