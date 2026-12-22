import { componentFile, readShipped, tableRows } from './guide.js'
import type { BezierCatalog } from './types.js'

/** The `| 검색어 | 모달, 다이얼로그, ... |` row of a shipped component guide. */
function keywords(catalog: BezierCatalog, name: string) {
  const guide = readShipped(catalog, 'components', componentFile(name)) ?? ''
  const row = tableRows(guide).find(([key]) => key === '검색어')?.[1] ?? ''
  return row
    .split(',')
    .map((word) => word.trim().toLocaleLowerCase('en-US'))
    .filter((word) => word.length >= 2 || /[가-힣]/.test(word))
}

/**
 * Components a task sentence needs, so an agent can fetch them in one call.
 * A component counts when the sentence names it, or contains one of its
 * search words (the 검색어 row of its shipped guide). A word shared by many
 * components weighs less, so 버튼 alone does not pick every button.
 */
export function plan(catalog: BezierCatalog, task: string, limit = 5) {
  const text = task.toLocaleLowerCase('en-US')
  const components = catalog.entities
    .filter(({ kind, deprecated }) => kind === 'component' && !deprecated)
    .map(({ name }) => name)
  const named = components.filter((name) =>
    new RegExp(`(^|[^A-Za-z])${name}([^A-Za-z]|$)`).test(task)
  )
  const words = new Map(
    components.map((name) => [
      name,
      keywords(catalog, name).filter((word) => text.includes(word)),
    ])
  )
  const spread = new Map<string, number>()
  for (const found of words.values()) {
    for (const word of found) spread.set(word, (spread.get(word) ?? 0) + 1)
  }
  const scored = components
    .filter((name) => !named.includes(name))
    .map((name) => ({
      name,
      score: (words.get(name) ?? []).reduce(
        (sum, word) => sum + 1 / (spread.get(word) as number),
        0
      ),
    }))
    .filter(({ score }) => score >= 0.5)
    .sort((a, b) => b.score - a.score)
    .map(({ name }) => name)
  const picked = [...named, ...scored].slice(0, Math.max(limit, named.length))
  return picked.length > 0
    ? { found: true as const, task, components: picked }
    : {
        found: false as const,
        task,
        components: picked,
        note: 'No component matched. Use search <query> or get <name>.',
      }
}
