import type { Command } from './commands.js'
import { splitSections } from './guide.js'
import type { NotOnWeb } from './migration.js'

/**
 * Short CLI output. Agents read every byte of a command's output on every
 * later turn, so the default drops what they do not use: empty and default
 * fields, catalog provenance, prop descriptions, and the react guide's
 * interface table that repeats the manifest props. `--verbose` keeps the
 * full objects.
 */

export type OutputFormat = 'json' | 'text'

type Json = Record<string, unknown>

/** Fields where `false` is the answer, not an empty default. */
const KEEP_FALSE = new Set(['found', 'installed'])

function prune(value: unknown): unknown {
  if (Array.isArray(value)) {
    const items = value.map(prune).filter((item) => item !== undefined)
    return items.length > 0 ? items : undefined
  }
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Json)
      .map(([key, item]) => [key, KEEP_FALSE.has(key) ? item : prune(item)])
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

/**
 * The react guide's interface section has one table per part. The root
 * component's table repeats the manifest props, so it is dropped. The tables
 * of the other parts (ModalFooter in the Modal guide) stay: the manifest
 * props of `get Modal` do not include them.
 */
function withoutRootInterface(implementation: unknown, name: unknown) {
  if (typeof implementation !== 'string') return implementation
  const firstSection = implementation.search(/^## /m)
  const head =
    firstSection === -1 ? implementation : implementation.slice(0, firstSection)
  const sections = splitSections(implementation).flatMap(({ title, body }) => {
    if (!title.startsWith('인터페이스')) return [`## ${title}\n${body}`]
    const parts = body
      .split(/^### /m)
      .slice(1)
      .filter((part) => part.split('\n', 1)[0].trim() !== name)
    return parts.length > 0
      ? [
          `## ${title}\n${parts.map((part) => `### ${part.trimEnd()}`).join('\n\n')}`,
        ]
      : []
  })
  return [head.trimEnd(), ...sections].join('\n\n')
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
      guideStatus:
        value.guideStatus === 'not_shipped' ? value.guideStatus : undefined,
      manifest: {
        exportPath: manifest.exportPath,
        props: ((manifest.props as Json[] | undefined) ?? [])
          .filter(
            (prop) => !['className', 'style', 'as'].includes(String(prop.name))
          )
          .map(shortProp),
        semantics: manifest.semantics,
      },
      implementation: withoutRootInterface(value.implementation, value.name),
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
          Array.isArray(prop.values)
            ? (prop.values as unknown[]).join(' | ')
            : prop.type
        }${prop.default !== undefined ? ` = ${prop.default}` : ''}`
    )
    const guide = ((item.guide as Json[] | undefined) ?? []).map(
      (section) => `## ${section.title}\n${section.body}`
    )
    const migrations = ((item.migrations as Json[] | undefined) ?? []).flatMap(
      (row) => [
        `- ${row.from} → ${
          Object.entries((row.installed ?? {}) as Record<string, boolean>)
            .map(([name, ok]) => (ok ? name : `${name} (not installed)`))
            .join(', ') || '없음'
        } (${row.kind})`,
        ...((row.notOnWeb ?? []) as NotOnWeb[]).flatMap(
          ({ message, webAlternatives }) => [
            `  ${message}`,
            ...webAlternatives.map(({ when, use }) => `  - ${when}: ${use}`),
          ]
        ),
      ]
    )
    return [
      `# ${item.name}${manifest.exportPath ? ` (${manifest.exportPath})` : ''}`,
      ...(props.length > 0 ? ['## props', ...props] : []),
      ...guide,
      ...(item.implementation ? [String(item.implementation).trim()] : []),
      ...(migrations.length > 0 ? ['## migrations', ...migrations] : []),
      ...(item.guideStatus
        ? ['The installed bezier-react ships no guide for this component.']
        : []),
      ...(item.omitted
        ? [`Omitted sections: ${(item.omitted as string[]).join(', ')}`]
        : []),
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
