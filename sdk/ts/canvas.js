// The canvas painter of @tessoa/plugin-sdk: `import { canvas, CanvasView }
// from "@tessoa/plugin-sdk/canvas"`.
//
// A canvas is a picture a page draws with commands and tessoa paints with its
// own renderer, sharp at any scale and in the theme's colours. The engine
// offers the commands as the interface spells them (`tessoa.canvas.draw(id,
// w, h, wantMove, [{ rect: { x, y, w, h, radius, paint: { fill: { token:
// "accent" } } } }])`); this file writes them from one object per command,
// with defaults, colours as names or "#rrggbb", and paths built by method
// calls. It is bundled with the plugin's own code, like the JSX runtime, so
// it works with whatever runner the user has.
//
// The canvas shows in an image node by its number. With a tessoa older than
// 0.33.2 the engine answers `unsupported`: `canvas()` then makes a canvas
// that draws nothing, and `CanvasView` shows a line asking for a newer
// tessoa instead of an empty frame.

import { jsx } from "./jsx-runtime.js";

/** The names of the theme's colours. */
export const THEME_COLORS = Object.freeze(["background", "surface", "border", "text", "text-dim", "accent", "danger"]);

const UNSUPPORTED = {
  en: "This drawing needs tessoa 0.33.2 or later.",
  zh: "此处的图需要 tessoa 0.33.2 或更新版本。",
  ja: "この図を表示するには tessoa 0.33.2 以降が必要です。",
  de: "Diese Zeichnung braucht tessoa 0.33.2 oder neuer.",
};

function language() {
  try {
    const l = tessoa.ui.language();
    return Object.prototype.hasOwnProperty.call(UNSUPPORTED, l) ? l : "en";
  } catch (_) {
    return "en";
  }
}

function alpha(opacity) {
  const o = Number(opacity);
  if (Number.isNaN(o)) return 0;
  return Math.round(Math.min(1, Math.max(0, o)) * 255);
}

/**
 * A colour of the theme by name, at an opacity from 0 to 1 when one is
 * given: `token("accent", 0.4)` is the accent, faint.
 */
export function token(name, opacity) {
  if (typeof name !== "string") throw new TypeError("token: the name of a theme colour is text, such as \"accent\"");
  return opacity === undefined ? { token: name } : { tokenAlpha: [name, alpha(opacity)] };
}

function hex(text, what) {
  let h = text.slice(1);
  if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join("");
  if (!/^[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(h)) {
    throw new TypeError(`${what}: ${JSON.stringify(text)} is not a colour; write "#rrggbb" or "#rrggbbaa"`);
  }
  if (h.length === 6) h += "ff";
  return { rgba: parseInt(h, 16) >>> 0 };
}

/** A colour as the interface takes it, from a name, "#rrggbb" or a colour already written that way. */
function color(value, what) {
  if (typeof value === "string") return value.startsWith("#") ? hex(value, what) : { token: value };
  if (value && typeof value === "object" && ("rgba" in value || "token" in value || "tokenAlpha" in value)) return value;
  throw new TypeError(`${what}: a colour is a theme colour's name such as "accent", "#rrggbb", or token(name, opacity)`);
}

function colorOr(value, what) {
  return value === undefined || value === null ? { token: "text" } : color(value, what);
}

function maybeColor(value, what) {
  return value === undefined || value === null ? undefined : color(value, what);
}

function num(value, fallback) {
  return value === undefined || value === null ? fallback : Number(value);
}

function xy(point, what) {
  if (Array.isArray(point)) return [Number(point[0]), Number(point[1])];
  if (point && typeof point === "object") return [Number(point.x), Number(point.y)];
  throw new TypeError(`${what}: a point is [x, y] or { x, y }`);
}

/**
 * Lines and curves, for `path` and the `path` of `hit`. Start each figure
 * with `moveTo`; the methods chain: `new Path().moveTo(0, 0).lineTo(10, 5)`.
 */
export class Path {
  constructor() {
    /** The segments, as the interface has them. */
    this.segs = [];
  }

  /** Straight lines through the points, `[x, y]` or `{ x, y }`, in order. */
  static polyline(points) {
    const p = new Path();
    let first = true;
    for (const point of points) {
      const [x, y] = xy(point, "Path.polyline");
      if (first) p.moveTo(x, y);
      else p.lineTo(x, y);
      first = false;
    }
    return p;
  }

  /** Straight lines through the points and back to the first. */
  static polygon(points) {
    const p = Path.polyline(points);
    if (p.segs.length) p.close();
    return p;
  }

  /** Start a figure at the point, without drawing. */
  moveTo(x, y) {
    this.segs.push({ moveTo: { x: Number(x), y: Number(y) } });
    return this;
  }

  /** A straight line to the point. */
  lineTo(x, y) {
    this.segs.push({ lineTo: { x: Number(x), y: Number(y) } });
    return this;
  }

  /** A curve to `x`, `y` bent towards the control point `cx`, `cy`. */
  quadTo(cx, cy, x, y) {
    this.segs.push({ quadTo: { cx: Number(cx), cy: Number(cy), x: Number(x), y: Number(y) } });
    return this;
  }

  /** A curve to `x`, `y` bent towards two control points. */
  cubicTo(c1x, c1y, c2x, c2y, x, y) {
    this.segs.push({
      cubicTo: { c1x: Number(c1x), c1y: Number(c1y), c2x: Number(c2x), c2y: Number(c2y), x: Number(x), y: Number(y) },
    });
    return this;
  }

  /** Part of an ellipse to `x`, `y`, as SVG's `A` command draws it. */
  arcTo({ rx, ry, rotation, largeArc, clockwise, x, y }) {
    this.segs.push({
      arcTo: {
        rx: Number(rx),
        ry: Number(ry),
        rotation: num(rotation, 0),
        largeArc: Boolean(largeArc),
        clockwise: Boolean(clockwise),
        x: Number(x),
        y: Number(y),
      },
    });
    return this;
  }

  /** Close the figure with a straight line back to its start. */
  close() {
    this.segs.push({ close: true });
    return this;
  }
}

function segsOf(path, what) {
  if (path instanceof Path) return path.segs.slice();
  if (typeof path === "function") {
    const p = new Path();
    path(p);
    return p.segs;
  }
  if (Array.isArray(path)) return path.slice();
  throw new TypeError(`${what}: path is a Path, a function that builds one, or a list of segments`);
}

function paint(o, what) {
  return {
    fill: maybeColor(o.fill, `${what}.fill`),
    outline: o.outline ? { width: Number(o.outline.width), color: colorOr(o.outline.color, `${what}.outline.color`) } : undefined,
    shadow: o.shadow
      ? { offset: num(o.shadow.offset, 0), blur: num(o.shadow.blur, 0), color: colorOr(o.shadow.color, `${what}.shadow.color`) }
      : undefined,
  };
}

const HIT_SHAPES = ["rect", "circle", "arc", "line", "path"];

/**
 * Builds a drawing, one command per call, each written as one object:
 * `g.rect({ x: 0, y: 0, w: 40, h: 20, radius: 4, fill: "accent" })`.
 * A colour is a theme colour's name, "#rrggbb", "#rrggbbaa" or `token(name,
 * opacity)`; one left out is the theme's `text`. A shape without `fill` or
 * an outline paints nothing.
 */
export class Painter {
  constructor() {
    /** The commands so far, as the interface takes them. */
    this.ops = [];
    /** Whether `wantMove` was called. */
    this.wantsMove = false;
  }

  /**
   * Send `move` events while the pointer moves over the canvas without a
   * button held. Most canvases do without.
   */
  wantMove() {
    this.wantsMove = true;
  }

  /** Add a command as the interface spells it. */
  push(op) {
    this.ops.push(op);
  }

  /** A rectangle. */
  rect(o) {
    this.ops.push({
      rect: { x: num(o.x, 0), y: num(o.y, 0), w: num(o.w, 0), h: num(o.h, 0), radius: num(o.radius, 0), paint: paint(o, "rect") },
    });
  }

  /** A circle. */
  circle(o) {
    this.ops.push({ circle: { cx: num(o.cx, 0), cy: num(o.cy, 0), r: num(o.r, 0), paint: paint(o, "circle") } });
  }

  /** A straight line with round ends. */
  line(o) {
    this.ops.push({
      line: {
        x1: num(o.x1, 0),
        y1: num(o.y1, 0),
        x2: num(o.x2, 0),
        y2: num(o.y2, 0),
        width: num(o.width, 1),
        color: colorOr(o.color, "line.color"),
      },
    });
  }

  /** A ring or a part of one; a pie slice has `inner` 0. */
  arc(o) {
    this.ops.push({
      arc: {
        cx: num(o.cx, 0),
        cy: num(o.cy, 0),
        inner: num(o.inner, 0),
        outer: num(o.outer, 0),
        start: num(o.start, 0),
        sweep: num(o.sweep, 0),
        color: colorOr(o.color, "arc.color"),
      },
    });
  }

  /** Lines and curves, filled, stroked or both. */
  path(o) {
    const s = o.stroke;
    this.ops.push({
      path: {
        segs: segsOf(o.path, "path"),
        fill: maybeColor(o.fill, "path.fill"),
        fillRule: o.fillRule === undefined ? "nonzero" : o.fillRule,
        stroke: s
          ? {
              width: num(s.width, 1),
              color: colorOr(s.color, "path.stroke.color"),
              cap: s.cap === undefined ? "butt" : s.cap,
              join: s.join === undefined ? "miter" : s.join,
            }
          : undefined,
      },
    });
  }

  /** One line of text. */
  text(o) {
    this.ops.push({
      text: {
        x: num(o.x, 0),
        y: num(o.y, 0),
        text: String(o.text),
        size: num(o.size, 12),
        color: colorOr(o.color, "text.color"),
        alignX: o.alignX === undefined ? "left" : o.alignX,
        alignY: o.alignY === undefined ? "baseline" : o.alignY,
        weight: o.weight === undefined ? "normal" : o.weight,
        mono: Boolean(o.mono),
      },
    });
  }

  /** An image of the plugin, by path, or one it added, by number. */
  image(o) {
    const src = typeof o.src === "number" ? { added: o.src } : typeof o.src === "string" ? { file: o.src } : o.src;
    this.ops.push({ image: { x: num(o.x, 0), y: num(o.y, 0), w: num(o.w, 0), h: num(o.h, 0), src } });
  }

  /** An icon of tessoa's set. */
  icon(o) {
    this.ops.push({
      icon: { x: num(o.x, 0), y: num(o.y, 0), size: num(o.size, 16), name: String(o.name), color: colorOr(o.color, "icon.color") },
    });
  }

  /** Paint what `inside` draws only within the rectangle. Clips nest; hit areas are not clipped. */
  clip(area, inside) {
    this.ops.push({ clipPush: { x: num(area.x, 0), y: num(area.y, 0), w: num(area.w, 0), h: num(area.h, 0) } });
    try {
      inside(this);
    } finally {
      this.ops.push({ clipPop: true });
    }
  }

  /**
   * An area the pointer can be over, named `id` in events: one of `rect`,
   * `circle`, `arc`, `line` or `path`. It paints nothing.
   */
  hit(o) {
    const given = HIT_SHAPES.filter((k) => o[k] !== undefined);
    if (given.length !== 1) {
      throw new TypeError(`hit ${JSON.stringify(o.id)}: give exactly one of ${HIT_SHAPES.join(", ")}; it has ${given.length ? given.join(", ") : "none"}`);
    }
    const kind = given[0];
    const v = o[kind];
    let shape;
    switch (kind) {
      case "rect":
        shape = { rect: { x: num(v.x, 0), y: num(v.y, 0), w: num(v.w, 0), h: num(v.h, 0) } };
        break;
      case "circle":
        shape = { circle: { cx: num(v.cx, 0), cy: num(v.cy, 0), r: num(v.r, 0) } };
        break;
      case "arc":
        shape = {
          arc: { cx: num(v.cx, 0), cy: num(v.cy, 0), inner: num(v.inner, 0), outer: num(v.outer, 0), start: num(v.start, 0), sweep: num(v.sweep, 0) },
        };
        break;
      case "line":
        shape = { line: { x1: num(v.x1, 0), y1: num(v.y1, 0), x2: num(v.x2, 0), y2: num(v.y2, 0), width: num(v.width, 1) } };
        break;
      default:
        shape = { path: segsOf(v, "hit.path") };
    }
    this.ops.push({ hit: { id: String(o.id), shape, tooltip: o.tooltip === undefined ? undefined : String(o.tooltip), cursor: o.cursor } });
  }
}

/** A canvas of the plugin; `canvas()` makes one. */
export class Canvas {
  constructor(id) {
    /** The canvas's number, as `onCanvas` names it; undefined when tessoa cannot paint canvases. */
    this.id = id;
  }

  /** Whether tessoa paints this canvas. */
  get supported() {
    return this.id !== undefined;
  }

  /** Whether `canvas`, the number `onCanvas` receives, is this canvas. */
  is(canvas) {
    return this.id !== undefined && canvas === this.id;
  }

  /**
   * Replace what the canvas shows with what `paint` draws (or a `Painter`
   * filled beforehand), on `width` by `height` canvas pixels. Shows without
   * a render. Throws a `CanvasError` when tessoa refuses the drawing; the
   * canvas then keeps what it showed.
   */
  draw(width, height, paint) {
    if (this.id === undefined) return;
    let painter = paint;
    if (typeof paint === "function") {
      painter = new Painter();
      paint(painter);
    } else if (!(paint instanceof Painter)) {
      throw new TypeError("Canvas.draw: draw with a function that receives the painter, or a Painter");
    }
    tessoa.canvas.draw(this.id, width, height, painter.wantsMove, painter.ops);
  }

  /** Remove the canvas, in the page's `close`. Nodes that still show it show an empty frame. */
  remove() {
    if (this.id === undefined) return;
    tessoa.canvas.remove(this.id);
    this.id = undefined;
  }
}

/**
 * Make a canvas, in the page's `open`: one per page, never one per render;
 * remove it in `close`. A plugin has at most 64 at a time. With a tessoa
 * that cannot paint canvases it makes one that draws nothing.
 */
export function canvas() {
  if (!tessoa.canvas) return new Canvas(undefined);
  try {
    return new Canvas(tessoa.canvas.create());
  } catch (e) {
    if (e && e.kind === "unsupported") return new Canvas(undefined);
    throw e;
  }
}

/**
 * The node that shows a canvas: `<CanvasView key="chart" canvas={s.chart} />`,
 * with the attributes of an image node (`w`, `h`, `fit`, `alt`, `grow`,
 * `tooltip`, ...). When tessoa cannot paint canvases, a line of text that
 * says so.
 */
export function CanvasView(props) {
  const { canvas: c, children: _children, ...rest } = props || {};
  if (!(c instanceof Canvas)) throw new TypeError("CanvasView: canvas is what canvas() returned");
  if (c.id === undefined) return jsx("text", { tone: "dim", children: UNSUPPORTED[language()] });
  return jsx("image", { ...rest, src: c.id });
}
