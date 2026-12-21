#!/usr/bin/env node
// Checks manifest.json against the rules of Meow Launcher, downloads every file to verify its
// checksum, adds the files from overrides/ and writes dist/manifest.json, the file a release
// publishes. changelog.json, when present, is checked and copied to dist/changelog.json.
//
//   node scripts/build.mjs            full check, downloads every file
//   node scripts/build.mjs --offline  rules and overrides only, no downloads

import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const OFFLINE = process.argv.includes('--offline')

// Mirrors the launcher (src/main/modpack/manifest.ts, src/main/services/CommunityService.ts).
// The launcher rejects a manifest that breaks any of these rules.
const PACK_HOSTS = [
  'github.com',
  'objects.githubusercontent.com',
  'release-assets.githubusercontent.com',
  'raw.githubusercontent.com',
  'cdn.modrinth.com'
]
const PACK_DIRS = ['mods', 'config', 'defaultconfigs', 'kubejs']
const VERSION = /^[A-Za-z0-9][A-Za-z0-9_.+-]{0,99}$/
const RELEASE = /^\d+\.\d+\.\d+$/
const OPTIONAL_ID = /^[a-z0-9][a-z0-9_-]{0,63}$/
const SHA256 = /^[a-f0-9]{64}$/i
const SHA512 = /^[a-f0-9]{128}$/i
const MAX_SIZE = 2 * 1024 ** 3
const DATE = /^\d{4}-\d{2}-\d{2}$/
const LOADERS = ['vanilla', 'fabric', 'forge', 'neoforge']

const problems = []
const problem = (message) => problems.push(message)

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value)
const isVersion = (value) =>
  typeof value === 'string' && VERSION.test(value) && !value.includes('..')
const isText = (value, min, max) =>
  typeof value === 'string' && value.length >= min && value.length <= max

function keys(object, allowed, where) {
  if (!isObject(object)) {
    problem(`${where}: oczekiwano obiektu`)
    return false
  }
  for (const key of Object.keys(object))
    if (!allowed.includes(key)) problem(`${where}: nieznane pole "${key}"`)
  return true
}

function packPath(value) {
  if (typeof value !== 'string' || value.length > 240) return false
  const parts = value.split('/')
  return (
    parts.length >= 2 &&
    PACK_DIRS.includes(parts[0]) &&
    parts.every(
      (part) =>
        /^[A-Za-z0-9_.+@() -]+$/.test(part) &&
        !/[. ]$/.test(part) &&
        !/^(con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(part)
    )
  )
}

function trustedUrl(value) {
  let url
  try {
    url = new URL(value)
  } catch {
    return false
  }
  return (
    url.protocol === 'https:' &&
    !url.username &&
    !url.password &&
    !url.port &&
    PACK_HOSTS.includes(url.hostname)
  )
}

function checkManifest(manifest) {
  if (
    !keys(
      manifest,
      ['version', 'name', 'minecraft', 'java', 'loader', 'optional', 'files'],
      'manifest'
    )
  )
    return
  if (!isVersion(manifest.version) || !RELEASE.test(manifest.version))
    problem(`version: "${manifest.version}" musi mieć postać X.Y.Z, np. 1.0.0`)
  if (manifest.name !== undefined && !isText(manifest.name, 1, 80))
    problem('name: od 1 do 80 znaków')
  if (!isVersion(manifest.minecraft)) problem('minecraft: nieprawidłowa wersja')
  if (
    manifest.java !== undefined &&
    keys(manifest.java, ['majorVersion', 'architecture'], 'java')
  ) {
    const major = manifest.java.majorVersion
    if (!Number.isInteger(major) || major < 8 || major > 99)
      problem('java.majorVersion: liczba od 8 do 99')
    if (manifest.java.architecture !== 'x64') problem('java.architecture: tylko "x64"')
  }
  const loader = manifest.loader
  if (isObject(loader) && !LOADERS.includes(loader.type))
    problem(`loader.type: jedno z ${LOADERS.join(', ')}`)
  else if (isObject(loader) && loader.type === 'vanilla') keys(loader, ['type'], 'loader')
  else if (keys(loader, ['type', 'version'], 'loader') && !isVersion(loader.version))
    problem('loader.version: nieprawidłowa wersja')

  const groups = new Set()
  if (manifest.optional !== undefined) {
    if (!Array.isArray(manifest.optional) || manifest.optional.length > 50)
      problem('optional: lista, najwyżej 50 grup')
    else
      manifest.optional.forEach((group, index) => {
        const where = `optional[${index}]`
        if (!keys(group, ['id', 'name', 'description', 'default'], where)) return
        if (typeof group.id !== 'string' || !OPTIONAL_ID.test(group.id))
          problem(`${where}.id: małe litery, cyfry, _ i -`)
        else if (groups.has(group.id)) problem(`${where}.id: powtórzony identyfikator ${group.id}`)
        groups.add(group.id)
        if (!isText(group.name, 1, 80)) problem(`${where}.name: od 1 do 80 znaków`)
        if (group.description !== undefined && !isText(group.description, 0, 300))
          problem(`${where}.description: najwyżej 300 znaków`)
        if (group.default !== undefined && typeof group.default !== 'boolean')
          problem(`${where}.default: true albo false`)
      })
  }

  if (!Array.isArray(manifest.files)) {
    problem('files: oczekiwano listy')
    return
  }
  manifest.files.forEach((file, index) => {
    const where = `files[${index}]${typeof file?.path === 'string' ? ` (${file.path})` : ''}`
    if (
      !keys(
        file,
        ['path', 'sha256', 'sha512', 'url', 'curseforge', 'size', 'optional', 'overwrite'],
        where
      )
    )
      return
    if (!packPath(file.path))
      problem(`${where}: ścieżka musi leżeć w ${PACK_DIRS.join('/, ')}/ i mieć bezpieczne znaki`)
    if (file.curseforge !== undefined)
      problem(
        `${where}: CurseForge wymaga klucza API u każdego gracza. Użyj pliku z Modrinth albo wrzuć go do overrides/mods.`
      )
    else if (typeof file.url !== 'string' || file.url.length > 2048 || !trustedUrl(file.url))
      problem(`${where}: url musi być adresem https na ${PACK_HOSTS.join(', ')}`)
    if (file.sha256 !== undefined && !(typeof file.sha256 === 'string' && SHA256.test(file.sha256)))
      problem(`${where}: nieprawidłowe sha256`)
    if (file.sha512 !== undefined && !(typeof file.sha512 === 'string' && SHA512.test(file.sha512)))
      problem(`${where}: nieprawidłowe sha512`)
    if (file.sha256 === undefined && file.sha512 === undefined)
      problem(`${where}: podaj sha256 albo sha512`)
    if (
      file.size !== undefined &&
      !(Number.isInteger(file.size) && file.size >= 0 && file.size <= MAX_SIZE)
    )
      problem(`${where}: size musi być liczbą bajtów`)
    if (file.optional !== undefined && !groups.has(file.optional))
      problem(`${where}: nieznana grupa opcjonalna ${file.optional}`)
    if (file.overwrite !== undefined && typeof file.overwrite !== 'boolean')
      problem(`${where}: overwrite to true albo false`)
  })
}

// overwrite.txt: one path or pattern per line, relative to overrides/. * matches within a folder,
// ** across folders, # starts a comment. Matching files get "overwrite": true in the manifest.
function overwritePatterns() {
  const path = join(ROOT, 'overwrite.txt')
  if (!existsSync(path)) return []
  return readFileSync(path, 'utf8')
    .split(/\r?\n/)
    .map((line) => line.replace(/#.*/, '').trim())
    .filter(Boolean)
    .map((pattern) => {
      const source = pattern
        .split('**')
        .map((part) =>
          part
            .split('*')
            .map((text) => text.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
            .join('[^/]*')
        )
        .join('.*')
      return { pattern, regex: new RegExp(`^${source}$`), used: false }
    })
}

function checkPaths(files) {
  const paths = new Set()
  for (const file of files) {
    const path = String(file.path).toLowerCase()
    if (paths.has(path)) problem(`Powtórzona ścieżka: ${file.path}`)
    paths.add(path)
  }
  for (const path of paths) {
    const parts = path.split('/')
    for (let i = 1; i < parts.length; i++)
      if (paths.has(parts.slice(0, i).join('/')))
        problem(`Plik i katalog o tej samej nazwie: ${parts.slice(0, i).join('/')}`)
  }
}

// changelog.json: what players read in the launcher about each version. Meow Launcher writes it
// when it publishes the pack. Entries the launcher would skip are left out with a warning; a file
// that is not a JSON list stops the build.
function changelog() {
  const path = join(ROOT, 'changelog.json')
  if (!existsSync(path)) return null
  let entries
  try {
    entries = JSON.parse(readFileSync(path, 'utf8'))
  } catch (error) {
    problem(`changelog.json: ${error.message}`)
    return null
  }
  if (!Array.isArray(entries)) {
    problem('changelog.json: oczekiwano listy wpisów')
    return null
  }
  return entries.flatMap((entry, index) => {
    if (
      isObject(entry) &&
      isText(entry.id, 1, 100) &&
      typeof entry.date === 'string' &&
      DATE.test(entry.date) &&
      isText(entry.title, 1, 200) &&
      isText(entry.body, 1, 10000)
    )
      return [{ id: entry.id, date: entry.date, title: entry.title, body: entry.body }]
    console.log(
      `::warning::changelog.json: wpis ${index + 1} nie ma poprawnych pól id, date (RRRR-MM-DD), title i body. Launcher go pominie.`
    )
    return []
  })
}

function commit() {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    }).trim()
  } catch {
    return 'main'
  }
}

// Every file under overrides/ ships as is, served from this repository at the exact commit.
function overrides() {
  const base = join(ROOT, 'overrides')
  if (!existsSync(base)) return []
  const repo = process.env.GITHUB_REPOSITORY || 'luki2428/meow-pack'
  const patterns = overwritePatterns()
  let sha
  const files = []
  const walk = (dir, prefix) => {
    for (const name of readdirSync(dir).sort()) {
      const full = join(dir, name)
      const path = prefix ? `${prefix}/${name}` : name
      if (statSync(full).isDirectory()) {
        if (!prefix && !PACK_DIRS.includes(name))
          problem(`overrides/${name}: dozwolone katalogi to ${PACK_DIRS.join(', ')}`)
        else walk(full, path)
        continue
      }
      if (name === '.gitkeep' || (!prefix && name === 'README.md')) continue
      if (!packPath(path)) {
        problem(`overrides/${path}: nieprawidłowa ścieżka`)
        continue
      }
      const bytes = readFileSync(full)
      sha ??= commit()
      const forced = patterns.filter((entry) => entry.regex.test(path))
      for (const entry of forced) entry.used = true
      files.push({
        path,
        sha256: createHash('sha256').update(bytes).digest('hex'),
        size: bytes.length,
        url: `https://raw.githubusercontent.com/${repo}/${sha}/overrides/${path
          .split('/')
          .map(encodeURIComponent)
          .join('/')}`,
        ...(forced.length > 0 && { overwrite: true })
      })
    }
  }
  walk(base, '')
  for (const entry of patterns)
    if (!entry.used)
      problem(`overwrite.txt: "${entry.pattern}" nie pasuje do żadnego pliku w overrides/`)
  if (files.length && !process.env.GITHUB_SHA)
    console.log(
      `Adresy plików z overrides/ wskazują commit ${sha.slice(0, 7)}. Zadziałają po wypchnięciu.`
    )
  return files
}

// Follows redirects by hand so every hop is checked against PACK_HOSTS, like the launcher does.
async function download(file) {
  let url = file.url
  for (let hop = 0; hop < 6; hop++) {
    if (!trustedUrl(url)) throw new Error(`niezaufany adres ${new URL(url).hostname}`)
    const response = await fetch(url, {
      redirect: 'manual',
      headers: { 'User-Agent': 'meow-pack-build' }
    })
    if (response.status >= 300 && response.status < 400) {
      url = new URL(response.headers.get('location') ?? '', url).href
      continue
    }
    if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`)
    const sha256 = createHash('sha256')
    const sha512 = createHash('sha512')
    let size = 0
    for await (const chunk of response.body) {
      sha256.update(chunk)
      sha512.update(chunk)
      size += chunk.length
    }
    return { sha256: sha256.digest('hex'), sha512: sha512.digest('hex'), size }
  }
  throw new Error('za dużo przekierowań')
}

async function verify(files) {
  let next = 0
  let done = 0
  const worker = async () => {
    while (next < files.length) {
      const file = files[next++]
      let result
      for (let attempt = 1; ; attempt++) {
        try {
          result = await download(file)
          break
        } catch (error) {
          if (attempt === 3) {
            problem(`${file.path}: nie udało się pobrać (${error.message})`)
            break
          }
          await new Promise((resolve) => setTimeout(resolve, 2000 * attempt))
        }
      }
      done++
      if (!result) continue
      if (file.sha256 && result.sha256 !== file.sha256.toLowerCase())
        problem(`${file.path}: sha256 nie zgadza się z pobranym plikiem`)
      if (file.sha512 && result.sha512 !== file.sha512.toLowerCase())
        problem(`${file.path}: sha512 nie zgadza się z pobranym plikiem`)
      if (file.size !== undefined && file.size !== result.size)
        problem(`${file.path}: size ${file.size}, a plik ma ${result.size} bajtów`)
      file.size ??= result.size
      if (done % 25 === 0 || done === files.length)
        console.log(`Sprawdzono ${done} z ${files.length} plików`)
    }
  }
  await Promise.all(Array.from({ length: Math.min(6, files.length) }, worker))
}

const megabytes = (bytes) => `${(bytes / 1024 ** 2).toFixed(1)} MB`

let manifest
try {
  manifest = JSON.parse(readFileSync(join(ROOT, 'manifest.json'), 'utf8'))
} catch (error) {
  console.error(`manifest.json: ${error.message}`)
  process.exit(1)
}
checkManifest(manifest)
const extra = overrides()
const files = Array.isArray(manifest.files) ? manifest.files.map((file) => ({ ...file })) : []
checkPaths([...files, ...extra])
if (files.length + extra.length > 10000) problem('Paczka może mieć najwyżej 10000 plików')
const news = changelog()

if (!problems.length && !OFFLINE && files.length) await verify(files)

if (problems.length) {
  console.error(`Paczka ma błędy (${problems.length}):`)
  for (const message of problems) console.error(`- ${message}`)
  process.exit(1)
}

const output = {
  version: manifest.version,
  ...(manifest.name !== undefined && { name: manifest.name }),
  minecraft: manifest.minecraft,
  ...(manifest.java !== undefined && { java: manifest.java }),
  loader: manifest.loader,
  ...(manifest.optional !== undefined && { optional: manifest.optional }),
  files: [...files, ...extra]
}
mkdirSync(join(ROOT, 'dist'), { recursive: true })
writeFileSync(join(ROOT, 'dist/manifest.json'), `${JSON.stringify(output, null, 2)}\n`)

const mods = output.files.filter((file) => file.path.startsWith('mods/')).length
const bytes = output.files.reduce((sum, file) => sum + (file.size ?? 0), 0)
console.log(
  `Paczka ${output.version}: ${output.files.length} plików (modów: ${mods}, z overrides/: ${extra.length}), ${megabytes(bytes)}${OFFLINE ? ', bez pobierania' : ''}`
)
console.log('Zapisano dist/manifest.json')
if (news) {
  writeFileSync(join(ROOT, 'dist/changelog.json'), `${JSON.stringify(news, null, 2)}\n`)
  console.log(`Zapisano dist/changelog.json (wpisów: ${news.length})`)
} else rmSync(join(ROOT, 'dist/changelog.json'), { force: true })
