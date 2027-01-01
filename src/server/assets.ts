import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export interface AssetManifest {
  css: string
  js: string
  fonts: {
    sans: string
    mono: string
  }
}

export interface LoadedAsset {
  content: Buffer
  contentType: string
  cacheControl: string
}

const MIME_BY_EXT: Record<string, string> = {
  css: 'text/css; charset=utf-8',
  js: 'application/javascript; charset=utf-8',
  woff2: 'font/woff2',
  txt: 'text/plain; charset=utf-8'
}

const DEFAULT_MANIFEST: AssetManifest = {
  css: 'styles.css',
  js: 'client.js',
  fonts: {
    sans: 'Geist-Variable.woff2',
    mono: 'JetBrainsMono-Variable.woff2'
  }
}

function getAssetsDir(): string {
  return resolve(dirname(fileURLToPath(import.meta.url)), '../assets')
}

export function getAssetManifest(): AssetManifest {
  const manifestPath = resolve(getAssetsDir(), 'manifest.json')
  if (!existsSync(manifestPath)) return DEFAULT_MANIFEST
  return JSON.parse(readFileSync(manifestPath, 'utf8')) as AssetManifest
}

export function readAsset(filename: string): LoadedAsset | null {
  if (!filename || filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
    return null
  }
  const fullPath = resolve(getAssetsDir(), filename)
  if (!existsSync(fullPath)) return null

  const ext = filename.split('.').pop()?.toLowerCase() ?? ''
  const contentType = MIME_BY_EXT[ext] ?? 'application/octet-stream'

  return {
    content: readFileSync(fullPath),
    contentType,
    cacheControl: 'public, max-age=31536000, immutable'
  }
}
