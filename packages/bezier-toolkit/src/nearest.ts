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

const words = (name: string) =>
  name
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .toLocaleLowerCase('en-US')
    .split('-')
    .filter(Boolean)

const related = (a: string, b: string) =>
  a === b ||
  (Math.min(a.length, b.length) >= 3 && (a.startsWith(b) || b.startsWith(a)))

/** Up to 8 names that share a word (or its start: Tab, Tabs) with the query, closest spelling first. */
export function nearestNames(query: string, names: string[]): string[] {
  const wanted = words(query)
  return names
    .filter((name) =>
      words(name).some((word) => wanted.some((want) => related(word, want)))
    )
    .sort((a, b) => editDistance(query, a) - editDistance(query, b))
    .slice(0, 8)
}
