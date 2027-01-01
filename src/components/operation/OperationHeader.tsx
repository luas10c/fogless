import { Badge } from '../primitives/Badge'
import { Markdown } from '../primitives/Markdown'

export interface OperationHeaderProps {
  title: string
  description: string
  deprecated: boolean
  isWebhook: boolean
  deprecatedLabel: string
  webhookLabel: string
}

export function OperationHeader({
  title,
  description,
  deprecated,
  isWebhook,
  deprecatedLabel,
  webhookLabel
}: OperationHeaderProps) {
  return (
    <div className="mb-5">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h1
          className={`m-0 text-2xl font-semibold tracking-tight text-foreground lg:text-3xl ${deprecated ? 'line-through opacity-75' : ''}`}
        >
          {title}
        </h1>
        {isWebhook ? <Badge tone="accent">{webhookLabel}</Badge> : null}
        {deprecated ? <Badge tone="danger">{deprecatedLabel}</Badge> : null}
      </div>
      {description ? <Markdown content={description} /> : null}
    </div>
  )
}
