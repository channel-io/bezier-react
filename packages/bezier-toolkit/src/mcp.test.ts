import { PassThrough } from 'node:stream'

import { clearCatalogCache } from './catalog.js'
import { serveMcp } from './mcp.js'
import { fixtureConsumer } from './test-utils.js'

async function session(messages: object[]) {
  const input = new PassThrough()
  const output = new PassThrough()
  let text = ''
  output.on('data', (chunk) => {
    text += chunk
  })
  const done = serveMcp(fixtureConsumer(), input, output)
  for (const message of messages) {
    input.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`)
  }
  input.end()
  await done
  return text
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line))
}

describe('MCP mode', () => {
  beforeEach(() => clearCatalogCache())

  it('initializes, lists tools, and answers tool calls with the CLI JSON', async () => {
    const [init, list, token, batch, unknown] = await session([
      { id: 1, method: 'initialize', params: {} },
      { method: 'notifications/initialized' },
      { id: 2, method: 'tools/list' },
      {
        id: 3,
        method: 'tools/call',
        params: { name: 'get_token', arguments: { name: 'surface' } },
      },
      {
        id: 4,
        method: 'tools/call',
        params: {
          name: 'batch',
          arguments: {
            calls: [
              { tool: 'get', name: 'Tabs' },
              { tool: 'search', query: 'MagicIcon' },
            ],
          },
        },
      },
      { id: 5, method: 'resources/list' },
    ])

    expect(init.result).toMatchObject({
      capabilities: { tools: {} },
      serverInfo: { name: 'bezier-toolkit', version: '0.1.0-next.0' },
    })
    expect(list.result.tools.map(({ name }: { name: string }) => name)).toEqual(
      ['search', 'get', 'get_token', 'batch']
    )
    expect(JSON.parse(token.result.content[0].text)).toMatchObject({
      found: false,
      note: expect.stringContaining('do not invent'),
    })
    expect(JSON.parse(batch.result.content[0].text)).toMatchObject([
      { found: true, name: 'Tabs', guideStatus: 'not_shipped' },
      { found: true, matches: [{ name: 'AiIcon' }] },
    ])
    expect(unknown.error.code).toBe(-32601)
  })
})
