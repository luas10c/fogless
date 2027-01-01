import type { NormalizedSchema } from '../types'

export function buildExample(
  schema: NormalizedSchema | null | undefined,
  depth = 0
): unknown {
  if (!schema || depth > 6) return null
  if (schema.circular) return null
  if (schema.example !== undefined) return schema.example
  if (Array.isArray(schema.examples) && schema.examples.length > 0) {
    return schema.examples[0]
  }
  if (schema.default !== undefined) return schema.default
  if (Array.isArray(schema.enum) && schema.enum.length > 0) {
    return schema.enum[0]
  }

  if (Array.isArray(schema.allOf) && schema.allOf.length > 0) {
    const merged: Record<string, unknown> = {}
    for (const part of schema.allOf) {
      const val = buildExample(part, depth + 1)
      if (val && typeof val === 'object' && !Array.isArray(val)) {
        Object.assign(merged, val)
      }
    }
    return merged
  }

  if (Array.isArray(schema.oneOf) && schema.oneOf.length > 0) {
    return buildExample(schema.oneOf[0], depth + 1)
  }

  if (Array.isArray(schema.anyOf) && schema.anyOf.length > 0) {
    return buildExample(schema.anyOf[0], depth + 1)
  }

  const primaryType = Array.isArray(schema.type)
    ? schema.type[0]
    : schema.type

  if (primaryType === 'object' || schema.properties) {
    const obj: Record<string, unknown> = {}
    for (const [key, prop] of Object.entries(schema.properties ?? {})) {
      obj[key] = buildExample(prop, depth + 1)
    }
    return obj
  }

  if (primaryType === 'array') {
    return schema.items ? [buildExample(schema.items, depth + 1)] : []
  }

  if (primaryType === 'integer' || primaryType === 'number') {
    return schema.minimum ?? 0
  }

  if (primaryType === 'boolean') return true
  if (primaryType === 'null') return null

  if (schema.format === 'date-time') return '2026-01-01T00:00:00Z'
  if (schema.format === 'date') return '2026-01-01'
  if (schema.format === 'email') return 'user@example.com'
  if (schema.format === 'uuid') return '00000000-0000-4000-8000-000000000000'
  if (schema.format === 'uri' || schema.format === 'url') {
    return 'https://example.com'
  }

  if (primaryType === 'string') return 'string'
  return null
}

export function formatSchemaType(schema: NormalizedSchema | null): string {
  if (!schema) return 'unknown'
  const base = (() => {
    if (Array.isArray(schema.type)) return schema.type.join(' | ')
    if (schema.type === 'array') {
      return `array<${formatSchemaType(schema.items ?? null)}>`
    }
    if (schema.oneOf && schema.oneOf.length > 0) {
      return schema.oneOf.map((s) => formatSchemaType(s)).join(' | ')
    }
    if (schema.anyOf && schema.anyOf.length > 0) {
      return schema.anyOf.map((s) => formatSchemaType(s)).join(' | ')
    }
    if (schema.allOf && schema.allOf.length > 0) return 'object'
    if (schema.properties) return 'object'
    if (schema.type) return schema.type
    if (schema.refName) return schema.refName
    return 'unknown'
  })()

  return schema.nullable && !base.includes('null') ? `${base} | null` : base
}
