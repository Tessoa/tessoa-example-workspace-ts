<!-- Generated from wit/tessoa-plugin.wit by tessoa-witgen. Do not edit. -->

# canvas-events

What a plugin with canvases exports: what the user does on them. tessoa
finds the `hit` area under the pointer itself and shows its tooltip and
pointer without asking the plugin; it reports the buttons, the wheel,
and the pointer entering and leaving areas. A plugin that does not
export this hears nothing of its canvases.

A plugin with pages exports this interface: it is part of the world `tessoa-plugin-pages`. In Rust, implement `Page::canvas_event` on the type of a page that shows canvases. In TypeScript, give the page's definition an `onCanvas(state, canvas, event)`. A page without canvases hears nothing.

## Functions

### event

```
wit  event: func(page: page-id, canvas: u64, ev: canvas-event) -> result<bool, string>
rust fn canvas_event(&mut self, canvas: u64, event: CanvasEvent) -> Result<bool, String>   (in impl Page; Ok(true) renders the page again)
ts   tessoa.pages.define(kind, { ..., onCanvas(state, canvas, event) })   (the page renders again unless it returns false)
```

Something happened on a canvas of an open page. Return true when the
page changed and is to be rendered again (`pages.render` follows at
once); false when nothing else changed, for instance when the
plugin only drew the canvas again, which shows without a render. An
error goes to the plugin log; the page stays open.

## Types

### page-id

Defined in [pages-host](pages-host.md#page-id).

### mouse-button

Enum; Rust `MouseButton`, TypeScript `MouseButton`.

| Case | Meaning |
|---|---|
| `left` |  |
| `middle` |  |
| `right` |  |

### pointer

Record; Rust `Pointer`, TypeScript `Pointer`.

Where the pointer is, and what is held.

| Field | Type | Meaning |
|---|---|---|
| `x` | `f32` | In canvas pixels, as the commands are drawn. |
| `y` | `f32` |  |
| `hit` | `option<string>` | The id of the topmost `hit` area under the pointer; none outside every area. |
| `button` | `option<mouse-button>` | The button that went down or up, or that drags; none for `move` and `wheel`. |
| `ctrl` | `bool` |  |
| `shift` | `bool` |  |
| `alt` | `bool` |  |
| `meta` | `bool` | The Command key on macOS, the Windows key on Windows. |

### wheel-event

Record; Rust `WheelEvent`, TypeScript `WheelEvent`.

| Field | Type | Meaning |
|---|---|---|
| `at` | `pointer` |  |
| `dx` | `f32` | How far to scroll, in canvas pixels: positive `dx` to the right, positive `dy` down, as when the wheel turns towards the user. |
| `dy` | `f32` |  |

### canvas-event

Variant; Rust `CanvasEvent`, TypeScript `CanvasEvent`.

| Case | Payload | Meaning |
|---|---|---|
| `enter` | `string` | The pointer came over a `hit` area. Carries its id. |
| `leave` | `string` | The pointer left a `hit` area. Carries its id; it comes before the `enter` of the next area. |
| `press` | `pointer` | A button went down. |
| `release` | `pointer` | A button went up. |
| `click` | `pointer` | The left or the middle button went down and up without a drag. It follows `release`. |
| `double-click` | `pointer` | The second click of a double click, after its `click`. |
| `context` | `pointer` | The right button went down and up without a drag, where a page shows a menu. It follows `release`, in place of `click`. |
| `drag-start` | `pointer` | The pointer moved far enough with a button held to be a drag. Carries where the button went down. |
| `drag-move` | `pointer` | The pointer moved during a drag. While the plugin is busy, only the newest waits. |
| `drag-end` | `pointer` | The button was let go after a drag, in place of `click`. |
| `wheel` | `wheel-event` | The wheel turned over the canvas. While the plugin is busy, the turns that wait add up into one. |
| `move` | `pointer` | The pointer moved over the canvas without a drag. Only on a canvas drawn with `want-move`; while the plugin is busy, only the newest waits. |
