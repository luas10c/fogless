import {
  access,
  copyFile,
  mkdir,
  readdir,
  readFile,
  rm,
  writeFile
} from 'node:fs/promises'
import { dirname, relative, resolve } from 'node:path'
import { cwd } from 'node:process'

const root = cwd()
const svgDir = resolve(root, 'src/assets')
const fontsSrcDir = resolve(root, 'src/assets/fonts')
const localesSrcDir = resolve(root, 'src/locales')
const distDir = resolve(root, 'dist')
const assetsDir = resolve(root, 'dist/assets')
const localesDistDir = resolve(root, 'dist/locales')
const iconMapOld = resolve(root, 'src/components/iconMap.generated.ts')

async function pathExists(targetPath) {
  try {
    await access(targetPath)
    return true
  } catch {
    return false
  }
}

async function emitSvgModules(srcDir, outDir) {
  await mkdir(outDir, { recursive: true })
  const entries = (await readdir(srcDir, { withFileTypes: true })).sort((a, b) =>
    a.name.localeCompare(b.name))

  for (const entry of entries) {
    const srcPath = resolve(srcDir, entry.name)
    if (entry.isDirectory()) {
      await emitSvgModules(srcPath, resolve(outDir, entry.name))
      continue
    }
    if (!entry.name.endsWith('.svg')) continue
    const raw = (await readFile(srcPath, 'utf8')).trim()
    const match = raw.match(/<svg[^>]*viewBox="([^"]+)"[^>]*>([\s\S]*?)<\/svg>/)
    if (!match) {
      throw new Error(`Invalid SVG icon file: ${entry.name}`)
    }
    const viewBox = match[1]
    const body = match[2].trim()
    const code = `import { createElement } from 'react'
export function ReactComponent(props) {
  return createElement('svg', {
    xmlns: 'http://www.w3.org/2000/svg',
    viewBox: ${JSON.stringify(viewBox)},
    fill: 'currentColor',
    ...props,
    dangerouslySetInnerHTML: { __html: ${JSON.stringify(body)} }
  })
}
export default ''
`
    await writeFile(resolve(outDir, `${entry.name}.js`), code, 'utf8')
  }
}

async function generateSvgModulesForSsr() {
  if (await pathExists(iconMapOld)) {
    await rm(iconMapOld, { force: true })
  }

  await emitSvgModules(svgDir, assetsDir)
}

async function fixEsmImports(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  for (const entry of entries) {
    const full = resolve(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name !== 'assets') await fixEsmImports(full)
      continue
    }
    if (!entry.name.endsWith('.js')) continue
    const source = await readFile(full, 'utf8')
    let updated = source.replace(
      /(from\s+['"])([^'"]+?)(['"])/g,
      (match, prefix, spec, suffix) => {
        if (spec.startsWith('#/')) {
          const targetRel = spec.slice(2)
          const targetAbs = resolve(
            distDir,
            targetRel.endsWith('.svg') ? `${targetRel}.js` : targetRel
          )
          let rel = relative(dirname(full), targetAbs).replace(/\\/g, '/')
          if (!rel.startsWith('.')) rel = `./${rel}`
          if (!rel.endsWith('.js') && !rel.endsWith('.json') && !rel.endsWith('.mjs')) {
            rel = `${rel}.js`
          }
          return `${prefix}${rel}${suffix}`
        }
        if (spec.startsWith('.') && !spec.endsWith('.js') && !spec.endsWith('.json') && !spec.endsWith('.mjs')) {
          return `${prefix}${spec}.js${suffix}`
        }
        return match
      }
    )
    // Add JSON import attributes for native Node ESM support
    updated = updated.replace(
      /(import\s+[^'"]+\s+from\s+['"][^'"]+\.json['"])(?!\s+with\s*\{)/g,
      '$1 with { type: \'json\' }'
    )
    if (updated !== source) {
      await writeFile(full, updated, 'utf8')
    }
  }
}

async function writeNormalizedManifest() {
  const viteManifestPath = resolve(assetsDir, '.vite/manifest.json')
  if (!(await pathExists(viteManifestPath))) {
    throw new Error('Vite manifest not found at dist/assets/.vite/manifest.json')
  }

  const viteManifest = JSON.parse(await readFile(viteManifestPath, 'utf8'))
  const entry = viteManifest['src/main.tsx']
  if (!entry) {
    throw new Error('Missing src/main.tsx entry in Vite manifest')
  }

  const assetFiles = Object.values(viteManifest)
    .map((item) => item.file)
    .filter(Boolean)

  const sans = assetFiles.find((file) => /Geist-Variable.*\.woff2$/.test(file))
    ?? 'Geist-Variable.woff2'
  const mono = assetFiles.find((file) => /JetBrainsMono-Variable.*\.woff2$/.test(file))
    ?? 'JetBrainsMono-Variable.woff2'

  const manifest = {
    css: entry.css?.[0] ?? '',
    js: entry.file,
    fonts: { sans, mono }
  }

  await writeFile(
    resolve(assetsDir, 'manifest.json'),
    JSON.stringify(manifest, null, 2),
    'utf8'
  )

  if (manifest.css) {
    const builtCssPath = resolve(assetsDir, manifest.css)
    if (await pathExists(builtCssPath)) {
      await copyFile(builtCssPath, resolve(distDir, 'styles.css'))
    }
  }

  const tokensSrc = await pathExists(resolve(root, 'src/tokens.css'))
    ? resolve(root, 'src/tokens.css')
    : resolve(root, 'src/assets/styles/tokens.css')
  if (await pathExists(tokensSrc)) {
    await copyFile(tokensSrc, resolve(distDir, 'tokens.css'))
  }

  const fontEntries = await readdir(fontsSrcDir)
  for (const file of fontEntries) {
    if (file.startsWith('LICENSE')) {
      await copyFile(resolve(fontsSrcDir, file), resolve(assetsDir, file))
    }
  }
}

async function copyLocales() {
  if (!(await pathExists(localesSrcDir))) return
  await mkdir(localesDistDir, { recursive: true })
  const entries = await readdir(localesSrcDir)
  for (const file of entries) {
    if (file.endsWith('.json')) {
      await copyFile(resolve(localesSrcDir, file), resolve(localesDistDir, file))
    }
  }
}

async function main() {
  await generateSvgModulesForSsr()
  await copyLocales()
  await fixEsmImports(distDir)
  await writeNormalizedManifest()
}

await main()
