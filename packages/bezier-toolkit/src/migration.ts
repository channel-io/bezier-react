import { readShipped } from './guide.js'
import type { BezierCatalog } from './types.js'

export interface Migration {
  from: string
  to: string[]
  kind: string
  note: string | null
  /** Each target, and whether the installed packages export it. */
  installed: Record<string, boolean>
  source: 'llms/migrations.txt' | 'manifest'
}

const normalized = (value: string) =>
  value.trim().toLocaleLowerCase('en-US').replace(/\s+/g, '')

/**
 * Rows of every `| old | new | kind | note |` table in the shipped
 * `llms/migrations.txt`. Header and divider rows are skipped.
 */
function shippedRows(catalog: BezierCatalog) {
  const text = readShipped(catalog, 'migrations.txt') ?? ''
  return text.split('\n').flatMap((line) => {
    if (!line.startsWith('|')) return []
    const cells = line
      .split('|')
      .slice(1, -1)
      .map((cell) => cell.trim())
    if (cells.length < 3 || /^-+$/.test(cells[0]) || cells[0] === '옛 이름')
      return []
    const [from, to, kind, note] = cells
    return [{ from, to, kind, note: note && note !== '없음' ? note : null }]
  })
}

/**
 * Old Bezier names (components, and tokens or props once the table lists
 * them) and what replaces them. `Banner` also returns `Banner(alt)`, so an
 * agent sees usage-specific splits. `installed: false` means the target is
 * not exported by the installed packages yet.
 */
export function findMigrations(
  catalog: BezierCatalog,
  rawName: string
): Migration[] {
  const query = normalized(
    rawName
      .trim()
      .replace(/^var\((.*)\)$/, '$1')
      .replace(/^-+/, '')
  )
  if (!query) return []
  const exported = new Set(
    catalog.entities.map((entity) => normalized(entity.name))
  )
  const installed = (targets: string[]) =>
    Object.fromEntries(
      targets.map((target) => [target, exported.has(normalized(target))])
    )

  const fromTable = shippedRows(catalog)
    .filter(({ from }) => {
      const old = normalized(from)
      return old === query || old.startsWith(`${query}(`)
    })
    .map(({ from, to, kind, note }): Migration => {
      const targets =
        to === '없음' ? [] : to.split(',').map((target) => target.trim())
      return {
        from,
        to: targets,
        kind,
        note,
        installed: installed(targets),
        source: 'llms/migrations.txt',
      }
    })

  const fromManifest = catalog.entities
    .filter(
      (entity) =>
        entity.deprecated &&
        entity.replacement &&
        [entity.name, entity.canonicalName].some(
          (name) => normalized(name) === query
        )
    )
    .map(
      (entity): Migration => ({
        from: entity.name,
        to: [entity.replacement as string],
        kind: 'deprecated',
        note: null,
        installed: installed([entity.replacement as string]),
        source: 'manifest',
      })
    )

  return [...fromTable, ...fromManifest]
}

export function migrate(catalog: BezierCatalog, name: string) {
  const migrations = findMigrations(catalog, name)
  return migrations.length > 0
    ? { found: true as const, query: name, migrations }
    : {
        found: false as const,
        query: name,
        migrations,
        note:
          readShipped(catalog, 'migrations.txt') === null
            ? 'This bezier-react does not ship llms/migrations.txt.'
            : 'No migration lists this name.',
      }
}
