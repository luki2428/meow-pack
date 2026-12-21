#!/usr/bin/env node
// Release notes: the version's changelog entry, if any, then what changed in the pack files
// since the previous release.
//
//   node scripts/notes.mjs dist/manifest.json [dist/previous.json] [dist/changelog.json]

import { existsSync, readFileSync } from 'node:fs'

const [nextPath, previousPath, changelogPath] = process.argv.slice(2)
const next = JSON.parse(readFileSync(nextPath, 'utf8'))
const previous =
  previousPath && existsSync(previousPath) ? JSON.parse(readFileSync(previousPath, 'utf8')) : null
const changelog =
  changelogPath && existsSync(changelogPath) ? JSON.parse(readFileSync(changelogPath, 'utf8')) : []
const entry = changelog.find((item) => item.id === next.version)

const loader =
  next.loader.type === 'vanilla'
    ? 'Vanilla'
    : `${{ neoforge: 'NeoForge', forge: 'Forge', fabric: 'Fabric' }[next.loader.type]} ${next.loader.version}`
const mods = next.files.filter((file) => file.path.startsWith('mods/')).length
const lines = [
  ...(entry ? [`**${entry.title}**`, '', entry.body, ''] : []),
  `Minecraft ${next.minecraft} · ${loader} · modów: ${mods}, plików: ${next.files.length}`
]

const digest = (file) => file.sha512 ?? file.sha256
const byPath = (manifest) => new Map(manifest.files.map((file) => [file.path, file]))

if (!previous) {
  lines.push('', 'Pierwsze wydanie paczki.')
} else {
  const before = byPath(previous)
  const after = byPath(next)
  const added = [...after.keys()].filter((path) => !before.has(path))
  const removed = [...before.keys()].filter((path) => !after.has(path))
  const changed = [...after.keys()].filter(
    (path) => before.has(path) && digest(before.get(path)) !== digest(after.get(path))
  )
  const section = (title, paths) => {
    if (!paths.length) return
    lines.push('', `**${title}**`, ...paths.sort().map((path) => `- ${path}`))
  }
  if (previous.minecraft !== next.minecraft)
    lines.push('', `Minecraft: ${previous.minecraft} → ${next.minecraft}`)
  if (JSON.stringify(previous.loader) !== JSON.stringify(next.loader))
    lines.push('', `Loader zmieniony na ${loader}`)
  section('Dodane', added)
  section('Usunięte', removed)
  section('Zmienione', changed)
  if (!added.length && !removed.length && !changed.length) lines.push('', 'Bez zmian w plikach.')
}

console.log(lines.join('\n'))
