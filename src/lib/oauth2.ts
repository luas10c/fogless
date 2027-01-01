const OAUTH_MESSAGE_TYPE = 'openapi-ui-oauth2-callback'

export interface OAuthTokenResult {
  accessToken: string
  tokenType?: string
  expiresIn?: number
  scope?: string
  raw: Record<string, unknown>
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

export function generateRandomState(length = 24): string {
  const bytes = new Uint8Array(length)
  crypto.getRandomValues(bytes)
  return base64UrlEncode(bytes)
}

export function generateCodeVerifier(length = 48): string {
  const bytes = new Uint8Array(length)
  crypto.getRandomValues(bytes)
  return base64UrlEncode(bytes)
}

export async function generateCodeChallenge(verifier: string): Promise<string> {
  const data = new TextEncoder().encode(verifier)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return base64UrlEncode(new Uint8Array(digest))
}

/**
 * Invoked on page mount: if this window is an OAuth2 popup redirected back
 * with `?code=...` or `#access_token=...`, forward params to opener and close.
 */
export function tryHandleOAuthCallback(): boolean {
  if (typeof window === 'undefined' || !window.opener) return false
  const search = new URLSearchParams(window.location.search)
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''))

  const hasOAuthParam = search.has('code')
    || search.has('error')
    || hash.has('access_token')
    || hash.has('error')

  if (!hasOAuthParam) return false

  const payload: Record<string, string> = {}
  for (const [k, v] of search.entries()) payload[k] = v
  for (const [k, v] of hash.entries()) payload[k] = v

  try {
    window.opener.postMessage(
      { type: OAUTH_MESSAGE_TYPE, payload },
      window.location.origin
    )
    window.close()
    return true
  } catch {
    return false
  }
}

async function postTokenRequest(
  tokenUrl: string,
  params: URLSearchParams,
  proxyUrl?: string
): Promise<OAuthTokenResult> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/x-www-form-urlencoded',
    'Accept': 'application/json'
  }
  const body = params.toString()

  const res = proxyUrl
    ? await fetch(proxyUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: tokenUrl,
          method: 'POST',
          headers,
          body
        })
      })
    : await fetch(tokenUrl, {
        method: 'POST',
        headers,
        body
      })

  const text = await res.text()
  let parsed: Record<string, unknown>
  try {
    parsed = JSON.parse(text) as Record<string, unknown>
  } catch {
    throw new Error(
      res.ok
        ? 'Token endpoint did not return valid JSON.'
        : `Token request failed (${res.status}): ${text.slice(0, 200)}`
    )
  }

  // Unwrap proxy response shape if present
  if (proxyUrl && typeof parsed.body === 'string' && typeof parsed.status === 'number') {
    const innerStatus = parsed.status
    let inner: Record<string, unknown>
    try {
      inner = JSON.parse(parsed.body) as Record<string, unknown>
    } catch {
      throw new Error(
        `Token request failed (${innerStatus}): ${parsed.body.slice(0, 200)}`
      )
    }
    if (innerStatus >= 400) {
      const msg = typeof inner.error_description === 'string'
        ? inner.error_description
        : typeof inner.error === 'string'
          ? inner.error
          : `HTTP ${innerStatus}`
      throw new Error(`OAuth2 token error: ${msg}`)
    }
    parsed = inner
  } else if (!res.ok) {
    const msg = typeof parsed.error_description === 'string'
      ? parsed.error_description
      : typeof parsed.error === 'string'
        ? parsed.error
        : `HTTP ${res.status}`
    throw new Error(`OAuth2 token error: ${msg}`)
  }

  const accessToken = typeof parsed.access_token === 'string' ? parsed.access_token : ''
  if (!accessToken) {
    throw new Error('OAuth2 response did not include an access_token.')
  }

  return {
    accessToken,
    tokenType: typeof parsed.token_type === 'string' ? parsed.token_type : 'Bearer',
    expiresIn: typeof parsed.expires_in === 'number' ? parsed.expires_in : undefined,
    scope: typeof parsed.scope === 'string' ? parsed.scope : undefined,
    raw: parsed
  }
}

export async function requestClientCredentialsToken(options: {
  tokenUrl: string
  clientId: string
  clientSecret?: string
  scopes?: string[]
  proxyUrl?: string
}): Promise<OAuthTokenResult> {
  const params = new URLSearchParams()
  params.set('grant_type', 'client_credentials')
  params.set('client_id', options.clientId)
  if (options.clientSecret) params.set('client_secret', options.clientSecret)
  if (options.scopes && options.scopes.length > 0) {
    params.set('scope', options.scopes.join(' '))
  }
  return postTokenRequest(options.tokenUrl, params, options.proxyUrl)
}

export async function requestPasswordToken(options: {
  tokenUrl: string
  clientId: string
  clientSecret?: string
  username: string
  password: string
  scopes?: string[]
  proxyUrl?: string
}): Promise<OAuthTokenResult> {
  const params = new URLSearchParams()
  params.set('grant_type', 'password')
  params.set('client_id', options.clientId)
  params.set('username', options.username)
  params.set('password', options.password)
  if (options.clientSecret) params.set('client_secret', options.clientSecret)
  if (options.scopes && options.scopes.length > 0) {
    params.set('scope', options.scopes.join(' '))
  }
  return postTokenRequest(options.tokenUrl, params, options.proxyUrl)
}

export interface DeviceAuthorizationResponse {
  deviceCode: string
  userCode: string
  verificationUri: string
  verificationUriComplete?: string
  expiresIn: number
  interval: number
}

export async function requestDeviceAuthorization(options: {
  deviceAuthorizationUrl: string
  clientId: string
  scopes?: string[]
  proxyUrl?: string
}): Promise<DeviceAuthorizationResponse> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/x-www-form-urlencoded',
    'Accept': 'application/json'
  }
  const params = new URLSearchParams()
  params.set('client_id', options.clientId)
  if (options.scopes && options.scopes.length > 0) {
    params.set('scope', options.scopes.join(' '))
  }
  const body = params.toString()

  const res = options.proxyUrl
    ? await fetch(options.proxyUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: options.deviceAuthorizationUrl,
          method: 'POST',
          headers,
          body
        })
      })
    : await fetch(options.deviceAuthorizationUrl, {
        method: 'POST',
        headers,
        body
      })

  const text = await res.text()
  let parsed = JSON.parse(text) as Record<string, unknown>
  if (options.proxyUrl && typeof parsed.body === 'string' && typeof parsed.status === 'number') {
    if (parsed.status >= 400) {
      throw new Error(`Device authorization failed (${parsed.status})`)
    }
    parsed = JSON.parse(parsed.body) as Record<string, unknown>
  } else if (!res.ok) {
    throw new Error(`Device authorization failed (${res.status})`)
  }

  const deviceCode = typeof parsed.device_code === 'string' ? parsed.device_code : ''
  const userCode = typeof parsed.user_code === 'string' ? parsed.user_code : ''
  const verificationUri = typeof parsed.verification_uri === 'string' ? parsed.verification_uri : ''
  if (!deviceCode || !userCode || !verificationUri) {
    throw new Error('Device authorization response missing required fields.')
  }

  return {
    deviceCode,
    userCode,
    verificationUri,
    verificationUriComplete: typeof parsed.verification_uri_complete === 'string'
      ? parsed.verification_uri_complete
      : undefined,
    expiresIn: typeof parsed.expires_in === 'number' ? parsed.expires_in : 600,
    interval: typeof parsed.interval === 'number' ? parsed.interval : 5
  }
}

export async function requestDeviceToken(options: {
  tokenUrl: string
  clientId: string
  deviceCode: string
  proxyUrl?: string
}): Promise<OAuthTokenResult> {
  const params = new URLSearchParams()
  params.set('grant_type', 'urn:ietf:params:oauth:grant-type:device_code')
  params.set('client_id', options.clientId)
  params.set('device_code', options.deviceCode)
  return postTokenRequest(options.tokenUrl, params, options.proxyUrl)
}

function openAuthPopup(url: string, state: string): Promise<Record<string, string>> {
  const width = 540
  const height = 680
  const left = window.screenX + Math.max(0, (window.outerWidth - width) / 2)
  const top = window.screenY + Math.max(0, (window.outerHeight - height) / 2)
  const popup = window.open(
    url,
    'openapi_oauth2_popup',
    `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`
  )
  if (!popup) {
    throw new Error('Popup blocked by browser. Allow popups for this site and try again.')
  }

  return new Promise((resolve, reject) => {
    let settled = false

    const cleanup = () => {
      window.removeEventListener('message', onMessage)
      window.clearInterval(closedTimer)
    }

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return
      const data = event.data as { type?: string, payload?: Record<string, string> } | null
      if (!data || data.type !== OAUTH_MESSAGE_TYPE || !data.payload) return
      settled = true
      cleanup()
      if (data.payload.error) {
        reject(new Error(data.payload.error_description || data.payload.error))
        return
      }
      if (data.payload.state && data.payload.state !== state) {
        reject(new Error('OAuth2 state mismatch (possible CSRF).'))
        return
      }
      resolve(data.payload)
    }

    const closedTimer = window.setInterval(() => {
      if (popup.closed && !settled) {
        settled = true
        cleanup()
        reject(new Error('Authorization window closed before completing flow.'))
      }
    }, 500)

    window.addEventListener('message', onMessage)
  })
}

export async function runAuthorizationCodePkceFlow(options: {
  authorizationUrl: string
  tokenUrl: string
  clientId: string
  clientSecret?: string
  redirectUri: string
  scopes?: string[]
  proxyUrl?: string
}): Promise<OAuthTokenResult> {
  const state = generateRandomState()
  const verifier = generateCodeVerifier()
  const challenge = await generateCodeChallenge(verifier)

  const authUrl = new URL(options.authorizationUrl)
  authUrl.searchParams.set('response_type', 'code')
  authUrl.searchParams.set('client_id', options.clientId)
  authUrl.searchParams.set('redirect_uri', options.redirectUri)
  authUrl.searchParams.set('state', state)
  authUrl.searchParams.set('code_challenge', challenge)
  authUrl.searchParams.set('code_challenge_method', 'S256')
  if (options.scopes && options.scopes.length > 0) {
    authUrl.searchParams.set('scope', options.scopes.join(' '))
  }

  const payload = await openAuthPopup(authUrl.toString(), state)
  const code = payload.code
  if (!code) {
    throw new Error('Authorization callback did not include a code parameter.')
  }

  const params = new URLSearchParams()
  params.set('grant_type', 'authorization_code')
  params.set('code', code)
  params.set('redirect_uri', options.redirectUri)
  params.set('client_id', options.clientId)
  params.set('code_verifier', verifier)
  if (options.clientSecret) params.set('client_secret', options.clientSecret)

  return postTokenRequest(options.tokenUrl, params, options.proxyUrl)
}

export async function runImplicitFlow(options: {
  authorizationUrl: string
  clientId: string
  redirectUri: string
  scopes?: string[]
}): Promise<OAuthTokenResult> {
  const state = generateRandomState()
  const authUrl = new URL(options.authorizationUrl)
  authUrl.searchParams.set('response_type', 'token')
  authUrl.searchParams.set('client_id', options.clientId)
  authUrl.searchParams.set('redirect_uri', options.redirectUri)
  authUrl.searchParams.set('state', state)
  if (options.scopes && options.scopes.length > 0) {
    authUrl.searchParams.set('scope', options.scopes.join(' '))
  }

  const payload = await openAuthPopup(authUrl.toString(), state)
  const accessToken = payload.access_token
  if (!accessToken) {
    throw new Error('Authorization callback did not include an access_token.')
  }

  return {
    accessToken,
    tokenType: payload.token_type ?? 'Bearer',
    expiresIn: payload.expires_in ? Number(payload.expires_in) : undefined,
    scope: payload.scope,
    raw: payload
  }
}
