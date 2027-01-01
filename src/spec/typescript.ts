import type { NormalizedSchema } from '../types'

function toPascalCase(raw: string): string {
  const words = raw
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)

  if (words.length === 0) return 'Schema'
  const joined = words
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join('')
  return /^\d/.test(joined) ? `T${joined}` : joined
}

function formatKey(key: string): string {
  return /^[a-z_$][\w$]*$/i.test(key) ? key : JSON.stringify(key)
}

export function schemaToTypeScript(
  schema: NormalizedSchema | null | undefined,
  indent = 0,
  depth = 0
): string {
  if (!schema || depth > 6) return 'unknown'
  if (schema.circular) return schema.refName ? toPascalCase(schema.refName) : 'unknown'

  if ('const' in schema) {
    const literal = JSON.stringify(schema.const)
    return schema.nullable ? `${literal} | null` : literal
  }

  if (Array.isArray(schema.enum) && schema.enum.length > 0) {
    const union = schema.enum.map((v) => JSON.stringify(v)).join(' | ')
    return schema.nullable ? `${union} | null` : union
  }

  if (Array.isArray(schema.oneOf) && schema.oneOf.length > 0) {
    const union = schema.oneOf
      .map((s) => schemaToTypeScript(s, indent, depth + 1))
      .join(' | ')
    return schema.nullable ? `${union} | null` : union
  }

  if (Array.isArray(schema.anyOf) && schema.anyOf.length > 0) {
    const union = schema.anyOf
      .map((s) => schemaToTypeScript(s, indent, depth + 1))
      .join(' | ')
    return schema.nullable ? `${union} | null` : union
  }

  if (Array.isArray(schema.allOf) && schema.allOf.length > 0) {
    const parts = schema.allOf.map((s) =>
      schemaToTypeScript(s, indent, depth + 1))
    const intersection = parts.join(' & ')
    return schema.nullable ? `(${intersection}) | null` : intersection
  }

  const primaryType = Array.isArray(schema.type)
    ? schema.type
    : schema.type
      ? [schema.type]
      : []

  if (schema.properties && Object.keys(schema.properties).length > 0) {
    const required = new Set(schema.required ?? [])
    const pad = '  '.repeat(indent + 1)
    const closePad = '  '.repeat(indent)
    const lines = Object.entries(schema.properties).map(([key, prop]) => {
      const ro = prop.readOnly ? 'readonly ' : ''
      const opt = required.has(key) ? '' : '?'
      const value = schemaToTypeScript(prop, indent + 1, depth + 1)
      return `${pad}${ro}${formatKey(key)}${opt}: ${value}`
    })
    const body = `{\n${lines.join('\n')}\n${closePad}}`
    return schema.nullable ? `${body} | null` : body
  }

  if (Array.isArray(schema.prefixItems) && schema.prefixItems.length > 0) {
    const tuple = `[${schema.prefixItems.map((item) => schemaToTypeScript(item, indent, depth + 1)).join(', ')}]`
    return schema.nullable ? `${tuple} | null` : tuple
  }

  if (primaryType.includes('array') || schema.items) {
    const itemType = schemaToTypeScript(schema.items ?? null, indent, depth + 1)
    const arr = itemType.includes(' | ') || itemType.includes(' & ')
      ? `Array<${itemType}>`
      : `${itemType}[]`
    return schema.nullable ? `${arr} | null` : arr
  }

  if (schema.additionalProperties && typeof schema.additionalProperties === 'object') {
    const valueType = schemaToTypeScript(schema.additionalProperties, indent, depth + 1)
    const rec = `Record<string, ${valueType}>`
    return schema.nullable ? `${rec} | null` : rec
  }

  if (primaryType.length > 0) {
    const mapped = primaryType.map((t) => {
      if (t === 'integer' || t === 'number') return 'number'
      if (t === 'boolean') return 'boolean'
      if (t === 'string') {
        return schema.format === 'binary' ? 'File | Blob' : 'string'
      }
      if (t === 'null') return 'null'
      if (t === 'object') return 'Record<string, unknown>'
      return 'unknown'
    })
    if (schema.nullable && !mapped.includes('null')) mapped.push('null')
    return mapped.join(' | ')
  }

  return 'unknown'
}

export function createNamedType(
  name: string,
  schema: NormalizedSchema | null | undefined
): string {
  const safeName = toPascalCase(name)
  return `export type ${safeName} = ${schemaToTypeScript(schema)}`
}
