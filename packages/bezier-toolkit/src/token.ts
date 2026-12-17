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
 * variants such as `-hovered`, group roots such as `--color-fill-neutral`), so
 * the shipped `llms/react/tokens.txt` list counts as well when present.
 */
export function getToken(catalog: BezierCatalog, rawName: string) {
  const tokens = new Map<string, CatalogEntity | null>()
  for (const line of readShipped(catalog, 'react', 'tokens.txt')?.split('\n') ??
    []) {
    if (line.startsWith('--')) tokens.set(line.trim(), null)
  }
  for (const entity of catalog.entities) {
    if (entity.kind === 'token') tokens.set(cssVar(entity.name), entity)
  }
  const stem = rawName
    .trim()
    .replace(/^var\((.*)\)$/, '$1')
    .replace(/^-+/, '')
    .replace(/\./g, '-')
  const hit = [`--${stem}`, `--color-${stem}`].find((name) => tokens.has(name))
  if (hit) {
    const token = tokens.get(hit)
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
  const candidates = [...tokens.keys()]
    .filter((name) => name.split('-').some((word) => words.has(word)))
    .sort((a, b) => editDistance(query, a) - editDistance(query, b))
    .slice(0, 8)
  return {
    found: false as const,
    query: rawName,
    candidates,
    note: 'No token has this name. Use a candidate or search; do not invent token names.',
  }
}
