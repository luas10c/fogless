import { useState } from 'react'
import { ReactComponent as PlayFillIcon } from '#/assets/play-fill.svg'
import { ReactComponent as TrashIcon } from '#/assets/trash.svg'
import {
  useEnvironments,
  type RequestHistoryEntry
} from '#/contexts/environments'
import { cn } from '#/lib/cn'
import { Badge } from '../primitives/Badge'
import { Button } from '../primitives/Button'
import { Dialog } from '../primitives/Dialog'
import { MethodLabel } from '../primitives/MethodLabel'
import { Scrollable } from '../primitives/Scrollable'

export interface HistoryDialogProps {
  open: boolean
  onClose: () => void
  apiId?: string
  onReplay?: (entry: RequestHistoryEntry) => void
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} kB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.max(0, Math.round((Date.now() - timestamp) / 1000))
  if (diffSec < 60) return `${diffSec}s ago`
  const diffMin = Math.round(diffSec / 60)
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHr = Math.round(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h ago`
  return new Date(timestamp).toLocaleDateString()
}

function statusBadgeClass(status: number): string {
  if (status >= 200 && status < 300) return 'bg-method-get-soft text-method-get'
  if (status >= 300 && status < 400) return 'bg-method-post-soft text-method-post'
  if (status >= 400 && status < 500) return 'bg-method-put-soft text-method-put'
  return 'bg-danger-soft text-danger'
}

export function HistoryDialog({
  open,
  onClose,
  apiId,
  onReplay
}: HistoryDialogProps) {
  const { history, removeHistoryEntry, clearHistory } = useEnvironments()
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const filteredHistory = apiId
    ? history.filter((item) => item.apiId === apiId)
    : history

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay />
        <Dialog.Content className="max-w-3xl">
          <Dialog.Header>
            <div className="flex items-center gap-2">
              <Dialog.Title>Request History</Dialog.Title>
              {filteredHistory.length > 0
                ? <Badge tone="neutral">{filteredHistory.length}</Badge>
                : null}
            </div>
            <Dialog.Close />
          </Dialog.Header>

          <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
            <span className="text-xs text-muted">
              Last
              {' '}
              {filteredHistory.length}
              {' '}
              request
              {filteredHistory.length === 1 ? '' : 's'}
            </span>
            {filteredHistory.length > 0
              ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => clearHistory(apiId)}
                  >
                    <TrashIcon width={14} height={14} aria-hidden="true" />
                    <span>Clear history</span>
                  </Button>
                )
              : null}
          </div>

          <Scrollable fullHeight={false} className="max-h-[60vh]">
            <div className="flex flex-col divide-y divide-border">
              {filteredHistory.length === 0
                ? (
                    <p className="m-0 p-6 text-center text-sm text-muted">
                      No requests recorded yet. Send a request in the Playground to see it here.
                    </p>
                  )
                : filteredHistory.map((entry) => {
                    const expanded = expandedId === entry.id
                    return (
                      <div key={entry.id} className="px-4 py-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setExpandedId(expanded ? null : entry.id)}
                            className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                          >
                            <MethodLabel method={entry.method} />
                            <span
                              className={cn(
                                'inline-flex shrink-0 items-center rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold',
                                statusBadgeClass(entry.status)
                              )}
                            >
                              {entry.status}
                            </span>
                            <span className="truncate font-mono text-xs text-foreground">
                              {entry.url}
                            </span>
                          </button>

                          <div className="flex shrink-0 items-center gap-2 text-[11px] text-muted">
                            <span className="font-mono">
                              {entry.durationMs}
                              {' '}
                              ms
                            </span>
                            <span className="font-mono">{formatSize(entry.sizeBytes)}</span>
                            <span>{formatRelativeTime(entry.timestamp)}</span>
                            {onReplay
                              ? (
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => {
                                      onReplay(entry)
                                      onClose()
                                    }}
                                  >
                                    <PlayFillIcon width={11} height={11} aria-hidden="true" />
                                    <span>Replay</span>
                                  </Button>
                                )
                              : null}
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label="Delete history entry"
                              onClick={() => removeHistoryEntry(entry.id)}
                            >
                              <TrashIcon width={13} height={13} aria-hidden="true" />
                            </Button>
                          </div>
                        </div>

                        {expanded
                          ? (
                              <div className="mt-2.5 grid grid-cols-1 gap-2 rounded-lg border border-border bg-panel p-3 text-xs">
                                {entry.requestBody
                                  ? (
                                      <div>
                                        <div className="mb-1 text-[11px] font-semibold text-muted">Request Payload</div>
                                        <pre className="m-0 max-h-32 overflow-auto rounded bg-card p-2 font-mono text-[11px] text-foreground">
                                          {entry.requestBody}
                                        </pre>
                                      </div>
                                    )
                                  : null}
                                <div>
                                  <div className="mb-1 text-[11px] font-semibold text-muted">Response Preview</div>
                                  <pre className="m-0 max-h-40 overflow-auto rounded bg-card p-2 font-mono text-[11px] text-foreground">
                                    {entry.responsePreview || '(empty body)'}
                                  </pre>
                                </div>
                              </div>
                            )
                          : null}
                      </div>
                    )
                  })}
            </div>
          </Scrollable>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
