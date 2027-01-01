import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '#/lib/cn'
import { ReactComponent as CaretRightIcon } from '#/assets/caret-right.svg'
import { ReactComponent as CheckIcon } from '#/assets/check.svg'
import { ReactComponent as CopyIcon } from '#/assets/copy.svg'
import { ReactComponent as FunnelIcon } from '#/assets/funnel.svg'
import { formatSchemaType } from '../../spec/examples'
import type { NormalizedMediaType, NormalizedSchema } from '../../types'
import { Markdown } from '../primitives/Markdown'
import { Tab } from '../primitives/Tab'
import { Select } from '../Select'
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
import { SchemaTreeView } from './SchemaTreeView'

function SchemaAdvancedMeta({ schema }: { schema: NormalizedSchema }) {
  const xml = schema.xml
  const hasXml = Boolean(xml && Object.keys(xml).length > 0)
  const hasDepReq = Boolean(schema.dependentRequired && Object.keys(schema.dependentRequired).length > 0)
  const hasDepSchemas = Boolean(schema.dependentSchemas && Object.keys(schema.dependentSchemas).length > 0)
  const hasPatProps = Boolean(schema.patternProperties && Object.keys(schema.patternProperties).length > 0)
  const hasPropNames = Boolean(schema.propertyNames)
  const hasUnevalProps = schema.unevaluatedProperties !== undefined
  const hasUnevalItems = schema.unevaluatedItems !== undefined
  const hasContains = Boolean(schema.contains)

  if (
    !hasXml
    && !hasDepReq
    && !hasDepSchemas
    && !hasPatProps
    && !hasPropNames
    && !hasUnevalProps
    && !hasUnevalItems
    && !hasContains
  ) {
    return null
  }

  return (
    <div className="mt-2 flex flex-col gap-1.5 text-[11px] text-muted">
      {hasXml && xml
        ? (
            <div className="flex flex-wrap items-center gap-1.5 font-mono">
              <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-foreground uppercase">
                xml
              </span>
              {xml.name ? <span>{xml.name}</span> : null}
              {xml.nodeType ? <span className="rounded border border-border px-1 py-px">{xml.nodeType}</span> : null}
              {xml.attribute ? <span className="rounded border border-border px-1 py-px">attribute</span> : null}
              {xml.wrapped ? <span className="rounded border border-border px-1 py-px">wrapped</span> : null}
              {xml.prefix
                ? (
                    <span>
                      prefix:
                      {' '}
                      {xml.prefix}
                    </span>
                  )
                : null}
              {xml.namespace
                ? (
                    <span className="truncate">
                      ns:
                      {' '}
                      {xml.namespace}
                    </span>
                  )
                : null}
            </div>
          )
        : null}

      {hasDepReq && schema.dependentRequired
        ? (
            <div className="flex flex-wrap items-center gap-1.5 font-mono">
              <span className="text-foreground">dependentRequired:</span>
              {Object.entries(schema.dependentRequired).map(([key, reqs]) => (
                <span key={key} className="rounded border border-border bg-secondary px-1.5 py-0.5">
                  {key}
                  {' '}
                  →
                  {' '}
                  {reqs.join(', ')}
                </span>
              ))}
            </div>
          )
        : null}

      {hasDepSchemas && schema.dependentSchemas
        ? (
            <div className="flex flex-wrap items-center gap-1.5 font-mono">
              <span className="text-foreground">dependentSchemas:</span>
              {Object.entries(schema.dependentSchemas).map(([key, sub]) => (
                <span key={key} className="rounded border border-border bg-secondary px-1.5 py-0.5">
                  {key}
                  :
                  {' '}
                  {formatSchemaType(sub)}
                </span>
              ))}
            </div>
          )
        : null}

      {hasPatProps && schema.patternProperties
        ? (
            <div className="flex flex-wrap items-center gap-1.5 font-mono">
              <span className="text-foreground">patternProperties:</span>
              {Object.entries(schema.patternProperties).map(([pattern, sub]) => (
                <span key={pattern} className="rounded border border-border bg-secondary px-1.5 py-0.5">
                  /
                  {pattern}
                  /:
                  {' '}
                  {formatSchemaType(sub)}
                </span>
              ))}
            </div>
          )
        : null}

      {hasPropNames && schema.propertyNames
        ? (
            <div className="font-mono">
              <span className="text-foreground">propertyNames:</span>
              {' '}
              {schema.propertyNames.pattern
                ? `/${schema.propertyNames.pattern}/`
                : formatSchemaType(schema.propertyNames)}
            </div>
          )
        : null}

      {hasUnevalProps
        ? (
            <div className="font-mono">
              <span className="text-foreground">unevaluatedProperties:</span>
              {' '}
              {typeof schema.unevaluatedProperties === 'boolean'
                ? String(schema.unevaluatedProperties)
                : formatSchemaType(schema.unevaluatedProperties!)}
            </div>
          )
        : null}

      {hasUnevalItems
        ? (
            <div className="font-mono">
              <span className="text-foreground">unevaluatedItems:</span>
              {' '}
              {typeof schema.unevaluatedItems === 'boolean'
                ? String(schema.unevaluatedItems)
                : formatSchemaType(schema.unevaluatedItems!)}
            </div>
          )
        : null}

      {hasContains && schema.contains
        ? (
            <div className="font-mono">
              <span className="text-foreground">contains:</span>
              {' '}
              {formatSchemaType(schema.contains)}
              {schema.minContains !== undefined || schema.maxContains !== undefined
                ? ` (${schema.minContains ?? 1}..${schema.maxContains ?? '∞'})`
                : ''}
            </div>
          )
        : null}
    </div>
  )
}

export interface SchemaCardProps {
  rootLabel: string
  content: NormalizedMediaType[]
  activeContentType: string
  onContentTypeChange: (next: string) => void
  tsType: string
  panelKey: string
  onSelectModel?: (modelName: string) => void
  labels: {
    copyType: string
    copied: string
    filterProperties: string
    emptyObject: string
    noSchema: string
  }
}

interface StackEntry {
  id: string
  label: string
  jsonPath: string
  schema: NormalizedSchema
}

function InlineCopyTypeButton({
  text,
  label,
  copiedLabel
}: {
  text: string
  label: string
  copiedLabel: string
}) {
  const [copied, setCopied] = useState(false)
  const copyTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
    }
  }, [])

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
      copyTimerRef.current = window.setTimeout(() => {
        copyTimerRef.current = null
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
      title={copied ? copiedLabel : label}
      className="-my-1 inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-muted transition-colors duration-100 hover:bg-card-elevated hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden disabled:pointer-events-none disabled:opacity-50"
    >
      {copied
        ? <CheckIcon width={14} height={14} aria-hidden="true" focusable="false" className="shrink-0 text-method-get" />
        : <CopyIcon width={14} height={14} aria-hidden="true" focusable="false" className="shrink-0" />}
      <span>{copied ? copiedLabel : 'TypeScript'}</span>
    </button>
  )
}

function CopyJsonPathButton({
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
          : 'text-muted opacity-0 group-hover/prop:opacity-100 hover:bg-secondary hover:text-foreground'
      )}
    >
      {copied
        ? <CheckIcon width={12} height={12} aria-hidden="true" focusable="false" className="shrink-0" />
        : <CopyIcon width={12} height={12} aria-hidden="true" focusable="false" className="shrink-0" />}
      <span className="max-w-44 truncate">{copied ? copiedLabel : jsonPath}</span>
    </button>
  )
}

function ConstraintBadge({ label, value }: { label: string, value: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-secondary px-1.5 py-0.5 text-muted">
      <span>{label}</span>
      <span className="max-w-64 truncate text-foreground">{value}</span>
    </span>
  )
}

function SchemaConstraints({ schema }: { schema: NormalizedSchema }) {
  const rangeText = formatRange(schema)
  const lengthText = formatLength(schema)
  const itemsText = formatItemsRange(schema)
  const { hasExample, value: exampleValue } = getSchemaExample(schema)
  const hasAdditionalBool = typeof schema.additionalProperties === 'boolean'

  const hasAny = Boolean(
    schema.format
    || 'const' in schema
    || schema.discriminator
    || rangeText
    || lengthText
    || itemsText
    || schema.pattern
    || schema.uniqueItems
    || schema.multipleOf !== undefined
    || schema.default !== undefined
    || hasExample
    || hasAdditionalBool
  )

  if (!hasAny) return null

  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono text-xs">
      {schema.format ? <ConstraintBadge label="Format" value={schema.format} /> : null}
      {'const' in schema ? <ConstraintBadge label="Const" value={JSON.stringify(schema.const)} /> : null}
      {schema.discriminator ? <ConstraintBadge label="Discriminator" value={schema.discriminator.propertyName} /> : null}
      {rangeText ? <ConstraintBadge label="Range" value={rangeText} /> : null}
      {lengthText ? <ConstraintBadge label="Length" value={lengthText} /> : null}
      {itemsText ? <ConstraintBadge label="Items" value={itemsText} /> : null}
      {schema.pattern ? <ConstraintBadge label="Pattern" value={schema.pattern} /> : null}
      {schema.uniqueItems ? <ConstraintBadge label="Unique" value="true" /> : null}
      {schema.multipleOf !== undefined ? <ConstraintBadge label="Multiple of" value={String(schema.multipleOf)} /> : null}
      {schema.default !== undefined ? <ConstraintBadge label="Default" value={JSON.stringify(schema.default)} /> : null}
      {hasExample ? <ConstraintBadge label="Example" value={JSON.stringify(exampleValue)} /> : null}
      {hasAdditionalBool
        ? <ConstraintBadge label="Additional props" value={String(schema.additionalProperties)} />
        : null}
    </div>
  )
}

export function SchemaCard({
  rootLabel,
  content,
  activeContentType,
  onContentTypeChange,
  tsType,
  panelKey,
  onSelectModel,
  labels
}: SchemaCardProps) {
  const { t } = useTranslation()
  const [filter, setFilter] = useState('')
  const [stack, setStack] = useState<StackEntry[]>([])
  const [variantMap, setVariantMap] = useState<Record<string, number>>({})
  const [viewMode, setViewMode] = useState<'drill' | 'tree'>('drill')

  const activeMedia = content.find((m) => m.contentType === activeContentType)
    ?? content[0]
    ?? null
  const rootSchema = activeMedia?.schema ?? null

  const effectiveStack = useMemo<StackEntry[]>(() => {
    if (!rootSchema) return []
    if (stack.length === 0) {
      return [{ id: 'root', label: rootLabel, jsonPath: '$', schema: rootSchema }]
    }
    return stack
  }, [rootLabel, rootSchema, stack])

  const current = effectiveStack[effectiveStack.length - 1]
  const isArrayNode = current?.schema.type === 'array' && Boolean(current.schema.items)
  const baseTargetSchema = isArrayNode
    ? current.schema.items!
    : current?.schema ?? null
  const baseJsonPath = isArrayNode
    ? `${current.jsonPath}[*]`
    : (current?.jsonPath ?? '$')

  const unionInfo = getUnionInfo(baseTargetSchema)
  const variantKey = current ? `${panelKey}:${current.id}` : panelKey
  const selectedVariantIdx = unionInfo
    ? Math.min(variantMap[variantKey] ?? 0, unionInfo.variants.length - 1)
    : 0
  const selectedVariant = unionInfo ? unionInfo.variants[selectedVariantIdx] : null

  const displaySchema = selectedVariant ?? baseTargetSchema
  const effectiveDisplaySchema = displaySchema?.type === 'array' && displaySchema.items
    ? displaySchema.items
    : displaySchema
  const { props, required } = effectiveDisplaySchema
    ? mergeObjectSchema(effectiveDisplaySchema)
    : { props: {}, required: new Set<string>() }

  const additionalSchema = effectiveDisplaySchema?.additionalProperties
    && typeof effectiveDisplaySchema.additionalProperties === 'object'
    ? effectiveDisplaySchema.additionalProperties
    : null

  const normalizedFilter = filter.trim().toLowerCase()
  const entries = Object.entries(props).filter(([name]) =>
    normalizedFilter ? name.toLowerCase().includes(normalizedFilter) : true)

  return (
    <div className="@container overflow-clip rounded-xl border border-border bg-card text-foreground">
      {/* Row 1: Media type selector */}
      {content.length > 0
        ? (
            <div className="flex h-9 items-center border-b border-border px-1.5 text-[13px]">
              {content.length > 1
                ? (
                    <Select.Root
                      value={activeMedia?.contentType ?? ''}
                      onValueChange={(next) => {
                        setStack([])
                        onContentTypeChange(next)
                      }}
                    >
                      <Select.Trigger
                        aria-label="Media type"
                        className="h-7 w-auto min-w-0 gap-1.5 rounded-md border-0 bg-transparent px-1.5 py-0 font-mono text-[13px] font-medium text-foreground hover:bg-secondary focus-visible:ring-2"
                      >
                        <Select.Value />
                      </Select.Trigger>
                      <Select.Content align="start">
                        {content.map((m) => (
                          <Select.Item
                            key={m.contentType}
                            value={m.contentType}
                            label={m.contentType}
                          >
                            {m.contentType}
                          </Select.Item>
                        ))}
                      </Select.Content>
                    </Select.Root>
                  )
                : (
                    <span className="px-1.5 font-mono text-[13px] font-medium text-foreground">
                      {activeMedia?.contentType}
                    </span>
                  )}
            </div>
          )
        : null}

      {/* Row 2: Breadcrumb + Filter Properties + TypeScript */}
      <div className="flex flex-wrap border-b border-border">
        <nav
          aria-label="Schema path"
          className="ms-1.5 me-1 flex h-9 min-w-0 flex-1 scrollbar-none items-center overflow-x-auto font-mono text-[0.8125rem]"
        >
          {effectiveStack.length === 0
            ? <span className="truncate px-1.5 py-1 font-medium text-foreground">{rootLabel}</span>
            : effectiveStack.map((item, idx) => {
                const isLast = idx === effectiveStack.length - 1
                return (
                  <span key={item.id} className="inline-flex min-w-0 items-center gap-0.5">
                    {idx > 0
                      ? (
                          <CaretRightIcon
                            width={14}
                            height={14}
                            aria-hidden="true"
                            focusable="false"
                            className="shrink-0 text-muted"
                          />
                        )
                      : null}
                    {isLast
                      ? (
                          <span
                            aria-current="page"
                            className="truncate px-1.5 py-1 font-medium text-foreground"
                          >
                            {item.label}
                          </span>
                        )
                      : (
                          <button
                            type="button"
                            onClick={() => setStack(effectiveStack.slice(0, idx + 1))}
                            className="cursor-pointer truncate rounded-md px-1.5 py-1 text-muted transition-colors hover:bg-secondary hover:text-foreground"
                          >
                            {item.label}
                          </button>
                        )}
                  </span>
                )
              })}
        </nav>

        <div className="flex h-9 items-center gap-1 pe-1 @max-xl:basis-full @max-xl:border-t @max-xl:border-border @max-xl:ps-1.5">
          {rootSchema && Object.keys(props).length > 0
            ? (
                <label className="flex h-7 cursor-text items-center gap-1.5 rounded-md border border-border bg-secondary px-2 text-muted transition-shadow focus-within:ring-1 focus-within:ring-ring @max-xl:flex-1 @xl:w-40">
                  <FunnelIcon width={14} height={14} aria-hidden="true" focusable="false" className="shrink-0" />
                  <input
                    type="text"
                    aria-label={labels.filterProperties}
                    value={filter}
                    onChange={(event) => setFilter(event.target.value)}
                    placeholder={labels.filterProperties}
                    className="min-w-0 flex-1 border-0 bg-transparent p-0 text-[0.8125rem] text-foreground outline-hidden placeholder:text-muted"
                  />
                </label>
              )
            : null}
          {rootSchema && Object.keys(props).length > 0
            ? (
                <Tab.Root
                  value={viewMode}
                  onValueChange={(next) => setViewMode(next as 'drill' | 'tree')}
                  layoutId={`schema-view-mode-${panelKey}`}
                >
                  <Tab.List aria-label="Schema view mode">
                    <Tab.Trigger value="drill">{t('viewList', 'List')}</Tab.Trigger>
                    <Tab.Trigger value="tree">{t('viewTree', 'Tree')}</Tab.Trigger>
                  </Tab.List>
                </Tab.Root>
              )
            : null}
          {rootSchema
            ? (
                <InlineCopyTypeButton
                  text={tsType}
                  label={labels.copyType}
                  copiedLabel={labels.copied}
                />
              )
            : null}
        </div>
      </div>

      {/* Body: schema properties */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={`${panelKey}-${current?.id ?? 'empty'}-${selectedVariantIdx}`}
          initial={{ opacity: 0, x: 6 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -6 }}
          transition={{ duration: 0.14, ease: 'easeOut' }}
          className="px-4 py-3"
        >
          {!rootSchema
            ? <div className="py-1 text-sm text-muted">{labels.noSchema}</div>
            : (
                <>
                  {baseTargetSchema?.description
                    ? (
                        <div className="mb-3 text-sm text-muted">
                          <Markdown content={baseTargetSchema.description} />
                        </div>
                      )
                    : null}

                  {/* Interactive oneOf / anyOf + discriminator switcher */}
                  {unionInfo
                    ? (
                        <div className="mb-3 rounded-lg border border-border bg-secondary/40 p-2.5">
                          <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-mono font-semibold tracking-wide text-muted uppercase">
                              {unionInfo.kind}
                            </span>
                            {unionInfo.discriminator
                              ? (
                                  <span className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-1.5 py-0.5 font-mono text-[11px] text-muted">
                                    <span>discriminator:</span>
                                    <span className="text-foreground">{unionInfo.discriminator.propertyName}</span>
                                    {unionInfo.discriminator.defaultMapping
                                      ? (
                                          <span className="text-muted">
                                            (default:
                                            {' '}
                                            {unionInfo.discriminator.defaultMapping}
                                            )
                                          </span>
                                        )
                                      : null}
                                  </span>
                                )
                              : null}
                          </div>
                          <div
                            role="tablist"
                            aria-label={`${unionInfo.kind} variants`}
                            className="flex flex-wrap gap-1.5"
                          >
                            {unionInfo.variants.map((variant, idx) => {
                              const active = idx === selectedVariantIdx
                              const label = getVariantLabel(variant, idx, unionInfo.discriminator)
                              return (
                                <button
                                  key={`${idx}-${label}`}
                                  type="button"
                                  role="tab"
                                  aria-selected={active}
                                  onClick={() => setVariantMap((prev) => ({ ...prev, [variantKey]: idx }))}
                                  className={cn(
                                    'cursor-pointer rounded-md border px-2.5 py-1 font-mono text-xs transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden',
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
                        </div>
                      )
                    : null}

                  {/* Selected variant description (when distinct from parent) */}
                  {selectedVariant?.description && selectedVariant.description !== baseTargetSchema?.description
                    ? (
                        <div className="mb-3 text-sm text-muted">
                          <Markdown content={selectedVariant.description} />
                        </div>
                      )
                    : null}

                  {/* Root/variant scalar or array summary when there are no object properties */}
                  {entries.length === 0 && !additionalSchema
                    ? (
                        effectiveDisplaySchema && (effectiveDisplaySchema.type || 'const' in effectiveDisplaySchema || effectiveDisplaySchema.enum)
                          ? (
                              <div className="py-1">
                                <div className="flex flex-wrap items-baseline gap-2 font-mono text-[13px] leading-5">
                                  <span className="text-foreground">{formatSchemaType(effectiveDisplaySchema)}</span>
                                  {isNullableSchema(effectiveDisplaySchema)
                                    ? (
                                        <span className="rounded-md border border-border bg-secondary px-1.5 py-0.5 font-sans text-[11px] font-medium text-muted">
                                          nullable
                                        </span>
                                      )
                                    : null}
                                </div>
                                <SchemaConstraints schema={effectiveDisplaySchema} />
                                <SchemaAdvancedMeta schema={effectiveDisplaySchema} />
                                {Array.isArray(effectiveDisplaySchema.enum) && effectiveDisplaySchema.enum.length > 0
                                  ? (
                                      <div className="mt-2">
                                        <div className="mb-1.5 text-xs text-muted">Value in</div>
                                        <div className="flex flex-wrap gap-1.5">
                                          {effectiveDisplaySchema.enum.map((val, idx) => (
                                            <span
                                              key={idx}
                                              className="inline-flex items-center rounded-md border border-border bg-secondary px-2 py-0.5 font-mono text-xs text-foreground"
                                            >
                                              {JSON.stringify(val)}
                                            </span>
                                          ))}
                                        </div>
                                      </div>
                                    )
                                  : null}
                              </div>
                            )
                          : <div className="py-2 text-sm text-muted">{labels.emptyObject}</div>
                      )
                    : viewMode === 'tree'
                      ? (
                          <SchemaTreeView
                            entries={entries}
                            required={required}
                            baseJsonPath={baseJsonPath}
                            additionalSchema={additionalSchema}
                            copiedLabel={labels.copied}
                            onSelectModel={onSelectModel}
                          />
                        )
                      : (
                          <div className="divide-y divide-border">
                            {entries.map(([name, prop]) => {
                              const isReq = required.has(name)
                              const drillable = canDrillInto(prop)
                              const typeText = formatSchemaType(prop)
                              const nullable = isNullableSchema(prop)
                              const propJsonPath = appendJsonPathSegment(baseJsonPath, name)
                              const hasUnion = getUnionInfo(prop) !== null

                              return (
                                <div key={name} className="group/prop py-3 first:pt-1 last:pb-1">
                                  <div className="flex flex-wrap items-center gap-2 font-mono text-[13px] leading-5">
                                    <span className="font-medium text-accent">
                                      {name}
                                      {isReq
                                        ? <span className="text-danger">*</span>
                                        : <span className="text-muted">?</span>}
                                    </span>

                                    {drillable
                                      ? (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setStack([
                                                ...effectiveStack,
                                                {
                                                  id: `${current.id}.${name}`,
                                                  label: name,
                                                  jsonPath: propJsonPath,
                                                  schema: prop
                                                }
                                              ])}
                                            className="cursor-pointer border-b border-dotted border-muted/60 text-muted transition-colors hover:border-foreground hover:text-foreground"
                                          >
                                            {typeText}
                                          </button>
                                        )
                                      : <span className="text-muted">{typeText}</span>}

                                    {prop.refName && onSelectModel
                                      ? (
                                          <button
                                            type="button"
                                            onClick={() => onSelectModel(prop.refName!)}
                                            title={`Open model ${prop.refName}`}
                                            className="cursor-pointer rounded-md border border-border bg-secondary px-1.5 py-0.5 font-mono text-[11px] text-muted transition-colors hover:border-border-strong hover:text-foreground"
                                          >
                                            {prop.refName}
                                          </button>
                                        )
                                      : null}

                                    {hasUnion
                                      ? (
                                          <span className="rounded-md border border-border bg-secondary px-1.5 py-0.5 font-mono text-[11px] text-muted">
                                            {getUnionInfo(prop)!.kind}
                                          </span>
                                        )
                                      : null}

                                    {nullable
                                      ? (
                                          <span className="rounded-md border border-border bg-secondary px-1.5 py-0.5 font-sans text-[11px] font-medium text-muted">
                                            nullable
                                          </span>
                                        )
                                      : null}
                                    {prop.deprecated
                                      ? (
                                          <span className="rounded-md bg-danger-soft px-1.5 py-0.5 font-sans text-[11px] font-medium text-danger">
                                            deprecated
                                          </span>
                                        )
                                      : null}
                                    {prop.readOnly
                                      ? (
                                          <span className="rounded-md border border-border bg-secondary px-1.5 py-0.5 font-sans text-[11px] font-medium text-muted">
                                            readOnly
                                          </span>
                                        )
                                      : null}
                                    {prop.writeOnly
                                      ? (
                                          <span className="rounded-md border border-border bg-secondary px-1.5 py-0.5 font-sans text-[11px] font-medium text-muted">
                                            writeOnly
                                          </span>
                                        )
                                      : null}

                                    <CopyJsonPathButton
                                      jsonPath={propJsonPath}
                                      copiedLabel={labels.copied}
                                    />
                                  </div>

                                  {prop.description
                                    ? (
                                        <div className="mt-1 text-sm text-muted">
                                          <Markdown content={prop.description} />
                                        </div>
                                      )
                                    : null}

                                  <SchemaConstraints schema={prop} />
                                  <SchemaAdvancedMeta schema={prop} />

                                  {Array.isArray(prop.enum) && prop.enum.length > 0
                                    ? (
                                        <div className="mt-2">
                                          <div className="mb-1.5 text-xs text-muted">Value in</div>
                                          <div className="flex flex-wrap gap-1.5">
                                            {prop.enum.map((val, idx) => (
                                              <span
                                                key={idx}
                                                className="inline-flex items-center rounded-md border border-border bg-secondary px-2 py-0.5 font-mono text-xs text-foreground"
                                              >
                                                {JSON.stringify(val)}
                                              </span>
                                            ))}
                                          </div>
                                        </div>
                                      )
                                    : null}
                                </div>
                              )
                            })}

                            {/* additionalProperties object schema entry */}
                            {additionalSchema
                              ? (
                                  <div className="group/prop py-3 last:pb-1">
                                    <div className="flex flex-wrap items-center gap-2 font-mono text-[13px] leading-5">
                                      <span className="font-medium text-muted">[key: string]</span>
                                      {canDrillInto(additionalSchema)
                                        ? (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setStack([
                                                  ...effectiveStack,
                                                  {
                                                    id: `${current.id}.[key]`,
                                                    label: '[key: string]',
                                                    jsonPath: `${baseJsonPath}.*`,
                                                    schema: additionalSchema
                                                  }
                                                ])}
                                              className="cursor-pointer border-b border-dotted border-muted/60 text-muted transition-colors hover:border-foreground hover:text-foreground"
                                            >
                                              {formatSchemaType(additionalSchema)}
                                            </button>
                                          )
                                        : <span className="text-muted">{formatSchemaType(additionalSchema)}</span>}
                                      <CopyJsonPathButton
                                        jsonPath={`${baseJsonPath}.*`}
                                        copiedLabel={labels.copied}
                                      />
                                    </div>
                                    {additionalSchema.description
                                      ? (
                                          <div className="mt-1 text-sm text-muted">
                                            <Markdown content={additionalSchema.description} />
                                          </div>
                                        )
                                      : null}
                                    <SchemaConstraints schema={additionalSchema} />
                                    <SchemaAdvancedMeta schema={additionalSchema} />
                                  </div>
                                )
                              : null}
                          </div>
                        )}
                </>
              )}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
