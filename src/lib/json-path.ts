/**
 * Lightweight JSONPath / dot-notation extractor for Response Variable Chaining.
 * Supports: `$.token`, `$.data.access_token`, `$.items[0].id`, `data.token`, `['access-token']`.
 */
export function extractByJsonPath(data: unknown, rawPath: string): string | null {
  const path = rawPath.trim().replace(/^\$\.?/, '')
  if (!path) {
    if (data === null || data === undefined) return null
    return typeof data === 'object' ? JSON.stringify(data) : String(data)
  }

  const tokens: string[] = []
  const tokenRe = /\[(?:'([^']*)'|"([^"]*)"|(\d+))\]|([^.[\]]+)/g
  let match: RegExpExecArray | null = tokenRe.exec(path)
  while (match !== null) {
    const key = match[1] ?? match[2] ?? match[3] ?? match[4]
    if (key !== undefined && key !== '') tokens.push(key)
    match = tokenRe.exec(path)
  }

  let current: unknown = data
  for (const token of tokens) {
    if (current === null || current === undefined) return null
    if (Array.isArray(current)) {
      const idx = Number.parseInt(token, 10)
      if (Number.isNaN(idx) || idx < 0 || idx >= current.length) return null
      current = current[idx]
    } else if (typeof current === 'object') {
      const obj = current as Record<string, unknown>
      if (!(token in obj)) return null
      current = obj[token]
    } else {
      return null
    }
  }

  if (current === null || current === undefined) return null
  return typeof current === 'object' ? JSON.stringify(current) : String(current)
}

export function extractFromHeader(
  headers: Array<[string, string]>,
  headerName: string
): string | null {
  const target = headerName.trim().toLowerCase()
  if (!target) return null
  const found = headers.find(([key]) => key.toLowerCase() === target)
  return found ? found[1] : null
}

export function extractCookieName(setCookieValue: string): string | null {
  const firstPair = setCookieValue.split(';')[0]?.trim()
  if (!firstPair) return null
  const eqIdx = firstPair.indexOf('=')
  if (eqIdx === -1) return null
  const name = firstPair.slice(0, eqIdx).trim()
  return name || null
}

/**
 * Extract a cookie value by name from one or more `Set-Cookie` response headers.
 */
export function extractFromCookie(
  headers: Array<[string, string]>,
  cookieName: string
): string | null {
  const target = cookieName.trim()
  if (!target) return null
  for (const [key, value] of headers) {
    if (key.toLowerCase() !== 'set-cookie') continue
    const firstPair = value.split(';')[0]?.trim()
    if (!firstPair) continue
    const eqIdx = firstPair.indexOf('=')
    if (eqIdx === -1) continue
    const name = firstPair.slice(0, eqIdx).trim()
    if (name === target) {
      return firstPair.slice(eqIdx + 1).trim()
    }
  }
  return null
}

/**
 * Collect candidate JSONPaths from an OpenAPI schema for autocomplete.
 */
export function collectSchemaJsonPaths(
  schema: {
    type?: string | string[]
    properties?: Record<string, unknown>
    items?: unknown
    allOf?: unknown[]
    oneOf?: unknown[]
    anyOf?: unknown[]
    circular?: boolean
  } | null | undefined,
  prefix = '$',
  depth = 0,
  out: Set<string> = new Set()
): string[] {
  if (!schema || schema.circular || depth > 4 || out.size >= 60) {
    return Array.from(out)
  }

  const walk = (node: typeof schema, currentPrefix: string, currentDepth: number) => {
    if (!node || node.circular || currentDepth > 4 || out.size >= 60) return

    if (node.properties && typeof node.properties === 'object') {
      for (const [key, prop] of Object.entries(node.properties)) {
        const safeKey = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(key)
          ? `${currentPrefix}.${key}`
          : `${currentPrefix}['${key}']`
        out.add(safeKey)
        if (prop && typeof prop === 'object') {
          walk(prop as typeof schema, safeKey, currentDepth + 1)
        }
      }
    }

    if (node.items && typeof node.items === 'object') {
      const itemPrefix = `${currentPrefix}[0]`
      out.add(itemPrefix)
      walk(node.items as typeof schema, itemPrefix, currentDepth + 1)
    }

    for (const combinator of [node.allOf, node.oneOf, node.anyOf]) {
      if (!Array.isArray(combinator)) continue
      for (const part of combinator) {
        if (part && typeof part === 'object') {
          walk(part as typeof schema, currentPrefix, currentDepth)
        }
      }
    }
  }

  walk(schema, prefix, depth)
  return Array.from(out)
}

/**
 * Collect candidate JSONPaths from a live JSON response value.
 */
export function collectDataJsonPaths(
  data: unknown,
  prefix = '$',
  depth = 0,
  out: Set<string> = new Set()
): string[] {
  if (data === null || data === undefined || depth > 4 || out.size >= 60) {
    return Array.from(out)
  }
  if (Array.isArray(data)) {
    if (data.length > 0) {
      const itemPrefix = `${prefix}[0]`
      out.add(itemPrefix)
      collectDataJsonPaths(data[0], itemPrefix, depth + 1, out)
    }
  } else if (typeof data === 'object') {
    for (const [key, val] of Object.entries(data as Record<string, unknown>)) {
      const safeKey = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(key)
        ? `${prefix}.${key}`
        : `${prefix}['${key}']`
      out.add(safeKey)
      collectDataJsonPaths(val, safeKey, depth + 1, out)
    }
  }
  return Array.from(out)
}
