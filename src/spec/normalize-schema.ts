import type { NormalizedSchema } from '../types'

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'default'
}

export function collectDynamicAnchors(
  root: unknown,
  map: Map<string, Record<string, unknown>>
): void {
  if (!root || typeof root !== 'object') return
  if (Array.isArray(root)) {
    for (const item of root) collectDynamicAnchors(item, map)
    return
  }
  const obj = root as Record<string, unknown>
  if (typeof obj.$dynamicAnchor === 'string' && obj.$dynamicAnchor !== '') {
    map.set(obj.$dynamicAnchor, obj)
  }
  for (const val of Object.values(obj)) {
    collectDynamicAnchors(val, map)
  }
}

export function resolvePointer(
  root: Record<string, unknown>,
  ref: string
): Record<string, unknown> | null {
  if (!ref.startsWith('#/')) return null
  const parts = ref
    .slice(2)
    .split('/')
    .map((p) => p.replace(/~1/g, '/').replace(/~0/g, '~'))

  let current: unknown = root
  for (const part of parts) {
    if (!isRecord(current)) return null
    current = current[part]
  }
  return isRecord(current) ? current : null
}

export function refBasename(ref: string): string {
  const part = ref.split('/').pop() ?? ''
  return part.replace(/^#/, '')
}

export function normalizeSchemaInternal(
  raw: unknown,
  root: Record<string, unknown>,
  anchors: Map<string, Record<string, unknown>>,
  seenRefs: Set<string>,
  warnings: string[],
  depth: number
): NormalizedSchema {
  if (!isRecord(raw)) return {}
  if (depth > 16) return { circular: true }

  if (typeof raw.$ref === 'string') {
    const ref = raw.$ref
    const refName = refBasename(ref)
    if (seenRefs.has(ref)) {
      return { circular: true, refName }
    }
    const target = resolvePointer(root, ref)
    if (!target) {
      warnings.push(`Unresolved $ref: ${ref}`)
      return { refName }
    }
    const nextSeen = new Set(seenRefs)
    nextSeen.add(ref)
    const resolved = normalizeSchemaInternal(
      target,
      root,
      anchors,
      nextSeen,
      warnings,
      depth + 1
    )
    return {
      ...resolved,
      refName: resolved.refName ?? refName,
      // OpenAPI 3.1 / Draft 2020-12: preserve sibling keywords alongside $ref
      ...(typeof raw.description === 'string'
        ? { description: raw.description }
        : {}),
      ...('default' in raw ? { default: raw.default } : {}),
      ...('example' in raw ? { example: raw.example } : {}),
      ...(Array.isArray(raw.examples) ? { examples: raw.examples } : {}),
      ...(raw.deprecated === true ? { deprecated: true } : {}),
      ...(raw.readOnly === true ? { readOnly: true } : {}),
      ...(raw.writeOnly === true ? { writeOnly: true } : {})
    }
  }

  if (typeof raw.$dynamicRef === 'string') {
    const anchorName = raw.$dynamicRef.replace(/^#/, '')
    const target = anchors.get(anchorName)
    if (target) {
      const key = `dynamic:${anchorName}`
      if (seenRefs.has(key)) {
        return { circular: true, refName: anchorName }
      }
      const nextSeen = new Set(seenRefs)
      nextSeen.add(key)
      return normalizeSchemaInternal(
        target,
        root,
        anchors,
        nextSeen,
        warnings,
        depth + 1
      )
    }
    warnings.push(`Unresolved $dynamicRef: ${raw.$dynamicRef}`)
    return { refName: anchorName }
  }

  const schema: NormalizedSchema = {}

  if (typeof raw.title === 'string') schema.title = raw.title
  if (typeof raw.type === 'string' || Array.isArray(raw.type)) {
    schema.type = raw.type as string | string[]
  }
  if (typeof raw.format === 'string') schema.format = raw.format
  if (typeof raw.description === 'string') schema.description = raw.description
  if ('default' in raw) schema.default = raw.default
  if ('example' in raw) schema.example = raw.example
  if (Array.isArray(raw.examples)) schema.examples = raw.examples
  if (Array.isArray(raw.enum)) schema.enum = raw.enum
  if ('const' in raw) schema.const = raw.const
  if (raw.nullable === true) schema.nullable = true
  if (raw.readOnly === true) schema.readOnly = true
  if (raw.writeOnly === true) schema.writeOnly = true
  if (raw.deprecated === true) schema.deprecated = true
  if (raw.uniqueItems === true) schema.uniqueItems = true
  if (typeof raw.multipleOf === 'number') schema.multipleOf = raw.multipleOf
  if (typeof raw.contentMediaType === 'string') {
    schema.contentMediaType = raw.contentMediaType
  }
  if (typeof raw.contentEncoding === 'string') {
    schema.contentEncoding = raw.contentEncoding
  }
  if (isRecord(raw.discriminator) && typeof raw.discriminator.propertyName === 'string') {
    const mapping: Record<string, string> = {}
    if (isRecord(raw.discriminator.mapping)) {
      for (const [k, v] of Object.entries(raw.discriminator.mapping)) {
        if (typeof v === 'string') mapping[k] = v
      }
    }
    schema.discriminator = {
      propertyName: raw.discriminator.propertyName,
      ...(Object.keys(mapping).length > 0 ? { mapping } : {}),
      ...(typeof raw.discriminator.defaultMapping === 'string'
        ? { defaultMapping: raw.discriminator.defaultMapping }
        : {})
    }
  }
  if (typeof raw.minimum === 'number') schema.minimum = raw.minimum
  if (typeof raw.maximum === 'number') schema.maximum = raw.maximum
  if (typeof raw.exclusiveMinimum === 'number') {
    schema.exclusiveMinimum = raw.exclusiveMinimum
  } else if (raw.exclusiveMinimum === true && typeof raw.minimum === 'number') {
    // OpenAPI 3.0.0 (JSON Schema Draft 4) boolean exclusiveMinimum
    schema.exclusiveMinimum = raw.minimum
    delete schema.minimum
  }
  if (typeof raw.exclusiveMaximum === 'number') {
    schema.exclusiveMaximum = raw.exclusiveMaximum
  } else if (raw.exclusiveMaximum === true && typeof raw.maximum === 'number') {
    // OpenAPI 3.0.0 (JSON Schema Draft 4) boolean exclusiveMaximum
    schema.exclusiveMaximum = raw.maximum
    delete schema.maximum
  }
  if (typeof raw.minLength === 'number') schema.minLength = raw.minLength
  if (typeof raw.maxLength === 'number') schema.maxLength = raw.maxLength
  if (typeof raw.pattern === 'string') schema.pattern = raw.pattern
  if (typeof raw.minItems === 'number') schema.minItems = raw.minItems
  if (typeof raw.maxItems === 'number') schema.maxItems = raw.maxItems
  if (Array.isArray(raw.required)) {
    schema.required = raw.required.filter((r): r is string => typeof r === 'string')
  }

  if (raw.items) {
    schema.items = normalizeSchemaInternal(
      raw.items,
      root,
      anchors,
      seenRefs,
      warnings,
      depth + 1
    )
  }

  if (Array.isArray(raw.prefixItems)) {
    schema.prefixItems = raw.prefixItems.map((item) =>
      normalizeSchemaInternal(item, root, anchors, seenRefs, warnings, depth + 1))
  }

  if (isRecord(raw.properties)) {
    const props: Record<string, NormalizedSchema> = {}
    for (const [k, v] of Object.entries(raw.properties)) {
      props[k] = normalizeSchemaInternal(
        v,
        root,
        anchors,
        seenRefs,
        warnings,
        depth + 1
      )
    }
    schema.properties = props
  }

  if (typeof raw.additionalProperties === 'boolean') {
    schema.additionalProperties = raw.additionalProperties
  } else if (isRecord(raw.additionalProperties)) {
    schema.additionalProperties = normalizeSchemaInternal(
      raw.additionalProperties,
      root,
      anchors,
      seenRefs,
      warnings,
      depth + 1
    )
  }

  if (Array.isArray(raw.allOf)) {
    schema.allOf = raw.allOf.map((item) =>
      normalizeSchemaInternal(item, root, anchors, seenRefs, warnings, depth + 1))
  }
  if (Array.isArray(raw.oneOf)) {
    schema.oneOf = raw.oneOf.map((item) =>
      normalizeSchemaInternal(item, root, anchors, seenRefs, warnings, depth + 1))
  }
  if (Array.isArray(raw.anyOf)) {
    schema.anyOf = raw.anyOf.map((item) =>
      normalizeSchemaInternal(item, root, anchors, seenRefs, warnings, depth + 1))
  }
  if (isRecord(raw.not)) {
    schema.not = normalizeSchemaInternal(raw.not, root, anchors, seenRefs, warnings, depth + 1)
  }
  if (isRecord(raw.if)) {
    schema.if = normalizeSchemaInternal(raw.if, root, anchors, seenRefs, warnings, depth + 1)
  }
  if (isRecord(raw.then)) {
    schema.then = normalizeSchemaInternal(raw.then, root, anchors, seenRefs, warnings, depth + 1)
  }
  if (isRecord(raw.else)) {
    schema.else = normalizeSchemaInternal(raw.else, root, anchors, seenRefs, warnings, depth + 1)
  }

  if (isRecord(raw.dependentRequired)) {
    const depReq: Record<string, string[]> = {}
    for (const [k, v] of Object.entries(raw.dependentRequired)) {
      if (Array.isArray(v)) {
        depReq[k] = v.filter((item): item is string => typeof item === 'string')
      }
    }
    if (Object.keys(depReq).length > 0) schema.dependentRequired = depReq
  }

  if (isRecord(raw.dependentSchemas)) {
    const depSchemas: Record<string, NormalizedSchema> = {}
    for (const [k, v] of Object.entries(raw.dependentSchemas)) {
      depSchemas[k] = normalizeSchemaInternal(v, root, anchors, seenRefs, warnings, depth + 1)
    }
    if (Object.keys(depSchemas).length > 0) schema.dependentSchemas = depSchemas
  }

  if (isRecord(raw.patternProperties)) {
    const patProps: Record<string, NormalizedSchema> = {}
    for (const [k, v] of Object.entries(raw.patternProperties)) {
      patProps[k] = normalizeSchemaInternal(v, root, anchors, seenRefs, warnings, depth + 1)
    }
    if (Object.keys(patProps).length > 0) schema.patternProperties = patProps
  }

  if (isRecord(raw.propertyNames)) {
    schema.propertyNames = normalizeSchemaInternal(raw.propertyNames, root, anchors, seenRefs, warnings, depth + 1)
  }

  if (typeof raw.unevaluatedProperties === 'boolean') {
    schema.unevaluatedProperties = raw.unevaluatedProperties
  } else if (isRecord(raw.unevaluatedProperties)) {
    schema.unevaluatedProperties = normalizeSchemaInternal(
      raw.unevaluatedProperties,
      root,
      anchors,
      seenRefs,
      warnings,
      depth + 1
    )
  }

  if (typeof raw.unevaluatedItems === 'boolean') {
    schema.unevaluatedItems = raw.unevaluatedItems
  } else if (isRecord(raw.unevaluatedItems)) {
    schema.unevaluatedItems = normalizeSchemaInternal(
      raw.unevaluatedItems,
      root,
      anchors,
      seenRefs,
      warnings,
      depth + 1
    )
  }

  if (isRecord(raw.contains)) {
    schema.contains = normalizeSchemaInternal(raw.contains, root, anchors, seenRefs, warnings, depth + 1)
  }
  if (typeof raw.minContains === 'number') schema.minContains = raw.minContains
  if (typeof raw.maxContains === 'number') schema.maxContains = raw.maxContains

  if (isRecord(raw.xml)) {
    const xml = {
      ...(typeof raw.xml.name === 'string' ? { name: raw.xml.name } : {}),
      ...(typeof raw.xml.namespace === 'string' ? { namespace: raw.xml.namespace } : {}),
      ...(typeof raw.xml.prefix === 'string' ? { prefix: raw.xml.prefix } : {}),
      ...(typeof raw.xml.attribute === 'boolean' ? { attribute: raw.xml.attribute } : {}),
      ...(typeof raw.xml.wrapped === 'boolean' ? { wrapped: raw.xml.wrapped } : {}),
      ...(typeof raw.xml.nodeType === 'string' ? { nodeType: raw.xml.nodeType } : {})
    }
    if (Object.keys(xml).length > 0) schema.xml = xml
  }

  return schema
}
