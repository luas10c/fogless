import { access, readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { NormalizedApiSpec } from '../types'
import { normalizeSpec } from './normalize'
import { resolveExternalRefsInSpec } from './resolve-refs'

export interface ApiSourceInput {
  id?: string
  title?: string
  url?: string
  content?: Record<string, unknown>
}

async function fileExists(targetPath: string): Promise<boolean> {
  try {
    await access(targetPath)
    return true
  } catch {
    return false
  }
}

async function tryReadLocalSpec(urlOrPath: string): Promise<Record<string, unknown> | null> {
  const candidates: string[] = []

  if (urlOrPath.startsWith('file://')) {
    candidates.push(fileURLToPath(urlOrPath))
  } else if (urlOrPath.startsWith('/')) {
    const relative = urlOrPath.replace(/^\/+/, '')
    candidates.push(
      resolve(process.cwd(), relative),
      resolve(process.cwd(), 'public', relative),
      resolve(process.cwd(), 'dist', relative),
      urlOrPath
    )
  } else {
    candidates.push(resolve(process.cwd(), urlOrPath))
  }

  for (const candidate of candidates) {
    if (await fileExists(candidate)) {
      const content = await readFile(candidate, 'utf8')
      return JSON.parse(content) as Record<string, unknown>
    }
  }

  return null
}

async function loadSpecFromUrl(
  srcUrl: string,
  origin?: string
): Promise<Record<string, unknown>> {
  if (/^https?:\/\//i.test(srcUrl)) {
    const response = await fetch(srcUrl)
    if (!response.ok) {
      throw new Error(
        `Failed to fetch OpenAPI spec from ${srcUrl}: ${response.status}`
      )
    }
    return (await response.json()) as Record<string, unknown>
  }

  if (srcUrl.startsWith('file://')) {
    const local = await tryReadLocalSpec(srcUrl)
    if (local) return local
    throw new Error(`OpenAPI spec file not found: ${srcUrl}`)
  }

  if (srcUrl.startsWith('/')) {
    if (origin) {
      const targetUrl = `${origin.replace(/\/+$/, '')}${srcUrl}`
      try {
        const response = await fetch(targetUrl)
        if (response.ok) {
          return (await response.json()) as Record<string, unknown>
        }
      } catch {
        // Fallback to reading from disk when static route is unavailable
      }
    }

    const local = await tryReadLocalSpec(srcUrl)
    if (local) return local

    throw new Error(
      `Failed to load OpenAPI spec from ${srcUrl} (neither HTTP endpoint nor local file found)`
    )
  }

  const local = await tryReadLocalSpec(srcUrl)
  if (local) return local

  throw new Error(`OpenAPI spec file not found: ${srcUrl}`)
}

async function loadExternalDocument(
  target: string,
  fromBase?: string
): Promise<unknown | null> {
  if (/^https?:\/\//i.test(target)) {
    const res = await fetch(target)
    if (!res.ok) return null
    return res.json()
  }

  const baseDir = fromBase && !/^https?:\/\//i.test(fromBase)
    ? dirname(fromBase.startsWith('file://') ? fileURLToPath(fromBase) : resolve(process.cwd(), fromBase))
    : process.cwd()
  const candidate = target.startsWith('file://')
    ? fileURLToPath(target)
    : resolve(baseDir, target)

  if (await fileExists(candidate)) {
    const content = await readFile(candidate, 'utf8')
    return JSON.parse(content) as unknown
  }
  return null
}

export async function loadApiSpecs(
  sources: ApiSourceInput[],
  fallbackTitle?: string,
  origin?: string
): Promise<NormalizedApiSpec[]> {
  const specs: NormalizedApiSpec[] = []

  for (let i = 0; i < sources.length; i++) {
    const src = sources[i]
    let raw: Record<string, unknown> = {
      openapi: '3.1.0',
      info: {
        title: src.title ?? fallbackTitle ?? 'API Reference',
        version: '1.0.0'
      },
      paths: {}
    }

    if (src.content && typeof src.content === 'object') {
      raw = src.content
    } else if (src.url) {
      raw = await loadSpecFromUrl(src.url, origin)
    }

    const resolvedRaw = await resolveExternalRefsInSpec(raw, {
      baseUrl: src.url,
      loadDocument: loadExternalDocument
    })

    specs.push(
      normalizeSpec(resolvedRaw, {
        id: src.id ?? (sources.length > 1 ? `api-${i + 1}` : undefined),
        rawUrl: src.url,
        fallbackTitle: src.title ?? fallbackTitle
      })
    )
  }

  return specs
}
