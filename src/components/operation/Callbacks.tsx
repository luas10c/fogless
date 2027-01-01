import { useState } from 'react'
import { ReactComponent as CaretRightIcon } from '#/assets/caret-right.svg'
import { ReactComponent as XIcon } from '#/assets/x.svg'
import { Card } from '../primitives/Card'
import { Dialog } from '../primitives/Dialog'
import { Markdown } from '../primitives/Markdown'
import { MethodLabel } from '../primitives/MethodLabel'
import type { NormalizedCallback } from '../../types'

export type CallbackEntry = NormalizedCallback

export interface CallbacksProps {
  callbacks: CallbackEntry[]
  title?: string
  closeLabel: string
}

export function Callbacks({
  callbacks,
  title = 'Callbacks',
  closeLabel
}: CallbacksProps) {
  const [selected, setSelected] = useState<CallbackEntry | null>(null)

  if (callbacks.length === 0) return null

  return (
    <section id="callbacks" className="mt-10">
      <h2 className="mb-3 text-lg font-semibold tracking-tight text-foreground">
        {title}
      </h2>
      <Card elevated>
        {callbacks.map((cb) => (
          <button
            key={`${cb.name}:${cb.expression}`}
            type="button"
            onClick={() => setSelected(cb)}
            className="flex w-full cursor-pointer items-center justify-between gap-3 border-b border-border px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-card"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <MethodLabel method={cb.method} badge />
              <span className="truncate font-mono text-xs text-foreground">
                {cb.name}
              </span>
            </span>
            <CaretRightIcon width={14} height={14} aria-hidden="true" focusable="false" className="shrink-0 text-muted" />
          </button>
        ))}
      </Card>

      <Dialog.Root
        open={selected !== null}
        onOpenChange={(next) => {
          if (!next) setSelected(null)
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay />
          <Dialog.Content>
            {selected
              ? (
                  <>
                    <Dialog.Header>
                      <div className="flex min-w-0 items-center gap-2">
                        <MethodLabel method={selected.method} badge />
                        <Dialog.Title className="font-mono">
                          {selected.name}
                        </Dialog.Title>
                      </div>
                      <Dialog.Close aria-label={closeLabel} className="size-7">
                        <XIcon width={16} height={16} aria-hidden="true" focusable="false" />
                      </Dialog.Close>
                    </Dialog.Header>
                    <Dialog.Body>
                      <div className="mb-3 rounded-control border border-border bg-code px-3 py-2 font-mono text-xs text-foreground">
                        {selected.expression}
                      </div>
                      {selected.description
                        ? <Markdown content={selected.description} className="mb-4" />
                        : null}

                      {selected.parameters && selected.parameters.length > 0
                        ? (
                            <div className="mb-4">
                              <h3 className="m-0 mb-2 text-xs font-semibold tracking-wide text-muted uppercase">
                                Parameters
                              </h3>
                              <div className="divide-y divide-border rounded-lg border border-border bg-card px-3">
                                {selected.parameters.map((param) => (
                                  <div key={`${param.in}:${param.name}`} className="flex flex-wrap items-baseline gap-2 py-2 font-mono text-xs">
                                    <span className="font-medium text-accent">
                                      {param.name}
                                      {param.required ? <span className="text-danger">*</span> : null}
                                    </span>
                                    <span className="text-[11px] text-muted">{param.in}</span>
                                    {param.description
                                      ? <span className="w-full font-sans text-xs text-muted">{param.description}</span>
                                      : null}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )
                        : null}

                      {selected.requestBody && selected.requestBody.content.length > 0
                        ? (
                            <div className="mb-4">
                              <h3 className="m-0 mb-2 text-xs font-semibold tracking-wide text-muted uppercase">
                                Request Body
                              </h3>
                              <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs">
                                {selected.requestBody.description
                                  ? <Markdown content={selected.requestBody.description} className="mb-2 text-muted" />
                                  : null}
                                <div className="flex flex-wrap gap-1.5">
                                  {selected.requestBody.content.map((media) => (
                                    <code key={media.contentType} className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                                      {media.contentType}
                                    </code>
                                  ))}
                                </div>
                              </div>
                            </div>
                          )
                        : null}

                      {selected.responses && selected.responses.length > 0
                        ? (
                            <div>
                              <h3 className="m-0 mb-2 text-xs font-semibold tracking-wide text-muted uppercase">
                                Responses
                              </h3>
                              <div className="divide-y divide-border rounded-lg border border-border bg-card px-3">
                                {selected.responses.map((resp) => (
                                  <div key={resp.status} className="flex flex-wrap items-baseline gap-2 py-2 text-xs">
                                    <code className="font-mono font-semibold text-foreground">{resp.status}</code>
                                    {resp.description
                                      ? <span className="text-muted">{resp.description}</span>
                                      : null}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )
                        : null}
                    </Dialog.Body>
                  </>
                )
              : null}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </section>
  )
}
