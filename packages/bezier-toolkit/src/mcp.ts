import { createInterface } from 'node:readline'
import type { Readable, Writable } from 'node:stream'

import { loadInstalledCatalog } from './catalog.js'
import { type Command, runCommand } from './commands.js'
import { toolkitVersion } from './doctor.js'

/**
 * MCP mode for agents without a shell (Claude Desktop, hosted IDE agents).
 * Same public data and JSON as the CLI: installed manifests plus the llms
 * bundle shipped in bezier-react. stdio transport, newline-delimited
 * JSON-RPC 2.0. Kept dependency-free so the Toolkit stays a single small
 * devDependency.
 */

const PROTOCOL_VERSION = '2025-06-18'

const stringArray = { type: 'array', items: { type: 'string' } }
const commandSchemas = {
  search: {
    description:
      'Search installed Bezier components, icons, and tokens by name, alias, or deprecation.',
    properties: { query: { type: 'string' } },
    required: ['query'],
  },
  get: {
    description:
      'Get one component: manifest API, design guide sections, and the bezier-react implementation guide. Pass sections (e.g. ["manifest", "Composition", "implementation"]) to read only those; `omitted` names the rest.',
    properties: { name: { type: 'string' }, sections: stringArray },
    required: ['name'],
  },
  get_token: {
    description:
      'Resolve a token name (--color-surface, color.surface, or surface). A miss returns real candidates.',
    properties: { name: { type: 'string' } },
    required: ['name'],
  },
  migrate: {
    description:
      'What replaces an old Bezier name (e.g. Banner(alt), FormControl) and whether the target is installed.',
    properties: { name: { type: 'string' } },
    required: ['name'],
  },
} as const

const TOOLS = [
  ...Object.entries(commandSchemas).map(([name, schema]) => ({
    name,
    description: schema.description,
    inputSchema: {
      type: 'object',
      properties: schema.properties,
      required: schema.required,
    },
  })),
  {
    name: 'batch',
    description:
      'Run several search/get/get_token/migrate calls in one request. Prefer this when you need more than one lookup.',
    inputSchema: {
      type: 'object',
      properties: {
        calls: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              tool: { enum: Object.keys(commandSchemas) },
              query: { type: 'string' },
              name: { type: 'string' },
              sections: stringArray,
            },
            required: ['tool'],
          },
        },
      },
      required: ['calls'],
    },
  },
]

interface Request {
  id?: string | number | null
  method?: string
  params?: { name?: string; arguments?: Record<string, unknown> }
}

function callTool(cwd: string, name: string, args: Record<string, unknown>) {
  const loaded = loadInstalledCatalog(cwd)
  if (!loaded.ok) {
    return { error: 'catalog_unavailable', issues: loaded.issues }
  }
  if (name === 'batch') {
    const calls = Array.isArray(args.calls) ? (args.calls as Command[]) : []
    return calls.map((call) => runCommand(loaded.catalog, call))
  }
  if (!(name in commandSchemas)) return { error: 'unknown_tool', name }
  return runCommand(loaded.catalog, { ...args, tool: name } as Command)
}

function respond(request: Request, cwd: string) {
  switch (request.method) {
    case 'initialize':
      return {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: { tools: {} },
        serverInfo: {
          name: 'bezier-toolkit',
          version: toolkitVersion(cwd).version,
        },
      }
    case 'ping':
      return {}
    case 'tools/list':
      return { tools: TOOLS }
    case 'tools/call': {
      const result = callTool(
        cwd,
        request.params?.name ?? '',
        request.params?.arguments ?? {}
      )
      const isError =
        typeof result === 'object' && result !== null && 'error' in result
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        isError,
      }
    }
    default:
      return undefined
  }
}

export function serveMcp(
  cwd: string,
  input: Readable = process.stdin,
  output: Writable = process.stdout
): Promise<void> {
  const send = (message: object) =>
    output.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`)
  const lines = createInterface({ input })
  lines.on('line', (line) => {
    if (!line.trim()) return
    let request: Request
    try {
      request = JSON.parse(line)
    } catch {
      send({ id: null, error: { code: -32700, message: 'Parse error' } })
      return
    }
    if (request.id === undefined) return // notification
    const result = respond(request, cwd)
    send(
      result === undefined
        ? {
            id: request.id,
            error: {
              code: -32601,
              message: `Method not found: ${request.method}`,
            },
          }
        : { id: request.id, result }
    )
  })
  return new Promise((resolve) => lines.on('close', resolve))
}
