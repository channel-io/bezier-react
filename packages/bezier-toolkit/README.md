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

## Troubleshooting

Run `npx bezier doctor` from the project root first. It reports Node, the
lockfile, each manifest, and version warnings as JSON.

| Symptom | Cause and fix |
| --- | --- |
| `node.supported: false` | Node is older than 18. Check `node --version` and switch with your version manager. |
| `command not found: bezier` | The Toolkit is not installed in this project. Install it as a devDependency, or use `npx -p @channel.io/bezier-toolkit@next bezier`. |
| A manifest has `status: "missing_manifest"` | The Bezier package is not installed where the command runs, or it is older than the first manifest release. Run from the project root, or pass `--cwd <project>`, and install a version in [Compatibility](#compatibility). |
| A manifest has `status: "schema_mismatch"` | The package manifest uses a schema major this Toolkit does not read. Update the Toolkit to the version listed for that package. |
| `lockfile: null` | No npm, pnpm, yarn, or bun lockfile in the project root. Install dependencies once to create it. |
| A warning says a package is outside the supported range | Install a version inside the range in [Compatibility](#compatibility). |
| `EACCES` on a global install | Do not use `sudo`. Install the Toolkit as a project devDependency instead. |

## Guides and tokens

`get` returns a component's manifest API together with the design guide and
the bezier-react implementation guide from the llms bundle that
`@channel.io/bezier-react` ships (`llms/components/*.txt`,
`llms/react/components/*.txt`). Pass section titles to read only those
sections. When the installed bezier-react does not ship the bundle yet, `get`
still returns the manifest API with `guideStatus: "not_shipped"`.

`get-token` accepts a CSS variable (`--color-surface`), a manifest name
(`color.surface`), or a color name without the prefix (`surface`). It checks
the token manifest and the CSS variables listed in `llms/react/tokens.txt`.
A miss returns real candidates instead of guessing.

`get` and `get-token` take several names. In `get Modal Button Composition`,
words that name an installed component are components, and the rest are
sections for each of them.

`plan '<task>'` picks the components a task sentence names or describes (the
`검색어` row of each shipped guide) and returns them with their guides. In a
batch, a component that several plans pick is returned once.

One call prints at most about 14KB. Agent hosts swap longer tool output for
a file path (Claude Code does so above about 15KB), which an agent limited to
this CLI cannot read. When results do not fit, the output ends with a line
such as `Continue with: bezier get Button Select` that fetches the rest.
`--verbose` prints everything.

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

The server exposes `search`, `get`, `get_token`, and `batch`. Results are the
same JSON as the CLI, read from the packages installed in that repository.
It serves public package data only. A hosted HTTP server for browser-based
tools is not part of this package.
