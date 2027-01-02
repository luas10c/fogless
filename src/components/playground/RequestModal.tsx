import { useHotkey } from '@tanstack/react-hotkeys'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ReactComponent as WarningCircleIcon } from '#/assets/warning-circle.svg'
import { ReactComponent as XIcon } from '#/assets/x.svg'
import type { Messages } from '../../i18n'
import { buildExample } from '../../spec/examples'
import { buildSnippetsFromRequest } from '../../spec/snippets'
import type {
  NormalizedApiSpec,
  NormalizedOperation,
  NormalizedSchema
} from '../../types'
import { useAuth } from '#/contexts/auth'
import { useEnvironments } from '#/contexts/environments'
import { Scrollable } from '../primitives/Scrollable'
import { AuthSection, buildAuthOptions, renderAuthOptionLabel } from './AuthSection'
import { BodySection, extractBodyProperties } from './BodySection'
import { CodePanel } from './CodePanel'
import { Dropdown } from './Dropdown'
import { ParametersSection } from './ParametersSection'
import { ResponsePanel } from './ResponsePanel'
import { retryChainOnStatus } from './chain-retry'
import { SendButton } from './SendButton'
import { UrlBar } from './UrlBar'
import { resolveServerUrl } from './build-request'
import { loadRequestDraft, saveRequestDraft } from './request-drafts'
import { usePlayground } from './usePlayground'

export interface RequestModalProps {
  open: boolean
  onClose: () => void
  api: NormalizedApiSpec
  operation: NormalizedOperation
  messages: Messages
  onOpenEnvironments?: () => void
  onOpenChains?: () => void
  onOpenHistory?: () => void
  onOpenAuthorize?: () => void
}

function parseValueForSchema(raw: string, schema: NormalizedSchema): unknown {
  const primary = Array.isArray(schema.type) ? schema.type[0] : schema.type
  if (raw === '') return ''
  if (primary === 'number' || primary === 'integer') {
    const num = Number(raw)
    return Number.isNaN(num) ? raw : num
  }
  if (primary === 'boolean') {
    if (raw === 'true') return true
    if (raw === 'false') return false
    return raw
  }
  if (primary === 'object' || primary === 'array' || schema.properties || schema.items) {
    try {
      return JSON.parse(raw)
    } catch {
      return raw
    }
  }
  return raw
}

export function RequestModal({
  open,
  onClose,
  api,
  operation,
  messages,
  onOpenEnvironments,
  onOpenChains,
  onOpenHistory,
  onOpenAuthorize
}: RequestModalProps) {
  const { interpolate, addHistoryEntry, activeEnv, extractionRules, upsertVariable } = useEnvironments()
  const playgroundOptions = ({
    interpolate,
    onChainRetry: ({ status, attempt, referenced, signal }: { status: number, attempt: number, referenced: string, signal: AbortSignal }) =>
      retryChainOnStatus({
        api,
        currentOperationId: operation.id,
        referenced,
        status,
        attempt,
        rules: extractionRules,
        variables: activeEnv.variables,
        upsertVariable,
        signal
      }),
    onRecordHistory: addHistoryEntry
  })
  const pg = usePlayground(api, operation, messages.networkError, playgroundOptions)
  const { resolvePlaygroundAuth, setCredentials } = useAuth()
  const modalRef = useRef<HTMLDivElement>(null)
  const previousActiveRef = useRef<HTMLElement | null>(null)

  const authOptions = useMemo(
    () => buildAuthOptions(operation.security, api.securitySchemes),
    [operation.security, api.securitySchemes]
  )
  const [selectedAuthId, setSelectedAuthId] = useState(authOptions[0]?.id ?? '')

  // Track which dropdown is open so Escape closes it before closing the modal
  const [openMenu, setOpenMenu] = useState<'server' | 'auth' | 'content-type' | 'code-lang' | null>(null)
  const [activeLang, setActiveLang] = useState('curl')

  // Body schema field state
  const activeMedia = (() => {
    if (!operation.requestBody) return null
    return (
      operation.requestBody.content.find((m) => m.contentType === pg.contentType)
      ?? operation.requestBody.content[0]
      ?? null
    )
  })()

  const bodyProperties = extractBodyProperties(activeMedia?.schema)

  const [bodyValues, setBodyValues] = useState<Record<string, string>>({})
  const [includedOptional, setIncludedOptional] = useState<Set<string>>(() => new Set())
  const [includedParams, setIncludedParams] = useState<Set<string>>(() => new Set())
  const [bodyEditorMode, setBodyEditorMode] = useState<'form' | 'json'>('form')

  const syncBodyText = (nextValues: Record<string, string>, nextIncluded: Set<string>) => {
    if (bodyProperties.length === 0) return
    const payload: Record<string, unknown> = {}
    const fields: Array<{ key: string, value: string }> = []
    for (const prop of bodyProperties) {
      if (!prop.required && !nextIncluded.has(prop.name)) continue
      const raw = nextValues[prop.name] ?? ''
      payload[prop.name] = parseValueForSchema(raw, prop.schema)
      fields.push({ key: prop.name, value: raw })
    }
    pg.setBodyText(JSON.stringify(payload, null, 2))
    pg.setFormFields(fields)
  }

  const handleIncludedParamsChange = (next: Set<string>) => {
    setIncludedParams(next)
    saveRequestDraft(api.id, operation.id, { includedParams: Array.from(next) })
  }

  const handleBodyEditorModeChange = (next: 'form' | 'json') => {
    setBodyEditorMode(next)
    saveRequestDraft(api.id, operation.id, { bodyEditorMode: next })
  }

  const buildExampleBodyValues = () => {
    const initialValues: Record<string, string> = {}
    for (const prop of bodyProperties) {
      if (prop.required) {
        const ex = buildExample(prop.schema)
        initialValues[prop.name] = ex === null || ex === undefined
          ? ''
          : typeof ex === 'object'
            ? JSON.stringify(ex)
            : String(ex)
      }
    }
    return initialValues
  }

  const resetToExamples = () => {
    pg.resetToDefaults()
    const initialValues = buildExampleBodyValues()
    setBodyValues(initialValues)
    setIncludedOptional(new Set())
    setIncludedParams(new Set())
    setBodyEditorMode('form')
  }

  const hydrateDraftBody = () => {
    const draft = loadRequestDraft(api.id, operation.id)
    const defaultValues = buildExampleBodyValues()
    const nextIncludedParams = new Set<string>(draft?.includedParams ?? [])
    // Also ensure any optional param that already has a saved value is shown as included
    for (const p of operation.parameters) {
      if (p.required) continue
      const savedMap = p.in === 'query' || p.in === 'querystring'
        ? draft?.queryValues
        : p.in === 'header'
          ? draft?.headerValues
          : p.in === 'cookie'
            ? draft?.cookieValues
            : undefined
      if (savedMap && savedMap[p.name] !== undefined && savedMap[p.name] !== '') {
        nextIncludedParams.add(`${p.in}:${p.name}`)
      }
    }
    setIncludedParams(nextIncludedParams)
    setBodyEditorMode(draft?.bodyEditorMode ?? 'form')

    if (draft?.bodyValues) {
      setBodyValues({ ...defaultValues, ...draft.bodyValues })
      setIncludedOptional(new Set(draft.includedOptionalBody ?? []))
    } else if (draft?.bodyText !== undefined && bodyProperties.length > 0) {
      try {
        const parsed = JSON.parse(draft.bodyText) as unknown
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          const obj = parsed as Record<string, unknown>
          const nextValues: Record<string, string> = { ...defaultValues }
          const nextIncluded = new Set<string>()
          for (const prop of bodyProperties) {
            if (!(prop.name in obj)) continue
            const raw = obj[prop.name]
            nextValues[prop.name] = raw === null || raw === undefined
              ? ''
              : typeof raw === 'object'
                ? JSON.stringify(raw)
                : String(raw)
            if (!prop.required) nextIncluded.add(prop.name)
          }
          setBodyValues(nextValues)
          setIncludedOptional(nextIncluded)
          return
        }
      } catch {
        // Fall through to defaults when raw bodyText isn't valid JSON (e.g. template expression)
      }
      setBodyValues(defaultValues)
      setIncludedOptional(new Set())
    } else {
      setBodyValues(defaultValues)
      setIncludedOptional(new Set())
    }
  }

  const handleRemoveOptional = (name: string) => {
    const nextIncluded = new Set(includedOptional)
    nextIncluded.delete(name)
    setIncludedOptional(nextIncluded)
    setBodyValues((prev) => {
      const next = { ...prev }
      delete next[name]
      syncBodyText(next, nextIncluded)
      saveRequestDraft(api.id, operation.id, {
        bodyValues: next,
        includedOptionalBody: Array.from(nextIncluded)
      })
      return next
    })
  }

  useEffect(() => {
    if (!open) return
    setSelectedAuthId(authOptions[0]?.id ?? '')
    setOpenMenu(null)
    hydrateDraftBody()
  }, [open, api.id, operation.id])

  useHotkey(
    'Mod+Enter',
    () => {
      pg.send()
    },
    { enabled: open, ignoreInputs: false, preventDefault: true }
  )

  useHotkey(
    'Escape',
    () => {
      if (openMenu !== null) {
        setOpenMenu(null)
        return
      }
      onClose()
    },
    { enabled: open, ignoreInputs: false, preventDefault: true }
  )

  useEffect(() => {
    if (!open) return
    previousActiveRef.current = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = previousOverflow
      previousActiveRef.current?.focus()
    }
  }, [open])

  const handleFieldChange = (name: string, value: string) => {
    setBodyValues((prev) => {
      const next = { ...prev, [name]: value }
      syncBodyText(next, includedOptional)
      saveRequestDraft(api.id, operation.id, {
        bodyValues: next,
        includedOptionalBody: Array.from(includedOptional)
      })
      return next
    })
  }

  const handleIncludeOptional = (name: string, defaultValue: string) => {
    const nextIncluded = new Set(includedOptional)
    nextIncluded.add(name)
    setIncludedOptional(nextIncluded)
    setBodyValues((prev) => {
      const next = {
        ...prev,
        [name]: prev[name] ?? defaultValue
      }
      syncBodyText(next, nextIncluded)
      saveRequestDraft(api.id, operation.id, {
        bodyValues: next,
        includedOptionalBody: Array.from(nextIncluded)
      })
      return next
    })
  }

  const resolvedServerUrl = resolveServerUrl(pg.activeServer, pg.serverVars)

  // Hydrate playground auth from global AuthProvider whenever modal opens,
  // active server changes, or selected auth option changes
  useEffect(() => {
    if (!open) return
    const activeOpt = authOptions.find((o) => o.id === selectedAuthId) ?? authOptions[0]
    const hydrated = resolvePlaygroundAuth(
      api.id,
      activeOpt?.schemeNames ?? [],
      api.securitySchemes,
      resolvedServerUrl
    )
    pg.setAuth(hydrated)
  }, [open, operation.id, selectedAuthId, resolvedServerUrl, api.id, api.securitySchemes, authOptions, resolvePlaygroundAuth])

  const handleAuthChange = (next: typeof pg.auth) => {
    pg.setAuth(next)
    const activeOpt = authOptions.find((o) => o.id === selectedAuthId) ?? authOptions[0]
    for (const scheme of activeOpt?.schemes ?? []) {
      if (scheme.type === 'apiKey') {
        setCredentials(api.id, scheme.name, { apiKeyValue: next.apiKeyValue })
      } else if (scheme.type === 'http' && scheme.scheme === 'basic') {
        setCredentials(api.id, scheme.name, {
          basicUsername: next.basicUsername,
          basicPassword: next.basicPassword
        })
      } else if (scheme.type === 'oauth2' || scheme.type === 'openIdConnect') {
        setCredentials(api.id, scheme.name, { oauthToken: next.oauthToken })
      } else {
        setCredentials(api.id, scheme.name, { bearerToken: next.bearerToken })
      }
    }
  }

  const pathParams = operation.parameters.filter((p) => p.in === 'path')
  const queryParams = operation.parameters.filter((p) => p.in === 'query' || p.in === 'querystring')
  const headerParams = operation.parameters.filter((p) => p.in === 'header')
  const cookieParams = operation.parameters.filter((p) => p.in === 'cookie')

  const liveSamples = buildSnippetsFromRequest(pg.built, operation.method, operation.codeSamples)

  const authDropdownOptions = authOptions.map((opt) => ({
    value: opt.id,
    label: opt.label,
    renderLabel: renderAuthOptionLabel(opt.schemeNames)
  }))

  if (typeof document === 'undefined') return null

  return createPortal(
    <AnimatePresence>
      {open
        ? (
            <motion.div
              key="request-modal-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-(--req-backdrop) p-4 backdrop-blur-[2px]"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                  onClose()
                }
              }}
            >
              <motion.div
                key="request-modal-content"
                ref={modalRef}
                role="dialog"
                aria-modal="true"
                aria-label={operation.summary}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
                className="relative flex h-playground max-h-[calc(100vh-32px)] w-320 max-w-[calc(100vw-32px)] flex-col rounded-[14px] border border-(--req-modal-border) bg-(--req-bg) px-4 pb-4 text-(--req-fg)"
              >
                {/* Header: title at (21, 25 center), X icon center at (1258, 25) */}
                <div className="flex h-12 shrink-0 items-center justify-between gap-2">
                  <h2 className="m-0 ml-1 truncate font-sans text-[14px] leading-none font-medium text-(--req-fg)">
                    {operation.summary}
                  </h2>
                  <div className="flex shrink-0 items-center gap-2">
                    {onOpenEnvironments
                      ? (
                          <button
                            type="button"
                            onClick={onOpenEnvironments}
                            aria-label={`Environments (${activeEnv.name})`}
                            className="hidden h-[26px] cursor-pointer items-center gap-[6px] rounded-[6px] border border-(--req-border) bg-(--req-surface) px-2 font-mono text-[11px] font-medium text-(--req-fg-secondary) transition-colors outline-none hover:border-border-strong hover:text-(--req-fg) focus-visible:border-primary sm:inline-flex"
                          >
                            <span className="size-[6px] shrink-0 rounded-full bg-primary" aria-hidden="true" />
                            <span>{activeEnv.name}</span>
                          </button>
                        )
                      : null}
                    {onOpenChains
                      ? (
                          <button
                            type="button"
                            onClick={onOpenChains}
                            className="hidden h-[26px] cursor-pointer items-center rounded-[6px] px-2 font-sans text-[12px] font-medium text-(--req-fg-muted) transition-colors outline-none hover:bg-(--req-item-active) hover:text-(--req-fg) focus-visible:outline-1 focus-visible:outline-(--req-accent) sm:inline-flex"
                          >
                            Chains
                          </button>
                        )
                      : null}
                    {onOpenHistory
                      ? (
                          <button
                            type="button"
                            onClick={onOpenHistory}
                            className="hidden h-[26px] cursor-pointer items-center rounded-[6px] px-2 font-sans text-[12px] font-medium text-(--req-fg-muted) transition-colors outline-none hover:bg-(--req-item-active) hover:text-(--req-fg) focus-visible:outline-1 focus-visible:outline-(--req-accent) sm:inline-flex"
                          >
                            History
                          </button>
                        )
                      : null}
                    <button
                      type="button"
                      onClick={resetToExamples}
                      className="inline-flex h-[26px] cursor-pointer items-center rounded-[6px] px-2 font-sans text-[12px] font-medium text-(--req-fg-muted) transition-colors outline-none hover:bg-(--req-item-active) hover:text-(--req-fg) focus-visible:outline-1 focus-visible:outline-(--req-accent)"
                    >
                      Reset
                    </button>
                    <button
                      type="button"
                      onClick={onClose}
                      aria-label={messages.close}
                      className="mr-[-9px] inline-flex size-[28px] shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-(--req-fg-muted) transition-colors outline-none hover:bg-(--req-item-active) hover:text-(--req-fg) focus-visible:outline-1 focus-visible:outline-(--req-accent)"
                    >
                      <XIcon
                        width={14}
                        height={14}
                        aria-hidden="true"
                        focusable="false"
                      />
                    </button>
                  </div>
                </div>

                {/* URL bar + Send button: y=49, height=40, gap=8 */}
                <div className="flex shrink-0 items-center gap-2">
                  <UrlBar
                    method={operation.method}
                    path={operation.path}
                    servers={pg.servers}
                    serverIdx={pg.serverIdx}
                    resolvedUrl={resolvedServerUrl}
                    serverVars={pg.serverVars}
                    serverMenuOpen={openMenu === 'server'}
                    onServerMenuOpenChange={(isOpen) => setOpenMenu(isOpen ? 'server' : null)}
                    onServerChange={pg.setServerIdx}
                    onServerVarsChange={pg.setServerVars}
                  />
                  <SendButton
                    loading={pg.loading}
                    onSend={pg.send}
                    onCancel={pg.cancel}
                    sendLabel={messages.send}
                    cancelLabel={messages.cancel}
                  />
                </div>

                {/* Main container: x=17, y=101, 1246x714, border 1px, overflow hidden */}
                <div className="mt-3 flex min-h-0 flex-1 flex-col overflow-hidden rounded-[12px] border border-(--req-border) bg-(--req-surface) lg:flex-row">
                  {/* Left column: 685px on desktop, full width on tablet/mobile */}
                  <Scrollable
                    overflowX="hidden"
                    overflowY="scroll"
                    className="min-h-0 w-full shrink-0 border-b border-(--req-border) lg:w-[685px] lg:border-r lg:border-b-0"
                  >
                    <div className="flex flex-col">
                      {pg.validationErrors.length > 0
                        ? (
                            <div
                              role="alert"
                              className="flex items-start gap-2 border-b border-(--req-border) bg-[rgba(255,96,99,0.1)] px-4 py-[10px] text-[12px] text-(--req-required)"
                            >
                              <WarningCircleIcon width={14} height={14} aria-hidden="true" focusable="false" className="mt-px shrink-0" />
                              <span>
                                {messages.missingRequired}
                                {' '}
                                {pg.validationErrors.join(', ')}
                              </span>
                            </div>
                          )
                        : null}
                      <AuthSection
                        title={messages.authorization}
                        options={authOptions}
                        selectedId={selectedAuthId}
                        authMenuOpen={openMenu === 'auth'}
                        onAuthMenuOpenChange={(isOpen) => setOpenMenu(isOpen ? 'auth' : null)}
                        auth={pg.auth}
                        onAuthChange={handleAuthChange}
                        onOpenAuthorize={onOpenAuthorize}
                      />
                      <ParametersSection
                        title={messages.pathParams}
                        parameters={pathParams}
                        values={pg.pathValues}
                        onChange={pg.setPathValues}
                        includedOptional={includedParams}
                        onIncludedOptionalChange={handleIncludedParamsChange}
                      />
                      <ParametersSection
                        title={messages.queryParams}
                        parameters={queryParams}
                        values={pg.queryValues}
                        onChange={pg.setQueryValues}
                        includedOptional={includedParams}
                        onIncludedOptionalChange={handleIncludedParamsChange}
                      />
                      <ParametersSection
                        title={messages.headerParams}
                        parameters={headerParams}
                        values={pg.headerValues}
                        onChange={pg.setHeaderValues}
                        includedOptional={includedParams}
                        onIncludedOptionalChange={handleIncludedParamsChange}
                      />
                      <ParametersSection
                        title={messages.cookieParams}
                        parameters={cookieParams}
                        values={pg.cookieValues}
                        onChange={pg.setCookieValues}
                        includedOptional={includedParams}
                        onIncludedOptionalChange={handleIncludedParamsChange}
                      />
                      <BodySection
                        title={messages.body}
                        requestBody={operation.requestBody}
                        contentType={pg.contentType}
                        onContentTypeChange={(next) => {
                          pg.setContentType(next)
                          syncBodyText(bodyValues, includedOptional)
                        }}
                        contentTypeMenuOpen={openMenu === 'content-type'}
                        onContentTypeMenuOpenChange={(isOpen) => setOpenMenu(isOpen ? 'content-type' : null)}
                        bodyValues={bodyValues}
                        includedOptional={includedOptional}
                        onFieldChange={(name, value) => handleFieldChange(name, value)}
                        onIncludeOptional={(name, defaultValue) => handleIncludeOptional(name, defaultValue)}
                        onRemoveOptional={handleRemoveOptional}
                        bodyText={pg.bodyText}
                        onBodyTextChange={pg.setBodyText}
                        fileFields={pg.fileFields}
                        onFileFieldsChange={pg.setFileFields}
                        editorMode={bodyEditorMode}
                        onEditorModeChange={handleBodyEditorModeChange}
                      />
                    </div>
                  </Scrollable>

                  {/* Right column: remaining width */}
                  <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
                    <CodePanel
                      samples={liveSamples}
                      activeLang={activeLang}
                      onLangChange={setActiveLang}
                      langMenuOpen={openMenu === 'code-lang'}
                      onLangMenuOpenChange={(isOpen) => setOpenMenu(isOpen ? 'code-lang' : null)}
                    />
                    <ResponsePanel
                      operationId={operation.id}
                      responses={operation.responses}
                      liveResponse={pg.response}
                      error={pg.error}
                      loading={pg.loading}
                    />
                  </div>
                </div>

                {/* Auth dropdown positioned over content at (585, 102) relative to modal on desktop */}
                <Dropdown
                  open={openMenu === 'auth'}
                  onOpenChange={(isOpen) => setOpenMenu(isOpen ? 'auth' : null)}
                  options={authDropdownOptions}
                  value={selectedAuthId}
                  onSelect={setSelectedAuthId}
                  ariaLabel="Select authorization scheme"
                  width={211}
                  className="absolute top-[101px] left-4 lg:left-146"
                />
              </motion.div>
            </motion.div>
          )
        : null}
    </AnimatePresence>,
    document.body
  )
}
