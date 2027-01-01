import { createHighlighter } from '@tanstack/highlight/core'
import { csharp } from '@tanstack/highlight/languages/csharp'
import { go } from '@tanstack/highlight/languages/go'
import { html } from '@tanstack/highlight/languages/html'
import { java } from '@tanstack/highlight/languages/java'
import { js } from '@tanstack/highlight/languages/js'
import { json } from '@tanstack/highlight/languages/json'
import { kotlin } from '@tanstack/highlight/languages/kotlin'
import { php } from '@tanstack/highlight/languages/php'
import { plaintext } from '@tanstack/highlight/languages/plaintext'
import { python } from '@tanstack/highlight/languages/python'
import { ruby } from '@tanstack/highlight/languages/ruby'
import { rust } from '@tanstack/highlight/languages/rust'
import { shell } from '@tanstack/highlight/languages/shell'
import { swift } from '@tanstack/highlight/languages/swift'
import type { HighlightedCode } from '../types'

const highlighter = createHighlighter({
  languages: [json, shell, js, go, python, java, csharp, rust, ruby, php, swift, kotlin, html, plaintext]
})

const LANG_ALIASES: Record<string, string> = {
  'json': 'json',
  'curl': 'shell',
  'sh': 'shell',
  'bash': 'shell',
  'shell': 'shell',
  'js': 'js',
  'javascript': 'js',
  'ts': 'js',
  'typescript': 'js',
  'go': 'go',
  'golang': 'go',
  'py': 'python',
  'python': 'python',
  'java': 'java',
  'cs': 'csharp',
  'c#': 'csharp',
  'csharp': 'csharp',
  'rs': 'rust',
  'rust': 'rust',
  'rb': 'ruby',
  'ruby': 'ruby',
  'php': 'php',
  'swift': 'swift',
  'kt': 'kotlin',
  'kotlin': 'kotlin',
  'axios': 'js',
  'xml': 'html',
  'html': 'html',
  'svg': 'html',
  'plain': 'plaintext',
  'text': 'plaintext',
  'plaintext': 'plaintext'
}

export function highlightCode(source: string, lang: string): HighlightedCode {
  const normalized = lang.trim().toLowerCase()
  const resolvedLang = LANG_ALIASES[normalized] ?? 'plaintext'
  const result = highlighter.highlight(source, { lang: resolvedLang })

  return {
    lang: resolvedLang,
    source,
    html: result.html
  }
}
