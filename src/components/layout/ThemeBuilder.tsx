import { AnimatePresence, motion } from 'motion/react'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { ReactComponent as CheckIcon } from '#/assets/check.svg'
import { ReactComponent as CopyIcon } from '#/assets/copy.svg'
import { ReactComponent as DownloadSimpleIcon } from '#/assets/download-simple.svg'
import { ReactComponent as XIcon } from '#/assets/x.svg'
import { cn } from '#/lib/cn'
import { Popover } from '../Popover'
import { Button } from '../primitives/Button'
import type { ColorFormat } from '../primitives/ColorPicker'

const ColorPicker = lazy(() =>
  import('../primitives/ColorPicker').then((m) => ({ default: m.ColorPicker })))
import { IconButton } from '../primitives/IconButton'
import { Input } from '../primitives/Input'
import { Scrollable } from '../primitives/Scrollable'
import { Select } from '../Select'
import { ThemeSwitch } from './ThemeSwitch'

import { ACCENT_PRESETS, buildCssOutput, DEFAULT_CONFIG, FONT_MONO_OPTIONS, FONT_SANS_OPTIONS, getContrastFg, loadConfig, RADIUS_PRESETS, STYLE_ELEMENT_ID, THEME_BUILDER_KEY, type CustomThemeConfig, type Mode, type ModePalette } from '#/utils/theme-builder'

function ColorRow({
  label,
  value,
  fallback,
  format,
  onFormatChange,
  onChange,
  onClear
}: {
  label: string
  value?: string
  fallback: string
  format: ColorFormat
  onFormatChange: (format: ColorFormat) => void
  onChange: (color: string) => void
  onClear: () => void
}) {
  const effective = value?.trim() || fallback
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs text-muted">{label}</span>
      <div className="flex items-center gap-1.5">
        <Popover.Root>
          <Popover.Trigger asChild>
            <button
              type="button"
              aria-label={label}
              className="size-7 shrink-0 cursor-pointer rounded-md border border-border transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              style={{ backgroundColor: effective }}
            />
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content align="end" className="w-auto border-0 bg-transparent p-0 shadow-none">
              <Suspense fallback={<div className="size-64 rounded-xl border border-border bg-card" />}>
                <ColorPicker
                  color={effective}
                  format={format}
                  onFormatChange={onFormatChange}
                  showAlpha={false}
                  onChange={onChange}
                />
              </Suspense>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
        <div className="w-24">
          <Input
            value={value ?? ''}
            placeholder={fallback}
            aria-label={`${label} hex`}
            className="h-7 px-2 font-mono text-xs"
            onChange={(e) => onChange(e.target.value)}
          />
        </div>
        {value
          ? (
              <button
                type="button"
                onClick={onClear}
                aria-label={`Reset ${label}`}
                className="cursor-pointer rounded px-1 py-0.5 text-[11px] text-muted hover:text-foreground"
              >
                ×
              </button>
            )
          : <span className="w-4" />}
      </div>
    </div>
  )
}

export interface ThemeBuilderProps {
  open: boolean
  onClose: () => void
}

export function ThemeBuilder({ open, onClose }: ThemeBuilderProps) {
  const [config, setConfig] = useState<CustomThemeConfig>(loadConfig)
  const [editMode, setEditMode] = useState<Mode>(() => {
    if (typeof document === 'undefined') return 'dark'
    return document.documentElement.classList.contains('dark') ? 'dark' : 'light'
  })
  const [copied, setCopied] = useState(false)
  const [colorFormat, setColorFormat] = useState<ColorFormat>('hex')
  const copyTimerRef = useRef<number | null>(null)

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        event.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
    }
  }, [])

  const cssOutput = useMemo(() => buildCssOutput(config), [config])

  // Apply live preview CSS into <head> and persist draft
  useEffect(() => {
    if (typeof document === 'undefined') return
    let styleEl = document.getElementById(STYLE_ELEMENT_ID) as HTMLStyleElement | null
    if (cssOutput) {
      if (!styleEl) {
        styleEl = document.createElement('style')
        styleEl.id = STYLE_ELEMENT_ID
        document.head.appendChild(styleEl)
      }
      styleEl.textContent = cssOutput
    } else if (styleEl) {
      styleEl.remove()
    }
    try {
      if (cssOutput) {
        window.localStorage.setItem(THEME_BUILDER_KEY, JSON.stringify(config))
      } else {
        window.localStorage.removeItem(THEME_BUILDER_KEY)
      }
    } catch {
      return
    }
  }, [config, cssOutput])

  const palette = config[editMode]
  const updateMode = (patch: Partial<ModePalette>) => {
    setConfig((prev) => ({
      ...prev,
      [editMode]: { ...prev[editMode], ...patch }
    }))
  }
  const clearModeKey = (key: keyof ModePalette) => {
    setConfig((prev) => {
      const next = { ...prev[editMode] }
      delete next[key]
      return { ...prev, [editMode]: next }
    })
  }

  const handleApplyPreset = (preset: (typeof ACCENT_PRESETS)[number]) => {
    setConfig((prev) => ({
      ...prev,
      light: { ...prev.light, accent: preset.light, accentFg: preset.lightFg },
      dark: { ...prev.dark, accent: preset.dark, accentFg: preset.darkFg }
    }))
  }

  const handleReset = () => {
    setConfig(DEFAULT_CONFIG)
  }

  const handleCopy = async () => {
    const text = cssOutput || '/* Default theme — no overrides yet */'
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
      copyTimerRef.current = window.setTimeout(() => {
        copyTimerRef.current = null
        setCopied(false)
      }, 1400)
    } catch {
      setCopied(false)
    }
  }

  const handleDownload = () => {
    const text = `${cssOutput || '/* Default theme — no overrides yet */'}\n`
    const blob = new Blob([text], { type: 'text/css;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'theme.css'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <AnimatePresence>
      {open
        ? (
            <motion.aside
              key="theme-builder-panel"
              role="dialog"
              aria-label="Theme Builder"
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 24 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="fixed inset-y-4 right-4 z-50 flex w-md max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-xl border border-border-strong bg-card shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <div>
                  <h2 className="m-0 text-sm font-semibold text-foreground">Theme Builder</h2>
                  <p className="m-0 text-[11px] text-muted">Live preview · Export theme.css</p>
                </div>
                <IconButton label="Close Theme Builder" size="sm" onClick={onClose}>
                  <XIcon width={15} height={15} aria-hidden="true" focusable="false" />
                </IconButton>
              </div>

              <Scrollable className="min-h-0 flex-1">
                <div className="flex min-h-full flex-col gap-5 p-4">
                  {/* Live mode switch */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-foreground">Preview mode</span>
                    <ThemeSwitch
                      variant="labeled"
                      label="Theme"
                      labels={{ system: 'System', light: 'Light', dark: 'Dark' }}
                    />
                  </div>

                  {/* Brand presets */}
                  <div>
                    <div className="mb-2 text-xs font-medium text-foreground">Brand presets</div>
                    <div className="flex flex-wrap gap-1.5">
                      {ACCENT_PRESETS.map((preset) => (
                        <button
                          key={preset.name}
                          type="button"
                          onClick={() => handleApplyPreset(preset)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border bg-card-elevated px-2 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-border-strong hover:bg-hover"
                        >
                          <span
                            className="size-2.5 rounded-full border border-border"
                            style={{ backgroundColor: editMode === 'dark' ? preset.dark : preset.light }}
                          />
                          <span>{preset.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Mode palette editor */}
                  <div>
                    <div className="mb-2.5 flex items-center justify-between">
                      <span className="text-xs font-medium text-foreground">Colors</span>
                      <div className="inline-flex rounded-md bg-secondary p-0.5 text-[11px]">
                        {(['light', 'dark'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setEditMode(m)}
                            className={cn(
                              'cursor-pointer rounded px-2 py-0.5 font-medium capitalize transition-colors',
                              editMode === m
                                ? 'bg-card-elevated text-foreground shadow-xs'
                                : 'text-muted hover:text-foreground'
                            )}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      <ColorRow
                        label="Primary"
                        value={palette.accent}
                        fallback={editMode === 'dark' ? '#fff383' : '#cc8800'}
                        format={colorFormat}
                        onFormatChange={setColorFormat}
                        onChange={(v) => updateMode({ accent: v, accentFg: getContrastFg(v) })}
                        onClear={() => {
                          clearModeKey('accent')
                          clearModeKey('accentFg')
                        }}
                      />
                      <ColorRow
                        label="Sidebar"
                        value={palette.sidebar}
                        fallback={editMode === 'dark' ? '#191919' : '#f1f1f1'}
                        format={colorFormat}
                        onFormatChange={setColorFormat}
                        onChange={(v) => updateMode({ sidebar: v })}
                        onClear={() => clearModeKey('sidebar')}
                      />
                      <ColorRow
                        label="Panel"
                        value={palette.panel}
                        fallback={editMode === 'dark' ? '#121212' : '#f5f5f5'}
                        format={colorFormat}
                        onFormatChange={setColorFormat}
                        onChange={(v) => updateMode({ panel: v })}
                        onClear={() => clearModeKey('panel')}
                      />
                      <ColorRow
                        label="Card"
                        value={palette.card}
                        fallback={editMode === 'dark' ? '#191919' : '#f1f1f1'}
                        format={colorFormat}
                        onFormatChange={setColorFormat}
                        onChange={(v) => updateMode({ card: v })}
                        onClear={() => clearModeKey('card')}
                      />
                    </div>
                  </div>

                  {/* Border radius */}
                  <div>
                    <div className="mb-2 text-xs font-medium text-foreground">Radius</div>
                    <div className="grid grid-cols-5 gap-1">
                      {Object.entries(RADIUS_PRESETS).map(([key, item]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setConfig((prev) => ({ ...prev, radiusPreset: key }))}
                          className={cn(
                            'cursor-pointer rounded-md border px-1 py-1.5 text-[11px] font-medium transition-colors',
                            config.radiusPreset === key
                              ? 'border-primary bg-accent-soft text-foreground'
                              : 'border-border bg-card-elevated text-muted hover:text-foreground'
                          )}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Typography */}
                  <div className="flex flex-col gap-2.5">
                    <div className="text-xs font-medium text-foreground">Typography</div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-muted">Sans</span>
                      <Select.Root
                        value={config.fontSans ?? 'geist'}
                        onValueChange={(v) => setConfig((prev) => ({ ...prev, fontSans: v }))}
                      >
                        <Select.Trigger aria-label="Sans font" className="w-36 text-xs">
                          <Select.Value fallbackLabel="Geist" />
                        </Select.Trigger>
                        <Select.Content align="end">
                          {FONT_SANS_OPTIONS.map((f) => (
                            <Select.Item key={f.value} value={f.value} label={f.label}>
                              {f.label}
                            </Select.Item>
                          ))}
                        </Select.Content>
                      </Select.Root>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-muted">Mono</span>
                      <Select.Root
                        value={config.fontMono ?? 'jetbrains'}
                        onValueChange={(v) => setConfig((prev) => ({ ...prev, fontMono: v }))}
                      >
                        <Select.Trigger aria-label="Mono font" className="w-36 text-xs">
                          <Select.Value fallbackLabel="JetBrains Mono" />
                        </Select.Trigger>
                        <Select.Content align="end">
                          {FONT_MONO_OPTIONS.map((f) => (
                            <Select.Item key={f.value} value={f.value} label={f.label}>
                              {f.label}
                            </Select.Item>
                          ))}
                        </Select.Content>
                      </Select.Root>
                    </div>
                  </div>

                  {/* Generated CSS preview */}
                  <div className="flex min-h-0 flex-1 flex-col">
                    <div className="mb-1.5 text-xs font-medium text-foreground">Generated CSS</div>
                    <div className="min-h-36 flex-1 overflow-hidden rounded-lg border border-border bg-panel">
                      <Scrollable overflowX="scroll" overflowY="scroll" className="size-full">
                        <pre className="m-0 min-h-full w-max min-w-full p-2.5 font-mono text-[11px] leading-relaxed text-foreground">
                          {cssOutput || '/* Customize above to generate theme.css */'}
                        </pre>
                      </Scrollable>
                    </div>
                  </div>
                </div>
              </Scrollable>

              <div className="flex items-center justify-between gap-2 border-t border-border px-4 py-3">
                <Button size="sm" variant="ghost" onClick={handleReset} disabled={!cssOutput}>
                  Reset
                </Button>
                <div className="flex items-center gap-1.5">
                  <Button size="sm" variant="secondary" onClick={handleCopy}>
                    {copied
                      ? <CheckIcon width={13} height={13} aria-hidden="true" className="text-method-get" />
                      : <CopyIcon width={13} height={13} aria-hidden="true" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </Button>
                  <Button size="sm" variant="primary" onClick={handleDownload}>
                    <DownloadSimpleIcon width={13} height={13} aria-hidden="true" focusable="false" />
                    <span>Download theme.css</span>
                  </Button>
                </div>
              </div>
            </motion.aside>
          )
        : null}
    </AnimatePresence>
  )
}
