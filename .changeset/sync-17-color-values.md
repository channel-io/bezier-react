---
"@channel.io/bezier-tokens": patch
"@channel.io/bezier-react": patch
---

Update color values from the latest design token sync.

- `--color-text-accent-olive` uses olive 400 instead of olive 300 in the light theme.
- `--color-dim-absolute-white-heavy` uses white 80% instead of white 60% in the dark theme.
- The translucent 300 colors (`--color-blue-300-*`, `--color-green-300-*`, `--color-navy-300-*`, `--color-red-300-*`) use the same RGB as their solid 300 color. In the dark theme this also changes every token built on them, for example `--color-fill-accent-blue-default`, the `light` steps of `--color-fill-action` and the deprecated `--color-state-action-light` that focus rings use.
- `--color-grey-900-0` uses the RGB of grey 900, and `--color-grey-900-90` is 90% opaque instead of fully transparent.
- `--color-grey-25` is `#FDFDFD` instead of `#FDFDFF`.
- In the SCSS token map, `color.state.warning` is now a value. The `"state", "warning", "normal"` and `"state", "warning", "light"` key paths are gone; use `"state", "warning"` and `"state", "warning-light"`. The CSS variables and JS keys do not change.
