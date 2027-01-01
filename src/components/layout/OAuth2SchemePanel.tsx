import { useMemo, useState } from 'react'
import { ReactComponent as CheckIcon } from '#/assets/check.svg'
import { ReactComponent as WarningCircleIcon } from '#/assets/warning-circle.svg'
import { useAuth } from '#/contexts/auth'
import { cn } from '#/lib/cn'
import {
  type DeviceAuthorizationResponse,
  requestClientCredentialsToken,
  requestDeviceAuthorization,
  requestDeviceToken,
  requestPasswordToken,
  runAuthorizationCodePkceFlow,
  runImplicitFlow
} from '#/lib/oauth2'
import type { NormalizedSecurityScheme } from '../../types'
import { VariableInput } from '../playground/VariablePills'
import { Button } from '../primitives/Button'
import { Checkbox } from '../primitives/Checkbox'
import { Input } from '../primitives/Input'
import { PasswordField } from '../primitives/PasswordField'

type OAuthFlowKind = 'authorizationCode' | 'clientCredentials' | 'implicit' | 'deviceAuthorization' | 'password'

export function AuthTokenField({
  id,
  value,
  placeholder,
  onChange
}: {
  id: string
  value: string
  placeholder: string
  onChange: (value: string) => void
}) {
  return (
    <div className="flex h-9 w-full items-center rounded-lg border border-border bg-card-elevated px-3 shadow-xs transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-accent-soft focus-within:ring-inset hover:border-border-strong">
      <VariableInput
        id={id}
        value={value}
        placeholder={placeholder}
        showActive
        onChange={onChange}
      />
    </div>
  )
}

export function OAuth2SchemePanel({
  apiId,
  scope,
  scheme,
  proxyUrl
}: {
  apiId: string
  scope: string
  scheme: NormalizedSecurityScheme
  proxyUrl?: string
}) {
  const { getCredentials, setCredentials } = useAuth()
  const cred = getCredentials(apiId, scheme.name, scope)

  const availableFlows = useMemo<OAuthFlowKind[]>(() => {
    const list: OAuthFlowKind[] = []
    if (scheme.flows?.authorizationCode) list.push('authorizationCode')
    if (scheme.flows?.clientCredentials) list.push('clientCredentials')
    if (scheme.flows?.implicit) list.push('implicit')
    if (scheme.flows?.password) list.push('password')
    if (scheme.flows?.deviceAuthorization) list.push('deviceAuthorization')
    return list
  }, [scheme.flows])

  const [activeFlow, setActiveFlow] = useState<OAuthFlowKind>(
    availableFlows[0] ?? 'authorizationCode'
  )
  const [selectedScopes, setSelectedScopes] = useState<Set<string>>(
    () => new Set(cred.scopes ?? [])
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const defaultRedirectUri = typeof window !== 'undefined'
    ? `${window.location.origin}${window.location.pathname}`
    : ''
  const [redirectUri, setRedirectUri] = useState(defaultRedirectUri)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [deviceInfo, setDeviceInfo] = useState<DeviceAuthorizationResponse | null>(null)

  const flowDef = scheme.flows?.[activeFlow]
  const scopeEntries = Object.entries(flowDef?.scopes ?? {})

  const toggleScope = (name: string) => {
    setSelectedScopes((prev) => {
      const next = new Set(prev)
      if (next.has(name)) next.delete(name)
      else next.add(name)
      return next
    })
  }

  const handleAuthorize = async () => {
    if (!flowDef) return
    const clientId = (cred.clientId ?? '').trim()
    if (!clientId) {
      setError('Client ID is required.')
      return
    }
    setBusy(true)
    setError(null)
    setSuccess(null)
    const scopes = Array.from(selectedScopes)

    try {
      let result
      if (activeFlow === 'authorizationCode') {
        if (!flowDef.authorizationUrl || !flowDef.tokenUrl) {
          throw new Error('Missing authorizationUrl or tokenUrl for authorizationCode flow.')
        }
        result = await runAuthorizationCodePkceFlow({
          authorizationUrl: flowDef.authorizationUrl,
          tokenUrl: flowDef.tokenUrl,
          clientId,
          clientSecret: cred.clientSecret || undefined,
          redirectUri,
          scopes,
          proxyUrl
        })
      } else if (activeFlow === 'clientCredentials') {
        if (!flowDef.tokenUrl) {
          throw new Error('Missing tokenUrl for clientCredentials flow.')
        }
        result = await requestClientCredentialsToken({
          tokenUrl: flowDef.tokenUrl,
          clientId,
          clientSecret: cred.clientSecret || undefined,
          scopes,
          proxyUrl
        })
      } else if (activeFlow === 'password') {
        if (!flowDef.tokenUrl) {
          throw new Error('Missing tokenUrl for password flow.')
        }
        if (!username.trim() || !password) {
          throw new Error('Username and password are required for password flow.')
        }
        result = await requestPasswordToken({
          tokenUrl: flowDef.tokenUrl,
          clientId,
          clientSecret: cred.clientSecret || undefined,
          username: username.trim(),
          password,
          scopes,
          proxyUrl
        })
      } else if (activeFlow === 'deviceAuthorization') {
        if (!flowDef.deviceAuthorizationUrl || !flowDef.tokenUrl) {
          throw new Error('Missing deviceAuthorizationUrl or tokenUrl for deviceAuthorization flow.')
        }
        if (!deviceInfo) {
          const started = await requestDeviceAuthorization({
            deviceAuthorizationUrl: flowDef.deviceAuthorizationUrl,
            clientId,
            scopes,
            proxyUrl
          })
          setDeviceInfo(started)
          setSuccess(`Enter code ${started.userCode} at ${started.verificationUri}, then click "Complete device login".`)
          setBusy(false)
          return
        }
        result = await requestDeviceToken({
          tokenUrl: flowDef.tokenUrl,
          clientId,
          deviceCode: deviceInfo.deviceCode,
          proxyUrl
        })
        setDeviceInfo(null)
      } else {
        if (!flowDef.authorizationUrl) {
          throw new Error('Missing authorizationUrl for implicit flow.')
        }
        result = await runImplicitFlow({
          authorizationUrl: flowDef.authorizationUrl,
          clientId,
          redirectUri,
          scopes
        })
      }

      setCredentials(
        apiId,
        scheme.name,
        {
          oauthToken: result.accessToken,
          tokenType: result.tokenType,
          expiresAt: result.expiresIn
            ? Date.now() + result.expiresIn * 1000
            : undefined,
          scopes
        },
        scope
      )
      setSuccess('Access token saved.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OAuth2 authorization failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div>
        <label
          htmlFor={`auth-manual-${scheme.name}`}
          className="mb-1 block text-xs font-medium text-muted"
        >
          Access Token (manual or from flow)
        </label>
        <AuthTokenField
          id={`auth-manual-${scheme.name}`}
          value={cred.oauthToken ?? ''}
          placeholder="Bearer token or {{access_token}}"
          onChange={(val) =>
            setCredentials(apiId, scheme.name, { oauthToken: val }, scope)}
        />
      </div>

      {scheme.oauth2MetadataUrl
        ? (
            <div className="truncate font-mono text-[11px] text-muted">
              Metadata:
              {' '}
              {scheme.oauth2MetadataUrl}
            </div>
          )
        : null}

      {availableFlows.length > 0 && flowDef
        ? (
            <div className="rounded-lg border border-border bg-panel p-3">
              <div className="mb-3 flex flex-wrap items-center gap-1.5">
                {availableFlows.map((flow) => {
                  const active = flow === activeFlow
                  const label = flow === 'authorizationCode'
                    ? 'Auth Code (PKCE)'
                    : flow === 'clientCredentials'
                      ? 'Client Credentials'
                      : flow === 'deviceAuthorization'
                        ? 'Device Code'
                        : flow === 'password'
                          ? 'Password'
                          : 'Implicit'
                  return (
                    <button
                      key={flow}
                      type="button"
                      onClick={() => {
                        setActiveFlow(flow)
                        setError(null)
                        setSuccess(null)
                      }}
                      className={cn(
                        'cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                        active
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-secondary text-muted hover:text-foreground'
                      )}
                    >
                      {label}
                    </button>
                  )
                })}
              </div>

              {activeFlow === 'deviceAuthorization' || activeFlow === 'password'
                ? (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor={`oauth-cid-ext-${scheme.name}`}
                            className="mb-1 block text-[11px] font-medium text-muted"
                          >
                            Client ID
                          </label>
                          <Input
                            id={`oauth-cid-ext-${scheme.name}`}
                            value={cred.clientId ?? ''}
                            placeholder="client_id"
                            onChange={(e) =>
                              setCredentials(apiId, scheme.name, { clientId: e.target.value }, scope)}
                          />
                        </div>
                        {activeFlow === 'password'
                          ? (
                              <div>
                                <label
                                  htmlFor={`oauth-secret-ext-${scheme.name}`}
                                  className="mb-1 block text-[11px] font-medium text-muted"
                                >
                                  Client Secret (optional)
                                </label>
                                <PasswordField.Root id={`oauth-secret-ext-${scheme.name}`}>
                                  <PasswordField.Input
                                    value={cred.clientSecret ?? ''}
                                    placeholder="client_secret"
                                    onChange={(e) =>
                                      setCredentials(apiId, scheme.name, { clientSecret: e.target.value }, scope)}
                                  />
                                  <PasswordField.Toggle
                                    showLabel="Show client secret"
                                    hideLabel="Hide client secret"
                                  />
                                </PasswordField.Root>
                              </div>
                            )
                          : null}
                      </div>

                      {activeFlow === 'password'
                        ? (
                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                              <div>
                                <label
                                  htmlFor={`oauth-user-${scheme.name}`}
                                  className="mb-1 block text-[11px] font-medium text-muted"
                                >
                                  Username
                                </label>
                                <Input
                                  id={`oauth-user-${scheme.name}`}
                                  value={username}
                                  placeholder="username"
                                  onChange={(e) => setUsername(e.target.value)}
                                />
                              </div>
                              <div>
                                <label
                                  htmlFor={`oauth-pass-${scheme.name}`}
                                  className="mb-1 block text-[11px] font-medium text-muted"
                                >
                                  Password
                                </label>
                                <PasswordField.Root id={`oauth-pass-${scheme.name}`}>
                                  <PasswordField.Input
                                    value={password}
                                    placeholder="password"
                                    onChange={(e) => setPassword(e.target.value)}
                                  />
                                  <PasswordField.Toggle
                                    showLabel="Show password"
                                    hideLabel="Hide password"
                                  />
                                </PasswordField.Root>
                              </div>
                            </div>
                          )
                        : null}

                      {activeFlow === 'deviceAuthorization' && deviceInfo
                        ? (
                            <div className="rounded-md border border-border bg-card px-2.5 py-2 text-xs">
                              <div className="text-muted">
                                Open
                                {' '}
                                <a
                                  href={deviceInfo.verificationUriComplete ?? deviceInfo.verificationUri}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="underline decoration-border hover:text-foreground"
                                >
                                  {deviceInfo.verificationUri}
                                </a>
                                {' '}
                                and enter code:
                              </div>
                              <div className="mt-1 font-mono text-sm font-semibold tracking-wider text-foreground">
                                {deviceInfo.userCode}
                              </div>
                            </div>
                          )
                        : null}

                      <div className="space-y-1 font-mono text-[11px] text-muted">
                        {flowDef.deviceAuthorizationUrl
                          ? (
                              <div className="truncate">
                                Device Auth URL:
                                {' '}
                                {flowDef.deviceAuthorizationUrl}
                              </div>
                            )
                          : null}
                        {flowDef.tokenUrl
                          ? (
                              <div className="truncate">
                                Token URL:
                                {' '}
                                {flowDef.tokenUrl}
                              </div>
                            )
                          : null}
                      </div>
                    </div>
                  )
                : (
                    <>
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor={`oauth-cid-${scheme.name}`}
                            className="mb-1 block text-[11px] font-medium text-muted"
                          >
                            Client ID
                          </label>
                          <Input
                            id={`oauth-cid-${scheme.name}`}
                            value={cred.clientId ?? ''}
                            placeholder="client_id"
                            onChange={(e) =>
                              setCredentials(apiId, scheme.name, { clientId: e.target.value }, scope)}
                          />
                        </div>
                        {activeFlow !== 'implicit'
                          ? (
                              <div>
                                <label
                                  htmlFor={`oauth-secret-${scheme.name}`}
                                  className="mb-1 block text-[11px] font-medium text-muted"
                                >
                                  {activeFlow === 'authorizationCode'
                                    ? 'Client Secret (optional)'
                                    : 'Client Secret'}
                                </label>
                                <PasswordField.Root id={`oauth-secret-${scheme.name}`}>
                                  <PasswordField.Input
                                    value={cred.clientSecret ?? ''}
                                    placeholder="client_secret"
                                    onChange={(e) =>
                                      setCredentials(apiId, scheme.name, { clientSecret: e.target.value }, scope)}
                                  />
                                  <PasswordField.Toggle
                                    showLabel="Show client secret"
                                    hideLabel="Hide client secret"
                                  />
                                </PasswordField.Root>
                              </div>
                            )
                          : null}
                      </div>

                      {activeFlow !== 'clientCredentials'
                        ? (
                            <div className="mt-2.5">
                              <label
                                htmlFor={`oauth-redirect-${scheme.name}`}
                                className="mb-1 block text-[11px] font-medium text-muted"
                              >
                                Redirect URI
                              </label>
                              <Input
                                id={`oauth-redirect-${scheme.name}`}
                                value={redirectUri}
                                onChange={(e) => setRedirectUri(e.target.value)}
                              />
                            </div>
                          )
                        : null}

                      <div className="mt-2.5 space-y-1 font-mono text-[11px] text-muted">
                        {flowDef.authorizationUrl
                          ? (
                              <div className="truncate">
                                Auth URL:
                                {' '}
                                {flowDef.authorizationUrl}
                              </div>
                            )
                          : null}
                        {flowDef.tokenUrl
                          ? (
                              <div className="truncate">
                                Token URL:
                                {' '}
                                {flowDef.tokenUrl}
                              </div>
                            )
                          : null}
                      </div>
                    </>
                  )}

              {scopeEntries.length > 0
                ? (
                    <div className="mt-3">
                      <div className="mb-1.5 text-[11px] font-medium text-muted">Scopes</div>
                      <div className="flex flex-col gap-1.5">
                        {scopeEntries.map(([name, desc]) => (
                          <Checkbox.Root
                            key={name}
                            checked={selectedScopes.has(name)}
                            onCheckedChange={() => toggleScope(name)}
                          >
                            <Checkbox.Control>
                              <Checkbox.Indicator />
                            </Checkbox.Control>
                            <Checkbox.Label>
                              <span className="font-mono text-[11px]">{name}</span>
                              {desc
                                ? (
                                    <span className="text-[11px] text-muted">
                                      —
                                      {' '}
                                      {desc}
                                    </span>
                                  )
                                : null}
                            </Checkbox.Label>
                          </Checkbox.Root>
                        ))}
                      </div>
                    </div>
                  )
                : null}

              {error
                ? (
                    <div className="mt-3 flex items-start gap-2 rounded-md border border-danger/40 bg-danger-soft px-2.5 py-2 text-xs text-danger">
                      <WarningCircleIcon width={14} height={14} className="mt-0.5 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )
                : null}

              {success
                ? (
                    <div className="mt-3 flex items-center gap-2 rounded-md border border-method-get/30 bg-method-get-soft px-2.5 py-2 text-xs text-method-get">
                      <CheckIcon width={14} height={14} className="shrink-0" />
                      <span>{success}</span>
                    </div>
                  )
                : null}

              <div className="mt-3 flex justify-end">
                <Button
                  size="sm"
                  variant="primary"
                  disabled={busy}
                  onClick={() => void handleAuthorize()}
                >
                  {busy
                    ? 'Authorizing…'
                    : activeFlow === 'deviceAuthorization'
                      ? (deviceInfo ? 'Complete device login' : 'Start device login')
                      : 'Authorize'}
                </Button>
              </div>
            </div>
          )
        : null}
    </div>
  )
}
