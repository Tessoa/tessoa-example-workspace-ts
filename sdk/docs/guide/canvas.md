# Canvases

A canvas is a picture a page draws with commands: rectangles, lines, rings,
circles, paths with curves, text, images, icons. tessoa paints it with its
own renderer, sharp at any scale, in the colours of the user's theme, and
shows it in the page like an image. Hit areas drawn with it get a tooltip
and a pointer from tessoa without asking the plugin, and what the user does
on them (entering, clicking, dragging, the wheel) reaches the plugin.

Use a canvas for what nodes cannot draw: a chart, a gauge, a diagram, a
node graph, a board for a game. Everything else is nodes ([pages.md](pages.md)):
a canvas has no text fields, no lists and no keyboard. A web page
([web-pages.md](web-pages.md)) can draw anything too, but costs tens of
megabytes and shows on Windows only; a canvas costs next to nothing and
shows wherever tessoa runs.

Canvases need tessoa 0.33.2 or later and the interface 0.2.2: write
`api = "tessoa:plugin@0.2.2"` in `plugin.toml`. They need no permission.
On an older tessoa the page still opens: the canvas draws nothing and its
node is a line asking for a newer tessoa.

| Example | What it shows |
|---|---|
| `examples/bar-chart-ts`, `examples/bar-chart-rs` | The same chart in both languages: a scale, bars in theme colours, a tooltip per month from its hit area, a bar lit while the pointer is on it (only the canvas drawn again), a click that selects a month (the page renders), the selection kept across a restart. |
| `examples/node-graph-ts` | Nodes joined by curves: dragged with the mouse, put back with a double click, zoomed with the wheel, a menu on a right click, the layout kept across a restart. |

## A canvas in a few lines

TypeScript draws with `@tessoa/plugin-sdk/canvas`, one object per command:

```tsx
import { canvas, CanvasView, token, type Canvas } from "@tessoa/plugin-sdk/canvas";

const VALUES = [3, 7, 5];

interface Chart {
  chart: Canvas;
  hovered?: string;
}

function draw(s: Chart) {
  s.chart.draw(200, 120, (g) => {
    g.rect({ x: 0, y: 0, w: 200, h: 120, radius: 6, fill: "surface" });
    VALUES.forEach((v, i) => {
      const id = `bar-${i}`;
      const x = 20 + i * 60, h = v * 12;
      g.rect({ x, y: 110 - h, w: 40, h, radius: 3, fill: token("accent", s.hovered === id ? 1 : 0.5) });
      g.hit({ id, rect: { x, y: 110 - h, w: 40, h }, tooltip: String(v), cursor: "pointer" });
    });
  });
}

tessoa.pages.define<Chart>("chart", {
  open: () => {
    const s: Chart = { chart: canvas() };
    draw(s);
    return s;
  },
  close: (s) => s.chart.remove(),
  render: (s) => (
    <column pad="m">
      <CanvasView key="chart" canvas={s.chart} />
    </column>
  ),
  onCanvas: (s, _canvas, ev) => {
    if (ev.type === "enter") s.hovered = ev.hit;
    else if (ev.type === "leave") s.hovered = undefined;
    else return false;
    draw(s);
    return false; // only the canvas changed
  },
});
```

Rust draws with `tessoa_plugin_sdk::canvas` (the `pages` feature), one
method per command and the options chained after it:

```rust
use tessoa_plugin_sdk::canvas::{Canvas, CanvasEvent, Cursor, token};
use tessoa_plugin_sdk::pages::*;

const VALUES: [f32; 3] = [3.0, 7.0, 5.0];

struct Chart {
    chart: Canvas,
    hovered: Option<String>,
}

impl Chart {
    fn draw(&self) {
        let _ = self.chart.draw(200.0, 120.0, |g| {
            g.rect(0.0, 0.0, 200.0, 120.0).radius(6.0).fill(token("surface"));
            for (i, v) in VALUES.iter().enumerate() {
                let id = format!("bar-{i}");
                let (x, h) = (20.0 + i as f32 * 60.0, v * 12.0);
                let lit = self.hovered.as_deref() == Some(id.as_str());
                g.rect(x, 110.0 - h, 40.0, h)
                    .radius(3.0)
                    .fill(token("accent").opacity(if lit { 1.0 } else { 0.5 }));
                g.hit_rect(&id, x, 110.0 - h, 40.0, h)
                    .tooltip(v.to_string())
                    .cursor(Cursor::Pointer);
            }
        });
    }
}

impl Page for Chart {
    fn open(_page: PageId, _state: Option<Vec<u8>>, _args: Option<Vec<u8>>) -> Self {
        let chart = Chart { chart: Canvas::create().expect("room for a canvas"), hovered: None };
        chart.draw();
        chart
    }

    fn render(&self) -> Node {
        col([self.chart.node().key("chart")]).pad(Space::M)
    }

    fn canvas_event(&mut self, _canvas: u64, event: CanvasEvent) -> Result<bool, String> {
        match event {
            CanvasEvent::Enter(id) => self.hovered = Some(id),
            CanvasEvent::Leave(_) => self.hovered = None,
            _ => return Ok(false),
        }
        self.draw();
        Ok(false) // only the canvas changed
    }
}

tessoa_plugin_sdk::export_pages!(Chart => "chart");
```

## The rules of a canvas

- **Make it once, in `open`, and keep it in the page's state.** `canvas()`
  (Rust `Canvas::create()`) makes one; never make one in `render`. A plugin
  has at most 64 canvases at a time, across all its pages.
- **Remove it when the page closes.** TypeScript: `close: (s) =>
  s.chart.remove()`. Rust: the `Canvas` removes itself when it is dropped,
  which happens when the page closes.
- **Draw it in `open` and in handlers, not in `render`.** `render` only puts
  `<CanvasView canvas={...}>` (Rust `canvas.node()`) in the tree. A drawing
  replaces the whole picture; it shows as soon as it is drawn, without a
  render.
- **Do not save its number.** Numbers last until the plugin stops; after a
  restart `open` makes the canvas again. Save the data the picture is drawn
  from.
- **Answer whether the page changed.** `onCanvas` (Rust
  `Page::canvas_event`) returns `false` when nothing but the canvas changed
  (it drew the canvas again, or ignored the event), and `true` when
  something else on the page did, such as a line of text naming the
  selection. `true` renders the page; `false` saves the render. In
  TypeScript, returning nothing counts as `true`.
- The node is an image node: give it a `key`, and `w`, `h`, `fit`, `grow`,
  `menu` like any image. Without `w` and `h` it takes the canvas's size in
  pixels, scaled as the rest of tessoa is.

## Drawing

Coordinates are canvas pixels from the top left corner, `y` growing down.
`draw(width, height, ...)` gives the canvas's size, from 1 to 16384. Angles
are radians, 0 pointing right, growing clockwise. Commands paint in the
order they are written, later ones on top.

| TypeScript (`g.` in `draw`) | Rust (`g.` in `draw`) | Draws |
|---|---|---|
| `rect({ x, y, w, h, radius, fill, outline, shadow })` | `rect(x, y, w, h).radius(r).fill(c).outline(w, c).shadow(offset, blur, c)` | A rectangle, round corners if `radius` is given. |
| `circle({ cx, cy, r, fill, outline, shadow })` | `circle(cx, cy, r).fill(c)...` | A circle. |
| `line({ x1, y1, x2, y2, width, color })` | `line(x1, y1, x2, y2).width(w).color(c)` | A straight line with round ends, 1 pixel wide by default. |
| `arc({ cx, cy, inner, outer, start, sweep, color })` | `arc(cx, cy, inner, outer, start, sweep).color(c)` | A ring or a part of one; `inner` 0 is a pie slice, a sweep of 2π a whole ring. |
| `path({ path, fill, fillRule, stroke: { width, color, cap, join } })` | `path(&path).fill(c).fill_rule(r).stroke(w, c).cap(..).join(..)` | Lines and curves, filled, stroked or both. |
| `text({ x, y, text, size, color, alignX, alignY, weight, mono })` | `text(x, y, s).size(n).color(c).align(ax, ay).bold().mono()` | One line of text, 12 pixels by default, its left end on `x` and its baseline on `y` unless aligned otherwise. |
| `image({ x, y, w, h, src })` | `image(x, y, w, h, src)` | An image of the plugin (`"images/logo.png"`) or one it added (`tessoa.images.add`), whole and centred in the rectangle. Not a canvas. |
| `icon({ x, y, size, name, color })` | `icon(x, y, size, name).color(c)` | An icon of tessoa's set, the names a button takes. |
| `clip({ x, y, w, h }, (g) => ...)` | `clip(x, y, w, h, \|g\| ...)` | Paints what the function draws only inside the rectangle. Clips nest. |
| `hit({ id, rect \| circle \| arc \| line \| path, tooltip, cursor })` | `hit_rect(id, ...)`, `hit_circle`, `hit_arc`, `hit_line`, `hit_path` then `.tooltip(t).cursor(c)` | An area the pointer can be over. Paints nothing. |

- **A shape without a fill or an outline paints nothing.** A colour left
  out of a line, a ring, a stroke, a text or an icon is the theme's `text`.
- **Colours.** Name a colour of the theme: `background`, `surface`,
  `border`, `text`, `text-dim`, `accent`, `danger`. tessoa looks it up when
  it paints, so the canvas follows the theme, and the plugin's `[theme]`,
  without being drawn again. `token("accent", 0.4)` (Rust
  `token("accent").opacity(0.4)`) is the same colour at an opacity from 0
  to 1. A fixed colour is `"#2f6fdf"` or `"#2f6fdf80"` (Rust `rgb(0x2f6fdf)`,
  `rgba(0x2f6fdf80)`); prefer the theme's, which stay readable in light and
  dark themes alike. There are no gradients: use opacity.
- **Paths.** TypeScript: `new Path().moveTo(0, 0).lineTo(10, 5).close()`, or
  a function that builds on the path it receives, `path: (p) =>
  p.moveTo(...).cubicTo(...)`; Rust: `Path::new().move_to(0.0, 0.0).line_to(10.0,
  5.0).close()`. Every figure starts with `moveTo`. `quadTo`, `cubicTo` and
  `arcTo` (SVG's `A`) draw curves. `Path.polyline(points)` and
  `Path.polygon(points)` (Rust `Path::polyline`, `Path::polygon`) draw a line
  chart or a closed shape through points. Strokes have butt ends and mitred
  corners unless `cap` and `join` say otherwise (Rust `.round()` sets both
  round). There are no dashed lines: draw short lines.
- **Text** is one line, in tessoa's font; it does not wrap. `mono` gives
  digits of one width, so that numbers in a column line up. Measure nothing:
  place text with `alignX` and `alignY` instead (`"center"` and `"middle"`
  centre it on the point).
- **No transforms.** To move or zoom what is drawn, multiply the coordinates
  yourself, and divide the pointer by the same amount in events
  (`examples/node-graph-ts` zooms this way).
- **Corners.** The radius you give is the radius drawn: tessoa's setting
  for rounder or squarer corners in its own controls does not change a
  canvas.

## How the canvas fits its node

The node places the canvas as it would an image of the canvas's size, by its
`fit` (Rust `.fit(Fit::...)`):

| `fit` | The canvas |
|---|---|
| `contain` (the default) | Whole and keeping its shape, as large as fits, centred. The space beside it is not the canvas: the pointer there is not on it. |
| `cover` | Fills the node keeping its shape; what goes beyond the node is cut off, and cannot be pointed at. |
| `fill` | Stretched to the node. Positions, sizes and paths stretch; circles stay round, and the radius of corners and circles, line widths, text and icons scale by the smaller of the two stretches. |
| `none` | At its own size, centred, cut off where the node is smaller. |

Events always carry canvas pixels, whatever the fit and whatever tessoa's
scale: the plugin never converts.

## Hit areas and events

A hit area is a rectangle, a disc, a part of a ring, the inside of a path
(the `nonzero` rule) or the band around a straight line (`line` with a
`width`). Areas paint nothing and are not clipped. Where they overlap, the
one written later is on top. Several areas may share an id. An area can be
larger than what it marks: give a thin line a band 8 pixels wide, or a
short bar its whole column, so that it is easy to point at.

`tooltip` and `cursor` are shown by tessoa alone, without asking the plugin:
a tooltip is the cheapest way to show a value under the pointer. Where the
pointer is on the canvas but on no area, it is the arrow; where no area has
a tooltip, the node's `tooltip` or `alt` shows.

What the user does arrives in `onCanvas(state, canvas, event)` (Rust
`Page::canvas_event(&mut self, canvas, event)`); `canvas` is the canvas's
number, which `chart.is(canvas)` tells apart when a page has several:

| Event | When | Carries |
|---|---|---|
| `enter`, `leave` | The pointer came over a hit area, or left it. `leave` comes before the next `enter`. | The area's id. |
| `press`, `release` | A button went down or up on the canvas. | The pointer. |
| `click` | The left or middle button went down and up without a drag. Follows `release`. | The pointer. |
| `double-click` | The second click of a double click, after its `click`, by the system's double click time. | The pointer. |
| `context` | The right button went down and up without a drag, in place of `click`. | The pointer. |
| `drag-start`, `drag-move`, `drag-end` | The pointer moved far enough with a button held; then while it moves; then the button was let go, in place of `click`. `drag-start` carries where the button went down. | The pointer. |
| `wheel` | The wheel turned over the canvas. | The pointer, and `dx`, `dy` in canvas pixels, positive to the right and down. |
| `move` | The pointer moved without a button held. Only on a canvas drawn after `g.wantMove()` (Rust `g.want_move()`). | The pointer. |

The pointer is `x`, `y` in canvas pixels, `hit` (the id of the topmost area
under it, or none), `button` (`left`, `middle` or `right`; none for `move`
and `wheel`) and the modifiers `ctrl`, `shift`, `alt` and `meta`. In Rust,
`event.hit()` and `event.pointer()` read them from any event.

How tessoa delivers them, so that the plugin does not have to guard
against it:

- **At most one `move` or `drag-move` per frame, the newest**, and while the
  plugin is busy only the newest waits. Wheel turns in between **add up**
  into one `wheel`. Nothing overtakes: a click is never handled before the
  moves that came before it.
- **`move` costs:** most canvases do without it. `enter` and `leave` say
  which area the pointer is on, and tessoa shows tooltips itself. Ask for
  `move` only to follow the pointer between areas, such as a crosshair.
- **While a button is held, the canvas keeps the pointer.** A drag that
  leaves the canvas goes on, with coordinates outside it and no area; keep
  what is dragged inside if that matters. Entering and leaving are not
  reported until the button is let go. If the drag is broken off (Esc, the
  window losing focus), the canvas gets `release` (and `drag-end` after a
  drag), never a `click`.
- **The right button is the plugin's.** On a canvas a right click is
  `press`, `release`, `context`: tessoa opens no menu of its own, and mouse
  gestures do not start there. A menu the image node declares (`menu`) still
  opens, after `context`, so `context` can remember which area was clicked
  for `onMenu`. A right drag is a drag with `button` `right`.
- **The wheel goes to the canvas only when the canvas is not inside
  anything that scrolls.** In a column with `scroll`, the wheel scrolls the
  page and the canvas never hears it. To zoom with the wheel, keep the
  canvas out of scrolling nodes; a chart in a scrolling dashboard leaves the
  wheel to the page. Shift turns a vertical wheel into `dx`. tessoa's own
  wheel shortcuts (Ctrl+Shift to scale tessoa, Ctrl to change the view)
  still win.
- **No keyboard.** A click on a canvas does not take the focus, and Tab does
  not stop on it: keys go to the page's declared `keys` as usual. Give every
  action a button, a menu or a declared key as well as a gesture on the
  canvas.
- An `onCanvas` that throws (Rust `Err`) writes to the plugin log; the page
  stays open.

## Limits

One drawing has at most 20,000 commands, of them at most 2,000 texts and
5,000 hit areas; a path at most 10,000 segments; at most 1 MiB in all. Every
number is finite and within 100,000; text is at most 4 KiB, a hit id 128
bytes, a tooltip 1 KiB; the font size at most 1000. Clips are balanced (the
painters balance them for you). A plugin has at most 64 canvases.

A drawing that breaks a rule is refused whole, with the reason (`draw`
throws a `CanvasError`, Rust returns `Err`), and the canvas keeps what it
showed. A drawing whose paths make more than 200,000 triangles is not
painted, and the plugin log says so: draw fewer points, for instance one per
pixel of a long series.

## Testing a canvas

Page scenarios act on a canvas through the image node that shows it, by its
key ([testing.md](testing.md)):

```toml
[[steps]]
open-page = "chart"
expect-canvas = { on = "chart", width = 200, height = 120, hits = ["bar-0", "bar-1", "bar-2"], tooltips = ["3", "7", "5"] }

# The pointer comes over a bar: only the canvas is drawn again.
[[steps]]
canvas-event = { on = "chart", type = "enter", hit = "bar-1" }
expect-rendered = false
expect-canvas = { on = "chart", draws = 2 }

# A click where the second bar is.
[[steps]]
canvas-event = { on = "chart", type = "click", x = 100, y = 100 }
expect-rendered = true
```

`canvas-event` finds the hit area under `x`, `y` in the latest drawing, as
tessoa does, unless `hit` names one. `expect-canvas` checks the latest
drawing: its size, `want-move`, how many commands, the first ones, the hit
areas and their tooltips, the texts, how many times it was drawn; `expect-rendered` whether
the event rendered the page. `tessoa-plugin render` shows the node as
`image key=chart added=1`.
