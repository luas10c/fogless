import { useEffect, useMemo, useRef, useState } from 'react'
import { ReactComponent as CircleNotchIcon } from '#/assets/circle-notch.svg'
import { cn } from '#/lib/cn'
import { buildExample } from '../../spec/examples'
import { highlightCode } from '../../spec/highlight'
import type { NormalizedResponse } from '../../types'
import { Scrollable } from '../primitives/Scrollable'
import { CopyButton } from './CopyButton'
import { useResponseAutoExtract } from './ResponseExtractBar'
import { StatusTabs } from './StatusTabs'
import type { PlaygroundResponse } from './usePlayground'

export interface ResponsePanelProps {
  operationId?: string
  responses: NormalizedResponse[]
  liveResponse: PlaygroundResponse | null
  error: string | null
  loading?: boolean
}

export function ResponsePanel({
  operationId,
  responses,
  liveResponse,
  error,
  loading = false
}: ResponsePanelProps) {
  const [selectedStatus, setSelectedStatus] = useState(
    responses[0]?.status ?? '200'
  )
  const [liveView, setLiveView] = useState<'body' | 'headers'>('body')
  useResponseAutoExtract(operationId, liveResponse)
  const lastLiveRef = useRef<PlaygroundResponse | null>(null)

  useEffect(() => {
    if (!liveResponse || liveResponse === lastLiveRef.current) return
    lastLiveRef.current = liveResponse
    setSelectedStatus(String(liveResponse.status))
    setLiveView('body')
  }, [liveResponse])

  const statuses = useMemo(() => {
    const list = responses.map((r) => r.status)
    if (liveResponse && !list.includes(String(liveResponse.status))) {
      return [String(liveResponse.status), ...list]
    }
    return list
  }, [responses, liveResponse])

  const activeStatus = liveResponse && selectedStatus === String(liveResponse.status)
    ? selectedStatus
    : (statuses.includes(selectedStatus) ? selectedStatus : (statuses[0] ?? '200'))

  const isShowingLive = Boolean(liveResponse && activeStatus === String(liveResponse.status))
  const specResponse = responses.find((r) => r.status === activeStatus)

  const display = useMemo(() => {
    if (isShowingLive && liveResponse) {
      const text = liveResponse.body || ''
      const html = text
        ? highlightCode(text, liveResponse.isJson ? 'json' : 'plain').html
        : ''
      return {
        description: liveResponse.statusText || `${liveResponse.durationMs}ms · ${liveResponse.sizeBytes}B`,
        text,
        html
      }
    }

    const media = specResponse?.content[0]
    const example = media ? (media.example ?? buildExample(media.schema)) : undefined
    const text = example === undefined
      ? ''
      : typeof example === 'string'
        ? example
        : JSON.stringify(example, null, 2)
    const html = text
      ? highlightCode(text, typeof example === 'string' ? 'plain' : 'json').html
      : ''

    return {
      description: specResponse?.description ?? '',
      text,
      html
    }
  }, [isShowingLive, liveResponse, specResponse])

  return (
    <section
      aria-label="Response"
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-4 pt-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate font-sans text-[12px] leading-none text-(--req-fg-secondary)">
            {loading ? 'Sending request...' : error ? 'Error' : display.description}
          </span>

          {isShowingLive && liveResponse && !loading
            ? (
                <span className="inline-flex shrink-0 items-center gap-[6px] font-mono text-[11px] text-(--req-fg-muted)">
                  <span>{`${liveResponse.durationMs}ms`}</span>
                  <span>·</span>
                  <span>{`${liveResponse.sizeBytes}B`}</span>
                </span>
              )
            : null}
        </div>

        <div className="-mr-2 flex shrink-0 items-center gap-[6px]">
          {isShowingLive && liveResponse && !loading
            ? (
                <div className="inline-flex h-[26px] items-center rounded-[6px] bg-(--req-rail) p-[2px]">
                  <button
                    type="button"
                    onClick={() => setLiveView('body')}
                    className={cn(
                      'h-[22px] cursor-pointer rounded-[6px] px-2 font-mono text-[11px] font-medium transition-colors',
                      liveView === 'body'
                        ? 'bg-(--req-tab-active) text-(--req-fg)'
                        : 'text-(--req-fg-muted) hover:text-(--req-fg-secondary)'
                    )}
                  >
                    Body
                  </button>
                  <button
                    type="button"
                    onClick={() => setLiveView('headers')}
                    className={cn(
                      'h-[22px] cursor-pointer rounded-[6px] px-2 font-mono text-[11px] font-medium transition-colors',
                      liveView === 'headers'
                        ? 'bg-(--req-tab-active) text-(--req-fg)'
                        : 'text-(--req-fg-muted) hover:text-(--req-fg-secondary)'
                    )}
                  >
                    {`Headers (${liveResponse.headers.length})`}
                  </button>
                </div>
              )
            : null}

          <StatusTabs
            statuses={statuses}
            activeStatus={activeStatus}
            onChange={(next) => {
              setSelectedStatus(next)
              setLiveView('body')
            }}
          />
        </div>
      </div>

      {loading
        ? (
            <div className="flex min-h-0 flex-1 items-center justify-center gap-2 text-xs text-(--req-fg-muted)">
              <CircleNotchIcon width={16} height={16} aria-hidden="true" focusable="false" className="animate-spin text-(--req-accent)" />
              <span>Waiting for response...</span>
            </div>
          )
        : error
          ? (
              <div className="px-4 py-3 font-mono text-[13px] leading-[18.6px] text-(--req-required)">
                {error}
              </div>
            )
          : isShowingLive && liveResponse && liveView === 'headers'
            ? (
                <Scrollable overflowX="hidden" overflowY="scroll" className="min-h-0 flex-1">
                  <div className="divide-y divide-(--req-border) px-4 py-2 font-mono text-[12px]">
                    {liveResponse.headers.map(([k, v]) => (
                      <div key={k} className="flex gap-3 py-[6px]">
                        <span className="shrink-0 font-medium text-(--req-code-number)">{k}</span>
                        <span className="min-w-0 break-all text-(--req-fg)">{v}</span>
                      </div>
                    ))}
                  </div>
                </Scrollable>
              )
            : (
                <Scrollable
                  overflowX="scroll"
                  overflowY="scroll"
                  className="relative min-h-0 flex-1"
                >
                  <div className="relative px-4 py-3">
                    {display.text
                      ? (
                          <div className="sticky top-0 z-10 float-right -mt-1 -mr-1">
                            <CopyButton
                              text={display.text}
                              label="Copy response"
                              copiedLabel="Copied"
                            />
                          </div>
                        )
                      : null}
                    <div
                      className="req-code font-mono text-[13px] leading-[18.6px]"
                      dangerouslySetInnerHTML={{ __html: display.html }}
                    />
                  </div>
                </Scrollable>
              )}
    </section>
  )
}
