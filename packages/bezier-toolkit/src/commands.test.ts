import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { clearCatalogCache, loadInstalledCatalog } from './catalog.js'
import { runCli } from './cli-core.js'
import {
  commandLine,
  expandCommands,
  parseCommand,
  runCommand,
} from './commands.js'
import { fixtureConsumer } from './test-utils.js'
import type { BezierCatalog } from './types.js'

const TABS_GUIDE = `# Tabs

| 항목 | 값 |
| --- | --- |
| id | \`tabs\` |
| 검색어 | 탭, tab |

## Overview

Switch related areas without leaving the screen.

## Composition

Put TabList before TabContent.
`

const MIGRATIONS = `# 옛 컴포넌트 이름 → v3

| 옛 이름 | v3 | 종류 | 메모 |
| --- | --- | --- | --- |
| TabItem | Tabs | rename | 없음 |
| Tabs(scroll) | Tabs, ScrollTabs | split-by-usage | 넘치면 ScrollTabs |
| OldPicker | 없음 | deprecated-removed | 패턴으로 흡수 |
`

function shipLlms(root: string) {
  const reactRoot = join(root, 'node_modules', '@channel.io', 'bezier-react')
  mkdirSync(join(reactRoot, 'llms', 'react', 'components'), { recursive: true })
  mkdirSync(join(reactRoot, 'llms', 'components'), { recursive: true })
  writeFileSync(join(reactRoot, 'llms', 'components', 'tabs.txt'), TABS_GUIDE)
  writeFileSync(
    join(reactRoot, 'llms', 'react', 'components', 'tabs.txt'),
    '# Tabs · react\n'
  )
  writeFileSync(
    join(reactRoot, 'llms', 'react', 'tokens.txt'),
    '# 색 토큰\n\n--color-fill-neutral\n--color-new\n'
  )
  writeFileSync(join(reactRoot, 'llms', 'migrations.txt'), MIGRATIONS)
}

function catalogOf(root: string): BezierCatalog {
  const loaded = loadInstalledCatalog(root)
  if (!loaded.ok) throw new Error('fixture catalog failed to load')
  return loaded.catalog
}

function cli(root: string, args: string[]) {
  let stdout = ''
  const code = runCli(args, {
    cwd: root,
    stdout: (value) => {
      stdout += value
    },
    stderr: () => {},
  })
  return { code, output: JSON.parse(stdout) }
}

describe('shared lookup commands', () => {
  beforeEach(() => clearCatalogCache())

  it('returns the shipped guide, narrowed to the requested sections', () => {
    const root = fixtureConsumer()
    shipLlms(root)
    const catalog = catalogOf(root)

    expect(runCommand(catalog, { tool: 'get', name: 'tabs' })).toMatchObject({
      found: true,
      name: 'Tabs',
      guideStatus: 'shipped',
      guide: [{ title: 'Overview' }, { title: 'Composition' }],
      implementation: '# Tabs · react\n',
    })
    expect(
      runCommand(catalog, { tool: 'get', name: 'Tabs', sections: ['compo'] })
    ).toMatchObject({
      guide: [{ title: 'Composition', body: 'Put TabList before TabContent.' }],
      implementation: null,
    })
  })

  it('reports a package without the llms bundle instead of failing', () => {
    const catalog = catalogOf(fixtureConsumer())
    expect(runCommand(catalog, { tool: 'get', name: 'Tabs' })).toMatchObject({
      found: true,
      guide: null,
      guideStatus: 'not_shipped',
    })
    expect(runCommand(catalog, { tool: 'get', name: 'Tab' })).toMatchObject({
      found: false,
      query: 'Tab',
      candidates: ['Tabs'],
    })
  })

  it('resolves tokens with or without the prefix and lists candidates on a miss', () => {
    const catalog = catalogOf(fixtureConsumer())
    for (const name of [
      '--color-new',
      'color.new',
      'var(--color-new)',
      'new',
    ]) {
      expect(runCommand(catalog, { tool: 'get_token', name })).toMatchObject({
        found: true,
        cssVar: '--color-new',
      })
    }
    expect(
      runCommand(catalog, { tool: 'get_token', name: 'old' })
    ).toMatchObject({
      deprecated: true,
      replacement: '--color-new',
    })
    expect(
      runCommand(catalog, { tool: 'get_token', name: '--surface-new' })
    ).toMatchObject({
      found: false,
      candidates: ['--color-new'],
    })
  })

  it('also accepts CSS variables that only the shipped tokens.txt lists', () => {
    const root = fixtureConsumer()
    shipLlms(root)
    expect(
      runCommand(catalogOf(root), { tool: 'get_token', name: 'fill-neutral' })
    ).toEqual({
      found: true,
      cssVar: '--color-fill-neutral',
      name: null,
      category: null,
      deprecated: false,
      replacement: null,
    })
  })

  it('runs several commands in one CLI batch', () => {
    const root = fixtureConsumer()
    const { code, output } = cli(root, [
      'batch',
      'get Tabs',
      'get-token new',
      'lookup MagicIcon',
    ])
    expect(code).toBe(0)
    expect(output).toMatchObject([
      { found: true, name: 'Tabs' },
      { found: true, cssVar: '--color-new' },
      { found: true, matches: [{ name: 'AiIcon' }] },
    ])
    expect(cli(root, ['get-token', '--color-new']).code).toBe(0)
    expect(cli(root, ['get-token', 'missing']).code).toBe(2)
  })

  it('takes several names in one get or get-token and keeps the rest as sections', () => {
    const root = fixtureConsumer()
    shipLlms(root)
    const catalog = catalogOf(root)
    expect(parseCommand(['get-token', 'new', 'fill-neutral'])).toEqual([
      { tool: 'get_token', name: 'new' },
      { tool: 'get_token', name: 'fill-neutral' },
    ])
    expect(
      expandCommands(catalog, [
        { tool: 'get', name: 'Tabs', sections: ['tabs', 'Composition'] },
      ])
    ).toEqual([{ tool: 'get', name: 'Tabs', sections: ['Composition'] }])
    const { output } = cli(root, ['get-token', 'new', 'fill-neutral'])
    expect(output).toMatchObject([
      { found: true, cssVar: '--color-new' },
      { found: true, cssVar: '--color-fill-neutral' },
    ])
  })

  it('reads a word that is no section as a name, so it does not empty the guides', () => {
    const root = fixtureConsumer()
    shipLlms(root)
    const { code, output } = cli(root, ['get', 'Tabs', 'TabField', 'TabItem'])
    expect(code).toBe(2)
    expect(output).toMatchObject([
      {
        name: 'Tabs',
        guide: [{ title: 'Overview' }, { title: 'Composition' }],
      },
      { found: false, query: 'TabField', candidates: ['Tabs'] },
      { found: false, query: 'TabItem', migrations: [{ to: ['Tabs'] }] },
    ])
  })

  it('names the sections it leaves out', () => {
    const root = fixtureConsumer()
    shipLlms(root)
    expect(cli(root, ['get', 'Tabs', 'compo']).output).toMatchObject({
      guide: [{ title: 'Composition' }],
      omitted: ['manifest', 'overview', 'implementation'],
    })
    expect(cli(root, ['get', 'Tabs']).output).not.toHaveProperty('omitted')
  })

  it('names the commands left over as one CLI line', () => {
    expect(
      commandLine([
        { tool: 'get', name: 'Modal', sections: [] },
        { tool: 'get', name: 'Button', sections: [] },
      ])
    ).toBe('bezier get Modal Button')
    expect(
      commandLine([
        { tool: 'get_token', name: 'surface' },
        { tool: 'get_token', name: 'text-neutral' },
      ])
    ).toBe('bezier get-token surface text-neutral')
    expect(
      commandLine([
        { tool: 'get', name: 'Modal', sections: ['Composition'] },
        { tool: 'migrate', name: "Banner's alt" },
      ])
    ).toBe(`bezier batch 'get Modal Composition' 'migrate Banner'\\''s alt'`)
  })

  it('plans the components a task sentence names or describes, and returns them', () => {
    const root = fixtureConsumer()
    shipLlms(root)
    expect(
      cli(root, ['plan', '위쪽 탭으로 영역을 나눈다']).output
    ).toMatchObject([
      { found: true, components: ['Tabs'] },
      { found: true, name: 'Tabs' },
    ])
    expect(cli(root, ['plan', '바탕색 CSS 변수']).output).toMatchObject({
      found: false,
    })
  })

  it('treats a manifest-only token as a miss when the CSS list ships', () => {
    const root = fixtureConsumer()
    shipLlms(root)
    expect(
      runCommand(catalogOf(root), { tool: 'get_token', name: 'old' })
    ).toMatchObject({
      found: false,
      manifestName: 'color.old',
      replacement: '--color-new',
      candidates: [],
    })
  })

  it('maps old names to their replacement and says whether it is installed', () => {
    const root = fixtureConsumer()
    shipLlms(root)
    const catalog = catalogOf(root)

    expect(runCommand(catalog, { tool: 'migrate', name: 'TabItem' })).toEqual({
      found: true,
      query: 'TabItem',
      migrations: [
        {
          from: 'TabItem',
          to: ['Tabs'],
          kind: 'rename',
          note: null,
          installed: { Tabs: true },
          platforms: { Tabs: 'not documented' },
          source: 'llms/migrations.txt',
        },
      ],
    })
    expect(
      runCommand(catalog, { tool: 'migrate', name: 'Tabs(scroll)' })
    ).toMatchObject({
      migrations: [{ installed: { Tabs: true, ScrollTabs: false } }],
    })
    expect(
      runCommand(catalog, { tool: 'migrate', name: 'OldPicker' })
    ).toMatchObject({ migrations: [{ to: [], kind: 'deprecated-removed' }] })
    expect(
      runCommand(catalog, { tool: 'migrate', name: 'color.old' })
    ).toMatchObject({
      migrations: [
        { to: ['color.new'], kind: 'deprecated', source: 'manifest' },
      ],
    })
    expect(
      runCommand(catalog, { tool: 'migrate', name: 'Nope' })
    ).toMatchObject({ found: false })
  })

  it('says a target is not on web, with only the web alternatives its guide lists', () => {
    const root = fixtureConsumer()
    shipLlms(root)
    const shipScrollTabs = (platform: string, avoid: string) =>
      writeFileSync(
        join(
          root,
          'node_modules/@channel.io/bezier-react/llms/components/scroll-tabs.txt'
        ),
        `# ScrollTabs\n\n| 항목 | 값 |\n| --- | --- |\n| 플랫폼 | ${platform} |\n\n## Selection Rules\n\n${avoid}`
      )
    const migration = () =>
      cli(root, ['migrate', 'Tabs(scroll)']).output.migrations[0]

    shipScrollTabs(
      'mobile',
      `### 쓸 때

| 상황 | 이유 |
| --- | --- |
| 넘칠 때 | 전체를 본다 |

### 쓰지 않을 때

| 상황 | 대신 쓸 것 | 이유 | 플랫폼 |
| --- | --- | --- | --- |
| 탭이 적을 때 | Tabs | 넘치지 않는다 | 전체 |
| 시트 안 | BottomSheet | 좁다 | mobile |

## Anatomy
`
    )
    expect(migration()).toMatchObject({
      platforms: { Tabs: 'not documented', ScrollTabs: 'mobile' },
      notOnWeb: [
        {
          name: 'ScrollTabs',
          webAlternatives: [{ when: '탭이 적을 때', use: 'Tabs' }],
        },
      ],
    })
    expect(
      cli(root, ['get', 'Tabs']).output.migrations[0].notOnWeb
    ).toHaveLength(1)

    shipScrollTabs('mobile', '')
    expect(migration().notOnWeb).toHaveLength(1)
    expect(migration().notOnWeb[0]).not.toHaveProperty('webAlternatives')

    shipScrollTabs('web, mobile', '')
    expect(migration()).not.toHaveProperty('notOnWeb')
  })

  it('attaches migrations to get, for a missing old name and a split usage', () => {
    const root = fixtureConsumer()
    shipLlms(root)
    const catalog = catalogOf(root)

    expect(runCommand(catalog, { tool: 'get', name: 'TabItem' })).toMatchObject(
      {
        found: false,
        migrations: [{ to: ['Tabs'] }],
      }
    )
    expect(runCommand(catalog, { tool: 'get', name: 'Tabs' })).toMatchObject({
      found: true,
      migrations: [{ from: 'Tabs(scroll)' }],
    })
    const { output } = cli(root, ['batch', 'migrate TabItem', 'get-token old'])
    expect(output).toMatchObject([
      { found: true },
      { found: false, manifestName: 'color.old' },
    ])
  })

  it('keeps a target that is not installed and a missing guide in short output', () => {
    const root = fixtureConsumer()
    expect(cli(root, ['get', 'Tabs']).output).toMatchObject({
      guideStatus: 'not_shipped',
    })
    shipLlms(root)
    clearCatalogCache()
    expect(cli(root, ['migrate', 'Tabs(scroll)']).output).toMatchObject({
      migrations: [{ installed: { Tabs: true, ScrollTabs: false } }],
    })
    expect(cli(root, ['get', 'Tabs']).output).not.toHaveProperty('guideStatus')
  })

  it('drops only the root table of the react interface section in short output', () => {
    const root = fixtureConsumer()
    shipLlms(root)
    writeFileSync(
      join(
        root,
        'node_modules',
        '@channel.io',
        'bezier-react',
        'llms',
        'react',
        'components',
        'tabs.txt'
      ),
      '# Tabs · react\n\n## 인터페이스\n\n### Tabs\n\n| `value` |\n\n### TabList\n\n| `scrollable` |\n\n## 예시\n\nok\n'
    )
    const { implementation } = cli(root, ['get', 'Tabs']).output
    expect(implementation).toContain('### TabList')
    expect(implementation).toContain('## 예시')
    expect(implementation).not.toContain('### Tabs\n')
  })

  it('prints short one-line JSON by default and the full object with --verbose', () => {
    const root = fixtureConsumer()
    shipLlms(root)
    const raw = (args: string[]) => {
      let stdout = ''
      runCli(args, {
        cwd: root,
        stdout: (value) => {
          stdout += value
        },
        stderr: () => {},
      })
      return stdout
    }

    const short = raw(['lookup', 'MagicIcon'])
    expect(short.trim().split('\n')).toHaveLength(1)
    expect(JSON.parse(short)).toEqual({
      found: true,
      query: 'MagicIcon',
      exact: true,
      matches: [
        {
          kind: 'icon',
          name: 'AiIcon',
          aliases: ['MagicIcon'],
          componentName: 'AiIcon',
        },
      ],
    })
    expect(
      JSON.parse(raw(['lookup', 'MagicIcon', '--verbose']))
    ).toHaveProperty('cacheKey')
    expect(JSON.parse(raw(['get', 'Tabs', '--fields', 'migrations']))).toEqual({
      found: true,
      name: 'Tabs',
      migrations: [expect.objectContaining({ from: 'Tabs(scroll)' })],
    })
    expect(raw(['get', 'Tabs', '--format', 'text'])).toMatch(
      /^# Tabs\n## Overview\nSwitch related areas[\s\S]*## migrations\n- Tabs\(scroll\) → Tabs, ScrollTabs \(not installed\)/
    )
    expect(
      runCli(['get', 'Tabs', '--format', 'yaml'], {
        cwd: root,
        stdout: () => {},
        stderr: () => {},
      })
    ).toBe(1)
  })
})
