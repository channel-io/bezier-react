# `@channel.io/bezier-toolkit`

Repo-local CLI and library for reading Bezier manifests from packages installed in a consumer repository.

Install the Toolkit with `@channel.io/bezier-react` and
`@channel.io/bezier-icons`, whose manifests it will inspect. Pin the resolved
versions in the consumer lockfile. You do not need to install
`@channel.io/bezier-tokens` separately: the Toolkit reads the token package that
the installed `@channel.io/bezier-react` depends on.

## Install

Install the Toolkit as a devDependency of the project that uses Bezier. It
reads the packages installed in that project, so a project-local install keeps
the Toolkit and the manifests it reads in the same lockfile.

| Package manager | Command |
| --- | --- |
| npm | `npm install --save-dev --save-exact @channel.io/bezier-toolkit@next` |
| pnpm | `pnpm add --save-dev --save-exact @channel.io/bezier-toolkit@next` |
| yarn | `yarn add --dev --exact @channel.io/bezier-toolkit@next` |

Run it with `npx bezier <command>`, `pnpm bezier <command>`, or
`yarn bezier <command>` from the project root.

To try it without adding a dependency, run it once with npx from the project
root: `npx -p @channel.io/bezier-toolkit@next bezier doctor`. It still reads
the project's installed Bezier packages.

A global install (`npm install -g`) also works when you run it inside the
project, but `doctor` reports the Toolkit itself as `unresolved` and the
Toolkit version is not pinned by the project lockfile. Prefer the devDependency.

The project needs `@channel.io/bezier-react` and `@channel.io/bezier-icons`:

```sh
yarn add --exact @channel.io/bezier-react@next @channel.io/bezier-icons@next
yarn add --dev --exact @channel.io/bezier-toolkit@next
```

Check the install before anything else. `ok: true` with an empty `warnings`
means every manifest was found and is in range:

```sh
yarn bezier doctor
```

`0.1.0-next.2` and earlier have only `lookup`, `doctor`, and `version`. The
other commands ship in the next release.

## Set up an agent

Add this to the `CLAUDE.md` or `AGENTS.md` of the project, with the runner your
package manager uses:

```md
For Bezier components and tokens, use the installed Toolkit.
- Collect every name the task needs, then fetch them in one call: `npx bezier get Modal Button`, `npx bezier get-token surface text-neutral`.
- When the output ends with more `bezier` commands, run all of them in parallel in one turn, one command per call.
```

In Claude Code, allow the command in `.claude/settings.json` so it runs without
a prompt:

```json
{ "permissions": { "allow": ["Bash(npx bezier:*)"] } }
```

## Usage

Collect every component and token a task needs first, then fetch them in one
call. Each extra call costs an agent a full request.

```sh
yarn bezier get Modal Button Tabs
yarn bezier get-token surface text-neutral
yarn bezier batch 'get Modal Button' 'get-token surface' 'migrate Banner'
```

```sh
yarn bezier lookup Tabs
yarn bezier get Button Composition Anti-patterns
yarn bezier plan '팀원 초대 모달의 하단 버튼 2개'
yarn bezier migrate 'Banner(alt)'
yarn bezier batch 'get Tabs' 'get-token fill-neutral' 'migrate FormControl'
yarn bezier doctor
yarn bezier version
```

Every command emits deterministic JSON. By default it is one line and leaves out empty and default fields, catalog provenance, and prop descriptions. `--format text` prints a component as text, `--fields guide,migrations` keeps only those fields, and `--verbose` prints the full indented object. The Toolkit resolves
`@channel.io/bezier-react/manifest.json` and
`@channel.io/bezier-icons/manifest.json` from the consumer working directory.
It then resolves `@channel.io/bezier-tokens/manifest.json` through that resolved
`@channel.io/bezier-react` package, so the catalog uses the same token package as
React even when the dependency is nested or provided by Yarn Plug'n'Play.

The three validated manifests are merged into one in-memory catalog. Its cache
key includes package versions, source commits, schema versions, and resolved
manifest paths. `lookup` searches names, aliases, deprecations, replacements,
and component semantics; `doctor` reports environment, lockfile, manifest,
provenance, and compatibility diagnostics; `version` prints the resolved
Toolkit and Bezier package tuple.

The Toolkit does not read a Bezier source checkout, a bundled catalog, Pilot
fixtures, or a global Homebrew installation. Missing packages and unsupported
manifest schema majors are reported explicitly by `doctor`.

## Compatibility

| Toolkit | `@channel.io/bezier-react` | `@channel.io/bezier-icons` | `@channel.io/bezier-tokens` | Node |
| --- | --- | --- | --- | --- |
| `0.1.0-next.x` | `^4.0.0-next.18` | `>=0.58.0-next.0 <0.58.0`, `0.61.0`, `>=0.62.0-next.0 <0.62.0` | `^1.0.0-next.6` (through bezier-react) | `>=18` |

Each lower bound is the first release that ships `dist/manifest.json`. The same
ranges are in `peerDependencies` and `engines`. `bezier-tokens` is an optional
peer because the Toolkit reads the copy that `bezier-react` depends on.

`doctor` checks every installed version against these ranges. A version outside
its range adds an entry to `warnings`, and the manifest entry shows
`inRange: false` with the `supportedRange`.

What each `@channel.io/bezier-react` version gives you, with
`@channel.io/bezier-icons@0.62.0-next.3`:

| `@channel.io/bezier-react` | `lookup`, manifest API, `doctor` | Design and react guides, `llms/migrations.txt` |
| --- | --- | --- |
| `4.0.0-next.17` and earlier | No manifest | No |
| `4.0.0-next.18` to `4.0.0-next.26` | Yes | Not shipped in the package. `get` returns the manifest API with `guideStatus: "not_shipped"` |

Guides appear once a bezier-react release includes the `llms/` folder. The
Toolkit needs no change for that.

## Troubleshooting

Run `npx bezier doctor` from the project root first. It reports Node, the
lockfile, each manifest, and version warnings as JSON.

| Symptom | Cause and fix |
| --- | --- |
| `node.supported: false` | Node is older than 18. Check `node --version` and switch with your version manager. |
| `command not found: bezier` | The Toolkit is not installed in this project. Install it as a devDependency, or use `npx -p @channel.io/bezier-toolkit@next bezier`. |
| A manifest has `status: "missing_manifest"` | The Bezier package is not installed where the command runs, or it is older than the first manifest release. Run from the project root, or pass `--cwd <project>`, and install a version in [Compatibility](#compatibility). |
| A manifest has `status: "schema_mismatch"` | The package manifest uses a schema major this Toolkit does not read. Update the Toolkit to the version listed for that package. |
| `get` prints `guideStatus: "not_shipped"` | The installed bezier-react has no guide for this component. See [Compatibility](#compatibility). A part such as `ModalFooter` has no guide of its own: get its root component, `Modal`. |
| `lockfile: null` | No npm, pnpm, yarn, or bun lockfile in the project root. Install dependencies once to create it. |
| A warning says a package is outside the supported range | Install a version inside the range in [Compatibility](#compatibility). |
| `EACCES` on a global install | Do not use `sudo`. Install the Toolkit as a project devDependency instead. |

## Guides and tokens

`get` returns a component's manifest API together with the design guide and
the bezier-react implementation guide from the llms bundle that
`@channel.io/bezier-react` ships (`llms/components/*.txt`,
`llms/react/components/*.txt`). When the installed bezier-react does not ship
the bundle yet, `get` still returns the manifest API with
`guideStatus: "not_shipped"`.

A component has these sections: `manifest` (props), one for each heading of the
design guide (`overview`, `content-guidelines`, ...), and `implementation` (the
react guide, with the prop tables of parts such as `ModalFooter`). Name
sections to read only those, as in `get Modal manifest composition`. The result
lists every section it leaves out in `omitted`.

`get-token` accepts a CSS variable (`--color-surface`), a manifest name
(`color.surface`), or a color name without the prefix (`surface`). It checks
the token manifest and the CSS variables listed in `llms/react/tokens.txt`.
A miss returns real candidates instead of guessing.

`get` and `get-token` take several names. In `get Modal Button Composition`,
a word that names a section of those components is a section for each of them.
Every other word is a component name, so a name that is not installed comes
back as `found: false` with candidates and migrations.

`migrate <old name>` returns each new name with `installed` and the `platforms`
its shipped guide lists, or `not documented`. A name the guide lists for mobile
only is repeated in `notOnWeb`, with `webAlternatives` copied from that guide.
When the guide has none, the message says so.

`plan '<task>'` picks the components a task sentence names or describes (the
`검색어` row of each shipped guide) and returns them with their guides. In a
batch, a component that several plans pick is returned once.

One call prints at most 14,000 bytes. Agent hosts swap longer tool output for
a file path (Claude Code does so above about 15KB), which an agent limited to
this CLI cannot read. When results do not fit, the output ends with one command
per remaining part. Each fits the limit, so an agent can run them all in
parallel in one turn:

```
Not shown yet. Run each line as its own call, all in parallel in one turn. ...
bezier get Button anti-patterns scenarios related-components implementation
bezier get Tabs
```

A component that is too long for one call is split between sections, never
inside one. A single section over the limit is printed whole. `--verbose`
prints everything in one call.

`batch` runs several lookups in one process and prints an array. An agent
pays for every request, not for every lookup, so it should gather what the
whole task needs and send one `batch` (or one multi-name `get`) instead of a
lookup per step.

## MCP mode

Agents that cannot run shell commands (for example Claude Desktop) can use
the same lookups as an MCP server over stdio:

```json
{
  "mcpServers": {
    "bezier": {
      "command": "npx",
      "args": ["bezier", "mcp", "--cwd", "/path/to/your/repo"]
    }
  }
}
```

The server exposes `search`, `get`, `get_token`, `migrate`, and `batch`. Results are the
same JSON as the CLI, read from the packages installed in that repository.
It serves public package data only. A hosted HTTP server for browser-based
tools is not part of this package.
