# `@channel.io/bezier-toolkit`

Repo-local CLI and library for reading Bezier manifests from packages installed in a consumer repository.

Install the Toolkit with `@channel.io/bezier-react` and
`@channel.io/bezier-icons`, whose manifests it will inspect. Pin the resolved
versions in the consumer lockfile. You do not need to install
`@channel.io/bezier-tokens` separately: the Toolkit reads the token package that
the installed `@channel.io/bezier-react` depends on.

```sh
yarn add --exact @channel.io/bezier-react@next @channel.io/bezier-icons@next
yarn add --dev --exact @channel.io/bezier-toolkit@next
```

```sh
yarn bezier lookup Tabs
yarn bezier get Button Composition Anti-patterns
yarn bezier get-token surface
yarn bezier batch 'get Tabs' 'get-token fill-neutral' 'lookup MagicIcon'
yarn bezier doctor
yarn bezier version
```

Every command emits deterministic JSON. The Toolkit resolves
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

`batch` runs several lookups in one process and prints an array. Agents
should prefer it when they need more than one lookup: it saves a tool call
per lookup.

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
