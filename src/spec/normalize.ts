import type {
  CodeSample,
  HttpMethodLower,
  NormalizedApiSpec,
  NormalizedCallback,
  NormalizedContact,
  NormalizedEncoding,
  NormalizedExternalDocs,
  NormalizedHeader,
  NormalizedLicense,
  NormalizedLink,
  NormalizedMediaType,
  NormalizedModel,
  NormalizedOperation,
  NormalizedParameter,
  NormalizedRequestBody,
  NormalizedResponse,
  NormalizedSecurityScheme,
  NormalizedServer,
  NormalizedServerVariable,
  NormalizedTagGroup,
  NormalizedTagGroupMeta
} from '../types'

import { collectDynamicAnchors, isRecord, normalizeSchemaInternal, resolvePointer, slugify } from './normalize-schema'

const HTTP_METHODS: HttpMethodLower[] = [
  'get',
  'post',
  'put',
  'patch',
  'delete',
  'head',
  'options',
  'query',
  'trace'
]

function resolveBaseOrigin(rawUrl: string | undefined): string | null {
  if (!rawUrl) return null
  try {
    const parsed = new URL(rawUrl)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin
    }
  } catch {
    return null
  }
  return null
}

function normalizeServers(
  rawServers: unknown,
  fallbackOrigin?: string | null
): NormalizedServer[] {
  const result: NormalizedServer[] = []
  if (Array.isArray(rawServers)) {
    for (const s of rawServers) {
      if (!isRecord(s) || typeof s.url !== 'string') continue
      const variables: NormalizedServerVariable[] = []
      if (isRecord(s.variables)) {
        for (const [name, v] of Object.entries(s.variables)) {
          if (!isRecord(v)) continue
          variables.push({
            name,
            default: typeof v.default === 'string' ? v.default : '',
            ...(Array.isArray(v.enum)
              ? { enum: v.enum.filter((e): e is string => typeof e === 'string') }
              : {}),
            ...(typeof v.description === 'string'
              ? { description: v.description }
              : {})
          })
        }
      }
      let url = s.url.trim()
      if (fallbackOrigin && url.startsWith('/')) {
        url = url === '/' ? fallbackOrigin : `${fallbackOrigin}${url}`
      }
      result.push({
        url,
        ...(typeof s.description === 'string' ? { description: s.description } : {}),
        variables
      })
    }
  }
  if (result.length === 0 && fallbackOrigin) {
    result.push({ url: fallbackOrigin, variables: [] })
  }
  return result
}

function normalizeEncoding(
  rawEncoding: unknown,
  root: Record<string, unknown>,
  anchors: Map<string, Record<string, unknown>>,
  warnings: string[]
): Record<string, NormalizedEncoding> | undefined {
  if (!isRecord(rawEncoding)) return undefined
  const result: Record<string, NormalizedEncoding> = {}
  for (const [prop, raw] of Object.entries(rawEncoding)) {
    if (!isRecord(raw)) continue
    const headers = normalizeResponseHeaders(raw.headers, root, anchors, warnings)
    result[prop] = {
      ...(typeof raw.contentType === 'string' ? { contentType: raw.contentType } : {}),
      ...(headers.length > 0 ? { headers } : {}),
      ...(typeof raw.style === 'string' ? { style: raw.style } : {}),
      ...(typeof raw.explode === 'boolean' ? { explode: raw.explode } : {}),
      ...(raw.allowReserved === true ? { allowReserved: true } : {})
    }
  }
  return Object.keys(result).length > 0 ? result : undefined
}

function normalizeLinks(
  rawLinks: unknown,
  root: Record<string, unknown>
): NormalizedLink[] {
  if (!isRecord(rawLinks)) return []
  const links: NormalizedLink[] = []
  for (const [name, raw] of Object.entries(rawLinks)) {
    const link = isRecord(raw) && typeof raw.$ref === 'string'
      ? resolvePointer(root, raw.$ref)
      : isRecord(raw)
        ? raw
        : null
    if (!link) continue
    const serverUrl = isRecord(link.server) && typeof link.server.url === 'string'
      ? link.server.url
      : undefined
    links.push({
      name,
      ...(typeof link.operationRef === 'string' ? { operationRef: link.operationRef } : {}),
      ...(typeof link.operationId === 'string' ? { operationId: link.operationId } : {}),
      ...(isRecord(link.parameters) ? { parameters: link.parameters } : {}),
      ...('requestBody' in link ? { requestBody: link.requestBody } : {}),
      ...(typeof link.description === 'string' ? { description: link.description } : {}),
      ...(serverUrl ? { serverUrl } : {})
    })
  }
  return links
}

function normalizeMediaList(
  rawContent: unknown,
  root: Record<string, unknown>,
  anchors: Map<string, Record<string, unknown>>,
  warnings: string[]
): NormalizedMediaType[] {
  if (!isRecord(rawContent)) return []
  const list: NormalizedMediaType[] = []
  for (const [contentType, media] of Object.entries(rawContent)) {
    if (!isRecord(media)) continue
    const examples: Record<string, unknown> = {}
    const serializedExamples: Record<string, string> = {}
    if (isRecord(media.examples)) {
      for (const [k, ex] of Object.entries(media.examples)) {
        const resolved = isRecord(ex) && typeof ex.$ref === 'string'
          ? resolvePointer(root, ex.$ref)
          : isRecord(ex)
            ? ex
            : null
        if (!resolved) continue
        if ('value' in resolved) {
          examples[k] = resolved.value
        } else if ('dataValue' in resolved) {
          examples[k] = resolved.dataValue
        }
        if (typeof resolved.serializedValue === 'string') {
          serializedExamples[k] = resolved.serializedValue
        }
      }
    }
    const encoding = normalizeEncoding(media.encoding, root, anchors, warnings)
    list.push({
      contentType,
      schema: media.schema
        ? normalizeSchemaInternal(
            media.schema,
            root,
            anchors,
            new Set(),
            warnings,
            0
          )
        : null,
      ...(media.itemSchema
        ? {
            itemSchema: normalizeSchemaInternal(
              media.itemSchema,
              root,
              anchors,
              new Set(),
              warnings,
              0
            )
          }
        : {}),
      ...(encoding ? { encoding } : {}),
      ...('example' in media ? { example: media.example } : {}),
      ...(Object.keys(examples).length > 0 ? { examples } : {}),
      ...(Object.keys(serializedExamples).length > 0 ? { serializedExamples } : {})
    })
  }
  return list
}

function normalizeParameters(
  rawParams: unknown[],
  root: Record<string, unknown>,
  anchors: Map<string, Record<string, unknown>>,
  warnings: string[]
): NormalizedParameter[] {
  const result: NormalizedParameter[] = []
  for (const raw of rawParams) {
    const param = isRecord(raw) && typeof raw.$ref === 'string'
      ? resolvePointer(root, raw.$ref)
      : isRecord(raw)
        ? raw
        : null
    if (!param) continue
    const location = param.in
    if (
      typeof param.name !== 'string'
      || (location !== 'path'
        && location !== 'query'
        && location !== 'querystring'
        && location !== 'header'
        && location !== 'cookie')
    ) {
      continue
    }
    let paramSchema = param.schema
    let paramContentType: string | undefined
    if (!paramSchema && isRecord(param.content)) {
      const firstEntry = Object.entries(param.content)[0]
      if (firstEntry && isRecord(firstEntry[1])) {
        paramContentType = firstEntry[0]
        paramSchema = firstEntry[1].schema
      }
    }
    result.push({
      name: param.name,
      in: location,
      required: location === 'path' || param.required === true,
      deprecated: param.deprecated === true,
      ...(param.allowEmptyValue === true ? { allowEmptyValue: true } : {}),
      ...(typeof param.description === 'string'
        ? { description: param.description }
        : {}),
      schema: paramSchema
        ? normalizeSchemaInternal(
            paramSchema,
            root,
            anchors,
            new Set(),
            warnings,
            0
          )
        : {},
      ...('example' in param ? { example: param.example } : {}),
      ...(typeof param.style === 'string' ? { style: param.style } : {}),
      ...(typeof param.explode === 'boolean' ? { explode: param.explode } : {}),
      ...(param.allowReserved === true ? { allowReserved: true } : {}),
      ...(paramContentType ? { contentType: paramContentType } : {})
    })
  }
  return result
}

function normalizeOAuthFlow(raw: unknown): NormalizedSecurityScheme['flows'] extends infer F
  ? F extends { implicit?: infer T } ? T | undefined : undefined
  : undefined {
  if (!isRecord(raw)) return undefined
  const scopes: Record<string, string> = {}
  if (isRecord(raw.scopes)) {
    for (const [k, v] of Object.entries(raw.scopes)) {
      if (typeof v === 'string') scopes[k] = v
    }
  }
  return {
    ...(typeof raw.authorizationUrl === 'string'
      ? { authorizationUrl: raw.authorizationUrl }
      : {}),
    ...(typeof raw.deviceAuthorizationUrl === 'string'
      ? { deviceAuthorizationUrl: raw.deviceAuthorizationUrl }
      : {}),
    ...(typeof raw.tokenUrl === 'string' ? { tokenUrl: raw.tokenUrl } : {}),
    ...(typeof raw.refreshUrl === 'string'
      ? { refreshUrl: raw.refreshUrl }
      : {}),
    scopes
  }
}

function normalizeOAuthFlows(
  raw: unknown
): NormalizedSecurityScheme['flows'] | undefined {
  if (!isRecord(raw)) return undefined
  const implicit = normalizeOAuthFlow(raw.implicit)
  const password = normalizeOAuthFlow(raw.password)
  const clientCredentials = normalizeOAuthFlow(raw.clientCredentials)
  const authorizationCode = normalizeOAuthFlow(raw.authorizationCode)
  const deviceAuthorization = normalizeOAuthFlow(raw.deviceAuthorization)
  if (!implicit && !password && !clientCredentials && !authorizationCode && !deviceAuthorization) {
    return undefined
  }
  return {
    ...(implicit ? { implicit } : {}),
    ...(password ? { password } : {}),
    ...(clientCredentials ? { clientCredentials } : {}),
    ...(authorizationCode ? { authorizationCode } : {}),
    ...(deviceAuthorization ? { deviceAuthorization } : {})
  }
}

function normalizeSecuritySchemes(
  root: Record<string, unknown>
): NormalizedSecurityScheme[] {
  const components = isRecord(root.components) ? root.components : null
  const rawSchemes = components && isRecord(components.securitySchemes)
    ? components.securitySchemes
    : null
  if (!rawSchemes) return []

  const list: NormalizedSecurityScheme[] = []
  for (const [name, raw] of Object.entries(rawSchemes)) {
    const scheme = isRecord(raw) && typeof raw.$ref === 'string'
      ? resolvePointer(root, raw.$ref)
      : isRecord(raw)
        ? raw
        : null
    if (!scheme || typeof scheme.type !== 'string') continue
    const flows = normalizeOAuthFlows(scheme.flows)
    list.push({
      name,
      type: scheme.type,
      ...(scheme.in === 'header' || scheme.in === 'query' || scheme.in === 'cookie'
        ? { in: scheme.in }
        : {}),
      ...(typeof scheme.scheme === 'string' ? { scheme: scheme.scheme } : {}),
      ...(typeof scheme.name === 'string' ? { paramName: scheme.name } : {}),
      ...(typeof scheme.bearerFormat === 'string'
        ? { bearerFormat: scheme.bearerFormat }
        : {}),
      ...(typeof scheme.openIdConnectUrl === 'string'
        ? { openIdConnectUrl: scheme.openIdConnectUrl }
        : {}),
      ...(typeof scheme.oauth2MetadataUrl === 'string'
        ? { oauth2MetadataUrl: scheme.oauth2MetadataUrl }
        : {}),
      ...(scheme.deprecated === true ? { deprecated: true } : {}),
      ...(flows ? { flows } : {}),
      ...(typeof scheme.description === 'string'
        ? { description: scheme.description }
        : {})
    })
  }
  return list
}

function normalizeSecurityRequirements(raw: unknown): string[][] {
  if (!Array.isArray(raw)) return []
  const reqs: string[][] = []
  for (const entry of raw) {
    if (!isRecord(entry)) continue
    reqs.push(Object.keys(entry))
  }
  return reqs
}

function normalizeSecurityScopes(raw: unknown): Record<string, string[]>[] {
  if (!Array.isArray(raw)) return []
  const result: Record<string, string[]>[] = []
  for (const entry of raw) {
    if (!isRecord(entry)) continue
    const map: Record<string, string[]> = {}
    for (const [schemeName, scopes] of Object.entries(entry)) {
      map[schemeName] = Array.isArray(scopes)
        ? scopes.filter((s): s is string => typeof s === 'string')
        : []
    }
    result.push(map)
  }
  return result
}

function normalizeResponseHeaders(
  rawHeaders: unknown,
  root: Record<string, unknown>,
  anchors: Map<string, Record<string, unknown>>,
  warnings: string[]
): NormalizedHeader[] {
  if (!isRecord(rawHeaders)) return []
  const headers: NormalizedHeader[] = []
  for (const [name, raw] of Object.entries(rawHeaders)) {
    const header = isRecord(raw) && typeof raw.$ref === 'string'
      ? resolvePointer(root, raw.$ref)
      : isRecord(raw)
        ? raw
        : null
    if (!header) continue
    headers.push({
      name,
      ...(header.required === true ? { required: true } : {}),
      ...(header.deprecated === true ? { deprecated: true } : {}),
      ...(typeof header.description === 'string' ? { description: header.description } : {}),
      ...('example' in header ? { example: header.example } : {}),
      schema: header.schema
        ? normalizeSchemaInternal(header.schema, root, anchors, new Set(), warnings, 0)
        : {}
    })
  }
  return headers
}

function normalizeCallbacks(
  rawCallbacks: unknown,
  root: Record<string, unknown>,
  anchors: Map<string, Record<string, unknown>>,
  warnings: string[]
): NormalizedCallback[] {
  if (!isRecord(rawCallbacks)) return []
  const list: NormalizedCallback[] = []
  for (const [name, rawCb] of Object.entries(rawCallbacks)) {
    const cb = isRecord(rawCb) && typeof rawCb.$ref === 'string'
      ? resolvePointer(root, rawCb.$ref)
      : isRecord(rawCb)
        ? rawCb
        : null
    if (!cb) continue
    for (const [expression, rawPathItem] of Object.entries(cb)) {
      const pathItem = isRecord(rawPathItem) && typeof rawPathItem.$ref === 'string'
        ? resolvePointer(root, rawPathItem.$ref)
        : isRecord(rawPathItem)
          ? rawPathItem
          : null
      if (!pathItem) continue
      const pathParams = Array.isArray(pathItem.parameters) ? pathItem.parameters : []
      for (const method of HTTP_METHODS) {
        const op = pathItem[method]
        if (!isRecord(op)) continue
        const mergedParams = [
          ...pathParams,
          ...(Array.isArray(op.parameters) ? op.parameters : [])
        ]
        const rawBody = isRecord(op.requestBody) && typeof op.requestBody.$ref === 'string'
          ? resolvePointer(root, op.requestBody.$ref)
          : isRecord(op.requestBody)
            ? op.requestBody
            : null
        const requestBody: NormalizedRequestBody | null = rawBody
          ? {
              ...(typeof rawBody.description === 'string'
                ? { description: rawBody.description }
                : {}),
              required: rawBody.required === true,
              content: normalizeMediaList(rawBody.content, root, anchors, warnings)
            }
          : null
        const responses: NormalizedResponse[] = []
        if (isRecord(op.responses)) {
          for (const [status, rawResp] of Object.entries(op.responses)) {
            const resp = isRecord(rawResp) && typeof rawResp.$ref === 'string'
              ? resolvePointer(root, rawResp.$ref)
              : isRecord(rawResp)
                ? rawResp
                : null
            if (!resp) continue
            const respHeaders = normalizeResponseHeaders(resp.headers, root, anchors, warnings)
            const respLinks = normalizeLinks(resp.links, root)
            responses.push({
              status,
              ...(typeof resp.description === 'string'
                ? { description: resp.description }
                : {}),
              content: normalizeMediaList(resp.content, root, anchors, warnings),
              ...(respHeaders.length > 0 ? { headers: respHeaders } : {}),
              ...(respLinks.length > 0 ? { links: respLinks } : {})
            })
          }
        }
        const parameters = normalizeParameters(mergedParams, root, anchors, warnings)
        list.push({
          name,
          method,
          expression,
          ...(typeof op.description === 'string'
            ? { description: op.description }
            : typeof op.summary === 'string'
              ? { description: op.summary }
              : {}),
          ...(parameters.length > 0 ? { parameters } : {}),
          ...(requestBody ? { requestBody } : {}),
          ...(responses.length > 0 ? { responses } : {})
        })
      }
    }
  }
  return list
}

function normalizeCodeSamples(raw: unknown): CodeSample[] {
  if (!Array.isArray(raw)) return []
  const samples: CodeSample[] = []
  for (const entry of raw) {
    if (
      !isRecord(entry)
      || typeof entry.lang !== 'string'
      || typeof entry.source !== 'string'
    ) {
      continue
    }
    samples.push({
      lang: entry.lang,
      label: typeof entry.label === 'string' ? entry.label : entry.lang,
      source: entry.source
    })
  }
  return samples
}

function normalizeExternalDocs(raw: unknown): NormalizedExternalDocs | undefined {
  if (!isRecord(raw) || typeof raw.url !== 'string' || raw.url.trim() === '') {
    return undefined
  }
  return {
    url: raw.url,
    ...(typeof raw.description === 'string' ? { description: raw.description } : {})
  }
}

function normalizeContact(raw: unknown): NormalizedContact | undefined {
  if (!isRecord(raw)) return undefined
  const contact: NormalizedContact = {
    ...(typeof raw.name === 'string' ? { name: raw.name } : {}),
    ...(typeof raw.url === 'string' ? { url: raw.url } : {}),
    ...(typeof raw.email === 'string' ? { email: raw.email } : {})
  }
  return Object.keys(contact).length > 0 ? contact : undefined
}

function normalizeLicense(raw: unknown): NormalizedLicense | undefined {
  if (!isRecord(raw) || typeof raw.name !== 'string' || raw.name.trim() === '') {
    return undefined
  }
  return {
    name: raw.name,
    ...(typeof raw.identifier === 'string' ? { identifier: raw.identifier } : {}),
    ...(typeof raw.url === 'string' ? { url: raw.url } : {})
  }
}

function normalizeTagGroupsMeta(raw: unknown): NormalizedTagGroupMeta[] {
  if (!Array.isArray(raw)) return []
  const result: NormalizedTagGroupMeta[] = []
  for (const entry of raw) {
    if (!isRecord(entry) || typeof entry.name !== 'string' || !Array.isArray(entry.tags)) {
      continue
    }
    const tags = entry.tags.filter((t): t is string => typeof t === 'string')
    if (tags.length > 0) {
      result.push({ name: entry.name, tags })
    }
  }
  return result
}

export function normalizeSpec(
  rawSpec: Record<string, unknown>,
  options: { id?: string, rawUrl?: string, fallbackTitle?: string } = {}
): NormalizedApiSpec {
  const warnings: string[] = []
  const anchors = new Map<string, Record<string, unknown>>()
  collectDynamicAnchors(rawSpec, anchors)

  const info = isRecord(rawSpec.info) ? rawSpec.info : {}
  const title = typeof info.title === 'string' && info.title !== ''
    ? info.title
    : options.fallbackTitle ?? 'API Reference'
  const summary = typeof info.summary === 'string' && info.summary !== ''
    ? info.summary
    : undefined
  const description = typeof info.description === 'string'
    ? info.description
    : ''
  const version = typeof info.version === 'string' ? info.version : ''
  const termsOfService = typeof info.termsOfService === 'string' && info.termsOfService !== ''
    ? info.termsOfService
    : undefined
  const contact = normalizeContact(info.contact)
  const license = normalizeLicense(info.license)
  const externalDocs = normalizeExternalDocs(rawSpec.externalDocs)
  const tagGroups = normalizeTagGroupsMeta(rawSpec['x-tagGroups'])
  const apiId = options.id ?? slugify(title)

  const self = typeof rawSpec.$self === 'string' && rawSpec.$self.trim() !== ''
    ? rawSpec.$self.trim()
    : undefined
  const fallbackOrigin = resolveBaseOrigin(options.rawUrl) ?? resolveBaseOrigin(self)
  const servers = normalizeServers(rawSpec.servers, fallbackOrigin)
  const securitySchemes = normalizeSecuritySchemes(rawSpec)
  const globalSecurity = normalizeSecurityRequirements(rawSpec.security)
  const globalSecurityScopes = normalizeSecurityScopes(rawSpec.security)

  const tagMeta = new Map<string, {
    displayName?: string
    summary?: string
    description?: string
    parent?: string
    kind?: string
    externalDocs?: NormalizedExternalDocs
  }>()
  if (Array.isArray(rawSpec.tags)) {
    for (const t of rawSpec.tags) {
      if (!isRecord(t) || typeof t.name !== 'string') continue
      const docs = normalizeExternalDocs(t.externalDocs)
      tagMeta.set(t.name, {
        ...(typeof t['x-displayName'] === 'string' ? { displayName: t['x-displayName'] } : {}),
        ...(typeof t.summary === 'string' ? { summary: t.summary } : {}),
        ...(typeof t.description === 'string' ? { description: t.description } : {}),
        ...(typeof t.parent === 'string' ? { parent: t.parent } : {}),
        ...(typeof t.kind === 'string' ? { kind: t.kind } : {}),
        ...(docs ? { externalDocs: docs } : {})
      })
    }
  }

  const operations: NormalizedOperation[] = []
  const groupMap = new Map<string, NormalizedOperation[]>()
  const usedSlugs = new Set<string>()

  const registerPathMap = (pathMap: unknown, isWebhook: boolean) => {
    if (!isRecord(pathMap)) return
    for (const [pathKey, rawPathItem] of Object.entries(pathMap)) {
      const pathItem = isRecord(rawPathItem) && typeof rawPathItem.$ref === 'string'
        ? resolvePointer(rawSpec, rawPathItem.$ref)
        : isRecord(rawPathItem)
          ? rawPathItem
          : null
      if (!pathItem) continue
      const pathParams = Array.isArray(pathItem.parameters)
        ? pathItem.parameters
        : []

      const registerOperation = (
        method: HttpMethodLower,
        op: Record<string, unknown>,
        isAdditionalOperation: boolean
      ) => {
        const tags = Array.isArray(op.tags) && op.tags.length > 0
          ? op.tags.map(String)
          : [isWebhook ? 'Webhooks' : 'Default']
        const primaryTag = tags[0]
        const rawOpId = typeof op.operationId === 'string' && op.operationId !== ''
          ? op.operationId
          : `${method}-${slugify(pathKey)}`

        let slug = `${slugify(primaryTag)}/${slugify(rawOpId)}`
        let suffix = 2
        while (usedSlugs.has(slug)) {
          slug = `${slugify(primaryTag)}/${slugify(rawOpId)}-${suffix++}`
        }
        usedSlugs.add(slug)

        const mergedParams = [
          ...pathParams,
          ...(Array.isArray(op.parameters) ? op.parameters : [])
        ]

        const rawBody = isRecord(op.requestBody) && typeof op.requestBody.$ref === 'string'
          ? resolvePointer(rawSpec, op.requestBody.$ref)
          : isRecord(op.requestBody)
            ? op.requestBody
            : null

        const requestBody: NormalizedRequestBody | null = rawBody
          ? {
              ...(typeof rawBody.description === 'string'
                ? { description: rawBody.description }
                : {}),
              required: rawBody.required === true,
              content: normalizeMediaList(
                rawBody.content,
                rawSpec,
                anchors,
                warnings
              )
            }
          : null

        const responses: NormalizedResponse[] = []
        if (isRecord(op.responses)) {
          for (const [status, rawResp] of Object.entries(op.responses)) {
            const resp = isRecord(rawResp) && typeof rawResp.$ref === 'string'
              ? resolvePointer(rawSpec, rawResp.$ref)
              : isRecord(rawResp)
                ? rawResp
                : null
            if (!resp) continue
            const respHeaders = normalizeResponseHeaders(
              resp.headers,
              rawSpec,
              anchors,
              warnings
            )
            const respLinks = normalizeLinks(resp.links, rawSpec)
            responses.push({
              status,
              ...(typeof resp.description === 'string'
                ? { description: resp.description }
                : {}),
              content: normalizeMediaList(
                resp.content,
                rawSpec,
                anchors,
                warnings
              ),
              ...(respHeaders.length > 0 ? { headers: respHeaders } : {}),
              ...(respLinks.length > 0 ? { links: respLinks } : {})
            })
          }
        }

        const opExternalDocs = normalizeExternalDocs(op.externalDocs)
        const item: NormalizedOperation = {
          id: slug,
          slug,
          operationId: rawOpId,
          tag: primaryTag,
          tags,
          method,
          path: pathKey,
          summary: typeof op.summary === 'string' && op.summary !== ''
            ? op.summary
            : rawOpId,
          description: typeof op.description === 'string' ? op.description : '',
          deprecated: op.deprecated === true,
          isWebhook,
          ...(isAdditionalOperation ? { additionalOperation: true } : {}),
          parameters: normalizeParameters(
            mergedParams,
            rawSpec,
            anchors,
            warnings
          ),
          requestBody,
          responses,
          security: op.security !== undefined
            ? normalizeSecurityRequirements(op.security)
            : globalSecurity,
          securityScopes: op.security !== undefined
            ? normalizeSecurityScopes(op.security)
            : globalSecurityScopes,
          servers: op.servers ? normalizeServers(op.servers, fallbackOrigin) : servers,
          codeSamples: normalizeCodeSamples(op['x-codeSamples']),
          callbacks: normalizeCallbacks(op.callbacks, rawSpec, anchors, warnings),
          ...(opExternalDocs ? { externalDocs: opExternalDocs } : {})
        }

        operations.push(item)
        const group = groupMap.get(primaryTag) ?? []
        group.push(item)
        groupMap.set(primaryTag, group)
      }

      for (const method of HTTP_METHODS) {
        const op = pathItem[method]
        if (!isRecord(op)) continue
        registerOperation(method, op, false)
      }

      // OpenAPI 3.2: additionalOperations supports custom HTTP methods (e.g. LINK, PURGE)
      if (isRecord(pathItem.additionalOperations)) {
        for (const [customMethod, op] of Object.entries(pathItem.additionalOperations)) {
          if (!isRecord(op)) continue
          registerOperation(customMethod.toLowerCase(), op, true)
        }
      }
    }
  }

  registerPathMap(rawSpec.paths, false)
  registerPathMap(rawSpec.webhooks, true)

  const rawComponents = isRecord(rawSpec.components) ? rawSpec.components : null
  const rawSchemas = (rawComponents && isRecord(rawComponents.schemas))
    ? rawComponents.schemas
    : (isRecord(rawSpec.definitions) ? rawSpec.definitions : null)
  const models: NormalizedModel[] = []
  if (rawSchemas) {
    for (const [name, rawSchema] of Object.entries(rawSchemas)) {
      if (!isRecord(rawSchema)) continue
      const refPath = rawComponents && isRecord(rawComponents.schemas)
        ? `#/components/schemas/${name}`
        : `#/definitions/${name}`
      const seen = new Set<string>([refPath])
      const normalized = normalizeSchemaInternal(
        rawSchema,
        rawSpec,
        anchors,
        seen,
        warnings,
        0
      )
      models.push({
        name,
        slug: `model-${slugify(name)}`,
        schema: {
          ...normalized,
          refName: normalized.refName ?? name
        }
      })
    }
  }

  const groups: NormalizedTagGroup[] = Array.from(groupMap.entries()).map(
    ([name, ops]) => {
      const meta = tagMeta.get(name)
      return {
        name,
        ...(meta ?? {}),
        operations: ops
      }
    }
  )

  return {
    id: apiId,
    ...(self ? { self } : {}),
    title,
    ...(summary ? { summary } : {}),
    description,
    version,
    ...(termsOfService ? { termsOfService } : {}),
    ...(contact ? { contact } : {}),
    ...(license ? { license } : {}),
    ...(externalDocs ? { externalDocs } : {}),
    ...(tagGroups.length > 0 ? { tagGroups } : {}),
    servers,
    securitySchemes,
    groups,
    operations,
    ...(models.length > 0 ? { models } : {}),
    ...(options.rawUrl ? { rawUrl: options.rawUrl } : {}),
    warnings
  }
}
