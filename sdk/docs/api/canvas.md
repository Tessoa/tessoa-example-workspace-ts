<!-- Generated from wit/tessoa-plugin.wit by tessoa-witgen. Do not edit. -->

# canvas

Canvases: pictures a page draws with commands, which tessoa paints with
its own renderer, sharp at any scale and in the colours of the theme. A
canvas shows in an `image` node, as `image-src::added` with the canvas's
number; the node's size and `fit` place it as they place an image. The
numbers come from the same series as those of `images` and, like them,
are valid until the plugin stops.

Coordinates are canvas pixels from the top left corner, `y` growing
down; angles are radians, 0 pointing right and growing clockwise.
Commands are painted in their order, later ones on top. `hit` commands
paint nothing: they mark areas where tessoa shows a tooltip and a
pointer of the plugin's choice, and which events name (`canvas-events`).
Available without declaring a permission.

A canvas shows in an `image` node: `image-src::added` with the canvas's number. These are the raw commands; a page usually draws through the SDK's painter, which writes them: in TypeScript `canvas()`, `CanvasView` and the `Painter` of `@tessoa/plugin-sdk/canvas`, in Rust `tessoa_plugin_sdk::canvas::Canvas` and `Painter`. `docs/guide/canvas.md` shows both. In Rust these functions need the SDK's `pages` feature.

## Functions

### create

```
wit  create: func() -> result<u64, error>
rust tessoa_plugin_sdk::canvas::create() -> Result<u64, Error>
ts   tessoa.canvas.create(): number
```

Make a canvas and return its number, for an `image` node and for
`draw`. It shows nothing until it is drawn. A plugin has at most 64
canvases at a time.

Permission: none.

### draw

```
wit  draw: func(id: u64, width: f32, height: f32, want-move: bool, ops: list<op>) -> result<_, error>
rust tessoa_plugin_sdk::canvas::draw(id: u64, width: f32, height: f32, want_move: bool, ops: &[Op]) -> Result<(), Error>
ts   tessoa.canvas.draw(id: number, width: number, height: number, wantMove: boolean, ops: Op[]): void
```

Replace what a canvas shows. `width` and `height` are its size in
canvas pixels, from 1 to 16384; the `image` node scales it to fit,
as it would an image of that size. With `want-move`, the canvas
sends `move` events while the pointer moves over it; most do not
need them. At most 20,000 commands, of them at most 2,000 `text` and
5,000 `hit`, and at most 1 MiB in all. A drawing that breaks a rule
is refused whole, and the canvas keeps what it showed.

Permission: none.

### remove

```
wit  remove: func(id: u64)
rust tessoa_plugin_sdk::canvas::remove(id: u64)
ts   tessoa.canvas.remove(id: number): void
```

Remove a canvas. Nodes that still name it show an empty frame.

Permission: none.

## Types

### error

Variant; Rust `Error`, TypeScript `CanvasError` (thrown) with `kind: ErrorKind`.

| Case | Payload | Meaning |
|---|---|---|
| `too-large` | `string` | The drawing goes beyond a limit of `draw`, or the plugin has 64 canvases already. Carries the reason. |
| `unknown` | `u64` | The number is not a canvas of this plugin, or it was removed. |
| `invalid` | `string` | A command holds something tessoa cannot paint: a number that is not finite or is beyond 100,000, a colour name it does not know, a path that does not start with `move-to`. Carries the reason. |
| `unsupported` | `string` | This tessoa is too old to paint canvases, or the call was made where there are none. Carries the reason. |
| `other` | `string` | Any other reason. Carries it. |

### color

Variant; Rust `Color`, TypeScript `Color`.

A colour.

| Case | Payload | Meaning |
|---|---|---|
| `rgba` | `u32` | `0xrrggbbaa`: red, green, blue and opacity, so `0x2f6fdfff` is an opaque blue and `0x2f6fdf40` the same blue, faint. |
| `token` | `string` | A colour of the page's theme, by name: `background`, `surface`, `border`, `text`, `text-dim`, `accent` or `danger`. tessoa looks it up when it paints, so the canvas follows a change of theme without being drawn again. |
| `token-alpha` | `tuple<string, u8>` | A colour of the theme, named as for `token`, at an opacity from 0 (none) to 255 (opaque). |

### outline

Record; Rust `Outline`, TypeScript `Outline`.

A line along the inside of the edge of a rectangle or a circle, as
a CSS `border`.

| Field | Type | Meaning |
|---|---|---|
| `width` | `f32` | Greater than 0. |
| `color` | `color` |  |

### shadow

Record; Rust `Shadow`, TypeScript `Shadow`.

A soft shadow under a rectangle or a circle, falling straight down.

| Field | Type | Meaning |
|---|---|---|
| `offset` | `f32` | How far below the shape. |
| `blur` | `f32` | How far it fades out; 0 for a sharp edge. |
| `color` | `color` |  |

### paint

Record; Rust `Paint`, TypeScript `Paint`.

How a rectangle or a circle is painted.

| Field | Type | Meaning |
|---|---|---|
| `fill` | `option<color>` | None leaves the inside empty. |
| `outline` | `option<outline>` |  |
| `shadow` | `option<shadow>` |  |

### rect-op

Record; Rust `RectOp`, TypeScript `RectOp`.

| Field | Type | Meaning |
|---|---|---|
| `x` | `f32` |  |
| `y` | `f32` |  |
| `w` | `f32` |  |
| `h` | `f32` |  |
| `radius` | `f32` | The radius of the corners, at most half the shorter side; 0 for square corners. |
| `paint` | `paint` |  |

### line-op

Record; Rust `LineOp`, TypeScript `LineOp`.

A straight line with round ends.

| Field | Type | Meaning |
|---|---|---|
| `x1` | `f32` |  |
| `y1` | `f32` |  |
| `x2` | `f32` |  |
| `y2` | `f32` |  |
| `width` | `f32` | Greater than 0. |
| `color` | `color` |  |

### arc-op

Record; Rust `ArcOp`, TypeScript `ArcOp`.

A ring, or a part of one: what lies between `inner` and `outer`
from the centre, from the angle `start` through `sweep` (negative
goes counter-clockwise). A pie slice has `inner` 0; a whole ring
sweeps `2π`.

| Field | Type | Meaning |
|---|---|---|
| `cx` | `f32` |  |
| `cy` | `f32` |  |
| `inner` | `f32` |  |
| `outer` | `f32` |  |
| `start` | `f32` |  |
| `sweep` | `f32` |  |
| `color` | `color` |  |

### circle-op

Record; Rust `CircleOp`, TypeScript `CircleOp`.

| Field | Type | Meaning |
|---|---|---|
| `cx` | `f32` |  |
| `cy` | `f32` |  |
| `r` | `f32` |  |
| `paint` | `paint` |  |

### point

Record; Rust `Point`, TypeScript `Point`.

| Field | Type | Meaning |
|---|---|---|
| `x` | `f32` |  |
| `y` | `f32` |  |

### quad-seg

Record; Rust `QuadSeg`, TypeScript `QuadSeg`.

A curve with one control point.

| Field | Type | Meaning |
|---|---|---|
| `cx` | `f32` |  |
| `cy` | `f32` |  |
| `x` | `f32` |  |
| `y` | `f32` |  |

### cubic-seg

Record; Rust `CubicSeg`, TypeScript `CubicSeg`.

A curve with two control points.

| Field | Type | Meaning |
|---|---|---|
| `c1x` | `f32` |  |
| `c1y` | `f32` |  |
| `c2x` | `f32` |  |
| `c2y` | `f32` |  |
| `x` | `f32` |  |
| `y` | `f32` |  |

### arc-seg

Record; Rust `ArcSeg`, TypeScript `ArcSeg`.

Part of an ellipse, as SVG's `A` command draws it.

| Field | Type | Meaning |
|---|---|---|
| `rx` | `f32` |  |
| `ry` | `f32` |  |
| `rotation` | `f32` | The turn of the ellipse's x axis. |
| `large-arc` | `bool` | The longer of the two arcs that join the points. |
| `clockwise` | `bool` | The arc that turns clockwise from the start, SVG's sweep flag. |
| `x` | `f32` |  |
| `y` | `f32` |  |

### path-seg

Variant; Rust `PathSeg`, TypeScript `PathSeg`.

One segment of a path. A path is one or more figures, each started
by `move-to`; the first segment must be one. Every other segment
goes from where the last one ended to its own end point.

| Case | Payload | Meaning |
|---|---|---|
| `move-to` | `point` | Start a figure at the point, without drawing. |
| `line-to` | `point` | A straight line to the point. |
| `quad-to` | `quad-seg` | A curve to `x`, `y` bent towards one control point. |
| `cubic-to` | `cubic-seg` | A curve to `x`, `y` bent towards two control points. |
| `arc-to` | `arc-seg` | Part of an ellipse to `x`, `y`. |
| `close` | none | Close the figure with a straight line back to its start. |

### fill-rule

Enum; Rust `FillRule`, TypeScript `FillRule`.

Which parts of a path are inside where its figures overlap, as in
SVG.

| Case | Meaning |
|---|---|
| `nonzero` |  |
| `even-odd` |  |

### line-cap

Enum; Rust `LineCap`, TypeScript `LineCap`.

| Case | Meaning |
|---|---|
| `butt` |  |
| `round` |  |
| `square` |  |

### line-join

Enum; Rust `LineJoin`, TypeScript `LineJoin`.

| Case | Meaning |
|---|---|
| `miter` |  |
| `round` |  |
| `bevel` |  |

### stroke

Record; Rust `Stroke`, TypeScript `Stroke`.

A line along a path, centred on it.

| Field | Type | Meaning |
|---|---|---|
| `width` | `f32` | Greater than 0. |
| `color` | `color` |  |
| `cap` | `line-cap` | The ends of figures that are not closed. |
| `join` | `line-join` | The corners. |

### path-op

Record; Rust `PathOp`, TypeScript `PathOp`.

A shape of lines and curves.

| Field | Type | Meaning |
|---|---|---|
| `segs` | `list<path-seg>` | At most 10,000. |
| `fill` | `option<color>` | None leaves the inside empty. |
| `fill-rule` | `fill-rule` |  |
| `stroke` | `option<stroke>` | None draws no line. |

### align-x

Enum; Rust `AlignX`, TypeScript `AlignX`.

Where `x` is on a line of text.

| Case | Meaning |
|---|---|
| `left` |  |
| `center` |  |
| `right` |  |

### align-y

Enum; Rust `AlignY`, TypeScript `AlignY`.

Where `y` is on a line of text.

| Case | Meaning |
|---|---|
| `top` |  |
| `middle` |  |
| `baseline` |  |
| `bottom` |  |

### font-weight

Enum; Rust `FontWeight`, TypeScript `FontWeight`.

| Case | Meaning |
|---|---|
| `normal` |  |
| `medium` |  |
| `bold` |  |

### text-op

Record; Rust `TextOp`, TypeScript `TextOp`.

One line of text in tessoa's font.

| Field | Type | Meaning |
|---|---|---|
| `x` | `f32` |  |
| `y` | `f32` |  |
| `text` | `string` | One line, at most 4 KiB. |
| `size` | `f32` | The font size, greater than 0 and at most 1000. |
| `color` | `color` |  |
| `align-x` | `align-x` |  |
| `align-y` | `align-y` |  |
| `weight` | `font-weight` |  |
| `mono` | `bool` | In a font whose digits all have the same width, so that numbers in a column line up. |

### image-src

Variant; Rust `ImageSrc`, TypeScript `ImageSrc`.

Where an image comes from, as for an `image` node. A canvas cannot
show a canvas.

| Case | Payload | Meaning |
|---|---|---|
| `file` | `string` | A PNG, JPEG, GIF, WebP, BMP or SVG file in the plugin's directory, written with `/`, such as `images/logo.png`. |
| `added` | `u64` | An image the plugin added with `images.add` or `images.add-rgba`. |

### image-op

Record; Rust `ImageOp`, TypeScript `ImageOp`.

An image, whole and keeping its shape, as large as fits the
rectangle and centred in it.

| Field | Type | Meaning |
|---|---|---|
| `x` | `f32` |  |
| `y` | `f32` |  |
| `w` | `f32` |  |
| `h` | `f32` |  |
| `src` | `image-src` |  |

### icon-op

Record; Rust `IconOp`, TypeScript `IconOp`.

An icon of tessoa's icon set, in a square of `size` from its top
left corner. The names are those of `button-props.icon`; a name
tessoa does not know shows the puzzle piece.

| Field | Type | Meaning |
|---|---|---|
| `x` | `f32` |  |
| `y` | `f32` |  |
| `size` | `f32` |  |
| `name` | `string` |  |
| `color` | `color` |  |

### area

Record; Rust `Area`, TypeScript `Area`.

A rectangle.

| Field | Type | Meaning |
|---|---|---|
| `x` | `f32` |  |
| `y` | `f32` |  |
| `w` | `f32` |  |
| `h` | `f32` |  |

### cursor

Enum; Rust `Cursor`, TypeScript `Cursor`.

The pointer's shape.

| Case | Meaning |
|---|---|
| `default` |  |
| `pointer` |  |
| `text` |  |
| `crosshair` |  |
| `move` |  |
| `grab` |  |
| `grabbing` |  |
| `not-allowed` |  |
| `ew-resize` |  |
| `ns-resize` |  |
| `nesw-resize` |  |
| `nwse-resize` |  |
| `help` |  |

### circle-area

Record; Rust `CircleArea`, TypeScript `CircleArea`.

| Field | Type | Meaning |
|---|---|---|
| `cx` | `f32` |  |
| `cy` | `f32` |  |
| `r` | `f32` |  |

### arc-area

Record; Rust `ArcArea`, TypeScript `ArcArea`.

A part of a ring, as `arc-op` draws it.

| Field | Type | Meaning |
|---|---|---|
| `cx` | `f32` |  |
| `cy` | `f32` |  |
| `inner` | `f32` |  |
| `outer` | `f32` |  |
| `start` | `f32` |  |
| `sweep` | `f32` |  |

### line-area

Record; Rust `LineArea`, TypeScript `LineArea`.

The points less than half of `width` away from a straight line,
such as a thin line drawn with a wider area to aim at.

| Field | Type | Meaning |
|---|---|---|
| `x1` | `f32` |  |
| `y1` | `f32` |  |
| `x2` | `f32` |  |
| `y2` | `f32` |  |
| `width` | `f32` |  |

### hit-shape

Variant; Rust `HitShape`, TypeScript `HitShape`.

The shape of a `hit` area.

| Case | Payload | Meaning |
|---|---|---|
| `rect` | `area` | A rectangle. |
| `circle` | `circle-area` | A disc. |
| `arc` | `arc-area` | A part of a ring. |
| `path` | `list<path-seg>` | Inside the path by the `nonzero` rule. At most 10,000 segments. |
| `line` | `line-area` | Near a straight line. |

### hit-op

Record; Rust `HitOp`, TypeScript `HitOp`.

An area the pointer can be over. Where areas overlap, the one
written later is on top. `clip-push` does not limit them.

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` | Names the area in events, at most 128 bytes. Several areas may share one. |
| `shape` | `hit-shape` |  |
| `tooltip` | `option<string>` | A line tessoa shows while the pointer rests on the area, at most 1 KiB. |
| `cursor` | `option<cursor>` | The pointer's shape over the area; none keeps the arrow. |

### op

Variant; Rust `Op`, TypeScript `Op`.

One drawing command.

| Case | Payload | Meaning |
|---|---|---|
| `rect` | `rect-op` | A rectangle, with or without round corners. |
| `line` | `line-op` | A straight line. |
| `arc` | `arc-op` | A ring or a part of one: a pie slice, a gauge. |
| `circle` | `circle-op` | A circle. |
| `path` | `path-op` | Lines and curves, filled, stroked or both. |
| `text` | `text-op` | One line of text. |
| `image` | `image-op` | An image. |
| `icon` | `icon-op` | An icon of tessoa's icon set. |
| `clip-push` | `area` | Paint only inside the rectangle until the matching `clip-pop`. Clips nest: each one is also within the ones before it. |
| `clip-pop` | none | End the latest `clip-push`. |
| `hit` | `hit-op` | An area that answers the pointer; paints nothing. |
