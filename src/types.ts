export type HttpMethodLower =
  | 'get'
  | 'post'
  | 'put'
  | 'patch'
  | 'delete'
  | 'head'
  | 'options'
  | 'query'
  | 'trace'
  | (string & {})

export type ThemePreference = 'system' | 'light' | 'dark'

export type LocaleCode = 'en' | 'pt' | 'fr' | 'es' | 'ru' | 'zh' | 'ja' | 'ko'

export interface NormalizedSchema {
  title?: string
  type?: string | string[]
  format?: string
  description?: string
  default?: unknown
  example?: unknown
  examples?: unknown[]
  enum?: unknown[]
  const?: unknown
  nullable?: boolean
  readOnly?: boolean
  writeOnly?: boolean
  deprecated?: boolean
  uniqueItems?: boolean
  multipleOf?: number
  contentMediaType?: string
  contentEncoding?: string
  discriminator?: {
    propertyName: string
    mapping?: Record<string, string>
    defaultMapping?: string
  }
  minimum?: number
  maximum?: number
  exclusiveMinimum?: number
  exclusiveMaximum?: number
  minLength?: number
  maxLength?: number
  pattern?: string
  minItems?: number
  maxItems?: number
  items?: NormalizedSchema
  prefixItems?: NormalizedSchema[]
  properties?: Record<string, NormalizedSchema>
  required?: string[]
  additionalProperties?: boolean | NormalizedSchema
  allOf?: NormalizedSchema[]
  oneOf?: NormalizedSchema[]
  anyOf?: NormalizedSchema[]
  not?: NormalizedSchema
  if?: NormalizedSchema
  then?: NormalizedSchema
  else?: NormalizedSchema
  dependentRequired?: Record<string, string[]>
  dependentSchemas?: Record<string, NormalizedSchema>
  patternProperties?: Record<string, NormalizedSchema>
  propertyNames?: NormalizedSchema
  unevaluatedProperties?: boolean | NormalizedSchema
  unevaluatedItems?: boolean | NormalizedSchema
  contains?: NormalizedSchema
  minContains?: number
  maxContains?: number
  xml?: {
    name?: string
    namespace?: string
    prefix?: string
    attribute?: boolean
    wrapped?: boolean
    nodeType?: 'element' | 'attribute' | 'text' | 'cdata' | 'none' | string
  }
  circular?: boolean
  refName?: string
}

export interface NormalizedParameter {
  name: string
  in: 'path' | 'query' | 'querystring' | 'header' | 'cookie'
  required: boolean
  deprecated?: boolean
  allowEmptyValue?: boolean
  description?: string
  schema: NormalizedSchema
  example?: unknown
  style?: string
  explode?: boolean
  allowReserved?: boolean
  contentType?: string
}

export interface NormalizedHeader {
  name: string
  required?: boolean
  deprecated?: boolean
  description?: string
  example?: unknown
  schema: NormalizedSchema
}

export interface NormalizedEncoding {
  contentType?: string
  headers?: NormalizedHeader[]
  style?: string
  explode?: boolean
  allowReserved?: boolean
}

export interface NormalizedLink {
  name: string
  operationRef?: string
  operationId?: string
  parameters?: Record<string, unknown>
  requestBody?: unknown
  description?: string
  serverUrl?: string
}

export interface NormalizedCallback {
  name: string
  method: HttpMethodLower
  expression: string
  description?: string
  parameters?: NormalizedParameter[]
  requestBody?: NormalizedRequestBody | null
  responses?: NormalizedResponse[]
}

export interface NormalizedMediaType {
  contentType: string
  schema: NormalizedSchema | null
  itemSchema?: NormalizedSchema | null
  encoding?: Record<string, NormalizedEncoding>
  example?: unknown
  examples?: Record<string, unknown>
  serializedExamples?: Record<string, string>
}

export interface NormalizedRequestBody {
  description?: string
  required: boolean
  content: NormalizedMediaType[]
}

export interface NormalizedResponse {
  status: string
  description?: string
  content: NormalizedMediaType[]
  headers?: NormalizedHeader[]
  links?: NormalizedLink[]
}

export interface NormalizedOAuthFlow {
  authorizationUrl?: string
  deviceAuthorizationUrl?: string
  tokenUrl?: string
  refreshUrl?: string
  scopes: Record<string, string>
}

export interface NormalizedOAuthFlows {
  implicit?: NormalizedOAuthFlow
  password?: NormalizedOAuthFlow
  clientCredentials?: NormalizedOAuthFlow
  authorizationCode?: NormalizedOAuthFlow
  deviceAuthorization?: NormalizedOAuthFlow
}

export interface NormalizedSecurityScheme {
  name: string
  type: 'apiKey' | 'http' | 'oauth2' | 'openIdConnect' | string
  in?: 'header' | 'query' | 'cookie'
  scheme?: string
  paramName?: string
  bearerFormat?: string
  openIdConnectUrl?: string
  oauth2MetadataUrl?: string
  deprecated?: boolean
  flows?: NormalizedOAuthFlows
  description?: string
}

export interface NormalizedServerVariable {
  name: string
  default: string
  enum?: string[]
  description?: string
}

export interface NormalizedServer {
  url: string
  description?: string
  variables: NormalizedServerVariable[]
}

export interface CodeSample {
  lang: string
  label: string
  source: string
}

export interface NormalizedExternalDocs {
  url: string
  description?: string
}

export interface NormalizedContact {
  name?: string
  url?: string
  email?: string
}

export interface NormalizedLicense {
  name: string
  identifier?: string
  url?: string
}

export interface NormalizedTagGroupMeta {
  name: string
  tags: string[]
}

export interface NormalizedOperation {
  id: string
  slug: string
  operationId: string
  tag: string
  tags: string[]
  method: HttpMethodLower
  path: string
  summary: string
  description: string
  deprecated: boolean
  isWebhook: boolean
  additionalOperation?: boolean
  parameters: NormalizedParameter[]
  requestBody: NormalizedRequestBody | null
  responses: NormalizedResponse[]
  security: string[][]
  securityScopes?: Record<string, string[]>[]
  servers: NormalizedServer[]
  codeSamples: CodeSample[]
  callbacks?: NormalizedCallback[]
  externalDocs?: NormalizedExternalDocs
}

export interface NormalizedTagGroup {
  name: string
  displayName?: string
  summary?: string
  description?: string
  parent?: string
  kind?: string
  externalDocs?: NormalizedExternalDocs
  operations: NormalizedOperation[]
}

export interface NormalizedModel {
  name: string
  slug: string
  schema: NormalizedSchema
}

export interface NormalizedApiSpec {
  id: string
  self?: string
  title: string
  summary?: string
  description: string
  version: string
  termsOfService?: string
  contact?: NormalizedContact
  license?: NormalizedLicense
  externalDocs?: NormalizedExternalDocs
  tagGroups?: NormalizedTagGroupMeta[]
  servers: NormalizedServer[]
  securitySchemes: NormalizedSecurityScheme[]
  groups: NormalizedTagGroup[]
  operations: NormalizedOperation[]
  models?: NormalizedModel[]
  rawUrl?: string
  warnings: string[]
}

export interface SearchDocument {
  id: string
  apiId: string
  slug: string
  title: string
  path: string
  method: HttpMethodLower
  tag: string
  description: string
  isWebhook: boolean
}

export interface HighlightedCode {
  lang: string
  source: string
  html: string
}

export interface LanguageOption {
  code: LocaleCode
  label: string
}

export interface SerializedAppConfig {
  basePath: string
  proxyUrl?: string
  feedbackUrl?: string
  initialApiId: string
  initialOperationId: string | null
  initialTheme: ThemePreference
  initialLocale: LocaleCode
  title: string
  logoUrl?: string
  askAiUrl?: string
  githubUrl?: string
  playgroundEnabled: boolean
  showDownloadButton: boolean
  collapsibleGroups?: boolean
  themeBuilder?: boolean
  showModels?: boolean
  languages: LanguageOption[]
  apis: NormalizedApiSpec[]
  searchIndex: SearchDocument[]
  highlightedSnippets: Record<string, Record<string, HighlightedCode>>
  highlightedResponses: Record<string, Record<string, HighlightedCode>>
}
