import type { runCommand } from './commands.js'
import { type FoundComponent, splitSections } from './guide.js'

/**
 * Short CLI output. Agents read every byte of a command's output on every
 * later turn, so the default drops what they do not use: empty and default
 * fields, catalog provenance, prop descriptions, and the react guide's
 * interface table that repeats the manifest props. `--verbose` keeps the
 * full objects.
 */

export type OutputFormat = 'json' | 'text'

type Result = ReturnType<typeof runCommand>

/** The prop fields this file reads from a component manifest. */
interface ManifestProp {
  name: string
  required?: boolean
  type?: string
  literalValues?: unknown[]
  default?: unknown
}

/** Fields where `false` is the answer, not an empty default. */
const KEEP_FALSE = new Set(['found', 'installed'])

function prune(value: unknown): unknown {
  if (Array.isArray(value)) {
    const items = value.map(prune).filter((item) => item !== undefined)
    return items.length > 0 ? items : undefined
  }
  if (value && typeof value === 'object') {
    const entries = Object.entries(value)
      .map(([key, item]) => [key, KEEP_FALSE.has(key) ? item : prune(item)])
      .filter(([, item]) => item !== undefined)
    return entries.length > 0 ? Object.fromEntries(entries) : undefined
  }
  return value === null || value === false || value === '' ? undefined : value
}

function shortProp(prop: ManifestProp) {
  const values = (prop.literalValues ?? []).filter(
    (value) => typeof value !== 'boolean'
  )
  return {
    name: prop.name,
    required: prop.required,
    values,
    type:
      values.length > 0
        ? undefined
        : (prop.type ?? '').replace(/ \| undefined$/, ''),
    default: prop.default,
  }
}

/**
 * The react guide's interface section has one table per part. The root
 * component's table repeats the manifest props, so it is dropped. The tables
 * of the other parts (ModalFooter in the Modal guide) stay: the manifest
 * props of `get Modal` do not include them.
 */
function withoutRootInterface(implementation: string, name: string) {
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

function shapeComponent(component: FoundComponent) {
  const { manifest, implementation, guideStatus } = component
  return {
    ...component,
    guideStatus: guideStatus === 'not_shipped' ? guideStatus : undefined,
    manifest: {
      exportPath: manifest?.exportPath,
      props: ((manifest?.props ?? []) as ManifestProp[])
        .filter(({ name }) => !['className', 'style', 'as'].includes(name))
        .map(shortProp),
      semantics: manifest?.semantics,
    },
    implementation:
      implementation && withoutRootInterface(implementation, component.name),
  }
}

/** What is left of a component after `prune` and `--fields`. */
type ShortComponent = Partial<ReturnType<typeof shapeComponent>>

function shapeOne(result: Result) {
  if ('matches' in result) {
    return {
      ...result,
      matches: result.matches.map((match) => ({
        kind: match.kind,
        name: match.name,
        aliases: match.aliases,
        deprecated: match.deprecated,
        replacement: match.replacement,
        exportPath: match.data.exportPath,
        componentName: match.data.componentName,
      })),
    }
  }
  return 'guide' in result ? shapeComponent(result) : result
}

function componentText(component: ShortComponent): string {
  const { manifest, guide, implementation, migrations, omitted } = component
  const props = (manifest?.props ?? []).map(
    (prop) =>
      `- ${prop.name}${prop.required ? ' (required)' : ''}: ${
        prop.values?.join(' | ') ?? prop.type
      }${prop.default !== undefined ? ` = ${prop.default}` : ''}`
  )
  const rows = (migrations ?? []).flatMap((row) => [
    `- ${row.from} → ${
      Object.entries(row.installed)
        .map(([name, ok]) => (ok ? name : `${name} (not installed)`))
        .join(', ') || '없음'
    } (${row.kind})`,
    ...(row.notOnWeb ?? []).flatMap(({ message, webAlternatives }) => [
      `  ${message}`,
      ...(webAlternatives ?? []).map(({ when, use }) => `  - ${when}: ${use}`),
    ]),
  ])
  return [
    `# ${component.name}${manifest?.exportPath ? ` (${manifest.exportPath})` : ''}`,
    ...(props.length > 0 ? ['## props', ...props] : []),
    ...(guide ?? []).map(({ title, body }) => `## ${title}\n${body}`),
    ...(implementation ? [implementation.trim()] : []),
    ...(rows.length > 0 ? ['## migrations', ...rows] : []),
    ...(component.guideStatus
      ? ['The installed bezier-react ships no guide for this component.']
      : []),
    ...(omitted ? [`Omitted sections: ${omitted.join(', ')}`] : []),
  ].join('\n')
}

export interface ShapeOptions {
  format: OutputFormat
  fields: string[]
  verbose: boolean
}

export function render(
  results: Result[],
  batch: boolean,
  options: ShapeOptions
): string {
  if (options.verbose) {
    return `${JSON.stringify(batch ? results : results[0], null, 2)}\n`
  }
  const keep = new Set(['found', 'name', 'query', ...options.fields])
  const short = results.map((result) => {
    const fields = Object.entries(prune(shapeOne(result)) as object)
    return Object.fromEntries(
      options.fields.length > 0
        ? fields.filter(([key]) => keep.has(key))
        : fields
    )
  })
  if (options.format === 'text') {
    return `${short
      .map((value, index) =>
        'guide' in results[index] ? componentText(value) : JSON.stringify(value)
      )
      .join('\n\n---\n\n')}\n`
  }
  return `${JSON.stringify(batch ? short : short[0])}\n`
}
