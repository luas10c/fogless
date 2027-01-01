import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { App, createAppRouter } from '../App'
import type { SerializedAppConfig } from '../types'
import { getAssetManifest } from './assets'
import { escapeHtml, serializeJsonForScript } from './serialize'

export interface RenderOptions {
  config: SerializedAppConfig
  pageTitle: string
  description: string
  cspNonce?: string
  stylesheets?: string[]
}

export async function render({
  config,
  pageTitle,
  description,
  cspNonce,
  stylesheets = []
}: RenderOptions): Promise<string> {
  const manifest = getAssetManifest()
  const cleanBase = config.basePath.replace(/\/+$/, '')
  const assetsPrefix = `${cleanBase}/__assets`
  const nonceAttr = cspNonce ? ` nonce="${escapeHtml(cspNonce)}"` : ''

  const router = createAppRouter(config)
  await router.load()
  const bodyHtml = renderToString(createElement(App, { config, router }))
  const stateJson = serializeJsonForScript(config)

  const allowedThemes = new Set(['system', 'light', 'dark'])
  const safeInitialTheme = allowedThemes.has(config.initialTheme) ? config.initialTheme : 'system'
  const bootScript = `(function(){try{var r=document.documentElement;var s=localStorage.getItem('theme');var p=s||'${safeInitialTheme}';var d=p==='dark'||(p==='system'&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);r.classList.toggle('dark',Boolean(d));var raw=localStorage.getItem('openapi-settings');var cfg=raw?JSON.parse(raw):null;r.dataset.density=cfg&&cfg.density==='compact'?'compact':'comfortable';r.dataset.codeWrap=cfg&&cfg.codeWrap?'true':'false'}catch(e){}})()`

  const extraStyles = stylesheets
    .filter((href) => typeof href === 'string' && href.trim().length > 0)
    .map((href) => `\n    <link rel="stylesheet" href="${escapeHtml(href.trim())}" />`)
    .join('')

  return `<!DOCTYPE html>
<html lang="${escapeHtml(config.initialLocale)}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light dark" />
    <meta name="description" content="${escapeHtml(description)}" />
    <title>${escapeHtml(pageTitle)}</title>
    <script${nonceAttr}>${bootScript}</script>
    <link rel="stylesheet" href="${escapeHtml(`${assetsPrefix}/${manifest.css}`)}" />${extraStyles}
  </head>
  <body>
    <div id="openapi-root">${bodyHtml}</div>
    <script id="__OPENAPI_STATE__" type="application/json"${nonceAttr}>${stateJson}</script>
    <script type="module" src="${escapeHtml(`${assetsPrefix}/${manifest.js}`)}"${nonceAttr}></script>
  </body>
</html>
`
}
