# Bezier Tokens

Bezier Tokens is a design tokens library that implements Bezier design system.

## Installation

```bash
npm i -D @channel.io/bezier-tokens
```

## Usage

### CSS

Provide all design tokens as CSS variables. If you want to apply dark theme tokens, add the `data-bezier-theme="dark"` attribute to the parent element. The default is light theme tokens, which can also be applied by adding the `data-bezier-theme="light"` attribute to the parent element.

```ts
import '@channel.io/bezier-tokens/css/styles.css'
```

```html
<div data-bezier-theme="light">
  <div class="foo" />
  <div data-bezier-theme="dark">
    <div class="foo" />
  </div>
</div>
```

```css
.foo {
  background-color: var(--color-fill-neutral-default);
}
```

### SCSS

While CSS variables are recommended, you can also use SCSS variables directly if you need to.

```scss
@use "sass:map";
@use "pkg:@channel.io/bezier-tokens" as *;

div {
  border-radius: map.get($tokens, "light-theme", "radius", "4"); // ...px
  background-color: map.get($tokens, "light-theme", "color", "fill", "neutral", "default"); // #...
}
```

### JavaScript

You can access and use values by token group.

```ts
import { tokens } from '@channel.io/bezier-tokens'

console.log(tokens.global.color['color-blue-300'].value) // "#..."
console.log(tokens.lightTheme.color['color-fill-neutral-default'].value) // "#..."
```

## Contributing

See [contribution guide](https://github.com/channel-io/bezier-react/wiki/Contribute).

## Maintainers

This package is mainly contributed by Channel Corp. Although feel free to contribution, or raise concerns!
