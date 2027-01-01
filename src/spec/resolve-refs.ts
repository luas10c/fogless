export interface ResolveExternalRefsOptions {
  baseUrl?: string
  /** Optional custom loader (e.g. Node fs reader for relative local files). */
  loadDocument?: (target: string, fromBase?: string) => Promise<unknown | null>
  maxDepth?: number
}

function resolveFragment(doc: unknown, fragment: string): unknown {
  if (!fragment || fragment === '/') return doc
  const parts = fragment
    .replace(/^\/+/, '')
    .split('/')
    .map((p) => p.replace(/~1/g, '/').replace(/~0/g, '~'))
  let current: unknown = doc
  for (const part of parts) {
    if (!current || typeof current !== 'object' || Array.isArray(current)) {
      return null
    }
    current = (current as Record<string, unknown>)[part]
  }
  return current ?? null
}

function resolveRefTarget(refPath: string, baseUrl?: string): string | null {
  if (/^https?:\/\//i.test(refPath)) return refPath
  if (baseUrl && /^https?:\/\//i.test(baseUrl)) {
    try {
      return new URL(refPath, baseUrl).toString()
    } catch {
      return null
    }
  }
  // Relative file path (resolved by custom loadDocument when provided)
  return refPath
}

async function defaultFetchDocument(target: string): Promise<unknown | null> {
  if (!/^https?:\/\//i.test(target)) return null
  const res = await fetch(target)
  if (!res.ok) return null
  return res.json()
}

async function walk(
  node: unknown,
  baseUrl: string | undefined,
  docCache: Map<string, unknown>,
  loadDocument: (target: string, fromBase?: string) => Promise<unknown | null>,
  depth: number,
  maxDepth: number
): Promise<unknown> {
  if (depth > maxDepth || !node || typeof node !== 'object') return node
  if (Array.isArray(node)) {
    return Promise.all(
      node.map((item) => walk(item, baseUrl, docCache, loadDocument, depth + 1, maxDepth))
    )
  }

  const record = node as Record<string, unknown>
  if (typeof record.$ref === 'string' && !record.$ref.startsWith('#')) {
    const [refPath, fragment = ''] = record.$ref.split('#')
    const target = resolveRefTarget(refPath, baseUrl)
    if (target) {
      const cacheKey = `${baseUrl ?? ''}::${target}`
      try {
        let externalDoc = docCache.get(cacheKey)
        if (externalDoc === undefined) {
          externalDoc = await loadDocument(target, baseUrl)
          docCache.set(cacheKey, externalDoc ?? null)
        }
        if (externalDoc) {
          const resolved = resolveFragment(externalDoc, fragment)
          if (resolved && typeof resolved === 'object' && !Array.isArray(resolved)) {
            const { $ref: _ignored, ...siblings } = record
            void _ignored
            const expanded = await walk(resolved, target, docCache, loadDocument, depth + 1, maxDepth)
            if (expanded && typeof expanded === 'object' && !Array.isArray(expanded)) {
              return { ...(expanded as Record<string, unknown>), ...siblings }
            }
          }
        }
      } catch {
        // Keep unresolved external $ref as-is when loading fails
      }
    }
  }

  const entries = await Promise.all(
    Object.entries(record).map(async ([k, v]) => [
      k,
      await walk(v, baseUrl, docCache, loadDocument, depth + 1, maxDepth)
    ] as const)
  )
  return Object.fromEntries(entries)
}

/**
 * Browser- and Node-compatible external `$ref` resolver.
 * Resolves HTTP(S) refs via `fetch` by default, and supports relative local files
 * when a custom `loadDocument` callback is provided.
 */
export async function resolveExternalRefsInSpec(
  rawSpec: Record<string, unknown>,
  options: ResolveExternalRefsOptions = {}
): Promise<Record<string, unknown>> {
  const selfUrl = typeof rawSpec.$self === 'string' && rawSpec.$self.trim() !== ''
    ? rawSpec.$self.trim()
    : undefined
  const baseUrl = selfUrl ?? options.baseUrl
  const loadDocument = options.loadDocument ?? defaultFetchDocument
  const maxDepth = options.maxDepth ?? 12
  const docCache = new Map<string, unknown>()
  return (await walk(rawSpec, baseUrl, docCache, loadDocument, 0, maxDepth)) as Record<string, unknown>
}
