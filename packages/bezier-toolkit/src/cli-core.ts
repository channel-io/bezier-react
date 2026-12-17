import { resolve } from 'node:path'

import { loadInstalledCatalog } from './catalog.js'
import {
  type Command,
  commandLine,
  expandCommands,
  parseCommand,
  runCommand,
} from './commands.js'
import { inspectInstallation } from './doctor.js'
import { lookup } from './lookup.js'
import { serveMcp } from './mcp.js'
import { type OutputFormat, type ShapeOptions, render } from './shape.js'

const HELP = `Collect every component and token the task needs first, then fetch them in one call:
  bezier get Modal Button Tabs    bezier get-token surface text-neutral
  bezier batch 'get Modal Button' 'get-token surface' 'migrate Banner'

Usage: bezier <command> [options]

Commands:
  lookup <query>            Search installed component, icon, and token manifests
  get <name...> [section...] Component API, design guide, and react guide, for one or more components
  get-token <name...>       Resolve tokens; a miss lists real candidates
  migrate <old name>        What replaces an old name, and whether it is installed
  plan '<task>'             Pick the components a task sentence needs and return them all
  batch '<cmd>' ...         Run several lookup/get/get-token/migrate/plan commands at once
  mcp                       Serve the same lookups as an MCP server over stdio
  doctor                    Diagnose package, schema, Node, and lockfile compatibility
  version                   Print Toolkit and installed Bezier package versions

Options:
  --cwd <path>          Resolve packages from this consumer directory
  --format json|text    Lookup output: one-line JSON (default) or text
  --fields <a,b>        Keep only these top-level fields of each result
  --verbose             Full, indented JSON with every field
  --help                Show this help
`

export interface CliIo {
  cwd: string
  stdout: (value: string) => void
  stderr: (value: string) => void
}

function defaultIo(): CliIo {
  return {
    cwd: process.cwd(),
    stdout: (value) => process.stdout.write(value),
    stderr: (value) => process.stderr.write(value),
  }
}

function json(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`
}

/** Removes `--flag value` (or a bare `--flag`) from args and returns its value. */
function takeOption(args: string[], flag: string, hasValue = true) {
  const index = args.indexOf(flag)
  if (index === -1) return { value: null, args }
  return {
    value: hasValue ? (args[index + 1] ?? '') : flag,
    args: args.filter(
      (_, at) => at !== index && !(hasValue && at === index + 1)
    ),
  }
}

function outputOptions(args: string[]) {
  const format = takeOption(args, '--format')
  const fields = takeOption(format.args, '--fields')
  const verbose = takeOption(fields.args, '--verbose', false)
  const value = format.value ?? 'json'
  if (value !== 'json' && value !== 'text') return { options: null, args }
  const options: ShapeOptions = {
    format: value as OutputFormat,
    fields: (fields.value ?? '')
      .split(',')
      .map((field) => field.trim())
      .filter(Boolean),
    verbose: verbose.value !== null,
  }
  return { options, args: verbose.args }
}

function parsedArguments(args: string[], defaultCwd: string) {
  const cwdIndex = args.indexOf('--cwd')
  if (cwdIndex === -1) return { cwd: resolve(defaultCwd), args }
  const cwd = args[cwdIndex + 1]
  if (!cwd) return { cwd: null, args }
  return {
    cwd: resolve(defaultCwd, cwd),
    args: args.filter(
      (_, index) => index !== cwdIndex && index !== cwdIndex + 1
    ),
  }
}

export function runCli(rawArgs: string[], io: CliIo = defaultIo()): number {
  const parsed = parsedArguments(rawArgs, io.cwd)
  if (!parsed.cwd) {
    io.stderr(json({ error: 'missing_cwd', message: '--cwd requires a path.' }))
    return 1
  }
  const output = outputOptions(parsed.args)
  if (!output.options) {
    io.stderr(
      json({ error: 'invalid_format', message: '--format is json or text.' })
    )
    return 1
  }
  const options = output.options
  const [command, ...args] = output.args
  if (!command || command === '--help' || command === 'help') {
    io.stdout(HELP)
    return 0
  }

  if (command === 'doctor') {
    const report = inspectInstallation({ cwd: parsed.cwd })
    io.stdout(json(report))
    return report.ok ? 0 : 1
  }

  if (command === 'version') {
    const report = inspectInstallation({ cwd: parsed.cwd })
    io.stdout(
      json({
        toolkit: report.toolkit,
        packageTuple: report.packageTuple,
        packages: report.manifests.map((manifest) => ({
          packageName: manifest.packageName,
          status: manifest.status,
          version: 'version' in manifest ? manifest.version : null,
          schemaVersion:
            'schemaVersion' in manifest ? manifest.schemaVersion : null,
        })),
      })
    )
    return report.packageTuple ? 0 : 1
  }

  if (command === 'lookup') {
    const query = args.join(' ').trim()
    if (!query) {
      io.stderr(
        json({ error: 'missing_query', message: 'lookup requires a query.' })
      )
      return 1
    }
    const loaded = loadInstalledCatalog(parsed.cwd)
    if (!loaded.ok) {
      io.stderr(json({ error: 'catalog_unavailable', issues: loaded.issues }))
      return 1
    }
    const result = lookup(loaded.catalog, query)
    io.stdout(
      render(
        [{ tool: 'search', query }],
        [
          {
            ...result,
            packageTuple: loaded.catalog.packageTuple,
            cacheKey: loaded.catalog.cacheKey,
          },
        ],
        false,
        options
      )
    )
    return result.found ? 0 : 2
  }

  if (command === 'mcp') {
    serveMcp(parsed.cwd)
    return 0
  }

  // `lookup` keeps its own output above; batch accepts it as an alias of search.
  const parsedLines = (
    command === 'batch'
      ? args.map((line) => line.trim().split(/\s+/))
      : [[command, ...args]]
  ).map(([verb, ...rest]) =>
    parseCommand([verb === 'lookup' ? 'search' : verb, ...rest])
  )
  if (parsedLines.length === 0 || parsedLines.some((line) => line === null)) {
    io.stderr(json({ error: 'unknown_command', command }))
    return 1
  }
  const loaded = loadInstalledCatalog(parsed.cwd)
  if (!loaded.ok) {
    io.stderr(json({ error: 'catalog_unavailable', issues: loaded.issues }))
    return 1
  }
  const valid = expandCommands(
    loaded.catalog,
    parsedLines.flatMap((line) => line ?? [])
  )
  const results = valid.map((parsedCommand) =>
    runCommand(loaded.catalog, parsedCommand)
  )
  const batch = command === 'batch' || valid.length > 1
  const shown = fittingCount(valid, results, batch, options)
  io.stdout(
    render(valid.slice(0, shown), results.slice(0, shown), batch, options)
  )
  if (shown < valid.length) {
    io.stdout(`Continue with: ${commandLine(valid.slice(shown))}\n`)
  }
  return results.slice(0, shown).every((result) => result.found) ? 0 : 2
}

/**
 * Agent hosts swap long tool output for a file path (Claude Code does so above
 * about 15KB), and an agent limited to this CLI cannot read that file. So one
 * call prints as many results as fit in OUTPUT_LIMIT bytes, at least one, and
 * names the rest in a follow-up command. `--verbose` prints everything.
 */
const OUTPUT_LIMIT = 14_000

function fittingCount(
  commands: Command[],
  results: unknown[],
  batch: boolean,
  options: ShapeOptions
) {
  if (options.verbose) return commands.length
  let shown = 1
  while (
    shown < commands.length &&
    Buffer.byteLength(
      render(
        commands.slice(0, shown + 1),
        results.slice(0, shown + 1),
        batch,
        options
      )
    ) <= OUTPUT_LIMIT
  ) {
    shown += 1
  }
  return shown
}
