import { useState } from 'react'
import { createNamedType } from '../../spec/typescript'
import type { NormalizedRequestBody } from '../../types'
import { Markdown } from '../primitives/Markdown'
import { SchemaCard } from './SchemaCard'

export interface RequestBodyProps {
  requestBody: NormalizedRequestBody | null
  typeName: string
  onSelectModel?: (modelName: string) => void
  labels: {
    requestBody: string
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

export function RequestBody({
  requestBody,
  typeName,
  onSelectModel,
  labels
}: RequestBodyProps) {
  const [contentType, setContentType] = useState(
    requestBody?.content[0]?.contentType ?? ''
  )

  if (!requestBody || requestBody.content.length === 0) return null

  const activeMedia = requestBody.content.find((m) => m.contentType === contentType)
    ?? requestBody.content[0]
  const tsType = createNamedType(`${typeName}Body`, activeMedia.schema)

  return (
    <section id="request-body" className="mt-10">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="m-0 me-auto text-[21px] leading-7 font-semibold tracking-tight text-foreground">
          {labels.requestBody}
        </h2>
      </div>

      {requestBody.description
        ? (
            <div className="mb-3 text-sm text-muted">
              <Markdown content={requestBody.description} />
            </div>
          )
        : null}

      <SchemaCard
        rootLabel="body"
        content={requestBody.content}
        activeContentType={activeMedia.contentType}
        onContentTypeChange={setContentType}
        tsType={tsType}
        panelKey={activeMedia.contentType}
        onSelectModel={onSelectModel}
        labels={labels}
      />

      {activeMedia.itemSchema
        ? (
            <div className="mt-3">
              <div className="mb-1.5 text-xs font-semibold text-muted">
                Stream item schema (
                <code className="font-mono text-foreground">{activeMedia.contentType}</code>
                )
              </div>
              <SchemaCard
                rootLabel="item"
                content={[
                  {
                    contentType: activeMedia.contentType,
                    schema: activeMedia.itemSchema
                  }
                ]}
                activeContentType={activeMedia.contentType}
                onContentTypeChange={() => {}}
                tsType={createNamedType(`${typeName}BodyItem`, activeMedia.itemSchema)}
                panelKey={`${activeMedia.contentType}-item`}
                onSelectModel={onSelectModel}
                labels={labels}
              />
            </div>
          )
        : null}

      {activeMedia.serializedExamples && Object.keys(activeMedia.serializedExamples).length > 0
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

      {activeMedia.encoding && Object.keys(activeMedia.encoding).length > 0
        ? (
            <div className="mt-3 overflow-clip rounded-xl border border-border bg-card">
              <div className="flex h-9 items-center border-b border-border px-3 text-xs font-semibold text-muted">
                Encoding
              </div>
              <div className="divide-y divide-border px-4 py-2">
                {Object.entries(activeMedia.encoding).map(([prop, enc]) => (
                  <div key={prop} className="flex flex-wrap items-center gap-2 py-2 font-mono text-xs">
                    <span className="font-medium text-accent">{prop}</span>
                    {enc.contentType
                      ? <span className="rounded bg-secondary px-1.5 py-0.5 text-[11px] text-foreground">{enc.contentType}</span>
                      : null}
                    {enc.style
                      ? (
                          <span className="text-[11px] text-muted">
                            style:
                            {' '}
                            {enc.style}
                          </span>
                        )
                      : null}
                    {typeof enc.explode === 'boolean'
                      ? (
                          <span className="text-[11px] text-muted">
                            explode:
                            {' '}
                            {String(enc.explode)}
                          </span>
                        )
                      : null}
                    {enc.allowReserved
                      ? <span className="text-[11px] text-muted">allowReserved</span>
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
