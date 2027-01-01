export type ColorFormat =
  | 'hex'
  | 'hex8'
  | 'rgb'
  | 'rgba'
  | 'hsl'
  | 'hsla'
  | 'oklch'
  | 'display-p3'

export interface ParsedColor {
  h: number
  s: number
  v: number
  a: number
  format: ColorFormat
}

export function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val))
}

export function hsvToRgb(h: number, s: number, v: number): { r: number, g: number, b: number } {
  const normalizedH = ((h % 360) + 360) % 360
  const sn = clamp(s, 0, 100) / 100
  const vn = clamp(v, 0, 100) / 100
  const c = vn * sn
  const sector = normalizedH / 60
  const x = c * (1 - Math.abs((sector % 2) - 1))
  let r1 = 0
  let g1 = 0
  let b1 = 0
  if (sector >= 0 && sector < 1) {
    r1 = c
    g1 = x
  } else if (sector >= 1 && sector < 2) {
    r1 = x
    g1 = c
  } else if (sector >= 2 && sector < 3) {
    g1 = c
    b1 = x
  } else if (sector >= 3 && sector < 4) {
    g1 = x
    b1 = c
  } else if (sector >= 4 && sector < 5) {
    r1 = x
    b1 = c
  } else {
    r1 = c
    b1 = x
  }
  const m = vn - c
  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255)
  }
}

export function rgbToHsv(
  r: number,
  g: number,
  b: number,
  fallbackHue = 0
): { h: number, s: number, v: number } {
  const rn = clamp(r, 0, 255) / 255
  const gn = clamp(g, 0, 255) / 255
  const bn = clamp(b, 0, 255) / 255
  const max = Math.max(rn, gn, bn)
  const diff = max - Math.min(rn, gn, bn)
  let h = fallbackHue
  if (diff !== 0) {
    h
      = max === rn
        ? 60 * (((gn - bn) / diff) % 6)
        : max === gn
          ? 60 * ((bn - rn) / diff + 2)
          : 60 * ((rn - gn) / diff + 4)
  }
  if (h < 0) h += 360
  const s = max === 0 ? 0 : (diff / max) * 100
  const v = max * 100
  return { h, s, v }
}

function rgbToHsl(r: number, g: number, b: number) {
  const rn = clamp(r, 0, 255) / 255
  const gn = clamp(g, 0, 255) / 255
  const bn = clamp(b, 0, 255) / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const l = (max + min) / 2
  let h = 0
  let s = 0
  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    h = max === rn
      ? (gn - bn) / d + (gn < bn ? 6 : 0)
      : max === gn
        ? (bn - rn) / d + 2
        : (rn - gn) / d + 4
    h *= 60
  }
  return { h, s: s * 100, l: l * 100, a: 1 }
}

function hslToRgb(h: number, s: number, l: number) {
  const normalizedH = ((h % 360) + 360) % 360
  const sn = clamp(s, 0, 100) / 100
  const ln = clamp(l, 0, 100) / 100
  const c = (1 - Math.abs(2 * ln - 1)) * sn
  const sector = normalizedH / 60
  const x = c * (1 - Math.abs((sector % 2) - 1))
  let r1 = 0
  let g1 = 0
  let b1 = 0
  if (sector >= 0 && sector < 1) {
    r1 = c
    g1 = x
  } else if (sector >= 1 && sector < 2) {
    r1 = x
    g1 = c
  } else if (sector >= 2 && sector < 3) {
    g1 = c
    b1 = x
  } else if (sector >= 3 && sector < 4) {
    g1 = x
    b1 = c
  } else if (sector >= 4 && sector < 5) {
    r1 = x
    b1 = c
  } else {
    r1 = c
    b1 = x
  }
  const m = ln - c / 2
  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255)
  }
}

function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

function linearToSrgb(c: number): number {
  const clamped = clamp(c, 0, 1)
  return clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * clamped ** (1 / 2.4) - 0.055
}

function rgbToOklch(r: number, g: number, b: number): { l: number, c: number, h: number } {
  const lr = srgbToLinear(clamp(r, 0, 255) / 255)
  const lg = srgbToLinear(clamp(g, 0, 255) / 255)
  const lb = srgbToLinear(clamp(b, 0, 255) / 255)

  const l_ = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
  const m_ = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
  const s_ = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)

  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_
  const a = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_
  const bk = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_

  const C = Math.hypot(a, bk)
  let H = (Math.atan2(bk, a) * 180) / Math.PI
  if (H < 0) H += 360

  return { l: clamp(L, 0, 1), c: C, h: C < 0.0001 ? 0 : H }
}

function oklchToRgb(l: number, c: number, h: number): { r: number, g: number, b: number } {
  const rad = (h * Math.PI) / 180
  const a = c * Math.cos(rad)
  const bk = c * Math.sin(rad)

  const l_ = l + 0.3963377774 * a + 0.2158037573 * bk
  const m_ = l - 0.1055613458 * a - 0.0638541728 * bk
  const s_ = l - 0.0894841775 * a - 1.291485548 * bk

  const l3 = l_ * l_ * l_
  const m3 = m_ * m_ * m_
  const s3 = s_ * s_ * s_

  const lr = +4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3
  const lg = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3
  const lb = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3

  return {
    r: Math.round(linearToSrgb(lr) * 255),
    g: Math.round(linearToSrgb(lg) * 255),
    b: Math.round(linearToSrgb(lb) * 255)
  }
}

function parseHex(hex: string): { r: number, g: number, b: number, a: number, hasAlpha: boolean } | null {
  const raw = hex.replace('#', '').trim()
  const hasAlpha = raw.length === 4 || raw.length === 8
  let clean = raw
  if (clean.length === 3 || clean.length === 4) {
    clean = clean
      .split('')
      .map((ch) => ch + ch)
      .join('')
  }
  if (clean.length === 6) {
    const r = Number.parseInt(clean.slice(0, 2), 16)
    const g = Number.parseInt(clean.slice(2, 4), 16)
    const b = Number.parseInt(clean.slice(4, 6), 16)
    return [r, g, b].some(Number.isNaN) ? null : { r, g, b, a: 1, hasAlpha: false }
  }
  if (clean.length === 8) {
    const r = Number.parseInt(clean.slice(0, 2), 16)
    const g = Number.parseInt(clean.slice(2, 4), 16)
    const b = Number.parseInt(clean.slice(4, 6), 16)
    const a = Number.parseInt(clean.slice(6, 8), 16)
    return [r, g, b, a].some(Number.isNaN)
      ? null
      : { r, g, b, a: a === 255 ? 1 : a === 0 ? 0 : a / 255, hasAlpha }
  }
  return null
}

export function roundAlpha(a: number): number {
  const c = clamp(a, 0, 1)
  if (c >= 0.995) return 1
  if (c <= 0.005) return 0
  return Number(c.toFixed(2))
}

function formatHex(r: number, g: number, b: number, a = 1, forceAlpha = false): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0')
  const base = `#${toHex(r)}${toHex(g)}${toHex(b)}`
  const ac = clamp(a, 0, 1)
  const alphaByte = Math.round((ac >= 0.995 ? 1 : ac <= 0.005 ? 0 : ac) * 255)
  return forceAlpha || alphaByte < 255 ? `${base}${toHex(alphaByte)}` : base
}

export function parseColor(input: string, fallbackHue = 0): ParsedColor | null {
  const trimmed = input.trim()
  if (/^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(trimmed)) {
    const hex = parseHex(trimmed)
    if (!hex) return null
    const hsv = rgbToHsv(hex.r, hex.g, hex.b, fallbackHue)
    return {
      h: hsv.h,
      s: hsv.s,
      v: hsv.v,
      a: hex.a,
      format: hex.hasAlpha ? 'hex8' : 'hex'
    }
  }

  let match = trimmed.match(
    /^(rgba?)\(\s*([\d.]+%?)\s*(?:,\s*|\s+)\s*([\d.]+%?)\s*(?:,\s*|\s+)\s*([\d.]+%?)(?:\s*(?:,|\/)\s*([\d.]+%?))?\s*\)$/i
  )
  if (match) {
    const comp = (raw: string) =>
      raw.endsWith('%') ? Math.round((Number.parseFloat(raw) / 100) * 255) : Number.parseInt(raw, 10)
    const r = comp(match[2])
    const g = comp(match[3])
    const b = comp(match[4])
    let a = 1
    if (match[5] !== undefined) {
      const rawA = match[5].trim()
      a = rawA.endsWith('%') ? Number.parseFloat(rawA) / 100 : Number.parseFloat(rawA)
    }
    const hsv = rgbToHsv(r, g, b, fallbackHue)
    return {
      h: hsv.h,
      s: hsv.s,
      v: hsv.v,
      a: clamp(a, 0, 1),
      format: match[1].toLowerCase() === 'rgba' ? 'rgba' : 'rgb'
    }
  }

  match = trimmed.match(
    /^(hsla?|hlsa)\(\s*([\d.]+(?:deg|turn|rad|grad)?)\s*(?:,\s*|\s+)\s*([\d.]+)%?\s*(?:,\s*|\s+)\s*([\d.]+)%?(?:\s*(?:,|\/)\s*([\d.]+%?))?\s*\)$/i
  )
  if (match) {
    let hue = Number.parseFloat(match[2])
    if (match[2].endsWith('turn')) hue = Number.parseFloat(match[2]) * 360
    else if (match[2].endsWith('rad')) hue = (Number.parseFloat(match[2]) * 180) / Math.PI
    else if (match[2].endsWith('grad')) hue = (Number.parseFloat(match[2]) * 360) / 400
    const normalizedH = ((hue % 360) + 360) % 360
    const s = Number.parseFloat(match[3])
    const l = Number.parseFloat(match[4])
    let a = 1
    if (match[5] !== undefined) {
      const rawA = match[5].trim()
      a = rawA.endsWith('%') ? Number.parseFloat(rawA) / 100 : Number.parseFloat(rawA)
    }
    const resolvedH
      = (s === 0 || l === 0 || l === 100) && normalizedH === 0 && fallbackHue !== 0
        ? fallbackHue
        : normalizedH
    const rgb = hslToRgb(normalizedH, s, l)
    const hsv = rgbToHsv(rgb.r, rgb.g, rgb.b, resolvedH)
    return {
      h: hsv.h,
      s: hsv.s,
      v: hsv.v,
      a: clamp(a, 0, 1),
      format: match[1].toLowerCase() === 'hsla' ? 'hsla' : 'hsl'
    }
  }

  match = trimmed.match(
    /^oklch\(\s*([\d.]+%?)\s*(?:,\s*|\s+)\s*([\d.]+%?)\s*(?:,\s*|\s+)\s*([\d.]+(?:deg|turn|rad|grad)?)(?:\s*(?:,|\/)\s*([\d.]+%?))?\s*\)$/i
  )
  if (match) {
    const l = match[1].endsWith('%') ? Number.parseFloat(match[1]) / 100 : Number.parseFloat(match[1])
    const c = match[2].endsWith('%') ? (Number.parseFloat(match[2]) / 100) * 0.4 : Number.parseFloat(match[2])
    let h = Number.parseFloat(match[3])
    if (match[3].endsWith('turn')) h = Number.parseFloat(match[3]) * 360
    else if (match[3].endsWith('rad')) h = (Number.parseFloat(match[3]) * 180) / Math.PI
    else if (match[3].endsWith('grad')) h = (Number.parseFloat(match[3]) * 360) / 400
    let a = 1
    if (match[4] !== undefined) {
      const rawA = match[4].trim()
      a = rawA.endsWith('%') ? Number.parseFloat(rawA) / 100 : Number.parseFloat(rawA)
    }
    const normalizedH = ((h % 360) + 360) % 360
    const rgb = oklchToRgb(clamp(l, 0, 1), Math.max(0, c), normalizedH)
    const hsv = rgbToHsv(rgb.r, rgb.g, rgb.b, normalizedH)
    return { h: hsv.h, s: hsv.s, v: hsv.v, a: clamp(a, 0, 1), format: 'oklch' }
  }

  match = trimmed.match(
    /^color\(\s*display-p3\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+%?))?\s*\)$/i
  )
  if (match) {
    const r = Math.round(clamp(Number.parseFloat(match[1]), 0, 1) * 255)
    const g = Math.round(clamp(Number.parseFloat(match[2]), 0, 1) * 255)
    const b = Math.round(clamp(Number.parseFloat(match[3]), 0, 1) * 255)
    let a = 1
    if (match[4] !== undefined) {
      const rawA = match[4].trim()
      a = rawA.endsWith('%') ? Number.parseFloat(rawA) / 100 : Number.parseFloat(rawA)
    }
    const hsv = rgbToHsv(r, g, b, fallbackHue)
    return { h: hsv.h, s: hsv.s, v: hsv.v, a: clamp(a, 0, 1), format: 'display-p3' }
  }

  return null
}

export function formatColor(h: number, s: number, v: number, a: number, format: ColorFormat): string {
  const rgb = hsvToRgb(h, s, v)
  const alpha = roundAlpha(a)
  switch (format) {
    case 'hex':
      return formatHex(rgb.r, rgb.g, rgb.b, alpha, alpha < 1)
    case 'hex8':
      return formatHex(rgb.r, rgb.g, rgb.b, alpha, true)
    case 'rgb':
      return alpha < 1
        ? `rgba(${Math.round(rgb.r)}, ${Math.round(rgb.g)}, ${Math.round(rgb.b)}, ${alpha})`
        : `rgb(${Math.round(rgb.r)}, ${Math.round(rgb.g)}, ${Math.round(rgb.b)})`
    case 'rgba':
      return `rgba(${Math.round(rgb.r)}, ${Math.round(rgb.g)}, ${Math.round(rgb.b)}, ${alpha})`
    case 'hsl': {
      const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b)
      return alpha < 1
        ? `hsla(${Math.round(hsl.h)}, ${Math.round(hsl.s)}%, ${Math.round(hsl.l)}%, ${alpha})`
        : `hsl(${Math.round(hsl.h)}, ${Math.round(hsl.s)}%, ${Math.round(hsl.l)}%)`
    }
    case 'hsla': {
      const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b)
      return `hsla(${Math.round(hsl.h)}, ${Math.round(hsl.s)}%, ${Math.round(hsl.l)}%, ${alpha})`
    }
    case 'oklch': {
      const oklch = rgbToOklch(rgb.r, rgb.g, rgb.b)
      return alpha < 1
        ? `oklch(${oklch.l.toFixed(2)} ${oklch.c.toFixed(3)} ${Math.round(oklch.h)} / ${alpha})`
        : `oklch(${oklch.l.toFixed(2)} ${oklch.c.toFixed(3)} ${Math.round(oklch.h)})`
    }
    case 'display-p3':
      return alpha < 1
        ? `color(display-p3 ${(rgb.r / 255).toFixed(3)} ${(rgb.g / 255).toFixed(3)} ${(rgb.b / 255).toFixed(3)} / ${alpha})`
        : `color(display-p3 ${(rgb.r / 255).toFixed(3)} ${(rgb.g / 255).toFixed(3)} ${(rgb.b / 255).toFixed(3)})`
    default:
      return formatHex(rgb.r, rgb.g, rgb.b, alpha, alpha < 1)
  }
}
