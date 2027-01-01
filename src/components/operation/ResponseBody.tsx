import { useState } from 'react'
import { createNamedType } from '../../spec/typescript'
import type { NormalizedResponse } from '../../types'
import { Markdown } from '../primitives/Markdown'
import { Tab } from '../primitives/Tab'
import { SchemaCard } from './SchemaCard'

export interface ResponseBodyProps {
  responses: NormalizedResponse[]
  activeStatus: string
  onStatusChange: (status: string) => void
  activeContentType?: string
  onContentTypeChange?: (contentType: string) => void
  typeName: string
  onSelectModel?: (modelName: string) => void
  labels: {
    responses: string
    copyType: string
    copied: string
    filterProperties: string
    required: string
    showProperties: string
    hideProperties: string
    emptyObject: string
    noSchema: string
  }
}

function StatusSegmentedTabs({
  statuses,
  value,
  onChange
}: {
  statuses: string[]
  value: string
  onChange: (next: string) => void
}) {
  return (
    <Tab.Root
      value={value}
      onValueChange={onChange}
      layoutId="response-body-active-status"
    >
      <Tab.List aria-label="Response status">
        {statuses.map((status) => (
          <Tab.Trigger key={status} value={status}>
            {status}
          </Tab.Trigger>
        ))}
      </Tab.List>
    </Tab.Root>
  )
}

export function ResponseBody({
  responses,
  activeStatus,
  onStatusChange,
  activeContentType: controlledContentType,
  onContentTypeChange,
  typeName,
  onSelectModel,
  labels
}: ResponseBodyProps) {
  const [internalContentType, setInternalContentType] = useState('')
  const contentType = controlledContentType ?? internalContentType
  const setContentType = onContentTypeChange ?? setInternalContentType

  const active = responses.find((r) => r.status === activeStatus) ?? responses[0]
  if (responses.length === 0 || !active) return null

  const activeMedia = active.content.find((m) => m.contentType === contentType)
    ?? active.content[0]
    ?? null
  const tsType = createNamedType(
    `${typeName}Response${active.status}`,
    activeMedia?.schema ?? null
  )

  return (
    <section id="response-body" className="mt-10">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="m-0 me-auto text-[21px] leading-7 font-semibold tracking-tight text-foreground">
          {labels.responses}
        </h2>
        <StatusSegmentedTabs
          statuses={responses.map((r) => r.status)}
          value={active.status}
          onChange={(next) => {
            setContentType('')
            onStatusChange(next)
          }}
        />
      </div>

      {active.description
        ? (
            <div className="mb-3 text-sm text-muted">
              <Markdown content={active.description} />
            </div>
          )
        : null}

      {active.headers && active.headers.length > 0
        ? (
            <div className="mb-3 overflow-clip rounded-xl border border-border bg-card">
              <div className="flex h-9 items-center border-b border-border px-3 text-xs font-semibold text-muted">
                Headers
              </div>
              <div className="divide-y divide-border px-4 py-2">
                {active.headers.map((header) => (
                  <div key={header.name} className="flex flex-col gap-1 py-2">
                    <div className="flex flex-wrap items-baseline gap-2 font-mono text-[13px]">
                      <span className="font-medium text-accent">
                        {header.name}
                        {header.required
                          ? <span className="text-danger">*</span>
                          : <span className="text-muted">?</span>}
                      </span>
                      <span className="text-muted">
                        {Array.isArray(header.schema.type)
                          ? header.schema.type.join(' | ')
                          : (header.schema.type ?? 'string')}
                      </span>
                      {header.deprecated
                        ? <span className="rounded-md bg-danger-soft px-1.5 py-0.5 text-[11px] font-medium text-danger">deprecated</span>
                        : null}
                    </div>
                    {header.description
                      ? (
                          <div className="text-xs text-muted">
                            <Markdown content={header.description} />
                          </div>
                        )
                      : null}
                  </div>
                ))}
              </div>
            </div>
          )
        : null}

      <SchemaCard
        key={active.status}
        rootLabel="response"
        content={active.content}
        activeContentType={activeMedia?.contentType ?? ''}
        onContentTypeChange={setContentType}
        tsType={tsType}
        panelKey={active.status}
        onSelectModel={onSelectModel}
        labels={labels}
      />

      {activeMedia?.itemSchema
        ? (
            <div className="mt-3">
              <div className="mb-1.5 text-xs font-semibold text-muted">
                Stream item schema (
                <code className="font-mono text-foreground">{activeMedia.contentType}</code>
                )
              </div>
              <SchemaCard
                key={`${active.status}-item-${activeMedia.contentType}`}
                rootLabel="item"
                content={[
                  {
                    contentType: activeMedia.contentType,
                    schema: activeMedia.itemSchema
                  }
                ]}
                activeContentType={activeMedia.contentType}
                onContentTypeChange={() => {}}
                tsType={createNamedType(
                  `${typeName}Response${active.status}Item`,
                  activeMedia.itemSchema
                )}
                panelKey={`${active.status}-item`}
                onSelectModel={onSelectModel}
                labels={labels}
              />
            </div>
          )
        : null}

      {activeMedia?.serializedExamples && Object.keys(activeMedia.serializedExamples).length > 0
        ? (
            <div className="mt-3 overflow-clip rounded-xl border border-border bg-card">
              <div className="flex h-9 items-center border-b border-border px-3 text-xs font-semibold text-muted">
                Serialized Examples
              </div>
              <div className="divide-y divide-border px-4 py-2">
                {Object.entries(activeMedia.serializedExamples).map(([name, raw]) => (
                  <div key={name} className="py-2">
                    <div className="mb-1 font-mono text-[11px] font-medium text-accent">{name}</div>
                    <pre className="m-0 overflow-x-auto rounded-md border border-border bg-code p-2 font-mono text-[11px] text-foreground">
                      {raw}
                    </pre>
                  </div>
                ))}
              </div>
            </div>
          )
        : null}

      {active.links && active.links.length > 0
        ? (
            <div className="mt-3 overflow-clip rounded-xl border border-border bg-card">
              <div className="flex h-9 items-center border-b border-border px-3 text-xs font-semibold text-muted">
                Links
              </div>
              <div className="divide-y divide-border px-4 py-2">
                {active.links.map((link) => (
                  <div key={link.name} className="flex flex-col gap-1 py-2">
                    <div className="flex flex-wrap items-baseline gap-2 font-mono text-[13px]">
                      <span className="font-medium text-accent">{link.name}</span>
                      {link.operationId
                        ? (
                            <span className="rounded bg-secondary px-1.5 py-0.5 text-[11px] text-foreground">
                              {link.operationId}
                            </span>
                          )
                        : link.operationRef
                          ? (
                              <span className="rounded bg-secondary px-1.5 py-0.5 text-[11px] text-foreground">
                                {link.operationRef}
                              </span>
                            )
                          : null}
                    </div>
                    {link.description
                      ? (
                          <div className="text-xs text-muted">
                            <Markdown content={link.description} />
                          </div>
                        )
                      : null}
                    {link.parameters && Object.keys(link.parameters).length > 0
                      ? (
                          <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] text-muted">
                            {Object.entries(link.parameters).map(([k, v]) => (
                              <span key={k}>
                                <span className="text-foreground">{k}</span>
                                {' '}
                                =
                                {' '}
                                {String(v)}
                              </span>
                            ))}
                          </div>
                        )
                      : null}
                  </div>
                ))}
              </div>
            </div>
          )
        : null}
    </section>
  )
}
