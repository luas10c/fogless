import { useMemo, useState } from 'react'
import { ReactComponent as CheckIcon } from '#/assets/check.svg'
import { ReactComponent as LockKeyIcon } from '#/assets/lock-key.svg'
import { ReactComponent as TrashIcon } from '#/assets/trash.svg'
import { GLOBAL_SCOPE, isCredentialActive, useAuth } from '#/contexts/auth'
import { cn } from '#/lib/cn'
import type { NormalizedApiSpec } from '../../types'
import { resolveServerUrl } from '../playground/build-request'
import { extractVariableNames } from '../playground/VariablePills'
import { Badge } from '../primitives/Badge'
import { Button } from '../primitives/Button'
import { Dialog } from '../primitives/Dialog'
import { Input } from '../primitives/Input'
import { Markdown } from '../primitives/Markdown'
import { PasswordField } from '../primitives/PasswordField'
import { Scrollable } from '../primitives/Scrollable'
import { Switch } from '../primitives/Switch'
import { Select } from '../Select'
import { AuthTokenField, OAuth2SchemePanel } from './OAuth2SchemePanel'

export interface AuthorizeDialogProps {
  open: boolean
  onClose: () => void
  api: NormalizedApiSpec
  proxyUrl?: string
  requiredSchemeNames?: string[]
  onOpenChains?: () => void
}

function getTokenExpiryStatus(
  token: string | undefined,
  expiresAt: number | undefined
): { status: 'valid' | 'expired', label: string } | null {
  let expMs: number | null = typeof expiresAt === 'number' ? expiresAt : null

  if (expMs === null && token && !token.includes('{{')) {
    const parts = token.trim().split('.')
    if (parts.length === 3) {
      try {
        const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
        const padded = b64.padEnd(Math.ceil(b64.length / 4) * 4, '=')
        const payload = JSON.parse(atob(padded)) as { exp?: unknown }
        if (typeof payload.exp === 'number') {
          expMs = payload.exp * 1000
        }
      } catch {
        expMs = null
      }
    }
  }

  if (expMs === null) return null
  const expired = expMs <= Date.now()
  const formatted = new Date(expMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  return {
    status: expired ? 'expired' : 'valid',
    label: expired ? `Expired (${formatted})` : `Expires ${formatted}`
  }
}

export function AuthorizeDialog({
  open,
  onClose,
  api,
  proxyUrl,
  requiredSchemeNames,
  onOpenChains
}: AuthorizeDialogProps) {
  const {
    persist,
    setPersist,
    getCredentials,
    setCredentials,
    clearScheme,
    clearAllForApi,
    countConfigured
  } = useAuth()
  const [scope, setScope] = useState(GLOBAL_SCOPE)

  const requiredSet = useMemo(
    () => new Set(requiredSchemeNames ?? []),
    [requiredSchemeNames]
  )

  const sortedSchemes = useMemo(() => {
    if (requiredSet.size === 0) return api.securitySchemes
    return [...api.securitySchemes].sort((a, b) => {
      const aReq = requiredSet.has(a.name) ? 0 : 1
      const bReq = requiredSet.has(b.name) ? 0 : 1
      return aReq - bReq
    })
  }, [api.securitySchemes, requiredSet])

  const [selectedSchemeName, setSelectedSchemeName] = useState<string>(
    () => sortedSchemes[0]?.name ?? ''
  )

  const activeScheme = sortedSchemes.find((s) => s.name === selectedSchemeName)
    ?? sortedSchemes[0]

  const serverOptions = useMemo(
    () => [
      { value: GLOBAL_SCOPE, label: 'All servers (global)' },
      ...api.servers.map((s) => {
        const url = resolveServerUrl(s)
        return { value: url, label: url }
      })
    ],
    [api.servers]
  )

  const configuredCount = countConfigured(api.id, api.securitySchemes, scope)
  const hasMultipleSchemes = sortedSchemes.length > 1

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay />
        <Dialog.Content className={hasMultipleSchemes ? 'max-w-3xl' : 'max-w-xl'}>
          <Dialog.Header>
            <div className="flex items-center gap-2">
              <LockKeyIcon width={16} height={16} aria-hidden="true" focusable="false" className="text-accent" />
              <Dialog.Title>Authorize</Dialog.Title>
              {configuredCount > 0
                ? (
                    <Badge tone="neutral">
                      {configuredCount}
                      {' '}
                      active
                    </Badge>
                  )
                : null}
            </div>
            <Dialog.Close />
          </Dialog.Header>

          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-card/40 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-muted">Scope</span>
              <Select.Root value={scope} onValueChange={setScope}>
                <Select.Trigger aria-label="Auth scope" className="h-8 font-mono text-xs">
                  <Select.Value />
                </Select.Trigger>
                <Select.Content align="start">
                  {serverOptions.map((opt) => (
                    <Select.Item key={opt.value} value={opt.value} label={opt.label}>
                      {opt.label}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select.Root>
            </div>

            <Switch.Root checked={persist} onCheckedChange={setPersist}>
              <Switch.Label>Save in browser</Switch.Label>
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
            </Switch.Root>
          </div>

          {sortedSchemes.length === 0
            ? (
                <div className="p-6">
                  <p className="m-0 text-sm text-muted">
                    This specification does not declare any security schemes.
                  </p>
                </div>
              )
            : (
                <div className="flex max-h-[60vh] min-h-75 flex-col sm:flex-row">
                  {hasMultipleSchemes
                    ? (
                        <nav
                          aria-label="Security schemes"
                          className="shrink-0 border-b border-border bg-card/30 sm:w-56 sm:border-r sm:border-b-0"
                        >
                          <Scrollable fullHeight={false} className="max-h-40 sm:max-h-[60vh]">
                            <ul className="m-0 flex list-none flex-row gap-1 overflow-x-auto p-2 sm:flex-col">
                              {sortedSchemes.map((scheme) => {
                                const cred = getCredentials(api.id, scheme.name, scope)
                                const active = isCredentialActive(cred)
                                const rawToken = cred.bearerToken || cred.oauthToken
                                const expiry = getTokenExpiryStatus(rawToken, cred.expiresAt)
                                const isExpired = expiry?.status === 'expired'
                                const isSelected = scheme.name === activeScheme?.name
                                const isRequired = requiredSet.has(scheme.name)
                                const schemeTypeLabel = scheme.type === 'http'
                                  ? `http ${scheme.scheme ?? ''}`.trim()
                                  : scheme.type

                                return (
                                  <li key={scheme.name} className="shrink-0 sm:shrink">
                                    <button
                                      type="button"
                                      aria-current={isSelected ? 'true' : undefined}
                                      onClick={() => setSelectedSchemeName(scheme.name)}
                                      className={cn(
                                        'flex w-full cursor-pointer items-start gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                                        isSelected
                                          ? 'border-border-strong bg-hover text-foreground'
                                          : 'border-transparent text-muted hover:bg-hover/60 hover:text-foreground'
                                      )}
                                    >
                                      <span
                                        aria-hidden="true"
                                        className={cn(
                                          'mt-1.5 size-2 shrink-0 rounded-full',
                                          isExpired
                                            ? 'bg-danger'
                                            : active
                                              ? 'bg-method-get'
                                              : 'border border-border-strong bg-transparent'
                                        )}
                                      />
                                      <span className="min-w-0 flex-1">
                                        <span className="flex items-center gap-1.5">
                                          <span
                                            className={cn(
                                              'truncate font-mono text-xs font-semibold text-foreground',
                                              scheme.deprecated && 'line-through opacity-70'
                                            )}
                                          >
                                            {scheme.name}
                                          </span>
                                          {isRequired
                                            ? (
                                                <span className="shrink-0 rounded bg-accent/15 px-1 py-px text-[9px] font-medium text-accent">
                                                  Req
                                                </span>
                                              )
                                            : null}
                                        </span>
                                        <span className="block truncate text-[11px] text-muted">
                                          {schemeTypeLabel}
                                        </span>
                                      </span>
                                    </button>
                                  </li>
                                )
                              })}
                            </ul>
                          </Scrollable>
                        </nav>
                      )
                    : null}

                  <Scrollable fullHeight={false} className="min-w-0 flex-1 sm:max-h-[60vh]">
                    {activeScheme
                      ? (() => {
                          const scheme = activeScheme
                          const cred = getCredentials(api.id, scheme.name, scope)
                          const active = isCredentialActive(cred)
                          const rawToken = cred.bearerToken || cred.oauthToken
                          const usesVar = extractVariableNames(rawToken || cred.apiKeyValue || '').length > 0
                          const expiry = getTokenExpiryStatus(rawToken, cred.expiresAt)
                          const isRequired = requiredSet.has(scheme.name)

                          return (
                            <div className="p-4 sm:p-5">
                              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-sm font-semibold text-foreground">
                                    {scheme.name}
                                  </span>
                                  <Badge tone="neutral">
                                    {scheme.type === 'http'
                                      ? `http ${scheme.scheme ?? ''}`.trim()
                                      : scheme.type}
                                  </Badge>
                                  {scheme.deprecated
                                    ? (
                                        <span className="inline-flex items-center rounded-full bg-danger-soft px-2 py-0.5 text-[11px] font-medium text-danger">
                                          Deprecated
                                        </span>
                                      )
                                    : null}
                                  {isRequired
                                    ? (
                                        <span className="inline-flex items-center rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-medium text-accent">
                                          Required here
                                        </span>
                                      )
                                    : null}
                                  {active
                                    ? (
                                        <span className="inline-flex items-center gap-1 rounded-full bg-method-get-soft px-2 py-0.5 text-[11px] font-medium text-method-get">
                                          <CheckIcon width={11} height={11} aria-hidden="true" />
                                          {usesVar ? 'Linked to variable' : 'Authorized'}
                                        </span>
                                      )
                                    : null}
                                  {expiry
                                    ? (
                                        <span
                                          className={cn(
                                            'inline-flex items-center rounded-full px-2 py-0.5 font-mono text-[10px] font-medium',
                                            expiry.status === 'expired'
                                              ? 'bg-danger-soft text-danger'
                                              : 'bg-secondary text-muted'
                                          )}
                                        >
                                          {expiry.label}
                                        </span>
                                      )
                                    : null}
                                </div>

                                {active
                                  ? (
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => clearScheme(api.id, scheme.name, scope)}
                                      >
                                        Clear
                                      </Button>
                                    )
                                  : null}
                              </div>

                              {scheme.description
                                ? <Markdown content={scheme.description} className="mb-4 text-xs text-muted" />
                                : null}

                              {scheme.type === 'apiKey'
                                ? (
                                    <div>
                                      <label
                                        htmlFor={`auth-apikey-${scheme.name}`}
                                        className="mb-1.5 block text-xs text-muted"
                                      >
                                        <code className="font-mono text-foreground">{scheme.paramName ?? 'X-API-Key'}</code>
                                        {' '}
                                        in
                                        {' '}
                                        <code className="font-mono">{scheme.in ?? 'header'}</code>
                                      </label>
                                      <AuthTokenField
                                        id={`auth-apikey-${scheme.name}`}
                                        value={cred.apiKeyValue ?? ''}
                                        placeholder="Enter API key or {{api_key}}"
                                        onChange={(val) =>
                                          setCredentials(api.id, scheme.name, { apiKeyValue: val }, scope)}
                                      />
                                    </div>
                                  )
                                : scheme.type === 'http' && scheme.scheme === 'basic'
                                  ? (
                                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        <div>
                                          <label
                                            htmlFor={`auth-basic-user-${scheme.name}`}
                                            className="mb-1.5 block text-xs text-muted"
                                          >
                                            Username
                                          </label>
                                          <Input
                                            id={`auth-basic-user-${scheme.name}`}
                                            value={cred.basicUsername ?? ''}
                                            placeholder="Username"
                                            onChange={(e) =>
                                              setCredentials(api.id, scheme.name, { basicUsername: e.target.value }, scope)}
                                          />
                                        </div>
                                        <div>
                                          <label
                                            htmlFor={`auth-basic-pass-${scheme.name}`}
                                            className="mb-1.5 block text-xs text-muted"
                                          >
                                            Password
                                          </label>
                                          <PasswordField.Root id={`auth-basic-pass-${scheme.name}`}>
                                            <PasswordField.Input
                                              value={cred.basicPassword ?? ''}
                                              placeholder="Password"
                                              onChange={(e) =>
                                                setCredentials(api.id, scheme.name, { basicPassword: e.target.value }, scope)}
                                            />
                                            <PasswordField.Toggle />
                                          </PasswordField.Root>
                                        </div>
                                      </div>
                                    )
                                  : scheme.type === 'oauth2'
                                    ? (
                                        <OAuth2SchemePanel
                                          apiId={api.id}
                                          scope={scope}
                                          scheme={scheme}
                                          proxyUrl={proxyUrl}
                                        />
                                      )
                                    : scheme.type === 'openIdConnect'
                                      ? (
                                          <div className="flex flex-col gap-2">
                                            {scheme.openIdConnectUrl
                                              ? (
                                                  <div className="truncate font-mono text-[11px] text-muted">
                                                    Discovery:
                                                    {' '}
                                                    {scheme.openIdConnectUrl}
                                                  </div>
                                                )
                                              : null}
                                            <AuthTokenField
                                              id={`auth-oidc-${scheme.name}`}
                                              value={cred.oauthToken ?? ''}
                                              placeholder="Bearer token or {{access_token}}"
                                              onChange={(val) =>
                                                setCredentials(api.id, scheme.name, { oauthToken: val }, scope)}
                                            />
                                          </div>
                                        )
                                      : (
                                          <div>
                                            <label
                                              htmlFor={`auth-bearer-${scheme.name}`}
                                              className="mb-1.5 block text-xs text-muted"
                                            >
                                              Bearer Token
                                              {scheme.bearerFormat ? ` (${scheme.bearerFormat})` : ''}
                                            </label>
                                            <AuthTokenField
                                              id={`auth-bearer-${scheme.name}`}
                                              value={cred.bearerToken ?? ''}
                                              placeholder="Enter token or {{access_token}}"
                                              onChange={(val) =>
                                                setCredentials(api.id, scheme.name, { bearerToken: val }, scope)}
                                            />
                                          </div>
                                        )}
                            </div>
                          )
                        })()
                      : null}
                  </Scrollable>
                </div>
              )}

          <Dialog.Footer className="flex-wrap justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted">
              <span>
                Saved automatically · supports
                {' '}
                <code className="font-mono text-foreground">{'{{variable}}'}</code>
              </span>
              {onOpenChains
                ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={onOpenChains}
                    >
                      Auto-fill with Chain
                    </Button>
                  )
                : null}
            </div>

            <div className="flex items-center gap-2">
              {configuredCount > 0
                ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => clearAllForApi(api.id, scope === GLOBAL_SCOPE ? undefined : scope)}
                    >
                      <TrashIcon width={14} height={14} aria-hidden="true" focusable="false" />
                      <span>Clear all</span>
                    </Button>
                  )
                : null}
              <Button size="sm" variant="primary" onClick={onClose}>
                Done
              </Button>
            </div>
          </Dialog.Footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
