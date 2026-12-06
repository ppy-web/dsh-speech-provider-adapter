import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * Dependency-free release verification: syntax-check every ESM source file,
 * parse all JSON assets, and verify DSH manifest/locale contracts. Full unit
 * tests run locally via `pnpm test` (they need the 音色工坊 peer, which CI
 * does not install for this example plugin).
 */
const root = fileURLToPath(new URL('../../', import.meta.url))
const IMPLICIT_CLIENT_PLATFORM_MODULES = new Set([
  'react',
  'react/jsx-runtime',
  'react-dom',
  'react-dom/client',
  '@deepseek-ai/cordis',
  'zod',
  '@tanstack/react-virtual',
  '@deepseek-ai/dsh-client-store',
  '@deepseek-ai/dsh-client-ui-slots',
  '@deepseek-ai/dsh-client-ui-primitives',
  '@deepseek-ai/dsh-client-ui-dockkit',
])
const jsFiles = [
  ...readdirSync(root).filter(name => name.endsWith('.mjs') || name === 'client.js'),
  ...readdirSync(join(root, 'ui')).filter(name => name.endsWith('.js')).map(name => join('ui', name)),
]
const jsonFiles = [
  'package.json',
  ...readdirSync(join(root, 'locale')).filter(name => name.endsWith('.json')).map(name => join('locale', name)),
]

function collectKeys(value, prefix = '', out = new Set()) {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    for (const [key, child] of Object.entries(value)) {
      const next = prefix ? `${prefix}.${key}` : key
      if (child && typeof child === 'object' && !Array.isArray(child)) collectKeys(child, next, out)
      else out.add(next)
    }
  }
  return out
}

let failed = false
const fail = message => { failed = true; console.error(message) }
for (const file of jsFiles) {
  const result = spawnSync(process.execPath, ['--check', join(root, file)], { stdio: 'inherit' })
  if (result.status !== 0) fail(`syntax error: ${file}`)
}
const parsed = new Map()
for (const file of jsonFiles) {
  try { parsed.set(file, JSON.parse(readFileSync(join(root, file), 'utf8'))) } catch (error) { fail(`invalid JSON: ${file}: ${error.message}`) }
}

const pkg = parsed.get('package.json')
if (pkg) {
  const dshEngine = pkg.engines?.dsh
  if (typeof dshEngine !== 'string' || !dshEngine.trim() || dshEngine.includes('workspace:')) {
    fail(`package.json: invalid engines.dsh (${JSON.stringify(dshEngine)})`)
  }
  for (const [name, range] of Object.entries(pkg.peerDependencies ?? {})) {
    if (name.startsWith('@deepseek-ai/dsh-') && range !== dshEngine) {
      fail(`package.json: peerDependency ${name} (${range}) must match engines.dsh (${dshEngine})`)
    }
  }
  for (const specifier of Array.isArray(pkg.dsh?.client?.external) ? pkg.dsh.client.external : []) {
    const bare = typeof specifier === 'string' && specifier.endsWith('/client') ? specifier.slice(0, -'/client'.length) : specifier
    if (IMPLICIT_CLIENT_PLATFORM_MODULES.has(bare)) {
      fail(`package.json: dsh.client.external must not repeat implicit platform module ${specifier}`)
    }
  }
}

const zh = parsed.get(join('locale', 'zh.json'))
const en = parsed.get(join('locale', 'en.json'))
if (zh && en) {
  const zhKeys = collectKeys(zh)
  const enKeys = collectKeys(en)
  for (const key of zhKeys) if (!enKeys.has(key)) fail(`locale/en.json: missing key "${key}" present in locale/zh.json`)
  for (const key of enKeys) if (!zhKeys.has(key)) fail(`locale/zh.json: missing key "${key}" present in locale/en.json`)
  for (const [label, data] of [['locale/zh.json', zh], ['locale/en.json', en]]) {
    const detail = data?.meta?.detail
    if (typeof detail === 'string' && detail.trim()) {
      if (!existsSync(join(root, detail))) fail(`${label}: meta.detail file missing (${detail})`)
      if (Array.isArray(pkg?.files) && !pkg.files.includes(detail)) fail(`package.json: files must include ${detail}`)
    }
  }
}

if (failed) process.exit(1)
console.log(`release check ok: ${jsFiles.length} scripts, ${jsonFiles.length} json files`)
