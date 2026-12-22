import { type Command, commandLine, runCommand } from './commands.js'
import { getComponent, sectionNames } from './guide.js'
import { type ShapeOptions, render } from './shape.js'
import type { BezierCatalog } from './types.js'

/**
 * Agent hosts swap long tool output for a file path (Claude Code does so above
 * about 15KB), and an agent limited to this CLI cannot read that file. So one
 * call prints at most OUTPUT_LIMIT bytes, follow-up lines included.
 * `--verbose` prints everything.
 */
export const OUTPUT_LIMIT = 14_000

const FOLLOW_UP =
  'Not shown yet. Run each line as its own call, all in parallel in one turn. Each fits the output limit, so do not pipe, cut, or join them:'

/**
 * Splits commands into groups whose output fits `limit`. A component that does
 * not fit alone becomes several gets, each with some of its sections. One
 * section over the limit stays whole: long output beats missing output.
 */
function paginate(
  catalog: BezierCatalog,
  commands: Command[],
  limit: number,
  options: ShapeOptions
): Command[][] {
  const fits = (group: Command[]) => {
    const results = group.map((command) => runCommand(catalog, command))
    return Buffer.byteLength(render(group, results, true, options)) <= limit
  }

  const splitBySection = (command: Command): Command[] => {
    if (command.tool !== 'get' || fits([command])) return [command]
    const component = getComponent(catalog, command.name, command.sections)
    if (!component.found) return [command]
    const parts: string[][] = []
    for (const section of sectionNames(catalog, component.name)) {
      if (component.omitted.includes(section)) continue
      const last = parts.at(-1)
      if (last && fits([{ ...command, sections: [...last, section] }])) {
        last.push(section)
      } else {
        parts.push([section])
      }
    }
    return parts.map((sections) => ({ ...command, sections }))
  }

  const groups: Command[][] = []
  for (const command of commands.flatMap(splitBySection)) {
    const last = groups.at(-1)
    if (last && fits([...last, command])) last.push(command)
    else groups.push([command])
  }
  return groups
}

/**
 * The first group's output, then one follow-up command per remaining group.
 * The follow-up lines take part of the limit, so the first group shrinks until
 * both fit.
 */
export function firstPage(
  catalog: BezierCatalog,
  commands: Command[],
  batch: boolean,
  options: ShapeOptions,
  flags: string
) {
  let limit = OUTPUT_LIMIT
  for (;;) {
    const [shown, ...rest] = paginate(catalog, commands, limit, options)
    const results = shown.map((command) => runCommand(catalog, command))
    const followUp =
      rest.length > 0
        ? [FOLLOW_UP, ...rest.map((group) => commandLine(group) + flags)]
            .join('\n')
            .concat('\n')
        : ''
    const output = render(shown, results, batch, options) + followUp
    // Halfway down, only one oversized section or a very long command list is left.
    if (
      Buffer.byteLength(output) <= OUTPUT_LIMIT ||
      limit <= OUTPUT_LIMIT / 2
    ) {
      return { output, found: results.every((result) => result.found) }
    }
    limit -= 500
  }
}
