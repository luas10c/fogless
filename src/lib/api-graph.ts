import type { ResponseExtractionRule } from '#/contexts/environments'
import type { NormalizedApiSpec, NormalizedSchema } from '#/types'

export type ApiGraphMode = 'models' | 'flows' | 'events'

export interface ApiGraphNodeData extends Record<string, unknown> {
  label: string
  subtitle?: string
  badge?: string
  kind: 'model' | 'operation' | 'variable' | 'client' | 'api' | 'webhook' | 'callback'
  fields?: string[]
  slug?: string
}

export interface ApiGraphNode {
  id: string
  width: number
  height: number
  data: ApiGraphNodeData
}

export interface ApiGraphEdge {
  id: string
  source: string
  target: string
  label?: string
  animated?: boolean
  kind: 'ref' | 'allOf' | 'oneOf' | 'anyOf' | 'discriminator' | 'link' | 'chain' | 'event'
}

export interface ApiGraphData {
  nodes: ApiGraphNode[]
  edges: ApiGraphEdge[]
}

function collectSchemaRefs(
  schema: NormalizedSchema | undefined,
  modelNames: Set<string>,
  edgesOut: Array<{ target: string, label: string, kind: ApiGraphEdge['kind'] }>,
  visited: Set<NormalizedSchema>,
  contextKind: ApiGraphEdge['kind'] = 'ref',
  contextLabel = ''
): void {
  if (!schema || visited.has(schema)) return
  visited.add(schema)

  if (schema.refName && modelNames.has(schema.refName)) {
    edgesOut.push({
      target: schema.refName,
      label: contextLabel || contextKind,
      kind: contextKind
    })
  }

  if (schema.discriminator?.mapping) {
    for (const [key, ref] of Object.entries(schema.discriminator.mapping)) {
      const targetName = ref.split('/').pop()
      if (targetName && modelNames.has(targetName)) {
        edgesOut.push({
          target: targetName,
          label: `${schema.discriminator.propertyName}=${key}`,
          kind: 'discriminator'
        })
      }
    }
  }

  if (schema.discriminator?.defaultMapping) {
    const targetName = schema.discriminator.defaultMapping.split('/').pop()
    if (targetName && modelNames.has(targetName)) {
      edgesOut.push({
        target: targetName,
        label: 'default',
        kind: 'discriminator'
      })
    }
  }

  if (schema.properties) {
    for (const [propName, propSchema] of Object.entries(schema.properties)) {
      if (propSchema.refName && modelNames.has(propSchema.refName)) {
        edgesOut.push({ target: propSchema.refName, label: propName, kind: 'ref' })
      } else {
        collectSchemaRefs(propSchema, modelNames, edgesOut, visited, 'ref', propName)
      }
    }
  }

  if (schema.items) {
    collectSchemaRefs(schema.items, modelNames, edgesOut, visited, 'ref', contextLabel ? `${contextLabel}[]` : 'items')
  }
  if (schema.allOf) {
    for (const sub of schema.allOf) {
      collectSchemaRefs(sub, modelNames, edgesOut, visited, 'allOf', 'allOf')
    }
  }
  if (schema.oneOf) {
    for (const sub of schema.oneOf) {
      collectSchemaRefs(sub, modelNames, edgesOut, visited, 'oneOf', 'oneOf')
    }
  }
  if (schema.anyOf) {
    for (const sub of schema.anyOf) {
      collectSchemaRefs(sub, modelNames, edgesOut, visited, 'anyOf', 'anyOf')
    }
  }
  if (schema.additionalProperties && typeof schema.additionalProperties === 'object') {
    collectSchemaRefs(schema.additionalProperties, modelNames, edgesOut, visited, 'ref', '[key]')
  }
}

export function buildModelGraph(api: NormalizedApiSpec): ApiGraphData {
  const models = api.models ?? []
  const modelNames = new Set(models.map((m) => m.name))
  const nodes: ApiGraphNode[] = []
  const edges: ApiGraphEdge[] = []
  const seenEdges = new Set<string>()

  for (const model of models) {
    const props = Object.keys(model.schema.properties ?? {})
    const fields = props.slice(0, 6)
    if (props.length > 6) {
      fields.push(`+${props.length - 6} more`)
    }
    const height = Math.max(64, 48 + fields.length * 18)

    nodes.push({
      id: `model:${model.name}`,
      width: 220,
      height,
      data: {
        label: model.name,
        subtitle: props.length > 0 ? `${props.length} fields` : (Array.isArray(model.schema.type) ? model.schema.type.join(' | ') : model.schema.type ?? 'schema'),
        badge: 'model',
        kind: 'model',
        fields,
        slug: model.slug
      }
    })

    const rawEdges: Array<{ target: string, label: string, kind: ApiGraphEdge['kind'] }> = []
    const visited = new Set<NormalizedSchema>()
    // Inspect direct children without emitting self-edge from model's own refName
    const rootSchema: NormalizedSchema = { ...model.schema, refName: undefined }
    collectSchemaRefs(rootSchema, modelNames, rawEdges, visited)

    for (const edge of rawEdges) {
      if (edge.target === model.name) continue
      const key = `${model.name}->${edge.target}:${edge.kind}:${edge.label}`
      if (seenEdges.has(key)) continue
      seenEdges.add(key)
      edges.push({
        id: key,
        source: `model:${model.name}`,
        target: `model:${edge.target}`,
        label: edge.label,
        kind: edge.kind,
        animated: edge.kind === 'discriminator'
      })
    }
  }

  return { nodes, edges }
}

export function buildFlowGraph(
  api: NormalizedApiSpec,
  extractionRules: ResponseExtractionRule[] = []
): ApiGraphData {
  const nodes: ApiGraphNode[] = []
  const edges: ApiGraphEdge[] = []
  const nodeIds = new Set<string>()
  const opByOpId = new Map(api.operations.map((op) => [op.operationId, op]))
  const opById = new Map(api.operations.map((op) => [op.id, op]))

  const addOpNode = (opId: string) => {
    const op = opById.get(opId) ?? opByOpId.get(opId)
    if (!op) return null
    const id = `op:${op.id}`
    if (!nodeIds.has(id)) {
      nodeIds.add(id)
      nodes.push({
        id,
        width: 240,
        height: 68,
        data: {
          label: op.summary,
          subtitle: op.path,
          badge: op.method.toUpperCase(),
          kind: 'operation',
          slug: op.slug
        }
      })
    }
    return id
  }

  // OpenAPI responses.links edges
  for (const op of api.operations) {
    for (const resp of op.responses) {
      for (const link of resp.links ?? []) {
        if (!link.operationId) continue
        const targetOp = opByOpId.get(link.operationId)
        if (!targetOp) continue
        const sourceId = addOpNode(op.id)
        const targetId = addOpNode(targetOp.id)
        if (sourceId && targetId) {
          edges.push({
            id: `link:${op.id}:${resp.status}:${link.name}:${targetOp.id}`,
            source: sourceId,
            target: targetId,
            label: `${resp.status} · ${link.name}`,
            kind: 'link'
          })
        }
      }
    }
  }

  // Extraction rules (Request Chains)
  for (const rule of extractionRules) {
    const sourceId = addOpNode(rule.operationId)
    if (!sourceId) continue
    const varNodeId = `var:${rule.variableName}`
    if (!nodeIds.has(varNodeId)) {
      nodeIds.add(varNodeId)
      nodes.push({
        id: varNodeId,
        width: 190,
        height: 54,
        data: {
          label: `{{${rule.variableName}}}`,
          subtitle: `${rule.source}: ${rule.path}`,
          badge: 'chain var',
          kind: 'variable'
        }
      })
    }
    edges.push({
      id: `chain:${rule.id}`,
      source: sourceId,
      target: varNodeId,
      label: rule.variableName,
      kind: 'chain',
      animated: true
    })
  }

  // If no explicit links or chains exist yet, show the first operations so the graph isn't blank
  if (nodes.length === 0) {
    for (const op of api.operations.filter((o) => !o.isWebhook).slice(0, 12)) {
      addOpNode(op.id)
    }
  }

  return { nodes, edges }
}

export function buildEventsGraph(api: NormalizedApiSpec): ApiGraphData {
  const nodes: ApiGraphNode[] = [
    {
      id: 'actor:client',
      width: 170,
      height: 56,
      data: { label: 'Client', subtitle: 'API Consumer', badge: 'actor', kind: 'client' }
    },
    {
      id: 'actor:api',
      width: 210,
      height: 62,
      data: { label: api.title, subtitle: api.version ? `v${api.version}` : 'OpenAPI Service', badge: 'service', kind: 'api' }
    }
  ]

  const edges: ApiGraphEdge[] = [
    {
      id: 'edge:client-api',
      source: 'actor:client',
      target: 'actor:api',
      label: 'HTTP requests',
      kind: 'event'
    }
  ]

  const webhooks = api.operations.filter((op) => op.isWebhook)
  for (const hook of webhooks) {
    const id = `webhook:${hook.id}`
    nodes.push({
      id,
      width: 220,
      height: 62,
      data: {
        label: hook.summary,
        subtitle: hook.path,
        badge: 'webhook',
        kind: 'webhook',
        slug: hook.slug
      }
    })
    edges.push({
      id: `edge:api-${id}`,
      source: 'actor:api',
      target: id,
      label: hook.method.toUpperCase(),
      kind: 'event',
      animated: true
    })
  }

  for (const op of api.operations) {
    for (const cb of op.callbacks ?? []) {
      const id = `callback:${op.id}:${cb.name}:${cb.expression}`
      nodes.push({
        id,
        width: 230,
        height: 66,
        data: {
          label: cb.name,
          subtitle: cb.expression,
          badge: `callback · ${cb.method.toUpperCase()}`,
          kind: 'callback',
          slug: op.slug
        }
      })
      edges.push({
        id: `edge:api-${id}`,
        source: 'actor:api',
        target: id,
        label: op.operationId,
        kind: 'event',
        animated: true
      })
    }
  }

  return { nodes, edges }
}
