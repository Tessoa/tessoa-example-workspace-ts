/// <reference path="./types/tessoa.d.ts" />
/// <reference path="./types/pages.d.ts" />

// The canvas painter of @tessoa/plugin-sdk. A canvas is a picture a page
// draws with commands and tessoa paints with its own renderer, sharp at any
// scale and in the theme's colours. It needs tessoa 0.33.2 or later; an older
// one shows a line asking for a newer tessoa in its place.
//
// ```tsx
// import { canvas, CanvasView, token, type Canvas } from "@tessoa/plugin-sdk/canvas";
//
// interface Chart { chart: Canvas; hovered?: string }
//
// function draw(s: Chart) {
//   s.chart.draw(320, 200, (g) => {
//     [3, 7, 5].forEach((v, i) => {
//       const id = `bar-${i}`;
//       const x = 20 + i * 60, h = v * 20;
//       g.rect({ x, y: 180 - h, w: 40, h, radius: 3, fill: token("accent", s.hovered === id ? 1 : 0.6) });
//       g.hit({ id, rect: { x, y: 180 - h, w: 40, h }, tooltip: String(v), cursor: "pointer" });
//     });
//   });
// }
//
// tessoa.pages.define<Chart>("chart", {
//   open: () => { const s: Chart = { chart: canvas() }; draw(s); return s; },
//   close: (s) => s.chart.remove(),
//   render: (s) => <column><CanvasView key="chart" canvas={s.chart} /></column>,
//   onCanvas: (s, _canvas, ev) => {
//     if (ev.type === "enter") s.hovered = ev.hit;
//     else if (ev.type === "leave") s.hovered = undefined;
//     else return false;
//     draw(s);
//     return false; // only the canvas changed: no render
//   },
// });
// ```

/** The names of the theme's colours. */
export type ThemeColor = "background" | "surface" | "border" | "text" | "text-dim" | "accent" | "danger";

/**
 * A colour: a theme colour's name (`"accent"`), which follows the theme
 * without drawing again; `"#rrggbb"` or `"#rrggbbaa"`; or `token(name,
 * opacity)` for a theme colour at an opacity.
 */
export type Color = ThemeColor | `#${string}` | tessoa.canvas.Color;

/** The names of the theme's colours. */
export const THEME_COLORS: readonly ThemeColor[];

/** A theme colour at an opacity from 0 (none) to 1 (opaque): `token("accent", 0.4)`. */
export function token(name: ThemeColor, opacity?: number): tessoa.canvas.Color;

/** A point: `[x, y]` or `{ x, y }`. */
export type PointLike = readonly [number, number] | { x: number; y: number };

/**
 * Lines and curves, for `path` and the `path` of `hit`. Start each figure
 * with `moveTo`; the methods chain: `new Path().moveTo(0, 0).lineTo(10, 5)`.
 */
export class Path {
  /** The segments, as the interface has them. */
  readonly segs: tessoa.canvas.PathSeg[];
  /** Straight lines through the points, in order: a line chart. */
  static polyline(points: Iterable<PointLike>): Path;
  /** Straight lines through the points and back to the first. */
  static polygon(points: Iterable<PointLike>): Path;
  /** Start a figure at the point, without drawing. */
  moveTo(x: number, y: number): this;
  /** A straight line to the point. */
  lineTo(x: number, y: number): this;
  /** A curve to `x`, `y` bent towards the control point `cx`, `cy`. */
  quadTo(cx: number, cy: number, x: number, y: number): this;
  /** A curve to `x`, `y` bent towards two control points. */
  cubicTo(c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number): this;
  /**
   * Part of an ellipse to `x`, `y`, as SVG's `A` command draws it: radii
   * `rx` and `ry`, the ellipse turned by `rotation` radians, the longer of
   * the two arcs with `largeArc`, the one that turns clockwise with
   * `clockwise`.
   */
  arcTo(arc: { rx: number; ry: number; rotation?: number; largeArc?: boolean; clockwise?: boolean; x: number; y: number }): this;
  /** Close the figure with a straight line back to its start. */
  close(): this;
}

/** A path: a `Path`, a function that builds one on the path it receives, or the segments. */
export type PathLike = Path | ((p: Path) => unknown) | tessoa.canvas.PathSeg[];

/** How a rectangle or a circle is painted. Without `fill` or `outline` it paints nothing. */
export interface ShapePaint {
  fill?: Color;
  /** A line along the inside of the edge, as a CSS `border`. */
  outline?: { width: number; color?: Color };
  /** A soft shadow `offset` below, fading out over `blur`. */
  shadow?: { offset: number; blur?: number; color?: Color };
}

export interface RectOptions extends ShapePaint {
  x: number;
  y: number;
  w: number;
  h: number;
  /** The radius of the corners, at most half the shorter side; 0 by default. */
  radius?: number;
}

export interface CircleOptions extends ShapePaint {
  cx: number;
  cy: number;
  r: number;
}

export interface LineOptions {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** 1 by default. */
  width?: number;
  /** The theme's `text` by default. */
  color?: Color;
}

/**
 * A ring, or a part of one: what lies between `inner` and `outer` from the
 * centre, from the angle `start` through `sweep` radians (0 points right,
 * angles grow clockwise, a negative sweep goes counter-clockwise). A pie
 * slice has `inner` 0; a whole ring sweeps `2 * Math.PI`.
 */
export interface ArcOptions {
  cx: number;
  cy: number;
  /** 0 by default: a pie slice. */
  inner?: number;
  outer: number;
  start: number;
  sweep: number;
  /** The theme's `text` by default. */
  color?: Color;
}

export interface PathOptions {
  path: PathLike;
  fill?: Color;
  /** Which parts are inside where figures overlap; `"nonzero"` by default. */
  fillRule?: tessoa.canvas.FillRule;
  /** A line along the path, centred on it; butt ends and mitred corners by default. */
  stroke?: { width: number; color?: Color; cap?: tessoa.canvas.LineCap; join?: tessoa.canvas.LineJoin };
}

export interface TextOptions {
  x: number;
  y: number;
  /** One line, at most 4 KiB. */
  text: string | number;
  /** 12 by default; at most 1000. */
  size?: number;
  /** The theme's `text` by default. */
  color?: Color;
  /** Where `x` is on the line; `"left"` by default. */
  alignX?: tessoa.canvas.AlignX;
  /** Where `y` is on the line; `"baseline"` by default. */
  alignY?: tessoa.canvas.AlignY;
  weight?: tessoa.canvas.FontWeight;
  /** Digits of one width, so that numbers in a column line up. */
  mono?: boolean;
}

export interface ImageOptions {
  x: number;
  y: number;
  w: number;
  h: number;
  /** A file of the plugin, `"images/logo.png"`, or the number `tessoa.images.add` returned. Not a canvas. */
  src: string | number;
}

export interface IconOptions {
  x: number;
  y: number;
  /** The side of the square; 16 by default. */
  size?: number;
  name: tessoa.pages.IconName;
  /** The theme's `text` by default. */
  color?: Color;
}

/** A rectangle, as `clip` and `hit` take it. */
export interface AreaOptions {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The shape of a hit area: exactly one of these. */
export type HitShapeOptions =
  | { rect: AreaOptions }
  | { circle: { cx: number; cy: number; r: number } }
  | { arc: { cx: number; cy: number; inner?: number; outer: number; start: number; sweep: number } }
  | { line: { x1: number; y1: number; x2: number; y2: number; width?: number } }
  | { path: PathLike };

export type HitOptions = HitShapeOptions & {
  /** Names the area in events, at most 128 bytes. Several areas may share one. */
  id: string;
  /** A line tessoa shows while the pointer rests on the area, at most 1 KiB. */
  tooltip?: string;
  /** The pointer's shape over the area; the arrow by default. */
  cursor?: tessoa.canvas.Cursor;
};

/**
 * Builds a drawing, one command per call, each written as one object. Later
 * commands paint over earlier ones; later hit areas are on top. Coordinates
 * are canvas pixels from the top left corner, `y` growing down.
 */
export class Painter {
  /** The commands so far, as the interface takes them. */
  readonly ops: tessoa.canvas.Op[];
  /** Whether `wantMove` was called. */
  readonly wantsMove: boolean;
  /**
   * Send `move` events while the pointer moves over the canvas without a
   * button held. Most canvases do without: entering and leaving hit areas,
   * clicks, drags and the wheel arrive all the same.
   */
  wantMove(): void;
  /** Add a command as the interface spells it. */
  push(op: tessoa.canvas.Op): void;
  rect(o: RectOptions): void;
  circle(o: CircleOptions): void;
  /** A straight line with round ends. */
  line(o: LineOptions): void;
  arc(o: ArcOptions): void;
  /** Lines and curves, filled, stroked or both; at most 10,000 segments. */
  path(o: PathOptions): void;
  /** One line of text in tessoa's font. */
  text(o: TextOptions): void;
  /** An image, whole and keeping its shape, as large as fits and centred. */
  image(o: ImageOptions): void;
  /** An icon of tessoa's set, in a square of `size` from its top left corner. */
  icon(o: IconOptions): void;
  /** Paint what `inside` draws only within the rectangle. Clips nest; hit areas are not clipped. */
  clip(area: AreaOptions, inside: (g: Painter) => void): void;
  /** An area the pointer can be over, named `id` in events. It paints nothing. */
  hit(o: HitOptions): void;
}

/** A canvas of the plugin, kept in the page's state. */
export class Canvas {
  /** The canvas's number, as `onCanvas` names it; undefined when tessoa cannot paint canvases. */
  readonly id: number | undefined;
  /** Whether tessoa paints this canvas. */
  readonly supported: boolean;
  /** Whether `canvas`, the number `onCanvas` receives, is this canvas. */
  is(canvas: number): boolean;
  /**
   * Replace what the canvas shows with what `paint` draws (or a `Painter`
   * filled beforehand), on `width` by `height` canvas pixels, from 1 to
   * 16384. The node scales it to fit as it would an image of that size.
   * Shows without a render. At most 20,000 commands, 2,000 of them text and
   * 5,000 hit areas, 1 MiB in all. Throws a `CanvasError` when tessoa
   * refuses the drawing; the canvas then keeps what it showed.
   */
  draw(width: number, height: number, paint: ((g: Painter) => void) | Painter): void;
  /** Remove the canvas, in the page's `close`. */
  remove(): void;
}

/**
 * Make a canvas, in the page's `open`: one per page, never one per render;
 * remove it in `close`. A plugin has at most 64 at a time. With a tessoa
 * that cannot paint canvases it makes one that draws nothing.
 */
export function canvas(): Canvas;

/** The attributes of `CanvasView`: those of an image node, with the canvas in place of `src`. */
export type CanvasViewProps = Omit<tessoa.pages.ImageAttributes, "src"> & { canvas: Canvas };

/**
 * The node that shows a canvas: `<CanvasView key="chart" canvas={s.chart} />`,
 * sized and fitted like an image. When tessoa cannot paint canvases, a line
 * of text that says so.
 */
export function CanvasView(props: CanvasViewProps): tessoa.pages.Element;

/** What `onCanvas` receives. */
export type CanvasEvent = tessoa.pages.CanvasEvent;
