import { getComponent } from './guide.js'
import { lookup } from './lookup.js'
import { migrate } from './migration.js'
import { getToken } from './token.js'
import type { BezierCatalog } from './types.js'

export type Command =
  | { tool: 'search'; query: string }
  | { tool: 'get'; name: string; sections?: string[] }
  | { tool: 'get_token'; name: string }
  | { tool: 'migrate'; name: string }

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
  }
}

/** `get Button Composition` → { tool: 'get', name: 'Button', sections: ['Composition'] } */
export function parseCommand([verb, ...args]: string[]): Command | null {
  if (verb === 'search' && args.length > 0)
    return { tool: 'search', query: args.join(' ') }
  if (verb === 'get' && args.length > 0)
    return { tool: 'get', name: args[0], sections: args.slice(1) }
  if (verb === 'get-token' && args.length === 1)
    return { tool: 'get_token', name: args[0] }
  if (verb === 'migrate' && args.length > 0)
    return { tool: 'migrate', name: args.join(' ') }
  return null
}
