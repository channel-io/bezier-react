/**
 * Installed package ranges this Toolkit reads correctly. They match
 * `peerDependencies` in package.json; compat.test.ts keeps the two in sync.
 * Each lower bound is the first prerelease that ships `dist/manifest.json`.
 */
export const SUPPORTED_RANGES: Record<string, string> = {
  '@channel.io/bezier-react': '^4.0.0-next.18',
  '@channel.io/bezier-icons':
    '>=0.58.0-next.0 <0.58.0 || 0.61.0 || >=0.62.0-next.0 <0.62.0',
  '@channel.io/bezier-tokens': '^1.0.0-next.6',
}

interface Version {
  core: [number, number, number]
  pre: string[]
}

function parse(value: string): Version | null {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(value.trim())
  if (!match) return null
  return {
    core: [Number(match[1]), Number(match[2]), Number(match[3])],
    pre: match[4] ? match[4].split('.') : [],
  }
}

function comparePre(a: string[], b: string[]): number {
  if (!a.length || !b.length) return b.length - a.length
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i] === undefined) return -1
    if (b[i] === undefined) return 1
    const numA = /^\d+$/.test(a[i]) ? Number(a[i]) : NaN
    const numB = /^\d+$/.test(b[i]) ? Number(b[i]) : NaN
    if (a[i] === b[i]) continue
    if (!Number.isNaN(numA) && !Number.isNaN(numB)) return numA - numB
    if (!Number.isNaN(numA)) return -1
    if (!Number.isNaN(numB)) return 1
    return a[i] < b[i] ? -1 : 1
  }
  return 0
}

function compare(a: Version, b: Version): number {
  for (let i = 0; i < 3; i++) {
    if (a.core[i] !== b.core[i]) return a.core[i] - b.core[i]
  }
  return comparePre(a.pre, b.pre)
}

function matchesComparator(
  version: Version,
  comparator: string
): boolean | null {
  const match = /^(\^|>=|<=|>|<|=)?(.+)$/.exec(comparator)
  const bound = match && parse(match[2])
  if (!match || !bound) return null
  const order = compare(version, bound)
  switch (match[1]) {
    case '^': {
      const [major, minor] = bound.core
      const upper: Version = {
        core: major > 0 ? [major + 1, 0, 0] : [0, minor + 1, 0],
        pre: ['0'],
      }
      return order >= 0 && compare(version, upper) < 0
    }
    case '>=':
      return order >= 0
    case '<=':
      return order <= 0
    case '>':
      return order > 0
    case '<':
      return order < 0
    default:
      return order === 0
  }
}

/**
 * Checks a version against the range forms used in SUPPORTED_RANGES:
 * `^x`, `>=x <y`, an exact version, and `||` alternatives. The Toolkit has no
 * runtime dependencies, so this is not a full semver range parser.
 * Prereleases are ordered normally, so `4.0.0-next.26` satisfies `^4.0.0-next.18`.
 * Returns null when the version is not plain semver or the range uses another
 * form (`~`, `x`, hyphen ranges).
 */
export function satisfies(version: string, range: string): boolean | null {
  const parsed = parse(version)
  if (!parsed) return null
  const results = range
    .split('||')
    .map((part) =>
      part
        .trim()
        .split(/\s+/)
        .map((comparator) => matchesComparator(parsed, comparator))
    )
  if (results.flat().includes(null)) return null
  return results.some((part) => part.every(Boolean))
}
