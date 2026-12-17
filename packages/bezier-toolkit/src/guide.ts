import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

import { lookup } from './lookup.js'
import { findMigrations } from './migration.js'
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

export function getComponent(
  catalog: BezierCatalog,
  name: string,
  sections: string[] = []
) {
  const result = lookup(catalog, name)
  const entity =
    result.found && result.exact
      ? result.matches.find(({ kind }) => kind === 'component')
      : undefined
  if (!entity) {
    const candidates = catalog.entities
      .filter(({ kind }) => kind === 'component')
      .map((component) => component.name)
    const migrations = findMigrations(catalog, name)
    return migrations.length > 0
      ? { found: false as const, query: name, candidates, migrations }
      : { found: false as const, query: name, candidates }
  }

  const file = componentFile(entity.name)
  const design = readShipped(catalog, 'components', file)
  const implementation = readShipped(catalog, 'react', 'components', file)
  const wanted = sections.map((title) => title.toLocaleLowerCase('en-US'))
  const guide = design
    ? splitSections(design).filter(
        ({ title }) =>
          wanted.length === 0 ||
          wanted.some((want) => title.toLocaleLowerCase('en-US').includes(want))
      )
    : null

  return {
    found: true as const,
    name: entity.name,
    deprecated: entity.deprecated,
    replacement: entity.replacement,
    manifest: entity.data,
    guide,
    implementation: wanted.length === 0 ? implementation : null,
    guideStatus: design ? ('shipped' as const) : ('not_shipped' as const),
    migrations: findMigrations(catalog, entity.name),
  }
}
