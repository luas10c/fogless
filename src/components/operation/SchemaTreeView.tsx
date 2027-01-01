import { useEffect, useRef, useState } from 'react'
import { ReactComponent as CaretRightIcon } from '#/assets/caret-right.svg'
import { ReactComponent as CheckIcon } from '#/assets/check.svg'
import { ReactComponent as CopyIcon } from '#/assets/copy.svg'
import { cn } from '#/lib/cn'
import { formatSchemaType } from '../../spec/examples'
import type { NormalizedSchema } from '../../types'
import { Markdown } from '../primitives/Markdown'
import {
  appendJsonPathSegment,
  canDrillInto,
  formatItemsRange,
  formatLength,
  formatRange,
  getSchemaExample,
  getUnionInfo,
  getVariantLabel,
  isNullableSchema,
  mergeObjectSchema
} from './schema-helpers'

function TreeCopyPathButton({
  jsonPath,
  copiedLabel
}: {
  jsonPath: string
  copiedLabel: string
}) {
  const [copied, setCopied] = useState(false)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
      }
    }
  }, [])

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(jsonPath)
      setCopied(true)
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
      }
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null
        setCopied(false)
      }, 1200)
    } catch {
      setCopied(false)
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={copied ? copiedLabel : `Copy JSONPath: ${jsonPath}`}
      aria-label={copied ? copiedLabel : `Copy JSONPath ${jsonPath}`}
      className={cn(
        'ms-auto inline-flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-md px-1.5 font-mono text-[11px] transition-all duration-100 focus-visible:opacity-100 focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden',
        copied
          ? 'bg-secondary text-method-get opacity-100'
          : 'text-muted opacity-0 group-hover/tree:opacity-100 hover:bg-secondary hover:text-foreground'
      )}
    >
      {copied
        ? <CheckIcon width={12} height={12} aria-hidden="true" focusable="false" className="shrink-0" />
        : <CopyIcon width={12} height={12} aria-hidden="true" focusable="false" className="shrink-0" />}
      <span className="max-w-44 truncate">{copied ? copiedLabel : jsonPath}</span>
    </button>
  )
}

function TreeConstraints({ schema }: { schema: NormalizedSchema }) {
  const items: Array<[string, string]> = []
  if (schema.format) items.push(['Format', schema.format])
  if ('const' in schema) items.push(['Const', JSON.stringify(schema.const)])
  const rangeText = formatRange(schema)
  if (rangeText) items.push(['Range', rangeText])
  const lengthText = formatLength(schema)
  if (lengthText) items.push(['Length', lengthText])
  const itemsText = formatItemsRange(schema)
  if (itemsText) items.push(['Items', itemsText])
  if (schema.pattern) items.push(['Pattern', schema.pattern])
  if (schema.uniqueItems) items.push(['Unique', 'true'])
  if (schema.multipleOf !== undefined) items.push(['Multiple of', String(schema.multipleOf)])
  if (schema.default !== undefined) items.push(['Default', JSON.stringify(schema.default)])
  const { hasExample, value: exampleValue } = getSchemaExample(schema)
  if (hasExample) items.push(['Example', JSON.stringify(exampleValue)])
  if (typeof schema.additionalProperties === 'boolean') {
    items.push(['Additional props', String(schema.additionalProperties)])
  }

  if (items.length === 0) return null

  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
      {items.map(([label, value]) => (
        <span
          key={label}
          className="inline-flex items-center gap-1 rounded-md border border-border bg-secondary px-1.5 py-0.5 text-muted"
        >
          <span>{label}</span>
          <span className="max-w-52 truncate text-foreground">{value}</span>
        </span>
      ))}
    </div>
  )
}

interface TreeNodeProps {
  name: string
  schema: NormalizedSchema
  required: boolean
  jsonPath: string
  depth: number
  copiedLabel: string
  onSelectModel?: (modelName: string) => void
}

function SchemaTreeNode({
  name,
  schema,
  required,
  jsonPath,
  depth,
  copiedLabel,
  onSelectModel
}: TreeNodeProps) {
  const expandable = !schema.circular && depth < 8 && canDrillInto(schema)
  const [expanded, setExpanded] = useState(depth < 1)
  const [variantIdx, setVariantIdx] = useState(0)

  const isArray = schema.type === 'array' && Boolean(schema.items)
  const innerSchema = isArray ? schema.items! : schema
  const innerPath = isArray ? `${jsonPath}[*]` : jsonPath
  const unionInfo = getUnionInfo(innerSchema)
  const safeVariantIdx = unionInfo ? Math.min(variantIdx, unionInfo.variants.length - 1) : 0
  const displaySchema = unionInfo ? unionInfo.variants[safeVariantIdx] : innerSchema
  const effectiveDisplay = displaySchema.type === 'array' && displaySchema.items
    ? displaySchema.items
    : displaySchema
  const { props, required: childRequired } = mergeObjectSchema(effectiveDisplay)
  const childEntries = Object.entries(props)
  const additionalSchema = effectiveDisplay.additionalProperties
    && typeof effectiveDisplay.additionalProperties === 'object'
    ? effectiveDisplay.additionalProperties
    : null

  return (
    <div className="py-2">
      <div className="group/tree flex flex-wrap items-center gap-1.5 font-mono text-[13px] leading-5">
        {expandable
          ? (
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                aria-expanded={expanded}
                aria-label={`${expanded ? 'Collapse' : 'Expand'} ${name}`}
                className="-ms-1 inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-sm text-muted transition-colors hover:bg-secondary hover:text-foreground"
              >
                <CaretRightIcon
                  width={13}
                  height={13}
                  aria-hidden="true"
                  focusable="false"
                  className={cn(
                    'transition-transform duration-150',
                    expanded ? 'rotate-90' : 'rotate-0'
                  )}
                />
              </button>
            )
          : <span className="inline-block w-4 shrink-0" aria-hidden="true" />}

        <span className="font-medium text-accent">
          {name}
          {required
            ? <span className="text-danger">*</span>
            : <span className="text-muted">?</span>}
        </span>

        <span className="text-muted">{formatSchemaType(schema)}</span>

        {schema.refName && onSelectModel
          ? (
              <button
                type="button"
                onClick={() => onSelectModel(schema.refName!)}
                title={`Open model ${schema.refName}`}
                className="cursor-pointer rounded-md border border-border bg-secondary px-1.5 py-0.5 font-mono text-[11px] text-muted transition-colors hover:border-border-strong hover:text-foreground"
              >
                {schema.refName}
              </button>
            )
          : null}

        {isNullableSchema(schema)
          ? <span className="rounded-md border border-border bg-secondary px-1.5 py-0.5 font-sans text-[11px] font-medium text-muted">nullable</span>
          : null}
        {schema.deprecated
          ? <span className="rounded-md bg-danger-soft px-1.5 py-0.5 font-sans text-[11px] font-medium text-danger">deprecated</span>
          : null}
        {schema.readOnly
          ? <span className="rounded-md border border-border bg-secondary px-1.5 py-0.5 font-sans text-[11px] font-medium text-muted">readOnly</span>
          : null}
        {schema.writeOnly
          ? <span className="rounded-md border border-border bg-secondary px-1.5 py-0.5 font-sans text-[11px] font-medium text-muted">writeOnly</span>
          : null}

        <TreeCopyPathButton jsonPath={jsonPath} copiedLabel={copiedLabel} />
      </div>

      <div className="ps-5">
        {schema.description
          ? (
              <div className="mt-1 text-sm text-muted">
                <Markdown content={schema.description} />
              </div>
            )
          : null}

        <TreeConstraints schema={schema} />

        {Array.isArray(schema.enum) && schema.enum.length > 0
          ? (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {schema.enum.map((val, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center rounded-md border border-border bg-secondary px-1.5 py-0.5 font-mono text-[11px] text-foreground"
                  >
                    {JSON.stringify(val)}
                  </span>
                ))}
              </div>
            )
          : null}

        {expandable && expanded
          ? (
              <div className="mt-2 border-s border-border ps-3">
                {unionInfo
                  ? (
                      <div className="mb-2 flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[11px] font-semibold text-muted uppercase">
                          {unionInfo.kind}
                        </span>
                        {unionInfo.variants.map((variant, idx) => {
                          const active = idx === safeVariantIdx
                          const label = getVariantLabel(variant, idx, unionInfo.discriminator)
                          return (
                            <button
                              key={`${idx}-${label}`}
                              type="button"
                              onClick={() => setVariantIdx(idx)}
                              className={cn(
                                'cursor-pointer rounded-md border px-2 py-0.5 font-mono text-[11px] transition-colors',
                                active
                                  ? 'border-primary bg-accent-soft font-medium text-accent'
                                  : 'border-border bg-card text-muted hover:border-border-strong hover:text-foreground'
                              )}
                            >
                              {label}
                            </button>
                          )
                        })}
                      </div>
                    )
                  : null}

                {childEntries.map(([childName, childSchema]) => (
                  <SchemaTreeNode
                    key={childName}
                    name={childName}
                    schema={childSchema}
                    required={childRequired.has(childName)}
                    jsonPath={appendJsonPathSegment(innerPath, childName)}
                    depth={depth + 1}
                    copiedLabel={copiedLabel}
                    onSelectModel={onSelectModel}
                  />
                ))}

                {additionalSchema
                  ? (
                      <SchemaTreeNode
                        name="[key: string]"
                        schema={additionalSchema}
                        required={false}
                        jsonPath={`${innerPath}.*`}
                        depth={depth + 1}
                        copiedLabel={copiedLabel}
                        onSelectModel={onSelectModel}
                      />
                    )
                  : null}
              </div>
            )
          : null}
      </div>
    </div>
  )
}

export interface SchemaTreeViewProps {
  entries: Array<[string, NormalizedSchema]>
  required: Set<string>
  baseJsonPath: string
  additionalSchema: NormalizedSchema | null
  copiedLabel: string
  onSelectModel?: (modelName: string) => void
}

export function SchemaTreeView({
  entries,
  required,
  baseJsonPath,
  additionalSchema,
  copiedLabel,
  onSelectModel
}: SchemaTreeViewProps) {
  return (
    <div className="divide-y divide-border">
      {entries.map(([name, prop]) => (
        <SchemaTreeNode
          key={name}
          name={name}
          schema={prop}
          required={required.has(name)}
          jsonPath={appendJsonPathSegment(baseJsonPath, name)}
          depth={0}
          copiedLabel={copiedLabel}
          onSelectModel={onSelectModel}
        />
      ))}
      {additionalSchema
        ? (
            <SchemaTreeNode
              name="[key: string]"
              schema={additionalSchema}
              required={false}
              jsonPath={`${baseJsonPath}.*`}
              depth={0}
              copiedLabel={copiedLabel}
              onSelectModel={onSelectModel}
            />
          )
        : null}
    </div>
  )
}
