import type { NormalizedParameter, NormalizedSchema } from '../../types'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const DATE_TIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/
const IPV4_RE = /^(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/
const IPV6_RE = /^[0-9a-fA-F:]+$/

function resolveType(type?: string | string[]): string | undefined {
  if (!type) return undefined
  if (typeof type === 'string') return type
  return type.find((t) => t !== 'null') ?? type[0]
}

function validateFormat(format: string, value: string): string | null {
  switch (format) {
    case 'email':
      return EMAIL_RE.test(value) ? null : 'Must be a valid email address'
    case 'uri':
    case 'url':
      try {
        new URL(value)
        return null
      } catch {
        return 'Must be a valid URL'
      }
    case 'uuid':
      return UUID_RE.test(value) ? null : 'Must be a valid UUID'
    case 'date':
      if (!DATE_RE.test(value) || Number.isNaN(Date.parse(value))) {
        return 'Must be a valid date (YYYY-MM-DD)'
      }
      return null
    case 'date-time':
      if (!DATE_TIME_RE.test(value) || Number.isNaN(Date.parse(value))) {
        return 'Must be a valid ISO date-time'
      }
      return null
    case 'ipv4':
      return IPV4_RE.test(value) ? null : 'Must be a valid IPv4 address'
    case 'ipv6':
      return value.includes(':') && IPV6_RE.test(value)
        ? null
        : 'Must be a valid IPv6 address'
    default:
      return null
  }
}

export function getInputTypeForFormat(format?: string): string {
  switch (format) {
    case 'email':
      return 'email'
    case 'uri':
    case 'url':
      return 'url'
    case 'date':
      return 'date'
    default:
      return 'text'
  }
}

export function parameterErrorKey(
  location: NormalizedParameter['in'],
  name: string
): string {
  return `${location}:${name}`
}

export function validateParameter(
  param: NormalizedParameter,
  rawValue: string
): string | null {
  const value = rawValue.trim()

  if (!value) {
    return param.required ? 'Required field' : null
  }

  const schema = param.schema
  const type = resolveType(schema.type)

  if (type === 'integer' || type === 'number') {
    const num = Number(value)
    if (!Number.isFinite(num)) return 'Must be a valid number'
    if (type === 'integer' && !Number.isInteger(num)) {
      return 'Must be an integer'
    }
    if (schema.minimum !== undefined && num < schema.minimum) {
      return `Must be >= ${schema.minimum}`
    }
    if (schema.maximum !== undefined && num > schema.maximum) {
      return `Must be <= ${schema.maximum}`
    }
    if (schema.exclusiveMinimum !== undefined && num <= schema.exclusiveMinimum) {
      return `Must be > ${schema.exclusiveMinimum}`
    }
    if (schema.exclusiveMaximum !== undefined && num >= schema.exclusiveMaximum) {
      return `Must be < ${schema.exclusiveMaximum}`
    }
  } else if (type === 'boolean') {
    if (value !== 'true' && value !== 'false') {
      return 'Must be true or false'
    }
  } else {
    if (schema.minLength !== undefined && value.length < schema.minLength) {
      return `Minimum length is ${schema.minLength}`
    }
    if (schema.maxLength !== undefined && value.length > schema.maxLength) {
      return `Maximum length is ${schema.maxLength}`
    }
    if (schema.pattern) {
      try {
        if (!new RegExp(schema.pattern).test(value)) {
          return `Must match pattern: ${schema.pattern}`
        }
      } catch {
        // Ignore invalid regex from spec
      }
    }
    if (schema.format) {
      const formatError = validateFormat(schema.format, value)
      if (formatError) return formatError
    }
  }

  if (Array.isArray(schema.enum) && schema.enum.length > 0) {
    const allowed = schema.enum.map(String)
    if (!allowed.includes(value)) {
      return `Must be one of: ${allowed.join(', ')}`
    }
  }

  return null
}

export function validateParameters(
  parameters: NormalizedParameter[],
  valuesByIn: Record<NormalizedParameter['in'], Record<string, string>>
): Record<string, string> {
  const errors: Record<string, string> = {}

  for (const param of parameters) {
    const value = valuesByIn[param.in][param.name] ?? ''
    const error = validateParameter(param, value)
    if (error) {
      errors[parameterErrorKey(param.in, param.name)] = error
    }
  }

  return errors
}

/**
 * Lightweight recursive JSON Schema validator for real-time playground checks
 * (supports type, const, enum, required, numeric/string/array bounds, pattern, uniqueItems).
 */
export function validateValueAgainstSchema(
  value: unknown,
  schema: NormalizedSchema,
  path = '$'
): string[] {
  const errors: string[] = []

  if ('const' in schema && !Object.is(value, schema.const)) {
    errors.push(`${path}: must equal ${JSON.stringify(schema.const)}`)
    return errors
  }

  if (Array.isArray(schema.enum) && schema.enum.length > 0) {
    const matched = schema.enum.some((entry) => JSON.stringify(entry) === JSON.stringify(value))
    if (!matched) {
      errors.push(`${path}: must be one of ${schema.enum.map((e) => JSON.stringify(e)).join(', ')}`)
    }
  }

  const allowedTypes = schema.type
    ? (Array.isArray(schema.type) ? schema.type : [schema.type])
    : []

  if (value === null) {
    if (allowedTypes.length > 0 && !allowedTypes.includes('null') && !schema.nullable) {
      errors.push(`${path}: must not be null`)
    }
    return errors
  }

  if (allowedTypes.length > 0) {
    const actualType = Array.isArray(value)
      ? 'array'
      : typeof value === 'number' && Number.isInteger(value)
        ? 'integer'
        : typeof value
    const ok = allowedTypes.includes(actualType)
      || (actualType === 'integer' && allowedTypes.includes('number'))
    if (!ok) {
      errors.push(`${path}: expected ${allowedTypes.join(' | ')}, got ${actualType}`)
      return errors
    }
  }

  if (typeof value === 'number') {
    if (schema.minimum !== undefined && value < schema.minimum) {
      errors.push(`${path}: must be >= ${schema.minimum}`)
    }
    if (schema.maximum !== undefined && value > schema.maximum) {
      errors.push(`${path}: must be <= ${schema.maximum}`)
    }
    if (schema.exclusiveMinimum !== undefined && value <= schema.exclusiveMinimum) {
      errors.push(`${path}: must be > ${schema.exclusiveMinimum}`)
    }
    if (schema.exclusiveMaximum !== undefined && value >= schema.exclusiveMaximum) {
      errors.push(`${path}: must be < ${schema.exclusiveMaximum}`)
    }
  } else if (typeof value === 'string') {
    if (schema.minLength !== undefined && value.length < schema.minLength) {
      errors.push(`${path}: minimum length is ${schema.minLength}`)
    }
    if (schema.maxLength !== undefined && value.length > schema.maxLength) {
      errors.push(`${path}: maximum length is ${schema.maxLength}`)
    }
    if (schema.pattern) {
      try {
        if (!new RegExp(schema.pattern).test(value)) {
          errors.push(`${path}: must match pattern ${schema.pattern}`)
        }
      } catch {
        // Ignore invalid regex from spec
      }
    }
    if (schema.format) {
      const formatError = validateFormat(schema.format, value)
      if (formatError) errors.push(`${path}: ${formatError}`)
    }
  } else if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) {
      errors.push(`${path}: minimum items is ${schema.minItems}`)
    }
    if (schema.maxItems !== undefined && value.length > schema.maxItems) {
      errors.push(`${path}: maximum items is ${schema.maxItems}`)
    }
    if (schema.uniqueItems) {
      const seen = new Set<string>()
      for (const item of value) {
        const key = JSON.stringify(item)
        if (seen.has(key)) {
          errors.push(`${path}: items must be unique`)
          break
        }
        seen.add(key)
      }
    }
    if (schema.items) {
      value.forEach((item, idx) => {
        errors.push(...validateValueAgainstSchema(item, schema.items!, `${path}[${idx}]`))
      })
    }
  } else if (typeof value === 'object') {
    const obj = value as Record<string, unknown>
    if (Array.isArray(schema.required)) {
      for (const key of schema.required) {
        if (!(key in obj)) {
          errors.push(`${path}.${key}: required property missing`)
        }
      }
    }
    if (schema.properties) {
      for (const [key, propSchema] of Object.entries(schema.properties)) {
        if (key in obj) {
          errors.push(...validateValueAgainstSchema(obj[key], propSchema, `${path}.${key}`))
        }
      }
    }
  }

  return errors
}
