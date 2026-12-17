import type { Command } from './commands.js'
import { splitSections } from './guide.js'

/**
 * Short CLI output. Agents read every byte of a command's output on every
 * later turn, so the default drops what they do not use: empty and default
 * fields, catalog provenance, prop descriptions, and the react guide's
 * interface table that repeats the manifest props. `--verbose` keeps the
 * full objects.
 */

export type OutputFormat = 'json' | 'text'

type Json = Record<string, unknown>

function prune(value: unknown): unknown {
  if (Array.isArray(value)) {
    const items = value.map(prune).filter((item) => item !== undefined)
    return items.length > 0 ? items : undefined
  }
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Json)
      .map(([key, item]) => [key, key === 'found' ? item : prune(item)])
      .filter(([, item]) => item !== undefined)
    return entries.length > 0 ? Object.fromEntries(entries) : undefined
  }
  return value === null || value === false || value === '' ? undefined : value
}

function shortProp(prop: Json) {
  const values = Array.isArray(prop.literalValues)
    ? (prop.literalValues as unknown[]).filter(
        (value) => typeof value !== 'boolean'
      )
    : []
  return {
    name: prop.name,
    required: prop.required,
    ...(values.length > 0
      ? { values }
      : { type: String(prop.type ?? '').replace(/ \| undefined$/, '') }),
    default: prop.default,
  }
}

/** The react guide's interface section repeats the manifest props. */
function withoutInterface(implementation: unknown) {
  if (typeof implementation !== 'string') return implementation
  const firstSection = implementation.search(/^## /m)
  const head =
    firstSection === -1
      ? implementation
      : implementation.slice(0, firstSection)
  return [
    head.trimEnd(),
    ...splitSections(implementation)
      .filter(({ title }) => !title.startsWith('인터페이스'))
      .map(({ title, body }) => `## ${title}\n${body}`),
  ].join('\n\n')
}

function shapeOne(tool: Command['tool'], result: unknown): unknown {
  const value = result as Json
  if (!value || typeof value !== 'object') return result
  if (tool === 'search') {
    const { packageTuple, cacheKey, matches, ...rest } = value
    return prune({
      ...rest,
      matches: ((matches as Json[] | undefined) ?? []).map((match) => {
        const data = (match.data ?? {}) as Json
        return {
          kind: match.kind,
          name: match.name,
          aliases: match.aliases,
          deprecated: match.deprecated,
          replacement: match.replacement,
          exportPath: data.exportPath,
          componentName: data.componentName,
        }
      }),
    })
  }
  if (tool === 'get' && value.found) {
    const manifest = (value.manifest ?? {}) as Json
    return prune({
      ...value,
      guideStatus: undefined,
      manifest: {
        exportPath: manifest.exportPath,
        props: ((manifest.props as Json[] | undefined) ?? [])
          .filter((prop) => !['className', 'style', 'as'].includes(String(prop.name)))
          .map(shortProp),
        semantics: manifest.semantics,
      },
      implementation: withoutInterface(value.implementation),
    })
  }
  return prune(value)
}

function pickFields(value: unknown, fields: string[]) {
  if (fields.length === 0 || !value || typeof value !== 'object') return value
  const keep = new Set(['found', 'name', 'query', ...fields])
  return Object.fromEntries(
    Object.entries(value as Json).filter(([key]) => keep.has(key))
  )
}

function text(tool: Command['tool'], value: unknown): string {
  const item = value as Json
  if (tool === 'get' && item?.found) {
    const manifest = (item.manifest ?? {}) as Json
    const props = ((manifest.props as Json[] | undefined) ?? []).map(
      (prop) =>
        `- ${prop.name}${prop.required ? ' (required)' : ''}: ${
          Array.isArray(prop.values) ? (prop.values as unknown[]).join(' | ') : prop.type
        }${prop.default !== undefined ? ` = ${prop.default}` : ''}`
    )
    const guide = ((item.guide as Json[] | undefined) ?? []).map(
      (section) => `## ${section.title}\n${section.body}`
    )
    const migrations = ((item.migrations as Json[] | undefined) ?? []).map(
      (row) => `- ${row.from} → ${(row.to as string[] | undefined)?.join(', ') || '없음'} (${row.kind})`
    )
    return [
      `# ${item.name}${manifest.exportPath ? ` (${manifest.exportPath})` : ''}`,
      ...(props.length > 0 ? ['## props', ...props] : []),
      ...guide,
      ...(item.implementation ? [String(item.implementation).trim()] : []),
      ...(migrations.length > 0 ? ['## migrations', ...migrations] : []),
    ].join('\n')
  }
  return JSON.stringify(item)
}

export interface ShapeOptions {
  format: OutputFormat
  fields: string[]
  verbose: boolean
}

export function render(
  commands: Command[],
  results: unknown[],
  batch: boolean,
  options: ShapeOptions
): string {
  if (options.verbose) {
    return `${JSON.stringify(batch ? results : results[0], null, 2)}\n`
  }
  const shaped = results.map((result, index) =>
    pickFields(shapeOne(commands[index].tool, result), options.fields)
  )
  if (options.format === 'text') {
    return `${shaped.map((value, index) => text(commands[index].tool, value)).join('\n\n---\n\n')}\n`
  }
  return `${JSON.stringify(batch ? shaped : shaped[0])}\n`
}
