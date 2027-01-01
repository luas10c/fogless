import { formatSchemaType } from '../../spec/examples'
import type { NormalizedSchema } from '../../types'

export interface MergedObjectSchema {
  props: Record<string, NormalizedSchema>
  required: Set<string>
}

export function mergeObjectSchema(schema: NormalizedSchema): MergedObjectSchema {
  const props: Record<string, NormalizedSchema> = {}
  const required = new Set<string>(schema.required ?? [])
  if (schema.properties) Object.assign(props, schema.properties)
  if (schema.allOf) {
    for (const part of schema.allOf) {
      if (part.properties) Object.assign(props, part.properties)
      for (const req of part.required ?? []) required.add(req)
    }
  }
  return { props, required }
}

export interface UnionInfo {
  kind: 'oneOf' | 'anyOf'
  variants: NormalizedSchema[]
  discriminator?: {
    propertyName: string
    mapping?: Record<string, string>
    defaultMapping?: string
  }
}

export function getUnionInfo(schema: NormalizedSchema | null | undefined): UnionInfo | null {
  if (!schema || schema.circular) return null
  if (Array.isArray(schema.oneOf) && schema.oneOf.length > 0) {
    return {
      kind: 'oneOf',
      variants: schema.oneOf,
      discriminator: schema.discriminator
    }
  }
  if (Array.isArray(schema.anyOf) && schema.anyOf.length > 0) {
    return {
      kind: 'anyOf',
      variants: schema.anyOf,
      discriminator: schema.discriminator
    }
  }
  return null
}

function refBasename(ref: string): string {
  const part = ref.split('/').pop() ?? ''
  return part.replace(/^#/, '')
}

export function getVariantLabel(
  variant: NormalizedSchema,
  index: number,
  discriminator?: UnionInfo['discriminator']
): string {
  if (discriminator?.mapping && variant.refName) {
    for (const [key, ref] of Object.entries(discriminator.mapping)) {
      if (refBasename(ref) === variant.refName) {
        return key
      }
    }
  }
  if (variant.title && variant.title.trim() !== '') {
    return variant.title
  }
  if (variant.refName && variant.refName.trim() !== '') {
    return variant.refName
  }
  if ('const' in variant && variant.const !== undefined) {
    return JSON.stringify(variant.const)
  }
  const formatted = formatSchemaType(variant)
  if (formatted && formatted !== 'object' && formatted !== 'unknown') {
    return formatted
  }
  return `Option ${index + 1}`
}

export function canDrillInto(schema: NormalizedSchema): boolean {
  if (schema.circular) return false
  const { props } = mergeObjectSchema(schema)
  if (Object.keys(props).length > 0) return true
  if (schema.items) return true
  if (getUnionInfo(schema) !== null) return true
  if (schema.additionalProperties && typeof schema.additionalProperties === 'object') {
    const inner = mergeObjectSchema(schema.additionalProperties)
    return Object.keys(inner.props).length > 0 || Boolean(schema.additionalProperties.items) || getUnionInfo(schema.additionalProperties) !== null
  }
  return false
}

export function formatRange(schema: NormalizedSchema): string | null {
  const min = schema.minimum ?? schema.exclusiveMinimum
  const max = schema.maximum ?? schema.exclusiveMaximum
  if (min === undefined && max === undefined) return null
  const leftOp = schema.exclusiveMinimum !== undefined ? '<' : '≤'
  const rightOp = schema.exclusiveMaximum !== undefined ? '<' : '≤'
  if (min !== undefined && max !== undefined) return `${min} ${leftOp} value ${rightOp} ${max}`
  if (min !== undefined) return `value ${leftOp === '<' ? '>' : '≥'} ${min}`
  return `value ${rightOp} ${max}`
}

export function formatLength(schema: NormalizedSchema): string | null {
  const { minLength, maxLength } = schema
  if (minLength === undefined && maxLength === undefined) return null
  if (minLength !== undefined && maxLength !== undefined) {
    return minLength === maxLength ? `= ${minLength}` : `${minLength}–${maxLength}`
  }
  if (minLength !== undefined) return `≥ ${minLength}`
  return `≤ ${maxLength}`
}

export function formatItemsRange(schema: NormalizedSchema): string | null {
  const { minItems, maxItems } = schema
  if (minItems === undefined && maxItems === undefined) return null
  if (minItems !== undefined && maxItems !== undefined) {
    return minItems === maxItems ? `= ${minItems}` : `${minItems}–${maxItems}`
  }
  if (minItems !== undefined) return `≥ ${minItems}`
  return `≤ ${maxItems}`
}

export function isNullableSchema(schema: NormalizedSchema): boolean {
  if (schema.nullable === true) return true
  if (Array.isArray(schema.type) && schema.type.includes('null')) return true
  return false
}

export function getSchemaExample(schema: NormalizedSchema): { hasExample: boolean, value: unknown } {
  if ('example' in schema && schema.example !== undefined) {
    return { hasExample: true, value: schema.example }
  }
  if (Array.isArray(schema.examples) && schema.examples.length > 0 && schema.examples[0] !== undefined) {
    return { hasExample: true, value: schema.examples[0] }
  }
  return { hasExample: false, value: undefined }
}

const SIMPLE_IDENT_RE = /^[A-Za-z_$][A-Za-z0-9_$]*$/

export function appendJsonPathSegment(base: string, segment: string): string {
  if (SIMPLE_IDENT_RE.test(segment)) {
    return `${base}.${segment}`
  }
  const escaped = segment.replace(/\\/g, '\\\\').replace(/'/g, '\\\'')
  return `${base}['${escaped}']`
}
