---
'@channel.io/bezier-react': major
'@channel.io/bezier-codemod': patch
---

Remove the `width` prop from beta `ProgressBar`. The bar now fills its parent; a bar without `width` was 144px wide before. To set the bar's width, put it in a box with a set width. In a flex row beside other content, the bar takes the row's width as its flex basis and squeezes that content, whatever the row's width, so put the bar in a box with a set width there too.
The beta migration codemod no longer adds `width={36}` to root `ProgressBar`; it reports each root bar and any `width` left on a beta bar for manual review instead.
