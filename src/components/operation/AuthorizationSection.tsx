import { useState } from 'react'
import { ReactComponent as LockKeyIcon } from '#/assets/lock-key.svg'
import { Badge } from '../primitives/Badge'
import { Card } from '../primitives/Card'
import { Markdown } from '../primitives/Markdown'
import { Select } from '../Select'
import type { NormalizedSecurityScheme } from '../../types'

export interface AuthorizationSectionProps {
  schemes: NormalizedSecurityScheme[]
  securityScopes?: Record<string, string[]>[]
  title: string
}

export function AuthorizationSection({
  schemes,
  securityScopes,
  title
}: AuthorizationSectionProps) {
  const [selectedName, setSelectedName] = useState(schemes[0]?.name ?? '')

  if (schemes.length === 0) {
    return (
      <section id="authorization" className="mt-10">
        <h2 className="m-0 mb-3 flex items-center gap-2 text-lg font-semibold tracking-tight text-foreground">
          <LockKeyIcon width={16} height={16} aria-hidden="true" focusable="false" className="text-muted" />
          <span>{title}</span>
        </h2>
        <Card elevated className="px-4 py-3 text-xs text-muted">
          No authentication required.
        </Card>
      </section>
    )
  }

  const active
    = schemes.find((s) => s.name === selectedName) ?? schemes[0]

  const requiredScopes = Array.from(
    new Set(
      (securityScopes ?? []).flatMap((entry) => entry[active.name] ?? [])
    )
  )

  return (
    <section id="authorization" className="mt-10">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 flex items-center gap-2 text-lg font-semibold tracking-tight text-foreground">
          <LockKeyIcon width={16} height={16} aria-hidden="true" focusable="false" className="text-muted" />
          <span>{title}</span>
        </h2>
        {schemes.length > 1
          ? (
              <Select.Root value={active.name} onValueChange={setSelectedName}>
                <Select.Trigger aria-label={title}>
                  <Select.Value />
                </Select.Trigger>
                <Select.Content>
                  {schemes.map((s) => (
                    <Select.Item key={s.name} value={s.name}>
                      {s.name}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select.Root>
            )
          : <span className="font-mono text-xs text-muted">{active.name}</span>}
      </div>

      <Card elevated className="p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm font-semibold text-foreground">
            {active.name}
          </span>
          <Badge tone="neutral">{active.type}</Badge>
          {active.scheme ? <Badge tone="accent">{active.scheme}</Badge> : null}
          {active.in
            ? (
                <Badge tone="neutral">
                  in:
                  {' '}
                  {active.in}
                </Badge>
              )
            : null}
          {active.paramName
            ? <Badge tone="neutral">{active.paramName}</Badge>
            : null}
          {active.bearerFormat
            ? <Badge tone="neutral">{active.bearerFormat}</Badge>
            : null}
          {active.deprecated
            ? <Badge tone="danger">deprecated</Badge>
            : null}
        </div>
        {requiredScopes.length > 0
          ? (
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-muted">Scopes:</span>
                {requiredScopes.map((scopeName) => (
                  <Badge key={scopeName} tone="neutral" className="font-mono">
                    {scopeName}
                  </Badge>
                ))}
              </div>
            )
          : null}
        {active.oauth2MetadataUrl
          ? (
              <div className="mt-2 truncate font-mono text-[11px] text-muted">
                Metadata:
                {' '}
                {active.oauth2MetadataUrl}
              </div>
            )
          : null}
        {active.description
          ? <Markdown content={active.description} className="mt-2" />
          : null}
      </Card>
    </section>
  )
}
