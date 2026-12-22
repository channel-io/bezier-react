import { componentFile, readShipped, tableRows } from './guide.js'
import type { BezierCatalog } from './types.js'

export interface Migration {
  from: string
  to: string[]
  kind: string
  note: string | null
  /** Each target, and whether the installed packages export it. */
  installed: Record<string, boolean>
  /** The platforms the shipped guide of each target lists. Table rows only. */
  platforms?: Record<string, string>
  /** Targets whose guide does not list web, with what that guide says to use instead. */
  notOnWeb?: NotOnWeb[]
  source: 'llms/migrations.txt' | 'manifest'
}

export interface NotOnWeb {
  name: string
  message: string
  webAlternatives: { when: string; use: string }[]
}

const normalized = (value: string) =>
  value.trim().toLocaleLowerCase('en-US').replace(/\s+/g, '')

/**
 * Rows of every `| old | new | kind | note |` table in the shipped
 * `llms/migrations.txt`. Header and divider rows are skipped.
 */
function shippedRows(catalog: BezierCatalog) {
  return tableRows(readShipped(catalog, 'migrations.txt') ?? '')
    .filter((cells) => cells.length >= 3 && cells[0] !== '옛 이름')
    .map(([from, to, kind, note]) => ({
      from,
      to,
      kind,
      note: note && note !== '없음' ? note : null,
    }))
}

/**
 * Platform facts from the shipped guide of each target. bezier-react is the
 * web package, so a target whose guide lists only mobile will not come to it.
 * Alternatives are the guide's own 「쓰지 않을 때」 rows, never inferred.
 */
function targetPlatforms(catalog: BezierCatalog, targets: string[]) {
  const platforms: Record<string, string> = {}
  const notOnWeb: NotOnWeb[] = []
  for (const name of targets) {
    const guide = readShipped(catalog, 'components', componentFile(name)) ?? ''
    const listed = tableRows(guide).find(([key]) => key === '플랫폼')?.[1]
    platforms[name] = listed ?? 'not documented'
    if (!listed || listed.includes('web')) continue
    const avoid = guide.split(/^### 쓰지 않을 때$/m)[1]?.split(/^#/m)[0] ?? ''
    const webAlternatives = tableRows(avoid)
      .filter(([, , , platform]) => /전체|web/.test(platform))
      .map(([when, use]) => ({ when, use }))
    notOnWeb.push({
      name,
      message: `${name} is ${listed} only and cannot be used on web. ${
        webAlternatives.length > 0
          ? 'Its guide says what to use instead, by situation.'
          : 'Its guide lists no web alternative.'
      }`,
      webAlternatives,
    })
  }
  return { platforms, ...(notOnWeb.length > 0 ? { notOnWeb } : {}) }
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
    rawName.replace(/^\s*var\((.*)\)\s*$/, '$1').replace(/^-+/, '')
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
        ...targetPlatforms(catalog, targets),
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
