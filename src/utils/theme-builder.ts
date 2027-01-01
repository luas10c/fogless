export const THEME_BUILDER_KEY = 'custom-theme'
export const STYLE_ELEMENT_ID = 'theme-builder-vars'

export type Mode = 'light' | 'dark'

export interface ModePalette {
  accent?: string
  accentFg?: string
  sidebar?: string
  panel?: string
  card?: string
  border?: string
}

export interface CustomThemeConfig {
  light: ModePalette
  dark: ModePalette
  radiusPreset?: string
  fontSans?: string
  fontMono?: string
}

export const DEFAULT_CONFIG: CustomThemeConfig = {
  light: {},
  dark: {},
  radiusPreset: 'default',
  fontSans: 'geist',
  fontMono: 'jetbrains'
}

export const ACCENT_PRESETS = [
  { name: 'Amber', light: '#cc8800', dark: '#fff383', lightFg: '#ffffff', darkFg: '#171717' },
  { name: 'Blue', light: '#2563eb', dark: '#60a5fa', lightFg: '#ffffff', darkFg: '#0a0f1c' },
  { name: 'Violet', light: '#7c3aed', dark: '#a78bfa', lightFg: '#ffffff', darkFg: '#100a1f' },
  { name: 'Emerald', light: '#059669', dark: '#34d399', lightFg: '#ffffff', darkFg: '#051a14' },
  { name: 'Rose', light: '#e11d48', dark: '#fb7185', lightFg: '#ffffff', darkFg: '#1f070d' },
  { name: 'Cyan', light: '#0891b2', dark: '#22d3ee', lightFg: '#ffffff', darkFg: '#04181e' },
  { name: 'Mono', light: '#171717', dark: '#f5f5f5', lightFg: '#ffffff', darkFg: '#171717' }
] as const

export const RADIUS_PRESETS: Record<string, { label: string, card: string, control: string }> = {
  none: { label: 'None', card: '0rem', control: '0rem' },
  sharp: { label: 'Sharp', card: '0.375rem', control: '0.25rem' },
  default: { label: 'Default', card: '0.75rem', control: '0.375rem' },
  rounded: { label: 'Rounded', card: '1rem', control: '0.625rem' },
  pill: { label: 'Soft', card: '1.25rem', control: '9999px' }
}

export const FONT_SANS_OPTIONS = [
  { value: 'geist', label: 'Geist', stack: '"Geist", ui-sans-serif, system-ui, sans-serif' },
  { value: 'inter', label: 'Inter', stack: '"Inter", ui-sans-serif, system-ui, sans-serif' },
  { value: 'system', label: 'System Sans', stack: 'ui-sans-serif, system-ui, -apple-system, sans-serif' }
]

export const FONT_MONO_OPTIONS = [
  { value: 'jetbrains', label: 'JetBrains Mono', stack: '"JetBrains Mono", ui-monospace, monospace' },
  { value: 'geist-mono', label: 'Geist Mono', stack: '"Geist Mono", ui-monospace, monospace' },
  { value: 'system', label: 'System Mono', stack: 'ui-monospace, SFMono-Regular, Menlo, monospace' }
]

function hexToRgba(hex: string, alpha: number): string | null {
  const clean = hex.trim().replace(/^#/, '')
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null
  const r = Number.parseInt(clean.slice(0, 2), 16)
  const g = Number.parseInt(clean.slice(2, 4), 16)
  const b = Number.parseInt(clean.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

export function getContrastFg(hex: string): string {
  const clean = hex.trim().replace(/^#/, '')
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return '#171717'
  const r = Number.parseInt(clean.slice(0, 2), 16)
  const g = Number.parseInt(clean.slice(2, 4), 16)
  const b = Number.parseInt(clean.slice(4, 6), 16)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance > 0.6 ? '#171717' : '#ffffff'
}

const SAFE_CSS_COLOR_RE = /^[#a-zA-Z0-9\s,./%()+-]{1,128}$/
const FORBIDDEN_CSS_TOKEN_RE = /(?:url|expression|@import|javascript|data)\s*\(/i

function sanitizeCssColor(value: string | undefined): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  if (!trimmed || trimmed.length > 128) return undefined
  if (!SAFE_CSS_COLOR_RE.test(trimmed)) return undefined
  if (FORBIDDEN_CSS_TOKEN_RE.test(trimmed)) return undefined
  return trimmed
}

function sanitizePalette(palette: Partial<ModePalette> | undefined): ModePalette {
  if (!palette || typeof palette !== 'object') return {}
  return {
    ...(sanitizeCssColor(palette.accent) ? { accent: sanitizeCssColor(palette.accent) } : {}),
    ...(sanitizeCssColor(palette.accentFg) ? { accentFg: sanitizeCssColor(palette.accentFg) } : {}),
    ...(sanitizeCssColor(palette.sidebar) ? { sidebar: sanitizeCssColor(palette.sidebar) } : {}),
    ...(sanitizeCssColor(palette.panel) ? { panel: sanitizeCssColor(palette.panel) } : {}),
    ...(sanitizeCssColor(palette.card) ? { card: sanitizeCssColor(palette.card) } : {}),
    ...(sanitizeCssColor(palette.border) ? { border: sanitizeCssColor(palette.border) } : {})
  }
}

export function loadConfig(): CustomThemeConfig {
  if (typeof window === 'undefined') return DEFAULT_CONFIG
  try {
    const raw = window.localStorage.getItem(THEME_BUILDER_KEY)
    if (!raw) return DEFAULT_CONFIG
    const parsed = JSON.parse(raw) as Partial<CustomThemeConfig>
    return {
      light: sanitizePalette(parsed.light),
      dark: sanitizePalette(parsed.dark),
      radiusPreset: parsed.radiusPreset && parsed.radiusPreset in RADIUS_PRESETS
        ? parsed.radiusPreset
        : 'default',
      fontSans: parsed.fontSans && FONT_SANS_OPTIONS.some((o) => o.value === parsed.fontSans)
        ? parsed.fontSans
        : 'geist',
      fontMono: parsed.fontMono && FONT_MONO_OPTIONS.some((o) => o.value === parsed.fontMono)
        ? parsed.fontMono
        : 'jetbrains'
    }
  } catch {
    return DEFAULT_CONFIG
  }
}

export function buildCssOutput(config: CustomThemeConfig): string {
  const rootLines: string[] = []
  const darkLines: string[] = []

  const pushPalette = (lines: string[], p: ModePalette, softAlpha: number) => {
    const accent = sanitizeCssColor(p.accent)
    if (accent) {
      lines.push(`  --openapi-accent: ${accent};`)
      const fg = sanitizeCssColor(p.accentFg) ?? getContrastFg(accent)
      lines.push(`  --openapi-accent-fg: ${fg};`)
      const soft = hexToRgba(accent, softAlpha)
        ?? `color-mix(in srgb, ${accent} ${Math.round(softAlpha * 100)}%, transparent)`
      lines.push(`  --openapi-accent-soft: ${soft};`)
    }
    const sidebar = sanitizeCssColor(p.sidebar)
    if (sidebar) lines.push(`  --openapi-sidebar: ${sidebar};`)
    const panel = sanitizeCssColor(p.panel)
    if (panel) lines.push(`  --openapi-panel: ${panel};`)
    const card = sanitizeCssColor(p.card)
    if (card) lines.push(`  --openapi-card: ${card};`)
    const border = sanitizeCssColor(p.border)
    if (border) lines.push(`  --openapi-border: ${border};`)
  }

  pushPalette(rootLines, config.light, 0.12)
  pushPalette(darkLines, config.dark, 0.14)

  if (config.radiusPreset && config.radiusPreset !== 'default') {
    const r = RADIUS_PRESETS[config.radiusPreset]
    if (r) {
      rootLines.push(`  --radius-card: ${r.card};`)
      rootLines.push(`  --radius-control: ${r.control};`)
    }
  }

  if (config.fontSans && config.fontSans !== 'geist') {
    const f = FONT_SANS_OPTIONS.find((o) => o.value === config.fontSans)
    if (f) rootLines.push(`  --font-sans: ${f.stack};`)
  }

  if (config.fontMono && config.fontMono !== 'jetbrains') {
    const f = FONT_MONO_OPTIONS.find((o) => o.value === config.fontMono)
    if (f) rootLines.push(`  --font-mono: ${f.stack};`)
  }

  const blocks: string[] = []
  if (rootLines.length > 0) {
    blocks.push(`:root {\n${rootLines.join('\n')}\n}`)
  }
  if (darkLines.length > 0) {
    blocks.push(`.dark {\n${darkLines.join('\n')}\n}`)
  }
  return blocks.join('\n\n')
}
