import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

import { lookup } from './lookup.js'
import { type Migration, findMigrations } from './migration.js'
import { nearestNames } from './nearest.js'
import type { BezierCatalog } from './types.js'

const REACT_PACKAGE = '@channel.io/bezier-react'

export interface GuideSection {
  title: string
  body: string
}

/**
 * The llms bundle built by core-bezier-system ships at the bezier-react package
 * root (`llms/`). Its `exports` only expose `llms.txt` and `llms-full.txt`, so
 * the root is found by walking up from the resolved manifest instead of
 * `require.resolve`.
 */
function reactPackageRoot(catalog: BezierCatalog): string | null {
  const react = catalog.packages.find(({ name }) => name === REACT_PACKAGE)
  if (!react) return null
  for (let dir = dirname(react.manifestPath); dir !== dirname(dir); ) {
    const packageJson = join(dir, 'package.json')
    if (
      existsSync(packageJson) &&
      JSON.parse(readFileSync(packageJson, 'utf8')).name === REACT_PACKAGE
    ) {
      return dir
    }
    dir = dirname(dir)
  }
  return null
}

/** A file from the llms bundle in the installed bezier-react, or null when it is not shipped. */
export function readShipped(
  catalog: BezierCatalog,
  ...parts: string[]
): string | null {
  const root = reactPackageRoot(catalog)
  const path = root && join(root, 'llms', ...parts)
  return path && existsSync(path) ? readFileSync(path, 'utf8') : null
}

/** `NavigationList` → `navigation-list.txt`, the file name in the llms bundle. */
export const componentFile = (name: string) =>
  `${name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()}.txt`

export function splitSections(text: string): GuideSection[] {
  return text
    .split(/^## /m)
    .slice(1)
    .map((chunk) => {
      const newline = chunk.indexOf('\n')
      return {
        title: chunk.slice(0, newline === -1 ? undefined : newline).trim(),
        body: newline === -1 ? '' : chunk.slice(newline + 1).trim(),
      }
    })
}

/** Cells of every row in the markdown tables of `text`, without divider rows. */
export function tableRows(text: string): string[][] {
  return text
    .split('\n')
    .filter((line) => line.startsWith('|') && !/^\|[\s|:-]+$/.test(line))
    .map((line) =>
      line
        .split('|')
        .slice(1, -1)
        .map((cell) => cell.trim())
    )
}

/** `Content Guidelines` → `content-guidelines`, how a command names a section. */
const sectionSlug = (title: string) =>
  title.trim().toLocaleLowerCase('en-US').replace(/\s+/g, '-')

/** The section names a word selects: an exact name, else names with a word that starts with it. */
export function matchSections(names: string[], word: string): string[] {
  const slug = sectionSlug(word)
  return names.includes(slug)
    ? [slug]
    : names.filter((name) => `-${name}`.includes(`-${slug}`))
}

function componentDocs(catalog: BezierCatalog, name: string) {
  const file = componentFile(name)
  const design = readShipped(catalog, 'components', file)
  const guide = design === null ? null : splitSections(design)
  const implementation = readShipped(catalog, 'react', 'components', file)
  return {
    guide,
    implementation,
    /** Every section `get` can return for this component, in output order. */
    sections: [
      'manifest',
      ...(guide ?? []).map(({ title }) => sectionSlug(title)),
      ...(implementation === null ? [] : ['implementation']),
    ],
  }
}

export const sectionNames = (catalog: BezierCatalog, name: string) =>
  componentDocs(catalog, name).sections

export interface FoundComponent {
  found: true
  name: string
  deprecated: boolean
  replacement: string | null
  manifest: Record<string, unknown> | null
  guide: GuideSection[] | null
  implementation: string | null
  guideStatus: 'shipped' | 'not_shipped'
  migrations: Migration[]
  omitted: string[]
}

export interface MissingComponent {
  found: false
  query: string
  candidates: string[]
  migrations?: Migration[]
  note: string
}

/**
 * One component. `sections` narrows the result to those sections, and
 * `omitted` names the ones left out, so a caller always sees what is missing.
 */
export function getComponent(
  catalog: BezierCatalog,
  name: string,
  sections: string[] = []
): FoundComponent | MissingComponent {
  const result = lookup(catalog, name)
  const entity =
    result.found && result.exact
      ? result.matches.find(({ kind }) => kind === 'component')
      : undefined
  if (!entity) {
    const migrations = findMigrations(catalog, name)
    return {
      found: false,
      query: name,
      candidates: nearestNames(
        name,
        catalog.entities
          .filter(({ kind }) => kind === 'component')
          .map((component) => component.name)
      ),
      ...(migrations.length > 0 ? { migrations } : {}),
      note: 'No installed component has this name.',
    }
  }

  const docs = componentDocs(catalog, entity.name)
  const shown = new Set(
    sections.length === 0
      ? docs.sections
      : sections.flatMap((word) => matchSections(docs.sections, word))
  )

  return {
    found: true,
    name: entity.name,
    deprecated: entity.deprecated,
    replacement: entity.replacement,
    manifest: shown.has('manifest') ? entity.data : null,
    guide:
      docs.guide?.filter(({ title }) => shown.has(sectionSlug(title))) ?? null,
    implementation: shown.has('implementation') ? docs.implementation : null,
    guideStatus: docs.guide ? 'shipped' : 'not_shipped',
    migrations: findMigrations(catalog, entity.name),
    omitted: docs.sections.filter((section) => !shown.has(section)),
  }
}
