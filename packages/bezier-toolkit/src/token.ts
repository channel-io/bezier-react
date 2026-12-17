import { readShipped } from './guide.js'
import type { BezierCatalog, CatalogEntity } from './types.js'

const cssVar = (name: string) => `--${name.replace(/\./g, '-')}`

function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i]
    for (let j = 1; j <= b.length; j += 1) {
      current[j] = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      )
    }
    previous = current
  }
  return previous[b.length]
}

/**
 * Accepts the CSS variable (`--color-surface`), the manifest name
 * (`color.surface`), or a color name without the family prefix (`surface`).
 * A miss returns nearby real tokens so an agent picks one instead of
 * inventing a name.
 *
 * The token manifest and the CSS variables bezier-react emits differ (state
 * variants such as `-hovered`, group roots such as `--color-fill-neutral`,
 * and manifest names such as `color.surface.normal` with no CSS variable).
 * When the installed bezier-react ships `llms/react/tokens.txt`, that list
 * decides what exists; a manifest-only name is a miss.
 */
export function getToken(catalog: BezierCatalog, rawName: string) {
  const shipped = readShipped(catalog, 'react', 'tokens.txt')
  const cssVars = new Set(
    (shipped ?? '')
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.startsWith('--'))
  )
  const manifest = new Map<string, CatalogEntity>()
  for (const entity of catalog.entities) {
    if (entity.kind === 'token') manifest.set(cssVar(entity.name), entity)
  }
  const exists = (name: string) =>
    shipped === null ? manifest.has(name) : cssVars.has(name)

  const stem = rawName
    .trim()
    .replace(/^var\((.*)\)$/, '$1')
    .replace(/^-+/, '')
    .replace(/\./g, '-')
  const names = [`--${stem}`, `--color-${stem}`]
  const hit = names.find(exists)
  if (hit) {
    const token = manifest.get(hit)
    return {
      found: true as const,
      cssVar: hit,
      name: token?.name ?? null,
      category: token?.data.category ?? null,
      deprecated: token?.deprecated ?? false,
      replacement: token?.replacement ? cssVar(token.replacement) : null,
    }
  }

  const words = new Set(stem.split('-').filter(Boolean))
  const query = `--${stem}`
  const pool = shipped === null ? [...manifest.keys()] : [...cssVars]
  const candidates = pool
    .filter((name) => name.split('-').some((word) => words.has(word)))
    .sort((a, b) => editDistance(query, a) - editDistance(query, b))
    .slice(0, 8)
  const manifestOnly = names
    .map((name) => manifest.get(name))
    .find((token) => token !== undefined)
  return {
    found: false as const,
    query: rawName,
    candidates,
    ...(manifestOnly
      ? {
          manifestName: manifestOnly.name,
          replacement: manifestOnly.replacement
            ? cssVar(manifestOnly.replacement)
            : null,
          note: `The token manifest lists ${manifestOnly.name}, but the installed bezier-react CSS has no ${cssVar(manifestOnly.name)}. Use a candidate; do not invent token names.`,
        }
      : {
          note: 'No token has this name. Use a candidate or search; do not invent token names.',
        }),
  }
}
