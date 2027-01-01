import { useState } from 'react'
import { buildSnippets } from '../../spec/snippets'
import type { Messages } from '../../i18n'
import { Pagination } from '../layout/Pagination'
import { resolveServerUrl } from '../playground/build-request'
import type {
  HighlightedCode,
  NormalizedApiSpec,
  NormalizedOperation
} from '../../types'
import { AuthorizationSection } from './AuthorizationSection'
import { Callbacks } from './Callbacks'
import { EndpointBar } from './EndpointBar'
import { ExampleRequest } from './ExampleRequest'
import { ExampleResponse } from './ExampleResponse'
import { OperationHeader } from './OperationHeader'
import { ParameterSection } from './ParameterSection'
import { RequestBody } from './RequestBody'
import { ResponseBody } from './ResponseBody'
import { WebhookExamples } from './WebhookExamples'

export interface OperationPageProps {
  api: NormalizedApiSpec
  operation: NormalizedOperation
  basePath: string
  previous: NormalizedOperation | null
  next: NormalizedOperation | null
  playgroundEnabled: boolean
  highlightedSnippets: Record<string, HighlightedCode>
  highlightedResponses: Record<string, HighlightedCode>
  messages: Messages
  onNavigate: (slug: string) => void
  onOpenPlayground: () => void
  onSelectModel?: (modelName: string) => void
}

export function OperationPage({
  api,
  operation,
  basePath,
  previous,
  next,
  playgroundEnabled,
  highlightedSnippets,
  highlightedResponses,
  messages,
  onNavigate,
  onOpenPlayground,
  onSelectModel
}: OperationPageProps) {
  const [activeStatus, setActiveStatus] = useState(
    operation.responses[0]?.status ?? '200'
  )
  const [activeResponseContentType, setActiveResponseContentType] = useState('')

  const server = operation.servers[0] ?? api.servers[0]
  const serverUrl = resolveServerUrl(server)
  const samples = buildSnippets(operation, api, serverUrl)

  const requiredNames = new Set(operation.security.flat())
  const relevantSchemes = requiredNames.size > 0
    ? api.securitySchemes.filter((s) => requiredNames.has(s.name))
    : []

  return (
    <div className="@container mx-auto w-full max-w-page">
      <div className="flex flex-col gap-doc-gap @4xl:flex-row">
        <div className="max-w-doc min-w-0 flex-1">
          <OperationHeader
            title={operation.summary}
            description={operation.description}
            deprecated={operation.deprecated}
            isWebhook={operation.isWebhook}
            deprecatedLabel={messages.deprecated}
            webhookLabel={messages.webhook}
          />

          <EndpointBar
            method={operation.method}
            path={operation.path}
            serverUrl={serverUrl}
            deprecated={operation.deprecated}
            playgroundEnabled={playgroundEnabled && !operation.isWebhook}
            tryLabel={messages.tryPlayground}
            copyLabel={messages.copy}
            copiedLabel={messages.copied}
            onOpenPlayground={onOpenPlayground}
          />

          <AuthorizationSection
            schemes={relevantSchemes}
            securityScopes={operation.securityScopes}
            title={messages.authorization}
          />

          {operation.externalDocs
            ? (
                <div className="mt-4 text-xs text-muted">
                  <a
                    href={operation.externalDocs.url}
                    target="_blank"
                    rel="noreferrer"
                    className="underline decoration-border hover:text-foreground"
                  >
                    {operation.externalDocs.description ?? 'External documentation'}
                  </a>
                </div>
              )
            : null}

          <ParameterSection
            parameters={operation.parameters}
            labels={messages}
          />

          <RequestBody
            requestBody={operation.requestBody}
            typeName={operation.operationId}
            onSelectModel={onSelectModel}
            labels={messages}
          />

          {!operation.isWebhook
            ? (
                <ResponseBody
                  responses={operation.responses}
                  activeStatus={activeStatus}
                  onStatusChange={(status) => {
                    setActiveResponseContentType('')
                    setActiveStatus(status)
                  }}
                  activeContentType={activeResponseContentType}
                  onContentTypeChange={setActiveResponseContentType}
                  typeName={operation.operationId}
                  onSelectModel={onSelectModel}
                  labels={messages}
                />
              )
            : null}

          {operation.callbacks && operation.callbacks.length > 0
            ? (
                <Callbacks
                  callbacks={operation.callbacks}
                  closeLabel={messages.close}
                />
              )
            : null}

          <Pagination
            basePath={basePath}
            previous={previous}
            next={next}
            previousLabel={messages.previous}
            nextLabel={messages.next}
            onNavigate={onNavigate}
          />
        </div>

        <div className="min-w-0 shrink-0 @4xl:w-examples">
          <div className="flex flex-col gap-4 @4xl:sticky @4xl:top-20 @4xl:max-h-screen @4xl:overflow-y-auto @4xl:pb-8">
            {operation.isWebhook
              ? (
                  <WebhookExamples
                    requestBody={operation.requestBody}
                    copyLabel={messages.copy}
                    copiedLabel={messages.copied}
                  />
                )
              : (
                  <>
                    <ExampleRequest
                      title={messages.exampleRequest}
                      samples={samples}
                      highlighted={highlightedSnippets}
                      copyLabel={messages.copy}
                      copiedLabel={messages.copied}
                    />

                    <ExampleResponse
                      title={messages.exampleResponse}
                      responses={operation.responses}
                      activeStatus={activeStatus}
                      onStatusChange={(status) => {
                        setActiveResponseContentType('')
                        setActiveStatus(status)
                      }}
                      activeContentType={activeResponseContentType}
                      highlighted={highlightedResponses}
                      schemaLabel={messages.schema}
                      copyLabel={messages.copy}
                      copiedLabel={messages.copied}
                    />
                  </>
                )}
          </div>
        </div>
      </div>
    </div>
  )
}
