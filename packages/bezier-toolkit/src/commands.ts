import { getComponent, matchSections, sectionNames } from './guide.js'
import { lookup } from './lookup.js'
import { migrate } from './migration.js'
import { plan } from './plan.js'
import { getToken } from './token.js'
import type { BezierCatalog } from './types.js'

export type Command =
  | { tool: 'search'; query: string }
  | { tool: 'get'; name: string; sections?: string[] }
  | { tool: 'get_token'; name: string }
  | { tool: 'migrate'; name: string }
  | { tool: 'plan'; task: string }

/** One lookup shared by the CLI and the MCP server, so both return the same JSON. */
export function runCommand(catalog: BezierCatalog, command: Command) {
  switch (command.tool) {
    case 'search':
      return lookup(catalog, command.query)
    case 'get':
      return getComponent(catalog, command.name, command.sections)
    case 'get_token':
      return getToken(catalog, command.name)
    case 'migrate':
      return migrate(catalog, command.name)
    case 'plan':
      return plan(catalog, command.task)
  }
}

/**
 * `get Button Composition` → get Button, section Composition.
 * `get-token surface text-neutral` → two get_token commands.
 */
export function parseCommand([verb, ...args]: string[]): Command[] | null {
  if (verb === 'search' && args.length > 0)
    return [{ tool: 'search', query: args.join(' ') }]
  if (verb === 'get' && args.length > 0)
    return [{ tool: 'get', name: args[0], sections: args.slice(1) }]
  if (verb === 'get-token' && args.length > 0)
    return args.map((name) => ({ tool: 'get_token', name }))
  if (verb === 'migrate' && args.length > 0)
    return [{ tool: 'migrate', name: args.join(' ') }]
  if (verb === 'plan' && args.length > 0)
    return [{ tool: 'plan', task: args.join(' ') }]
  return null
}

/**
 * Repeated commands (the same get from two plans) run once.
 * Splits `get Modal Button Composition` into one get per name (Modal, Button),
 * each with the section words. A word is a section only when a named component
 * has that section. Any other word is a name, so an old or misspelled name
 * (`get Modal TextField`) comes back as a miss instead of narrowing Modal to a
 * section it does not have. A plan is followed by a get for every component it
 * picked, so one call returns them.
 */
export function expandCommands(
  catalog: BezierCatalog,
  commands: Command[]
): Command[] {
  const components = new Map(
    catalog.entities
      .filter(({ kind }) => kind === 'component')
      .map(({ name }) => [name.toLocaleLowerCase('en-US'), name])
  )
  const componentName = (word: string) =>
    components.get(word.toLocaleLowerCase('en-US'))
  const seen = new Set<string>()
  const once = (command: Command) => {
    const key = JSON.stringify(command).toLocaleLowerCase('en-US')
    if (seen.has(key)) return false
    seen.add(key)
    return true
  }
  return commands
    .flatMap((command): Command[] => {
      if (command.tool === 'get') {
        const words = [command.name, ...(command.sections ?? [])]
        const available = words.flatMap((word) => {
          const name = componentName(word)
          return name ? sectionNames(catalog, name) : []
        })
        const isSection = (word: string) =>
          !componentName(word) && matchSections(available, word).length > 0
        const sections = words.slice(1).filter(isSection)
        const names = words
          .filter((word, index) => index === 0 || !isSection(word))
          .map((word) => componentName(word) ?? word)
        return names.map((name) => ({ tool: 'get', name, sections }))
      }
      if (command.tool === 'plan') {
        const picked = plan(catalog, command.task).components
        return [
          command,
          ...picked.map(
            (name): Command => ({ tool: 'get', name, sections: [] })
          ),
        ]
      }
      return [command]
    })
    .filter(once)
}

export const quote = (word: string) =>
  /^[\w.,:@/-]+$/.test(word) ? word : `'${word.replace(/'/g, `'\\''`)}'`

function commandWords(command: Command): string[] {
  switch (command.tool) {
    case 'search':
      return ['search', command.query]
    case 'get':
      return ['get', command.name, ...(command.sections ?? [])]
    case 'get_token':
      return ['get-token', command.name]
    case 'migrate':
      return ['migrate', command.name]
    case 'plan':
      return ['plan', command.task]
  }
}

/**
 * The shortest CLI line that runs these commands: one multi-name `get` or
 * `get-token` when they allow it, otherwise a `batch`.
 */
export function commandLine(commands: Command[]): string {
  const gets = commands.filter((command) => command.tool === 'get')
  const sections = JSON.stringify(gets[0]?.sections ?? [])
  if (
    gets.length === commands.length &&
    gets.every((get) => JSON.stringify(get.sections ?? []) === sections)
  ) {
    return [
      'bezier',
      'get',
      ...gets.map(({ name }) => name),
      ...(gets[0].sections ?? []),
    ]
      .map(quote)
      .join(' ')
  }
  if (commands.every((command) => command.tool === 'get_token')) {
    return [
      'bezier',
      'get-token',
      ...commands.map((command) => commandWords(command)[1]),
    ]
      .map(quote)
      .join(' ')
  }
  return [
    'bezier batch',
    ...commands.map((command) => quote(commandWords(command).join(' '))),
  ].join(' ')
}
