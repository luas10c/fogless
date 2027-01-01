import { useState } from 'react'
import { ReactComponent as CookieIcon } from '#/assets/cookie.svg'
import { ReactComponent as ListIcon } from '#/assets/list.svg'
import { ReactComponent as PathIcon } from '#/assets/path.svg'
import { ReactComponent as SlidersHorizontalIcon } from '#/assets/sliders-horizontal.svg'
import { buildExample, formatSchemaType } from '../../spec/examples'
import type { NormalizedParameter } from '../../types'
import { FieldRow } from './FieldRow'
import { SectionHeader } from './SectionHeader'

export interface ParametersSectionProps {
  title: string
  parameters: NormalizedParameter[]
  values: Record<string, string>
  onChange: (next: Record<string, string>) => void
  includedOptional?: Set<string>
  onIncludedOptionalChange?: (next: Set<string>) => void
}

export function ParametersSection({
  title,
  parameters,
  values,
  onChange,
  includedOptional: controlledIncluded,
  onIncludedOptionalChange
}: ParametersSectionProps) {
  const [internalIncluded, setInternalIncluded] = useState<Set<string>>(() => new Set())
  const includedOptional = controlledIncluded ?? internalIncluded
  const setIncludedOptional = (updater: (prev: Set<string>) => Set<string>) => {
    const next = updater(includedOptional)
    if (onIncludedOptionalChange) {
      onIncludedOptionalChange(next)
    } else {
      setInternalIncluded(next)
    }
  }

  if (parameters.length === 0) return null

  const location = parameters[0]?.in
  const sectionIcon = location === 'path'
    ? <PathIcon width={14} height={14} aria-hidden="true" focusable="false" />
    : location === 'header'
      ? <ListIcon width={14} height={14} aria-hidden="true" focusable="false" />
      : location === 'cookie'
        ? <CookieIcon width={14} height={14} aria-hidden="true" focusable="false" />
        : <SlidersHorizontalIcon width={14} height={14} aria-hidden="true" focusable="false" />

  const sectionLabel = location === 'path'
    ? 'Path'
    : location === 'query'
      ? 'Query'
      : location === 'header'
        ? 'Headers'
        : location === 'cookie'
          ? 'Cookies'
          : title

  return (
    <section aria-label={title}>
      <SectionHeader
        icon={sectionIcon}
        title={sectionLabel}
        count={parameters.length}
      />

      {parameters.map((param) => {
        const key = `${param.in}:${param.name}`
        const isIncluded = param.required || includedOptional.has(key)
        const ex = param.example ?? buildExample(param.schema)
        const exampleValue = ex === null || ex === undefined
          ? ''
          : typeof ex === 'object'
            ? JSON.stringify(ex)
            : String(ex)
        const typeLabel = formatSchemaType(param.schema)

        return (
          <FieldRow
            key={key}
            inputId={`req-param-${param.in}-${param.name}`}
            name={param.name}
            required={param.required}
            included={isIncluded}
            typeLabel={typeLabel}
            value={isIncluded ? (values[param.name] ?? '') : ''}
            placeholder={isIncluded ? 'Enter value' : (exampleValue || 'Enter value')}
            onChange={(next) => {
              if (!isIncluded) {
                setIncludedOptional((prev) => {
                  const copy = new Set(prev)
                  copy.add(key)
                  return copy
                })
              }
              onChange({ ...values, [param.name]: next })
            }}
            onInclude={() => {
              setIncludedOptional((prev) => {
                const copy = new Set(prev)
                copy.add(key)
                return copy
              })
              if (!values[param.name] && exampleValue) {
                onChange({ ...values, [param.name]: exampleValue })
              }
            }}
            onRemove={
              !param.required
                ? () => {
                    setIncludedOptional((prev) => {
                      const copy = new Set(prev)
                      copy.delete(key)
                      return copy
                    })
                    const next = { ...values }
                    delete next[param.name]
                    onChange(next)
                  }
                : undefined
            }
          />
        )
      })}
    </section>
  )
}
