import { formatSchemaType } from '../../spec/examples'
import { Badge } from '../primitives/Badge'
import { Markdown } from '../primitives/Markdown'
import type { NormalizedParameter } from '../../types'

export interface ParameterItemProps {
  parameter: NormalizedParameter
  requiredLabel: string
  optionalLabel: string
  deprecatedLabel: string
}

export function ParameterItem({
  parameter,
  requiredLabel,
  optionalLabel,
  deprecatedLabel
}: ParameterItemProps) {
  const { schema } = parameter

  return (
    <div className="border-b border-border px-4 py-3 last:border-b-0">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`font-mono text-sm font-semibold text-foreground ${parameter.deprecated ? 'line-through opacity-70' : ''}`}
        >
          {parameter.name}
        </span>
        <Badge tone="neutral">{formatSchemaType(schema)}</Badge>
        {parameter.required
          ? <Badge tone="danger">{requiredLabel}</Badge>
          : <span className="text-xs text-muted">{optionalLabel}</span>}
        {parameter.deprecated
          ? <Badge tone="warning">{deprecatedLabel}</Badge>
          : null}
      </div>

      {parameter.description
        ? <Markdown content={parameter.description} className="mt-1.5" />
        : null}

      <div className="mt-2 flex flex-wrap gap-1.5">
        {schema.format
          ? (
              <Badge tone="neutral">
                Format:
                {' '}
                {schema.format}
              </Badge>
            )
          : null}
        {schema.default !== undefined
          ? (
              <Badge tone="neutral">
                Default:
                {' '}
                {JSON.stringify(schema.default)}
              </Badge>
            )
          : null}
        {schema.minimum !== undefined
          ? (
              <Badge tone="neutral">
                Min:
                {' '}
                {schema.minimum}
              </Badge>
            )
          : null}
        {schema.maximum !== undefined
          ? (
              <Badge tone="neutral">
                Max:
                {' '}
                {schema.maximum}
              </Badge>
            )
          : null}
        {schema.minLength !== undefined
          ? (
              <Badge tone="neutral">
                Min length:
                {' '}
                {schema.minLength}
              </Badge>
            )
          : null}
        {schema.maxLength !== undefined
          ? (
              <Badge tone="neutral">
                Max length:
                {' '}
                {schema.maxLength}
              </Badge>
            )
          : null}
        {schema.pattern
          ? (
              <Badge tone="neutral">
                Pattern:
                {' '}
                {schema.pattern}
              </Badge>
            )
          : null}
        {Array.isArray(schema.enum) && schema.enum.length > 0
          ? schema.enum.map((val, idx) => (
              <Badge key={idx} tone="accent">
                {JSON.stringify(val)}
              </Badge>
            ))
          : null}
      </div>
    </div>
  )
}
