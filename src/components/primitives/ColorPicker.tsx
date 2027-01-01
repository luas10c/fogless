import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent
} from 'react'
import { cn } from '#/lib/cn'
import { Select } from '../Select'

import { clamp, formatColor, hsvToRgb, parseColor, roundAlpha, type ColorFormat, type ParsedColor } from '#/utils/color'
export { clamp, formatColor, hsvToRgb, parseColor, rgbToHsv, type ColorFormat, type ParsedColor } from '#/utils/color'

const ALL_FORMAT_OPTIONS: { value: ColorFormat, label: string }[] = [
  { value: 'hex', label: 'HEX' },
  { value: 'hex8', label: 'HEX8' },
  { value: 'rgb', label: 'RGB' },
  { value: 'rgba', label: 'RGBA' },
  { value: 'hsl', label: 'HSL' },
  { value: 'hsla', label: 'HSLA' },
  { value: 'oklch', label: 'OKLCH' }
]

const OPAQUE_FORMAT_OPTIONS: { value: ColorFormat, label: string }[] = [
  { value: 'hex', label: 'HEX' },
  { value: 'rgb', label: 'RGB' },
  { value: 'hsl', label: 'HSL' },
  { value: 'oklch', label: 'OKLCH' }
]

const PADDING = 12
const copyTimers = new Map<string, ReturnType<typeof setTimeout>>()

function sliderOffset(value: number, max: number): string {
  const ratio = clamp(value / max, 0, 1)
  const offsetPx = PADDING * (1 - 2 * ratio)
  return `calc(${(ratio * 100).toFixed(4)}% + ${offsetPx.toFixed(2)}px)`
}

interface Hsva {
  h: number
  s: number
  v: number
  a: number
}

function toHsva(parsed: ParsedColor | null, fallback: Hsva, allowAlpha = true): Hsva {
  if (!parsed) return allowAlpha ? fallback : { ...fallback, a: 1 }
  const next: Hsva = {
    h: Math.round(parsed.h),
    s: Math.round(parsed.s),
    v: Math.round(parsed.v),
    a: allowAlpha ? Math.round(parsed.a * 100) / 100 : 1
  }
  const preserveBase = next.a === 0 && (next.h === 0 || next.s === 0 || next.v === 0)
  return preserveBase ? { ...fallback, a: 0 } : next
}

function isSameHsva(a: Hsva, b: Hsva): boolean {
  const hueDiff = Math.min(Math.abs(a.h - b.h), 360 - Math.abs(a.h - b.h))
  return (
    hueDiff < 0.5
    && Math.abs(a.s - b.s) < 0.5
    && Math.abs(a.v - b.v) < 0.5
    && Math.abs(a.a - b.a) < 0.01
  )
}

export interface ColorPickerProps {
  color: string
  onChange?: (next: string) => void
  format?: ColorFormat
  onFormatChange?: (format: ColorFormat) => void
  showAlpha?: boolean
  className?: string
}

export function ColorPicker({
  color,
  onChange,
  format: controlledFormat,
  onFormatChange,
  showAlpha = true,
  className
}: ColorPickerProps) {
  const pickerId = useId()
  const satId = `${pickerId}-sat`
  const hueId = `${pickerId}-hue`
  const alphaId = `${pickerId}-alpha`

  const initialParsed = parseColor(color)
  const initialFormat = (() => {
    const parsedFormat = initialParsed?.format ?? 'hex'
    if (showAlpha) return parsedFormat
    if (parsedFormat === 'hex8') return 'hex'
    if (parsedFormat === 'rgba') return 'rgb'
    if (parsedFormat === 'hsla') return 'hsl'
    return parsedFormat
  })()

  const [internalFormat, setInternalFormat] = useState<ColorFormat>(initialFormat)
  const format = controlledFormat ?? internalFormat
  const [hsva, setHsva] = useState<Hsva>(() =>
    toHsva(initialParsed, { h: 320, s: 80, v: 95, a: 1 }, showAlpha))
  const [prevColorProp, setPrevColorProp] = useState(color)
  const [lastEmitted, setLastEmitted] = useState<string | null>(null)
  const [isInputFocused, setIsInputFocused] = useState(false)
  const [draftInput, setDraftInput] = useState(color)
  const [copied, setCopied] = useState(false)

  const hsvaRef = useRef(hsva)
  const formatRef = useRef(format)
  const lastEmittedRef = useRef<string | null>(lastEmitted)
  const onChangeRef = useRef(onChange)
  const dragControllerRef = useRef<AbortController | null>(null)

  if (color !== prevColorProp) {
    setPrevColorProp(color)
    if (color !== lastEmitted) {
      const parsed = parseColor(color, hsva.h)
      if (parsed) {
        const next = toHsva(parsed, hsva, showAlpha)
        if (!isSameHsva(next, hsva)) {
          setHsva(next)
        }
      }
      setDraftInput(color)
    }
  }

  useEffect(() => {
    hsvaRef.current = hsva
  }, [hsva])

  useEffect(() => {
    formatRef.current = format
  }, [format])

  useEffect(() => {
    lastEmittedRef.current = lastEmitted
  }, [lastEmitted])

  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  useEffect(() => {
    return () => {
      dragControllerRef.current?.abort()
      dragControllerRef.current = null
      const timer = copyTimers.get(pickerId)
      if (timer !== undefined) {
        clearTimeout(timer)
        copyTimers.delete(pickerId)
      }
    }
  }, [pickerId])

  const formatOptions = showAlpha ? ALL_FORMAT_OPTIONS : OPAQUE_FORMAT_OPTIONS
  const currentFormatted = formatColor(hsva.h, hsva.s, hsva.v, showAlpha ? hsva.a : 1, format)
  const displayedInput = isInputFocused ? draftInput : currentFormatted

  function commitHsva(next: Hsva, nextFormat: ColorFormat = formatRef.current) {
    const resolvedNext: Hsva = showAlpha ? next : { ...next, a: 1 }
    hsvaRef.current = resolvedNext
    setHsva(resolvedNext)
    const formatted = formatColor(
      resolvedNext.h,
      resolvedNext.s,
      resolvedNext.v,
      resolvedNext.a,
      nextFormat
    )
    if (formatted !== lastEmittedRef.current) {
      lastEmittedRef.current = formatted
      setLastEmitted(formatted)
      onChangeRef.current?.(formatted)
    }
  }

  function handleFormatChange(nextFormat: ColorFormat) {
    formatRef.current = nextFormat
    if (controlledFormat === undefined) {
      setInternalFormat(nextFormat)
    }
    onFormatChange?.(nextFormat)
    const cur = hsvaRef.current
    const formatted = formatColor(cur.h, cur.s, cur.v, showAlpha ? cur.a : 1, nextFormat)
    if (formatted !== lastEmittedRef.current) {
      lastEmittedRef.current = formatted
      setLastEmitted(formatted)
      onChangeRef.current?.(formatted)
    }
  }

  function handleInputChange(val: string) {
    setDraftInput(val)
    const parsed = parseColor(val, hsvaRef.current.h)
    if (!parsed) return
    const next = toHsva(parsed, hsvaRef.current, showAlpha)
    if (isSameHsva(next, hsvaRef.current)) return
    hsvaRef.current = next
    setHsva(next)
    lastEmittedRef.current = val
    setLastEmitted(val)
    onChangeRef.current?.(val)
  }

  async function handleCopy() {
    const existing = copyTimers.get(pickerId)
    if (existing !== undefined) clearTimeout(existing)

    try {
      await navigator.clipboard.writeText(currentFormatted)
      setCopied(true)
      copyTimers.set(
        pickerId,
        setTimeout(() => {
          setCopied(false)
          copyTimers.delete(pickerId)
        }, 2000)
      )
    } catch {
      setCopied(false)
    }
  }

  function updateSatFromPoint(el: HTMLElement, clientX: number, clientY: number) {
    const rect = el.getBoundingClientRect()
    const x = clamp(clientX - rect.left, 0, rect.width)
    const y = clamp(clientY - rect.top, 0, rect.height)
    const s = Math.round((x / (rect.width || 1)) * 100)
    const v = Math.round(100 - (y / (rect.height || 1)) * 100)
    const cur = hsvaRef.current
    if (Math.abs(s - cur.s) < 1 && Math.abs(v - cur.v) < 1) return
    commitHsva({ ...cur, s, v })
  }

  function updateHueFromPoint(el: HTMLElement, clientX: number) {
    const rect = el.getBoundingClientRect()
    const usableWidth = Math.max(1, rect.width - PADDING * 2)
    const x = clamp(clientX - rect.left - PADDING, 0, usableWidth)
    const h = clamp(Math.round((x / usableWidth) * 359), 0, 359)
    const cur = hsvaRef.current
    if (Math.abs(h - cur.h) < 1) return
    commitHsva({ ...cur, h })
  }

  function updateAlphaFromPoint(el: HTMLElement, clientX: number) {
    const rect = el.getBoundingClientRect()
    const usableWidth = Math.max(1, rect.width - PADDING * 2)
    const x = clamp(clientX - rect.left - PADDING, 0, usableWidth)
    const a = roundAlpha(x / usableWidth)
    const cur = hsvaRef.current
    if (Math.abs(a - cur.a) < 0.01) return
    commitHsva({ ...cur, a })
  }

  function startDrag(
    elementId: string,
    onPoint: (el: HTMLElement, clientX: number, clientY: number) => void
  ) {
    return (event: ReactPointerEvent<HTMLElement>) => {
      event.preventDefault()
      event.stopPropagation()
      const el = document.getElementById(elementId)
      if (!el) return

      dragControllerRef.current?.abort()
      const controller = new AbortController()
      dragControllerRef.current = controller

      const captureTarget = event.currentTarget
      captureTarget.setPointerCapture?.(event.pointerId)
      onPoint(el, event.clientX, event.clientY)

      const stopDrag = (endEvent: PointerEvent) => {
        captureTarget.releasePointerCapture?.(endEvent.pointerId)
        controller.abort()
        if (dragControllerRef.current === controller) {
          dragControllerRef.current = null
        }
      }

      window.addEventListener(
        'pointermove',
        (moveEvent) => {
          moveEvent.preventDefault()
          onPoint(el, moveEvent.clientX, moveEvent.clientY)
        },
        { passive: false, signal: controller.signal }
      )
      window.addEventListener('pointerup', stopDrag, { signal: controller.signal })
      window.addEventListener('pointercancel', stopDrag, { signal: controller.signal })
    }
  }

  function handleSatKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? 5 : 1
    let ds = 0
    let dv = 0
    switch (event.key) {
      case 'ArrowRight':
        ds = step
        break
      case 'ArrowLeft':
        ds = -step
        break
      case 'ArrowUp':
        dv = step
        break
      case 'ArrowDown':
        dv = -step
        break
      case 'Home':
        event.preventDefault()
        commitHsva({ ...hsvaRef.current, s: 0, v: 100 })
        return
      case 'End':
        event.preventDefault()
        commitHsva({ ...hsvaRef.current, s: 100, v: 0 })
        return
      default:
        return
    }
    event.preventDefault()
    const cur = hsvaRef.current
    commitHsva({
      ...cur,
      s: clamp(Math.round(cur.s + ds), 0, 100),
      v: clamp(Math.round(cur.v + dv), 0, 100)
    })
  }

  function handleHueKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? 15 : 1
    const cur = hsvaRef.current
    let nextH: number
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowUp':
        nextH = clamp(cur.h + step, 0, 359)
        break
      case 'ArrowLeft':
      case 'ArrowDown':
        nextH = clamp(cur.h - step, 0, 359)
        break
      case 'Home':
        nextH = 0
        break
      case 'End':
        nextH = 359
        break
      default:
        return
    }
    event.preventDefault()
    commitHsva({ ...cur, h: nextH })
  }

  function handleAlphaKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? 0.1 : 0.01
    const cur = hsvaRef.current
    let nextA: number
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowUp':
        nextA = roundAlpha(cur.a + step)
        break
      case 'ArrowLeft':
      case 'ArrowDown':
        nextA = roundAlpha(cur.a - step)
        break
      case 'Home':
        nextA = 0
        break
      case 'End':
        nextA = 1
        break
      default:
        return
    }
    event.preventDefault()
    commitHsva({ ...cur, a: nextA })
  }

  const hueColor = `hsl(${hsva.h}, 100%, 50%)`
  const rgb = hsvToRgb(hsva.h, hsva.s, hsva.v)
  const effectiveAlpha = showAlpha ? roundAlpha(hsva.a) : 1
  const currentHex = formatColor(hsva.h, hsva.s, hsva.v, 1, 'hex')
  const rgbaPreview = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${effectiveAlpha})`
  const previewBg = `linear-gradient(${rgbaPreview}, ${rgbaPreview}), repeating-conic-gradient(#ccc 0% 25%, #fff 0% 50%) 0 0 / 12px 12px`

  return (
    <div
      data-slot="color-picker"
      className={cn(
        'flex w-80 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xl',
        className
      )}
    >
      <div
        id={satId}
        onPointerDown={startDrag(satId, updateSatFromPoint)}
        className="relative h-45 w-full cursor-crosshair touch-none overflow-hidden select-none"
        style={{ backgroundColor: hueColor }}
      >
        <div className="absolute inset-0 overflow-hidden">
          <div
            className="absolute inset-0"
            style={{ background: 'linear-gradient(to right, #fff, transparent)' }}
          />
          <div
            className="absolute inset-0"
            style={{ background: 'linear-gradient(to top, #000, transparent)' }}
          />
        </div>
        <div
          role="slider"
          tabIndex={0}
          aria-label="Saturation"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(hsva.s)}
          aria-valuetext={`${Math.round(hsva.s)}%`}
          aria-orientation="horizontal"
          onKeyDown={handleSatKeyDown}
          onPointerDown={startDrag(satId, updateSatFromPoint)}
          className="group absolute flex size-11 -translate-1/2 cursor-crosshair touch-none items-center justify-center rounded-full outline-none select-none"
          style={{
            left: `calc(10px + (${hsva.s}% - 20px * (${hsva.s} / 100)))`,
            top: `calc(10px + (${100 - hsva.v}% - 20px * (${100 - hsva.v} / 100)))`
          }}
        >
          <div
            className="pointer-events-none size-5 rounded-full border-2 border-white shadow-md group-focus-visible:ring-2 group-focus-visible:ring-white/90 group-focus-visible:ring-offset-1 group-focus-visible:ring-offset-black/40"
            style={{
              backgroundColor: currentHex,
              boxShadow: '0 1px 6px rgba(0,0,0,0.35), 0 0 0 1px rgba(0,0,0,0.12)'
            }}
          />
        </div>
      </div>

      <div className="space-y-2 pt-3">
        <div
          id={hueId}
          role="slider"
          tabIndex={0}
          aria-label="Hue"
          aria-valuemin={0}
          aria-valuemax={359}
          aria-valuenow={Math.round(hsva.h)}
          aria-valuetext={`${Math.round(hsva.h)}°`}
          onKeyDown={handleHueKeyDown}
          onPointerDown={startDrag(hueId, updateHueFromPoint)}
          className="group relative h-6 w-full cursor-pointer touch-none px-3 outline-none select-none"
        >
          <div
            className="absolute inset-x-3 inset-y-1.5 overflow-hidden rounded-full"
            style={{
              background:
                'linear-gradient(to right, hsl(0,100%,50%) 0%, hsl(60,100%,50%) 17%, hsl(120,100%,50%) 33%, hsl(180,100%,50%) 50%, hsl(240,100%,50%) 67%, hsl(300,100%,50%) 83%, hsl(360,100%,50%) 100%)'
            }}
          />
          <div
            className="pointer-events-none absolute top-1/2 size-5 -translate-1/2 rounded-full border-2 border-white shadow-md group-focus-visible:ring-2 group-focus-visible:ring-accent"
            style={{
              left: sliderOffset(hsva.h, 359),
              backgroundColor: hueColor,
              boxShadow: '0 1px 6px rgba(0,0,0,0.35), 0 0 0 1px rgba(0,0,0,0.12)'
            }}
          />
        </div>

        {showAlpha && (
          <div
            id={alphaId}
            role="slider"
            tabIndex={0}
            aria-label="Alpha"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(effectiveAlpha * 100)}
            aria-valuetext={`${Math.round(effectiveAlpha * 100)}%`}
            onKeyDown={handleAlphaKeyDown}
            onPointerDown={startDrag(alphaId, updateAlphaFromPoint)}
            className="group relative h-6 w-full cursor-pointer touch-none px-3 outline-none select-none"
          >
            <div
              className="absolute inset-x-3 inset-y-1.5 overflow-hidden rounded-full"
              style={{
                background: `linear-gradient(to right, transparent, ${currentHex}), repeating-conic-gradient(#d1d5db 0% 25%, #fff 0% 50%) 0 0 / 10px 10px`
              }}
            />
            <div
              className="pointer-events-none absolute top-1/2 size-5 -translate-1/2 rounded-full border-2 border-white shadow-md group-focus-visible:ring-2 group-focus-visible:ring-accent"
              style={{
                left: sliderOffset(effectiveAlpha, 1),
                background: previewBg,
                boxShadow: '0 1px 6px rgba(0,0,0,0.35), 0 0 0 1px rgba(0,0,0,0.12)'
              }}
            />
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3 bg-card p-3">
        <div className="flex items-center gap-3">
          <div
            className="size-9 shrink-0 rounded-lg border border-border shadow-sm"
            style={{ background: previewBg }}
            aria-hidden
          />
          <div className="flex min-w-0 flex-1 flex-col justify-center">
            <span
              className="truncate font-mono text-xs font-semibold tracking-tight text-foreground select-all"
              title={currentFormatted}
            >
              {currentFormatted}
            </span>
            <span className="text-[11px] text-muted">
              {`H ${Math.round(hsva.h)}° · S ${Math.round(hsva.s)}% · V ${Math.round(hsva.v)}%`}
              {showAlpha ? ` · A ${Math.round(effectiveAlpha * 100)}%` : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="shrink-0 cursor-pointer rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-hover"
          >
            {copied ? '✓ Copied' : 'Copy'}
          </button>
        </div>

        <div className="flex min-w-0 items-center gap-2">
          <div className="w-24 shrink-0">
            <Select.Root
              value={format}
              onValueChange={(value) => handleFormatChange(value as ColorFormat)}
            >
              <Select.Trigger aria-label="Color format" className="h-8 w-full text-xs">
                <Select.Value fallbackLabel={format.toUpperCase()} />
              </Select.Trigger>
              <Select.Content align="start">
                {formatOptions.map((opt) => (
                  <Select.Item key={opt.value} value={opt.value} label={opt.label}>
                    {opt.label}
                  </Select.Item>
                ))}
              </Select.Content>
            </Select.Root>
          </div>
          <input
            type="text"
            value={displayedInput}
            onFocus={() => {
              setDraftInput(currentFormatted)
              setIsInputFocused(true)
            }}
            onBlur={() => {
              setIsInputFocused(false)
              setDraftInput(currentFormatted)
            }}
            onChange={(event) => handleInputChange(event.target.value)}
            className="h-8 min-w-0 flex-1 rounded-md border border-border bg-card-elevated px-2.5 font-mono text-xs text-foreground shadow-xs outline-none focus:border-border-strong"
            aria-label="Color value"
            spellCheck={false}
          />
        </div>
      </div>
    </div>
  )
}
