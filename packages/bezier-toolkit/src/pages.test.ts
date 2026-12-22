import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { clearCatalogCache } from './catalog.js'
import { runCli } from './cli-core.js'
import { OUTPUT_LIMIT } from './pages.js'
import { defaultManifests, fixtureConsumer } from './test-utils.js'

const SECTIONS = ['Overview', 'Variants', 'Composition', 'Anti-patterns']

const IMPLEMENTATION = `# Modal · react

Use ModalFooter for the buttons.

## 인터페이스 (manifest)

### Modal

| \`show\` | boolean |

### ModalFooter

| \`leftContent\` | ReactNode |
| \`rightContent\` | ReactNode |
`

/** Modal is over the limit alone (4 sections of 4.5KB); Button and Tabs fit together. */
function consumer(sectionSize = 4500) {
  const manifests = defaultManifests()
  manifests['@channel.io/bezier-react'].components = [
    'Modal',
    'Button',
    'Tabs',
  ].map((name) => ({
    name,
    family: name,
    props: [{ name: `${name}Prop`, required: true, type: 'string' }],
  }))
  const root = fixtureConsumer(manifests)
  const llms = join(root, 'node_modules/@channel.io/bezier-react/llms')
  mkdirSync(join(llms, 'components'), { recursive: true })
  mkdirSync(join(llms, 'react/components'), { recursive: true })
  const guide = (name: string, size: number) =>
    SECTIONS.map(
      (title) => `## ${title}\n\n${name} ${title} ${'x'.repeat(size)} end\n`
    ).join('\n')
  writeFileSync(join(llms, 'components/modal.txt'), guide('Modal', sectionSize))
  writeFileSync(join(llms, 'components/button.txt'), guide('Button', 1200))
  writeFileSync(join(llms, 'components/tabs.txt'), guide('Tabs', 1200))
  writeFileSync(join(llms, 'react/components/modal.txt'), IMPLEMENTATION)
  return root
}

function run(cwd: string, args: string[]) {
  let stdout = ''
  runCli(args, {
    cwd,
    stdout: (value) => {
      stdout += value
    },
    stderr: () => {},
  })
  return stdout
}

/** Splits a printed follow-up command the way a shell does. */
const shellWords = (line: string) =>
  [...line.matchAll(/'([^']*)'|(\S+)/g)].map((match) => match[1] ?? match[2])

const followUps = (output: string) =>
  output
    .split('\n')
    .filter((line) => line.startsWith('bezier '))
    .map((line) => shellWords(line).slice(1))

/** The first call and every follow-up command it names. */
function runAll(cwd: string, args: string[]) {
  const first = run(cwd, args)
  return [first, ...followUps(first).map((words) => run(cwd, words))]
}

describe('output limit', () => {
  beforeEach(() => clearCatalogCache())

  it.each([
    [['get', 'Modal']],
    [['get', 'Button', 'Modal', 'Tabs']],
    [['batch', 'get Tabs Variants', 'get Modal', 'get-token new']],
    [['get', 'Modal', 'Button', '--format', 'text']],
  ])('loses nothing and stays under the limit: %j', (args) => {
    const root = consumer()
    const outputs = runAll(root, args)
    const all = outputs.join('\n')

    expect(outputs.length).toBeGreaterThan(1)
    for (const output of outputs) {
      expect(Buffer.byteLength(output)).toBeLessThanOrEqual(OUTPUT_LIMIT)
    }
    for (const output of outputs.slice(1)) {
      expect(followUps(output)).toEqual([])
    }
    for (const title of SECTIONS) {
      expect(all).toContain(`Modal ${title} x`)
    }
    expect(all.match(/x end/g)).toHaveLength(
      SECTIONS.length *
        args.join(' ').match(/Modal|Button|Tabs(?! Variants)/g)!.length +
        (args.includes('get Tabs Variants') ? 1 : 0)
    )
    expect(all).toContain('ModalProp')
    expect(all).toContain('leftContent')
    expect(all).toContain('rightContent')
  })

  it('names the sections missing from a split component, in the result and in a command', () => {
    const [json, , ...commands] = run(consumer(), ['get', 'Modal'])
      .trimEnd()
      .split('\n')
    expect(JSON.parse(json).omitted).toEqual([
      'composition',
      'anti-patterns',
      'implementation',
    ])
    expect(commands).toEqual([
      'bezier get Modal composition anti-patterns implementation',
    ])
  })

  it('keeps the project and output options in follow-up commands', () => {
    const root = consumer()
    const output = run('/', [
      'get',
      'Modal',
      '--format',
      'text',
      '--cwd',
      root,
      '--fields',
      'guide,omitted',
    ])
    expect(followUps(output)).not.toEqual([])
    for (const words of followUps(output)) {
      expect(words.join(' ')).toMatch(
        new RegExp(`--cwd ${root} --format text --fields guide,omitted$`)
      )
    }
  })

  it('prints one oversized section whole instead of cutting it', () => {
    const outputs = runAll(consumer(OUTPUT_LIMIT), ['get', 'Modal'])
    for (const title of SECTIONS) {
      expect(outputs.join('\n')).toMatch(
        new RegExp(`Modal ${title} x{${OUTPUT_LIMIT}} end`)
      )
    }
  })

  it('prints everything in one call with --verbose', () => {
    const output = run(consumer(), ['get', 'Modal', 'Button', '--verbose'])
    expect(JSON.parse(output)).toHaveLength(2)
    expect(output.match(/x end/g)).toHaveLength(SECTIONS.length * 2)
  })
})
