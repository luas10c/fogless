import { Fragment } from 'react'
import { ReactComponent as CaretDownIcon } from '#/assets/caret-down.svg'
import { ReactComponent as KeyIcon } from '#/assets/key.svg'
import { ReactComponent as LockKeyIcon } from '#/assets/lock-key.svg'
import { normalizeVarName, useEnvironments } from '#/contexts/environments'
import type { NormalizedSecurityScheme } from '../../types'
import { FieldRow } from './FieldRow'
import { SectionHeader } from './SectionHeader'
import type { AuthState } from './usePlayground'
import { extractVariableNames } from './VariablePills'

export interface AuthOption {
  id: string
  label: string
  schemeNames: string[]
  schemes: NormalizedSecurityScheme[]
}

export function buildAuthOptions(
  securityRequirements: string[][],
  allSchemes: NormalizedSecurityScheme[]
): AuthOption[] {
  const byName = new Map(allSchemes.map((s) => [s.name, s]))
  const options: AuthOption[] = []
  const seen = new Set<string>()

  const addOption = (names: string[]) => {
    const clean = names.filter((n) => byName.has(n))
    if (clean.length === 0) return
    const id = clean.join('+')
    if (seen.has(id)) return
    seen.add(id)
    options.push({
      id,
      label: clean.join(' + '),
      schemeNames: clean,
      schemes: clean.map((n) => byName.get(n)!)
    })
  }

  for (const req of securityRequirements) {
    addOption(req)
  }

  // Include any remaining declared securitySchemes so users can switch freely
  for (const scheme of allSchemes) {
    addOption([scheme.name])
  }

  return options
}

export function renderAuthOptionLabel(names: string[]) {
  return (
    <span className="inline-flex items-center gap-1">
      {names.map((name, idx) => (
        <Fragment key={name}>
          {idx > 0
            ? <span className="text-(--req-fg-muted)">+</span>
            : null}
          <span>{name}</span>
        </Fragment>
      ))}
    </span>
  )
}

export interface AuthSectionProps {
  title: string
  options: AuthOption[]
  selectedId: string
  authMenuOpen: boolean
  onAuthMenuOpenChange: (open: boolean) => void
  auth: AuthState
  onAuthChange: (next: AuthState) => void
  onOpenAuthorize?: () => void
}

export function AuthSection({
  title,
  options,
  selectedId,
  authMenuOpen,
  onAuthMenuOpenChange,
  auth,
  onAuthChange,
  onOpenAuthorize
}: AuthSectionProps) {
  const { activeEnv, extractionRules } = useEnvironments()
  const activeOption = options.find((o) => o.id === selectedId) ?? options[0]

  if (!activeOption) return null

  const currentValue = [
    auth.bearerToken,
    auth.oauthToken,
    auth.apiKeyValue,
    auth.basicUsername
  ].filter(Boolean).join(' ')
  const varNames = extractVariableNames(currentValue)
  const hasChainVar = varNames.some((n) =>
    extractionRules.some((r) => normalizeVarName(r.variableName) === normalizeVarName(n)))
  const hasEnvVar = varNames.some((n) =>
    activeEnv.variables.some((v) => v.enabled !== false && normalizeVarName(v.key) === normalizeVarName(n)))
  const sourceLabel = hasChainVar
    ? 'Chain'
    : hasEnvVar
      ? activeEnv.name
      : currentValue
        ? 'Global'
        : null

  return (
    <section aria-label={title}>
      <SectionHeader
        icon={(
          <KeyIcon
            width={14}
            height={14}
            aria-hidden="true"
            focusable="false"
          />
        )}
        title={title}
        right={(
          <div className="flex items-center gap-2">
            {sourceLabel
              ? (
                  <span className="inline-flex items-center rounded-[5px] bg-(--req-item-active) px-[6px] py-[2px] font-mono text-[10px] leading-none text-(--req-fg-secondary)">
                    {sourceLabel}
                  </span>
                )
              : null}
            {onOpenAuthorize
              ? (
                  <button
                    type="button"
                    onClick={onOpenAuthorize}
                    title="Open global Authorize dialog"
                    className="inline-flex cursor-pointer items-center gap-1 rounded-[6px] px-[5px] py-[2px] text-[11px] leading-none text-(--req-fg-secondary) transition-colors outline-none hover:bg-(--req-item-active) hover:text-(--req-fg) focus-visible:text-(--req-fg)"
                  >
                    <LockKeyIcon width={11} height={11} aria-hidden="true" focusable="false" />
                    <span>Authorize</span>
                  </button>
                )
              : null}
            {options.length > 0
              ? (
                  <button
                    type="button"
                    data-req-dropdown-trigger="auth"
                    aria-haspopup="menu"
                    aria-expanded={authMenuOpen}
                    onClick={() => onAuthMenuOpenChange(!authMenuOpen)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-[6px] px-1 py-[2px] font-mono text-[12px] leading-none text-(--req-fg-secondary) transition-colors outline-none hover:text-(--req-fg) focus-visible:text-(--req-fg)"
                  >
                    {renderAuthOptionLabel(activeOption.schemeNames)}
                    <CaretDownIcon
                      width={12}
                      height={12}
                      aria-hidden="true"
                      focusable="false"
                      className="shrink-0 text-(--req-fg-muted)"
                    />
                  </button>
                )
              : null}
          </div>
        )}
      />

      {activeOption.schemes.map((scheme) => {
        if (scheme.type === 'apiKey') {
          const paramName = scheme.paramName ?? 'X-API-Key'
          const location = scheme.in ?? 'header'
          return (
            <FieldRow
              key={scheme.name}
              inputId={`req-auth-${scheme.name}`}
              name={paramName}
              prefix={location}
              value={auth.apiKeyValue}
              placeholder="Enter value"
              onChange={(value) =>
                onAuthChange({
                  ...auth,
                  apiKeyName: paramName,
                  apiKeyIn: location,
                  apiKeyValue: value
                })}
            />
          )
        }

        if (scheme.type === 'http' && scheme.scheme === 'basic') {
          return (
            <Fragment key={scheme.name}>
              <FieldRow
                inputId={`req-auth-${scheme.name}-user`}
                name="Authorization"
                prefix="Basic"
                value={auth.basicUsername}
                placeholder="Username"
                onChange={(value) =>
                  onAuthChange({ ...auth, basicUsername: value })}
              />
              <FieldRow
                inputId={`req-auth-${scheme.name}-pass`}
                name="Password"
                inputType="password"
                value={auth.basicPassword}
                placeholder="Enter value"
                onChange={(value) =>
                  onAuthChange({ ...auth, basicPassword: value })}
              />
            </Fragment>
          )
        }

        if (scheme.type === 'oauth2' || scheme.type === 'openIdConnect') {
          return (
            <FieldRow
              key={scheme.name}
              inputId={`req-auth-${scheme.name}`}
              name="Authorization"
              prefix="Bearer"
              value={auth.oauthToken}
              placeholder="Enter value"
              onChange={(value) =>
                onAuthChange({ ...auth, oauthToken: value })}
            />
          )
        }

        return (
          <FieldRow
            key={scheme.name}
            inputId={`req-auth-${scheme.name}`}
            name="Authorization"
            prefix="Bearer"
            value={auth.bearerToken}
            placeholder="Enter value"
            onChange={(value) =>
              onAuthChange({ ...auth, bearerToken: value })}
          />
        )
      })}
    </section>
  )
}
