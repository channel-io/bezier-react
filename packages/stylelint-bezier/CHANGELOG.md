# @channel.io/stylelint-bezier

## 0.4.0-next.10

### Patch Changes

- Updated dependencies
  - @channel.io/bezier-tokens@1.0.0-next.8

## 0.4.0-next.9

### Patch Changes

- Republish through npm trusted publishing. ([#2994](https://github.com/channel-io/bezier-react/pull/2994)) by @sni-J

- Updated dependencies
  - @channel.io/bezier-tokens@1.0.0-next.7

## 0.4.0-next.8

### Patch Changes

- Declare the styled-components custom syntax as a required peer so Stylelint can load it from the consumer environment for TypeScript and TSX files. Require compatible `postcss`, `postcss-styled-syntax`, and `stylelint` versions as runtime peers. ([#2909](https://github.com/channel-io/bezier-react/pull/2909)) by @timok1m

## 0.4.0-next.7

### Minor Changes

- Add opt-in Bezier ESLint and Stylelint rules for public API, composition, style, layout, text, icon, and suppression contracts. ([#2903](https://github.com/channel-io/bezier-react/pull/2903)) by @timok1m

### Patch Changes

- Updated dependencies
  - @channel.io/bezier-tokens@1.0.0-next.6

## 0.4.0-next.6

### Patch Changes

- Use stable v3 token exports for token validation. ([#2875](https://github.com/channel-io/bezier-react/pull/2875)) by @timok1m

- Updated dependencies
  - @channel.io/bezier-tokens@1.0.0-next.5

## 0.4.0-next.5

### Patch Changes

- Updated dependencies
  - @channel.io/bezier-tokens@1.0.0-next.4

## 0.4.0-next.4

### Patch Changes

- Handle CSS variable fallbacks when validating design token names. ([#2853](https://github.com/channel-io/bezier-react/pull/2853)) by @timok1m

## 0.4.0-next.3

### Minor Changes

- Restrict token validation to beta(v3) design tokens. ([#2852](https://github.com/channel-io/bezier-react/pull/2852)) by @timok1m

### Patch Changes

- Add shared state color tokens and improve v3 state styling. ([#2849](https://github.com/channel-io/bezier-react/pull/2849)) by @timok1m

  - Add semantic state color tokens and surface deprecated token warnings through
    `stylelint-bezier`.
  - Add shared v3 state ring mixins and apply them to input and non-input control
    states.
  - Remove the v3 `Tooltip` icon prop, tighten Tooltip spacing, and update its
    radius.
  - Rename the v3 row foundation component from `ItemBase` to `BaseItem` and
    update its DropdownMenu and Select usages.
  - Fix v3 `CollapsibleSection` trigger chevron behavior, keep trigger trailing
    content at the right edge, and add Section / CollapsibleSection rich label
    stories for leading, help, and trailing content.
  - Update the v3 `Help` tooltip default placement.
  - Improve dark mode colors for v3 radio, switch, slider, and progress bar
    controls.

- Updated dependencies
  - @channel.io/bezier-tokens@1.0.0-next.3

## 0.3.4-next.2

### Patch Changes

- Updated dependencies
  - @channel.io/bezier-tokens@1.0.0-next.2

## 0.3.4-next.1

### Patch Changes

- Updated dependencies
  - @channel.io/bezier-tokens@1.0.0-next.1

## 0.3.4-next.0

### Patch Changes

- Updated dependencies
  - @channel.io/bezier-tokens@1.0.0-next.0

## 0.3.3

### Patch Changes

- Updated dependencies
  - @channel.io/bezier-tokens@0.6.0

## 0.3.2

### Patch Changes

- Updated dependencies
  - @channel.io/bezier-tokens@0.5.0

## 0.3.1

### Patch Changes

- Updated dependencies
  - @channel.io/bezier-tokens@0.4.1

## 0.3.0

### Minor Changes

- Add V3 bezier tokens and update bezier components allow to use V3 tokens. ([#2764](https://github.com/channel-io/bezier-react/pull/2764)) by @timok1m

### Patch Changes

- Updated dependencies
  - @channel.io/bezier-tokens@0.4.0

## 0.2.11-beta.9

### Patch Changes

- Edit bezier-react's props and stylelint to maintain backward compatibility ([#2771](https://github.com/channel-io/bezier-react/pull/2771)) by @timok1m

- Updated dependencies
  - @channel.io/bezier-tokens@0.3.3-beta.9

## 0.2.11-beta.8

### Patch Changes

- Updated dependencies
  - @channel.io/bezier-tokens@0.3.3-beta.8

## 0.2.11-beta.7

### Patch Changes

- Updated dependencies
  - @channel.io/bezier-tokens@0.3.3-beta.7

## 0.2.11-beta.6

### Patch Changes

- Updated dependencies
  - @channel.io/bezier-tokens@0.3.3-beta.6

## 0.2.11-beta.5

### Patch Changes

- Updated dependencies
  - @channel.io/bezier-tokens@0.3.3-beta.5

## 0.2.11-beta.4

### Patch Changes

- Updated dependencies
  - @channel.io/bezier-tokens@0.3.3-beta.4

## 0.2.11-beta.3

### Patch Changes

- Updated dependencies
  - @channel.io/bezier-tokens@0.3.3-beta.3

## 0.2.11-beta.2

### Patch Changes

- Restrict stylelint-bezier to validate only v3 tokens to detect migration omissions during development. ([#2742](https://github.com/channel-io/bezier-react/pull/2742)) by @timok1m

## 0.2.11-beta.1

### Patch Changes

- Update stylelint to cover v3 token ([#2735](https://github.com/channel-io/bezier-react/pull/2735)) by @timok1m

## 0.2.11-beta.0

### Patch Changes

- Updated dependencies
  - @channel.io/bezier-tokens@0.3.3-beta.2

## 0.2.10

### Patch Changes

- Updated dependencies
  - @channel.io/bezier-tokens@0.3.2

## 0.2.9

### Patch Changes

- Updated dependencies
  - @channel.io/bezier-tokens@0.3.1

## 0.2.8

### Patch Changes

- Updated dependencies
  - @channel.io/bezier-tokens@0.3.0

## 0.2.7

### Patch Changes

- Updated dependencies
  - @channel.io/bezier-tokens@0.2.13

## 0.2.6

### Patch Changes

- Updated dependencies
  - @channel.io/bezier-tokens@0.2.12

## 0.2.5

### Patch Changes

- Updated dependencies
  - @channel.io/bezier-tokens@0.2.11

## 0.2.4

### Patch Changes

- Updated dependencies
  - @channel.io/bezier-tokens@0.2.10

## 0.2.3

### Patch Changes

- Updated dependencies
  - @channel.io/bezier-tokens@0.2.9

## 0.2.2

### Patch Changes

- Updated dependencies
  - @channel.io/bezier-tokens@0.2.8

## 0.2.1

### Patch Changes

- Updated dependencies
  - @channel.io/bezier-tokens@0.2.7

## 0.2.0

### Minor Changes

- `validate-token` rule passes when template literal is used. ([#2420](https://github.com/channel-io/bezier-react/pull/2420)) by @yangwooseong

## 0.1.0

### Minor Changes

- Release of `stylelint-bezier` package. It includes stylelint configuration for token validation rules to make `bezier-tokens` easy to use. ([#2412](https://github.com/channel-io/bezier-react/pull/2412)) by @yangwooseong
