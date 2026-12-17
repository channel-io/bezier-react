import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { SUPPORTED_RANGES, satisfies } from './compat.js'
import { inspectInstallation } from './doctor.js'
import { defaultManifests, fixtureConsumer } from './test-utils.js'

describe('supported package ranges', () => {
  it('matches peerDependencies in package.json', () => {
    const packageJson = JSON.parse(
      readFileSync(join(__dirname, '..', 'package.json'), 'utf8')
    ) as { peerDependencies: Record<string, string> }
    expect(packageJson.peerDependencies).toEqual(SUPPORTED_RANGES)
  })

  it.each([
    ['4.0.0-next.26', '^4.0.0-next.18', true],
    ['4.0.0', '^4.0.0-next.18', true],
    ['4.0.0-next.17', '^4.0.0-next.18', false],
    ['5.0.0-next.0', '^4.0.0-next.18', false],
    ['3.9.0', '^4.0.0-next.18', false],
    ['0.62.0-next.3', SUPPORTED_RANGES['@channel.io/bezier-icons'], true],
    ['0.61.0', SUPPORTED_RANGES['@channel.io/bezier-icons'], true],
    ['0.60.0', SUPPORTED_RANGES['@channel.io/bezier-icons'], false],
    ['0.62.0', SUPPORTED_RANGES['@channel.io/bezier-icons'], false],
    ['1.0.0-next.7', '^1.0.0-next.6', true],
    ['1.0.0-next.5', '^1.0.0-next.6', false],
    ['latest', '^1.0.0', null],
  ])('%s against %s is %s', (version, range, expected) => {
    expect(satisfies(version, range)).toBe(expected)
  })
})

describe('doctor version warnings', () => {
  it('has no warnings when every installed package is in range', () => {
    expect(inspectInstallation({ cwd: fixtureConsumer() })).toMatchObject({
      ok: true,
      warnings: [],
    })
  })

  it('warns when the installed bezier-react is outside the supported range', () => {
    const manifests = defaultManifests()
    manifests['@channel.io/bezier-react'].package.version = '4.0.0-next.17'
    const report = inspectInstallation({ cwd: fixtureConsumer(manifests) })
    expect(report.manifests).toContainEqual(
      expect.objectContaining({
        packageName: '@channel.io/bezier-react',
        inRange: false,
        supportedRange: '^4.0.0-next.18',
      })
    )
    expect(report.warnings).toEqual([
      expect.stringContaining(
        '@channel.io/bezier-react@4.0.0-next.17 is outside the supported range ^4.0.0-next.18'
      ),
    ])
  })
})
