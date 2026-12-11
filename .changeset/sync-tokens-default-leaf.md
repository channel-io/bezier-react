---
"@channel.io/bezier-tokens": minor
"@channel.io/bezier-react": minor
---

Add `-default` color token names. A color token that has both a value and child tokens now ends in `default`.

- 28 color tokens get a new name, for example `--color-fill-neutral-default` for `--color-fill-neutral`. The old name stays as a deprecated alias with the same value. `state-warning` keeps its name.
- Their hover variants move the same way, for example `--color-fill-neutral-hovered` to `--color-fill-neutral-default-hovered`.
- TypeScript no longer accepts these old names, including the old hover names.
- Use `fill-action-default` instead of the deprecated `state-action`; the values are the same. TypeScript accepts `state-action` until the next color token update removes it.
- bezier-react components now read the `-default` variables. Overriding an old variable on an element no longer changes the components inside it; override the `-default` variable instead.
- `state-action-light`, `state-warning-light`, `gradient-green` and `gradient-green-heavy` are deprecated but still accepted, because they have no replacement yet.
- The tokens manifest now marks deprecated tokens, including the older `state-input-*` and typography `2x*` tokens.
