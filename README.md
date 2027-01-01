# openapi-ui

React 19 SSR OpenAPI 3.0 / 3.1 UI with interactive Playground, Environments, Request Chaining, OAuth2 (PKCE / Client Credentials / Implicit), live Theme Builder, i18n, and adapters for Express and Hyperin.

## Installation

```bash
npm install openapi-ui
```

## Quick Start (Express)

```ts
import express from 'express'
import { createOpenAPIMiddleware } from 'openapi-ui'
import { expressAdapter } from 'openapi-ui/adapters/express'

const app = express()

app.use(
  '/docs',
  createOpenAPIMiddleware({
    adapter: expressAdapter,
    sources: [{ title: 'My API', url: 'https://api.example.com/openapi.json' }],
    basePath: '/docs',
    showModels: true,
    showDownloadButton: true,
    themeBuilder: false,
    feedback({ body }) {
      console.log(body.hint, body.content)
      return { githubUrl: 'https://github.com/org/repo/issues' }
    }
  })
)
```

## Exports

- `openapi-ui` — middleware, proxy, SSR renderer, normalizer, and types
- `openapi-ui/adapters` — adapter index
- `openapi-ui/adapters/express` — Express adapter
- `openapi-ui/adapters/hyperin` — Hyperin adapter
- `openapi-ui/styles.css` — compiled stylesheet
- `openapi-ui/tokens.css` — design tokens

## Key Options

| Option | Default | Description |
| --- | --- | --- |
| `basePath` | `'/'` | Mount path for docs UI |
| `theme` | `'system'` | Initial theme (`'system' \| 'light' \| 'dark'`) |
| `locale` | Auto (`Accept-Language`) | Override default locale (`en`, `pt`, `es`, `fr`, `ru`, `zh`, `ja`, `ko`) |
| `showModels` | `true` | Show global **Models** section in sidebar |
| `showDownloadButton` | `true` | Show OpenAPI JSON/YAML download button |
| `collapsibleGroups` | `true` | Allow collapsing tag/webhook/model groups |
| `themeBuilder` | `false` | Enable live Theme Builder panel |
| `playground` | `true` | Enable interactive Playground modal |
| `proxy` | `{ enabled: true }` | Server-side SSRF-safe proxy (`allowPrivateNetworks`, `allowedOrigins`, `allowedHosts`, `maxResponseBytes`) |
| `feedback` | — | Backend handler mounted at `POST <basePath>/__feedback` receiving `{ body: { hint, content } }` |

## License

[MIT](./LICENSE)
