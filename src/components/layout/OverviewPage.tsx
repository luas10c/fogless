import { ReactComponent as LockKeyIcon } from '#/assets/lock-key.svg'
import { useEnvironments } from '#/contexts/environments'
import type { Messages } from '#/i18n'
import type { NormalizedApiSpec } from '#/types'
import { resolveServerUrl } from '../playground/build-request'
import { Badge } from '../primitives/Badge'
import { Card } from '../primitives/Card'
import { Markdown } from '../primitives/Markdown'
import { MethodLabel } from '../primitives/MethodLabel'
import { DownloadSpecButton } from './DownloadSpecButton'
import { Feedback } from './Feedback'

export interface OverviewPageProps {
  api: NormalizedApiSpec
  urlPrefix: string
  authorizedCount: number
  showDownloadButton: boolean
  feedbackUrl?: string
  messages: Messages
  onOpenAuthorize: () => void
  onOpenEnvironments: () => void
  onOpenGraph?: () => void
  onNavigate: (slug: string) => void
}

export function OverviewPage({
  api,
  urlPrefix,
  authorizedCount,
  showDownloadButton,
  feedbackUrl,
  messages,
  onOpenAuthorize,
  onOpenEnvironments,
  onOpenGraph,
  onNavigate
}: OverviewPageProps) {
  const { activeEnv, interpolate } = useEnvironments()

  return (
    <div className="max-w-doc">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="m-0 text-[28px] leading-[42px] font-semibold tracking-tight text-foreground">
            {api.title}
          </h1>
          {api.version
            ? (
                <Badge tone="neutral">
                  v
                  {api.version}
                </Badge>
              )
            : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {api.securitySchemes.length > 0
            ? (
                <button
                  type="button"
                  onClick={onOpenAuthorize}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:border-border-strong hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <LockKeyIcon
                    width={14}
                    height={14}
                    aria-hidden="true"
                    focusable="false"
                    className={authorizedCount > 0 ? 'shrink-0 text-method-get' : 'shrink-0 text-muted'}
                  />
                  <span>
                    {authorizedCount > 0
                      ? `Authorized (${authorizedCount})`
                      : 'Authorize'}
                  </span>
                </button>
              )
            : null}
          {onOpenGraph
            ? (
                <button
                  type="button"
                  onClick={onOpenGraph}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:border-border-strong hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  Graph
                </button>
              )
            : null}
          {showDownloadButton
            ? <DownloadSpecButton api={api} />
            : null}
        </div>
      </div>
      {api.summary
        ? <p className="mt-0 mb-3 text-sm font-medium text-muted">{api.summary}</p>
        : null}
      {api.description
        ? <Markdown content={api.description} className="mb-6 text-muted" />
        : null}
      {(api.contact || api.license || api.termsOfService || api.externalDocs)
        ? (
            <div className="mb-8 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted">
              {api.contact
                ? (
                    <span>
                      {api.contact.url
                        ? (
                            <a
                              href={api.contact.url}
                              target="_blank"
                              rel="noreferrer"
                              className="underline decoration-border hover:text-foreground"
                            >
                              {api.contact.name ?? api.contact.url}
                            </a>
                          )
                        : api.contact.email
                          ? (
                              <a
                                href={`mailto:${api.contact.email}`}
                                className="underline decoration-border hover:text-foreground"
                              >
                                {api.contact.name ?? api.contact.email}
                              </a>
                            )
                          : (api.contact.name ?? null)}
                    </span>
                  )
                : null}
              {api.license
                ? (
                    <span>
                      {api.license.url
                        ? (
                            <a
                              href={api.license.url}
                              target="_blank"
                              rel="noreferrer"
                              className="underline decoration-border hover:text-foreground"
                            >
                              {api.license.name}
                            </a>
                          )
                        : api.license.name}
                    </span>
                  )
                : null}
              {api.termsOfService
                ? (
                    <a
                      href={api.termsOfService}
                      target="_blank"
                      rel="noreferrer"
                      className="underline decoration-border hover:text-foreground"
                    >
                      Terms of Service
                    </a>
                  )
                : null}
              {api.externalDocs
                ? (
                    <a
                      href={api.externalDocs.url}
                      target="_blank"
                      rel="noreferrer"
                      className="underline decoration-border hover:text-foreground"
                    >
                      {api.externalDocs.description ?? 'External documentation'}
                    </a>
                  )
                : null}
            </div>
          )
        : null}

      {api.servers.length > 0
        ? (
            <section className="mb-8">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="m-0 text-lg font-semibold text-foreground">
                  {messages.servers}
                </h2>
                <button
                  type="button"
                  onClick={onOpenEnvironments}
                  className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-card px-2.5 font-mono text-xs text-muted transition-colors hover:border-border-strong hover:bg-hover hover:text-foreground focus-visible:border-primary focus-visible:outline-none"
                >
                  <span className="size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                  <span>{activeEnv.name}</span>
                </button>
              </div>
              <Card elevated className="rounded-xl">
                {api.servers.map((server) => {
                  const resolvedUrl = interpolate(resolveServerUrl(server))
                  return (
                    <div
                      key={`${server.url}-${server.description ?? ''}`}
                      className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5 last:border-b-0"
                    >
                      <code
                        title={resolvedUrl !== server.url ? server.url : undefined}
                        className="font-mono text-xs text-foreground"
                      >
                        {resolvedUrl}
                      </code>
                      {server.description
                        ? (
                            <span className="text-xs text-muted">
                              {server.description}
                            </span>
                          )
                        : null}
                    </div>
                  )
                })}
              </Card>
            </section>
          )
        : null}

      <section>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {api.operations.map((op) => (
            <a
              key={op.id}
              href={`${urlPrefix}/${op.slug}`}
              onClick={(event) => {
                if (
                  event.metaKey
                  || event.ctrlKey
                  || event.shiftKey
                  || event.altKey
                ) {
                  return
                }
                event.preventDefault()
                onNavigate(op.slug)
              }}
              className="flex flex-col gap-1.5 rounded-[12px] border border-border bg-card p-4 transition-colors hover:border-border-strong hover:bg-hover"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium text-foreground">
                  {op.summary}
                </span>
                {op.isWebhook
                  ? (
                      <span className="inline-flex shrink-0 items-center rounded-[8px] border border-current px-1 py-0 text-[12px] leading-[18px] font-normal text-muted">
                        {messages.webhook}
                      </span>
                    )
                  : <MethodLabel method={op.method} />}
              </div>
              {op.description
                ? (
                    <p className="m-0 line-clamp-3 text-sm leading-5 text-muted">
                      {op.description}
                    </p>
                  )
                : null}
            </a>
          ))}
        </div>
      </section>

      <Feedback
        url={feedbackUrl}
        onSubmit={async ({ hint, content }) => {
          const res = await fetch(feedbackUrl!, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ hint, content })
          })
          if (!res.ok) {
            throw new Error(`HTTP ${res.status}`)
          }
          const data = await res.json().catch(() => null) as { githubUrl?: string } | null
          return data?.githubUrl ? { githubUrl: data.githubUrl } : undefined
        }}
      />
    </div>
  )
}
