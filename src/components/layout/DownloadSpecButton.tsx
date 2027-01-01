import { useState } from 'react'
import { ReactComponent as CaretDownIcon } from '#/assets/caret-down.svg'
import { toYaml } from '../../spec/yaml'
import type { NormalizedApiSpec } from '../../types'
import { Popover } from '../Popover'

export interface DownloadSpecButtonProps {
  api: NormalizedApiSpec
  label?: string
}

function buildExportObject(api: NormalizedApiSpec): Record<string, unknown> {
  const paths: Record<string, Record<string, unknown>> = {}
  const webhooks: Record<string, Record<string, unknown>> = {}

  for (const op of api.operations) {
    const target = op.isWebhook ? webhooks : paths
    if (!target[op.path]) target[op.path] = {}

    const responses: Record<string, unknown> = {}
    for (const r of op.responses) {
      const content: Record<string, unknown> = {}
      for (const m of r.content) {
        content[m.contentType] = {
          ...(m.schema ? { schema: m.schema } : {}),
          ...(m.example !== undefined ? { example: m.example } : {}),
          ...(m.examples ? { examples: m.examples } : {})
        }
      }
      responses[r.status] = {
        description: r.description ?? '',
        ...(Object.keys(content).length > 0 ? { content } : {})
      }
    }

    target[op.path][op.method] = {
      operationId: op.operationId,
      tags: op.tags,
      summary: op.summary,
      ...(op.description ? { description: op.description } : {}),
      ...(op.deprecated ? { deprecated: true } : {}),
      ...(op.parameters.length > 0 ? { parameters: op.parameters } : {}),
      ...(op.requestBody ? { requestBody: op.requestBody } : {}),
      responses
    }
  }

  return {
    openapi: '3.1.1',
    info: {
      title: api.title,
      version: api.version,
      ...(api.description ? { description: api.description } : {})
    },
    ...(api.servers.length > 0 ? { servers: api.servers } : {}),
    paths,
    ...(Object.keys(webhooks).length > 0 ? { webhooks } : {})
  }
}

function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function DownloadSpecButton({
  api,
  label = 'Download OpenAPI'
}: DownloadSpecButtonProps) {
  const [open, setOpen] = useState(false)

  async function resolveRawSpec(): Promise<Record<string, unknown>> {
    if (api.rawUrl) {
      try {
        const res = await fetch(api.rawUrl)
        if (res.ok) return (await res.json()) as Record<string, unknown>
      } catch {
        // Fallback to normalized spec export
      }
    }
    return buildExportObject(api)
  }

  async function handleDownload(ext: 'json' | 'yaml' | 'yml') {
    setOpen(false)
    const spec = await resolveRawSpec()
    const baseName = api.id || 'openapi'
    if (ext === 'json') {
      triggerDownload(
        JSON.stringify(spec, null, 2),
        `${baseName}.json`,
        'application/json;charset=utf-8'
      )
    } else {
      triggerDownload(
        toYaml(spec),
        `${baseName}.${ext}`,
        'application/yaml;charset=utf-8'
      )
    }
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-control border border-border bg-card-elevated px-2.5 text-xs font-medium text-foreground transition-colors hover:border-border-strong hover:bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
        <span>{label}</span>
        <CaretDownIcon width={12} height={12} aria-hidden="true" focusable="false" className="text-muted" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" className="min-w-44 p-1">
          <div role="menu" className="flex flex-col gap-0.5">
            {(['json', 'yaml', 'yml'] as const).map((ext) => (
              <button
                key={ext}
                type="button"
                role="menuitem"
                onClick={() => {
                  void handleDownload(ext)
                }}
                className="flex cursor-pointer items-center justify-between gap-2 rounded-control px-2.5 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-card"
              >
                <span>Download OpenAPI</span>
                <span className="font-mono text-muted">{`.${ext}`}</span>
              </button>
            ))}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
