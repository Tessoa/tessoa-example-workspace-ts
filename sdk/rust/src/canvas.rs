//! Canvases: pictures a page draws with commands, which tessoa paints with
//! its own renderer, sharp at any scale and in the colours of the theme.
//! Needs the SDK's `pages` feature, and tessoa 0.33.2 or later to show.
//!
//! A page keeps a [`Canvas`], draws it with a [`Painter`] and puts
//! [`Canvas::node`] in its tree; what the user does on it reaches
//! [`crate::pages::Page::canvas_event`]:
//!
//! ```ignore
//! use tessoa_plugin_sdk::canvas::{Canvas, CanvasEvent, Cursor, token};
//! use tessoa_plugin_sdk::pages::*;
//!
//! struct Chart {
//!     canvas: Canvas,
//!     hovered: Option<String>,
//! }
//!
//! impl Chart {
//!     fn draw(&self) {
//!         let _ = self.canvas.draw(320.0, 200.0, |g| {
//!             for (i, v) in [3.0, 7.0, 5.0].into_iter().enumerate() {
//!                 let id = format!("bar-{i}");
//!                 let (x, h) = (20.0 + i as f32 * 60.0, v * 20.0);
//!                 let lit = self.hovered.as_deref() == Some(id.as_str());
//!                 g.rect(x, 180.0 - h, 40.0, h)
//!                     .radius(3.0)
//!                     .fill(token("accent").opacity(if lit { 1.0 } else { 0.6 }));
//!                 g.hit_rect(&id, x, 180.0 - h, 40.0, h).tooltip(v.to_string()).cursor(Cursor::Pointer);
//!             }
//!         });
//!     }
//! }
//!
//! impl Page for Chart {
//!     fn open(_page: PageId, _state: Option<Vec<u8>>, _args: Option<Vec<u8>>) -> Self {
//!         let chart = Chart { canvas: Canvas::create().expect("a canvas"), hovered: None };
//!         chart.draw();
//!         chart
//!     }
//!
//!     fn render(&self) -> Node {
//!         col([self.canvas.node().key("chart")])
//!     }
//!
//!     fn canvas_event(&mut self, _canvas: u64, event: CanvasEvent) -> Result<bool, String> {
//!         match event {
//!             CanvasEvent::Enter(id) => self.hovered = Some(id),
//!             CanvasEvent::Leave(_) => self.hovered = None,
//!             _ => return Ok(false),
//!         }
//!         self.draw();
//!         Ok(false) // only the canvas changed: no render
//!     }
//! }
//! ```
//!
//! The painter's methods add one command each and return a small builder
//! for the rest of it: `g.rect(x, y, w, h).radius(4.0).fill(token("accent"))`.
//! A shape without `fill` or an outline paints nothing. A colour left out
//! is the theme's `text`. Coordinates are canvas pixels from the top left
//! corner, `y` growing down; angles are radians, 0 pointing right and
//! growing clockwise. Later commands paint over earlier ones; later hit
//! areas are on top of earlier ones.
//!
//! The commands as the interface defines them ([`Op`] and the rest) are
//! re-exported here, with [`create`], [`draw`] and [`remove`], for a plugin
//! that builds them itself.

pub use crate::raw::canvas::{
    AlignX, AlignY, ArcArea, ArcOp, ArcSeg, Area, CircleArea, CircleOp, Color, CubicSeg, Cursor, Error, FillRule,
    FontWeight, HitOp, HitShape, IconOp, ImageOp, ImageSrc, LineArea, LineCap, LineJoin, LineOp, Op, Outline, Paint,
    PathOp, PathSeg, Point, QuadSeg, RectOp, Shadow, Stroke, TextOp,
};
pub use crate::raw::canvas_events::{CanvasEvent, MouseButton, Pointer, WheelEvent};

use crate::pages::Node;

/// Make a canvas and return its number. It shows nothing until it is
/// drawn. A plugin has at most 64 canvases at a time. [`Canvas::create`]
/// is the usual way.
pub fn create() -> Result<u64, Error> {
    crate::raw::canvas::create()
}

/// Replace what a canvas shows: `width` by `height` canvas pixels, and
/// the commands, painted in their order. With `want_move` the canvas
/// sends `Move` events. At most 20,000 commands, 2,000 of them text and
/// 5,000 hit areas, and 1 MiB in all; a drawing that breaks a rule is
/// refused whole. [`Canvas::draw`] is the usual way.
pub fn draw(id: u64, width: f32, height: f32, want_move: bool, ops: &[Op]) -> Result<(), Error> {
    crate::raw::canvas::draw(id, width, height, want_move, ops)
}

/// Remove a canvas. Nodes that still name it show an empty frame.
pub fn remove(id: u64) {
    crate::raw::canvas::remove(id)
}

// ---- Colours ----------------------------------------------------------------

/// The names of the theme's colours, for [`token`]. tessoa looks them up
/// when it paints, so a canvas follows a change of theme, or of the
/// plugin's `[theme]`, without being drawn again.
pub const THEME_COLORS: [&str; 7] = [
    "background",
    "surface",
    "border",
    "text",
    "text-dim",
    "accent",
    "danger",
];

/// A colour of the theme by name: `background`, `surface`, `border`, `text`,
/// `text-dim`, `accent` or `danger`. `token("accent").opacity(0.4)` is the
/// same colour, faint.
pub fn token(name: &str) -> Color {
    Color::Token(name.to_string())
}

/// An opaque colour, `0xrrggbb`: `rgb(0x2f6fdf)` is a blue.
pub fn rgb(rgb: u32) -> Color {
    Color::Rgba((rgb << 8) | 0xff)
}

/// A colour with its opacity, `0xrrggbbaa`: `rgba(0x2f6fdf40)` is a faint
/// blue.
pub fn rgba(rgba: u32) -> Color {
    Color::Rgba(rgba)
}

impl Color {
    /// The same colour at an opacity from 0 (none) to 1 (opaque), in place
    /// of the one it had.
    pub fn opacity(self, opacity: f32) -> Color {
        let a = if opacity.is_nan() {
            0
        } else {
            (opacity.clamp(0.0, 1.0) * 255.0).round() as u8
        };
        match self {
            Color::Rgba(c) => Color::Rgba((c & 0xffff_ff00) | u32::from(a)),
            Color::Token(name) | Color::TokenAlpha((name, _)) => Color::TokenAlpha((name, a)),
        }
    }
}

fn default_color() -> Color {
    token("text")
}

fn no_paint() -> Paint {
    Paint {
        fill: None,
        outline: None,
        shadow: None,
    }
}

// ---- Paths ------------------------------------------------------------------

/// Lines and curves, for [`Painter::path`] and [`Painter::hit_path`]. Start
/// each figure with `move_to`; the methods chain:
///
/// ```ignore
/// g.path(Path::new().move_to(0.0, 50.0).cubic_to(30.0, 0.0, 70.0, 100.0, 100.0, 50.0))
///     .stroke(2.0, token("accent"));
/// ```
#[derive(Debug, Clone, Default, PartialEq)]
pub struct Path {
    segs: Vec<PathSeg>,
}

impl Path {
    /// An empty path.
    pub fn new() -> Path {
        Path::default()
    }

    /// Straight lines through the points, in order: a line chart.
    pub fn polyline(points: impl IntoIterator<Item = (f32, f32)>) -> Path {
        let mut path = Path::new();
        for (i, (x, y)) in points.into_iter().enumerate() {
            if i == 0 {
                path.move_to(x, y);
            } else {
                path.line_to(x, y);
            }
        }
        path
    }

    /// Straight lines through the points and back to the first: a closed
    /// shape.
    pub fn polygon(points: impl IntoIterator<Item = (f32, f32)>) -> Path {
        let mut path = Path::polyline(points);
        if !path.segs.is_empty() {
            path.close();
        }
        path
    }

    /// Start a figure at the point, without drawing.
    pub fn move_to(&mut self, x: f32, y: f32) -> &mut Path {
        self.segs.push(PathSeg::MoveTo(Point { x, y }));
        self
    }

    /// A straight line to the point.
    pub fn line_to(&mut self, x: f32, y: f32) -> &mut Path {
        self.segs.push(PathSeg::LineTo(Point { x, y }));
        self
    }

    /// A curve to `x`, `y` bent towards the control point `cx`, `cy`.
    pub fn quad_to(&mut self, cx: f32, cy: f32, x: f32, y: f32) -> &mut Path {
        self.segs.push(PathSeg::QuadTo(QuadSeg { cx, cy, x, y }));
        self
    }

    /// A curve to `x`, `y` bent towards two control points.
    pub fn cubic_to(&mut self, c1x: f32, c1y: f32, c2x: f32, c2y: f32, x: f32, y: f32) -> &mut Path {
        self.segs.push(PathSeg::CubicTo(CubicSeg {
            c1x,
            c1y,
            c2x,
            c2y,
            x,
            y,
        }));
        self
    }

    /// Part of an ellipse to `x`, `y`, as SVG's `A` command draws it:
    /// radii `rx` and `ry`, the ellipse turned by `rotation` radians, the
    /// longer of the two arcs with `large_arc`, the one that turns clockwise
    /// with `clockwise`.
    #[allow(clippy::too_many_arguments)]
    pub fn arc_to(
        &mut self,
        rx: f32,
        ry: f32,
        rotation: f32,
        large_arc: bool,
        clockwise: bool,
        x: f32,
        y: f32,
    ) -> &mut Path {
        self.segs.push(PathSeg::ArcTo(ArcSeg {
            rx,
            ry,
            rotation,
            large_arc,
            clockwise,
            x,
            y,
        }));
        self
    }

    /// Close the figure with a straight line back to its start.
    pub fn close(&mut self) -> &mut Path {
        self.segs.push(PathSeg::Close);
        self
    }

    /// The segments, as the interface has them.
    pub fn segs(&self) -> &[PathSeg] {
        &self.segs
    }
}

// ---- The painter ------------------------------------------------------------

/// Builds a drawing, one command at a time, for [`Canvas::draw`]. Each
/// method adds a command and returns a builder for the rest of it, so the
/// options chain: `g.text(10.0, 20.0, "Total").size(14.0).bold()`.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct Painter {
    ops: Vec<Op>,
    want_move: bool,
}

impl Painter {
    /// An empty drawing.
    pub fn new() -> Painter {
        Painter::default()
    }

    /// Send [`CanvasEvent::Move`] while the pointer moves over the canvas
    /// without a button held. Most canvases do without: entering and leaving
    /// hit areas, clicks, drags and the wheel arrive all the same.
    pub fn want_move(&mut self) {
        self.want_move = true;
    }

    /// Whether [`Painter::want_move`] was called.
    pub fn wants_move(&self) -> bool {
        self.want_move
    }

    /// The commands so far, in order.
    pub fn ops(&self) -> &[Op] {
        &self.ops
    }

    /// The commands, taken out of the painter.
    pub fn into_ops(self) -> Vec<Op> {
        self.ops
    }

    /// Add a command as the interface defines it.
    pub fn push(&mut self, op: Op) {
        self.ops.push(op);
    }

    /// A rectangle. Without [`RectCmd::fill`] or [`RectCmd::outline`] it
    /// paints nothing.
    pub fn rect(&mut self, x: f32, y: f32, w: f32, h: f32) -> RectCmd<'_> {
        self.ops.push(Op::Rect(RectOp {
            x,
            y,
            w,
            h,
            radius: 0.0,
            paint: no_paint(),
        }));
        let Some(Op::Rect(op)) = self.ops.last_mut() else {
            unreachable!()
        };
        RectCmd(op)
    }

    /// A circle. Without [`CircleCmd::fill`] or [`CircleCmd::outline`] it
    /// paints nothing.
    pub fn circle(&mut self, cx: f32, cy: f32, r: f32) -> CircleCmd<'_> {
        self.ops.push(Op::Circle(CircleOp {
            cx,
            cy,
            r,
            paint: no_paint(),
        }));
        let Some(Op::Circle(op)) = self.ops.last_mut() else {
            unreachable!()
        };
        CircleCmd(op)
    }

    /// A straight line with round ends, 1 pixel wide.
    pub fn line(&mut self, x1: f32, y1: f32, x2: f32, y2: f32) -> LineCmd<'_> {
        self.ops.push(Op::Line(LineOp {
            x1,
            y1,
            x2,
            y2,
            width: 1.0,
            color: default_color(),
        }));
        let Some(Op::Line(op)) = self.ops.last_mut() else {
            unreachable!()
        };
        LineCmd(op)
    }

    /// A ring or a part of one: what lies between `inner` and `outer` from
    /// the centre, from the angle `start` through `sweep` radians (negative
    /// goes counter-clockwise). A pie slice has `inner` 0; a whole ring
    /// sweeps `2π`.
    #[allow(clippy::too_many_arguments)]
    pub fn arc(&mut self, cx: f32, cy: f32, inner: f32, outer: f32, start: f32, sweep: f32) -> ArcCmd<'_> {
        self.ops.push(Op::Arc(ArcOp {
            cx,
            cy,
            inner,
            outer,
            start,
            sweep,
            color: default_color(),
        }));
        let Some(Op::Arc(op)) = self.ops.last_mut() else {
            unreachable!()
        };
        ArcCmd(op)
    }

    /// Lines and curves. Without [`PathCmd::fill`] or [`PathCmd::stroke`]
    /// it paints nothing. At most 10,000 segments.
    pub fn path(&mut self, path: &Path) -> PathCmd<'_> {
        self.ops.push(Op::Path(PathOp {
            segs: path.segs.clone(),
            fill: None,
            fill_rule: FillRule::Nonzero,
            stroke: None,
        }));
        let Some(Op::Path(op)) = self.ops.last_mut() else {
            unreachable!()
        };
        PathCmd(op)
    }

    /// One line of text, at most 4 KiB, 12 pixels high, its left end at
    /// `x` and its baseline at `y` unless [`TextCmd::align`] says otherwise.
    pub fn text(&mut self, x: f32, y: f32, text: impl Into<String>) -> TextCmd<'_> {
        self.ops.push(Op::Text(TextOp {
            x,
            y,
            text: text.into(),
            size: 12.0,
            color: default_color(),
            align_x: AlignX::Left,
            align_y: AlignY::Baseline,
            weight: FontWeight::Normal,
            mono: false,
        }));
        let Some(Op::Text(op)) = self.ops.last_mut() else {
            unreachable!()
        };
        TextCmd(op)
    }

    /// An image, whole and keeping its shape, as large as fits the
    /// rectangle and centred in it: a file of the plugin
    /// (`ImageSrc::File("images/logo.png".into())`) or one it added with
    /// [`crate::images::add`] (`ImageSrc::Added(id)`). Not a canvas.
    pub fn image(&mut self, x: f32, y: f32, w: f32, h: f32, src: ImageSrc) {
        self.ops.push(Op::Image(ImageOp { x, y, w, h, src }));
    }

    /// An icon of tessoa's set, by the names a button takes, in a square of
    /// `size` from its top left corner.
    pub fn icon(&mut self, x: f32, y: f32, size: f32, name: &str) -> IconCmd<'_> {
        self.ops.push(Op::Icon(IconOp {
            x,
            y,
            size,
            name: name.to_string(),
            color: default_color(),
        }));
        let Some(Op::Icon(op)) = self.ops.last_mut() else {
            unreachable!()
        };
        IconCmd(op)
    }

    /// Paint what `inside` draws only within the rectangle. Clips nest.
    /// Hit areas are not clipped.
    pub fn clip(&mut self, x: f32, y: f32, w: f32, h: f32, inside: impl FnOnce(&mut Painter)) {
        self.ops.push(Op::ClipPush(Area { x, y, w, h }));
        inside(self);
        self.ops.push(Op::ClipPop);
    }

    fn hit(&mut self, id: &str, shape: HitShape) -> HitCmd<'_> {
        self.ops.push(Op::Hit(HitOp {
            id: id.to_string(),
            shape,
            tooltip: None,
            cursor: None,
        }));
        let Some(Op::Hit(op)) = self.ops.last_mut() else {
            unreachable!()
        };
        HitCmd(op)
    }

    /// A hit area: a rectangle the pointer can be over, named `id` in
    /// events. It paints nothing.
    pub fn hit_rect(&mut self, id: &str, x: f32, y: f32, w: f32, h: f32) -> HitCmd<'_> {
        self.hit(id, HitShape::Rect(Area { x, y, w, h }))
    }

    /// A hit area: a disc.
    pub fn hit_circle(&mut self, id: &str, cx: f32, cy: f32, r: f32) -> HitCmd<'_> {
        self.hit(id, HitShape::Circle(CircleArea { cx, cy, r }))
    }

    /// A hit area: a part of a ring, as [`Painter::arc`] draws it.
    #[allow(clippy::too_many_arguments)]
    pub fn hit_arc(
        &mut self,
        id: &str,
        cx: f32,
        cy: f32,
        inner: f32,
        outer: f32,
        start: f32,
        sweep: f32,
    ) -> HitCmd<'_> {
        self.hit(
            id,
            HitShape::Arc(ArcArea {
                cx,
                cy,
                inner,
                outer,
                start,
                sweep,
            }),
        )
    }

    /// A hit area: the points less than `width / 2` from a straight line,
    /// such as a thin line drawn with a wider area to aim at.
    #[allow(clippy::too_many_arguments)]
    pub fn hit_line(&mut self, id: &str, x1: f32, y1: f32, x2: f32, y2: f32, width: f32) -> HitCmd<'_> {
        self.hit(id, HitShape::Line(LineArea { x1, y1, x2, y2, width }))
    }

    /// A hit area: inside the path, by the `nonzero` rule.
    pub fn hit_path(&mut self, id: &str, path: &Path) -> HitCmd<'_> {
        self.hit(id, HitShape::Path(path.segs.clone()))
    }
}

/// The rest of a rectangle: [`Painter::rect`].
pub struct RectCmd<'a>(&'a mut RectOp);

impl RectCmd<'_> {
    /// The radius of the corners, at most half the shorter side.
    pub fn radius(self, radius: f32) -> Self {
        self.0.radius = radius;
        self
    }

    /// Fill it.
    pub fn fill(self, color: Color) -> Self {
        self.0.paint.fill = Some(color);
        self
    }

    /// A line `width` wide along the inside of the edge, as a CSS `border`.
    pub fn outline(self, width: f32, color: Color) -> Self {
        self.0.paint.outline = Some(Outline { width, color });
        self
    }

    /// A soft shadow `offset` below, fading out over `blur`.
    pub fn shadow(self, offset: f32, blur: f32, color: Color) -> Self {
        self.0.paint.shadow = Some(Shadow { offset, blur, color });
        self
    }
}

/// The rest of a circle: [`Painter::circle`].
pub struct CircleCmd<'a>(&'a mut CircleOp);

impl CircleCmd<'_> {
    /// Fill it.
    pub fn fill(self, color: Color) -> Self {
        self.0.paint.fill = Some(color);
        self
    }

    /// A line `width` wide along the inside of the edge.
    pub fn outline(self, width: f32, color: Color) -> Self {
        self.0.paint.outline = Some(Outline { width, color });
        self
    }

    /// A soft shadow `offset` below, fading out over `blur`.
    pub fn shadow(self, offset: f32, blur: f32, color: Color) -> Self {
        self.0.paint.shadow = Some(Shadow { offset, blur, color });
        self
    }
}

/// The rest of a line: [`Painter::line`].
pub struct LineCmd<'a>(&'a mut LineOp);

impl LineCmd<'_> {
    /// How wide, greater than 0.
    pub fn width(self, width: f32) -> Self {
        self.0.width = width;
        self
    }

    /// Its colour.
    pub fn color(self, color: Color) -> Self {
        self.0.color = color;
        self
    }
}

/// The rest of a ring: [`Painter::arc`].
pub struct ArcCmd<'a>(&'a mut ArcOp);

impl ArcCmd<'_> {
    /// Its colour.
    pub fn color(self, color: Color) -> Self {
        self.0.color = color;
        self
    }
}

/// The rest of a path: [`Painter::path`].
pub struct PathCmd<'a>(&'a mut PathOp);

impl PathCmd<'_> {
    /// Fill the inside.
    pub fn fill(self, color: Color) -> Self {
        self.0.fill = Some(color);
        self
    }

    /// Which parts are inside where figures overlap; `nonzero` unless set.
    pub fn fill_rule(self, rule: FillRule) -> Self {
        self.0.fill_rule = rule;
        self
    }

    /// A line `width` wide along the path, centred on it, with butt ends
    /// and mitred corners unless [`PathCmd::cap`] and [`PathCmd::join`] say
    /// otherwise.
    pub fn stroke(self, width: f32, color: Color) -> Self {
        let (cap, join) = match &self.0.stroke {
            Some(s) => (s.cap, s.join),
            None => (LineCap::Butt, LineJoin::Miter),
        };
        self.0.stroke = Some(Stroke {
            width,
            color,
            cap,
            join,
        });
        self
    }

    /// The ends of the stroke's open figures. Call after [`PathCmd::stroke`].
    pub fn cap(self, cap: LineCap) -> Self {
        if let Some(s) = &mut self.0.stroke {
            s.cap = cap;
        }
        self
    }

    /// The corners of the stroke. Call after [`PathCmd::stroke`].
    pub fn join(self, join: LineJoin) -> Self {
        if let Some(s) = &mut self.0.stroke {
            s.join = join;
        }
        self
    }

    /// Round ends and round corners: what a line chart usually wants.
    pub fn round(self) -> Self {
        self.cap(LineCap::Round).join(LineJoin::Round)
    }
}

/// The rest of a line of text: [`Painter::text`].
pub struct TextCmd<'a>(&'a mut TextOp);

impl TextCmd<'_> {
    /// The font size, greater than 0 and at most 1000.
    pub fn size(self, size: f32) -> Self {
        self.0.size = size;
        self
    }

    /// Its colour.
    pub fn color(self, color: Color) -> Self {
        self.0.color = color;
        self
    }

    /// Where `x` and `y` are on the line: `align(AlignX::Center,
    /// AlignY::Middle)` centres the text on the point.
    pub fn align(self, x: AlignX, y: AlignY) -> Self {
        self.0.align_x = x;
        self.0.align_y = y;
        self
    }

    /// The weight.
    pub fn weight(self, weight: FontWeight) -> Self {
        self.0.weight = weight;
        self
    }

    /// Bold.
    pub fn bold(self) -> Self {
        self.weight(FontWeight::Bold)
    }

    /// In a font whose digits all have the same width, so that numbers in a
    /// column line up.
    pub fn mono(self) -> Self {
        self.0.mono = true;
        self
    }
}

/// The rest of an icon: [`Painter::icon`].
pub struct IconCmd<'a>(&'a mut IconOp);

impl IconCmd<'_> {
    /// Its colour.
    pub fn color(self, color: Color) -> Self {
        self.0.color = color;
        self
    }
}

/// The rest of a hit area: [`Painter::hit_rect`] and its siblings.
pub struct HitCmd<'a>(&'a mut HitOp);

impl HitCmd<'_> {
    /// A line tessoa shows while the pointer rests on the area, at most
    /// 1 KiB. The plugin is not asked.
    pub fn tooltip(self, tooltip: impl Into<String>) -> Self {
        self.0.tooltip = Some(tooltip.into());
        self
    }

    /// The pointer's shape over the area.
    pub fn cursor(self, cursor: Cursor) -> Self {
        self.0.cursor = Some(cursor);
        self
    }
}

// ---- The canvas -------------------------------------------------------------

/// The line a page shows in place of a canvas when tessoa cannot paint one.
fn unsupported_line(language: &str) -> &'static str {
    match language {
        "zh" => "此处的图需要 tessoa 0.33.2 或更新版本。",
        "ja" => "この図を表示するには tessoa 0.33.2 以降が必要です。",
        "de" => "Diese Zeichnung braucht tessoa 0.33.2 oder neuer.",
        _ => "This drawing needs tessoa 0.33.2 or later.",
    }
}

/// A canvas of the plugin, kept by the page that shows it. Draw it with
/// [`Canvas::draw`] and show it with [`Canvas::node`]; it is removed when
/// the value is dropped, with the page that keeps it.
///
/// With a tessoa older than 0.33.2 the canvas exists but cannot be painted:
/// drawing it does nothing, and its node is a line that asks for a newer
/// tessoa.
#[derive(Debug, PartialEq, Eq)]
pub struct Canvas {
    id: Option<u64>,
}

impl Canvas {
    /// Make a canvas. Fails only when the plugin has 64 canvases already;
    /// make one per page in [`crate::pages::Page::open`], never one per
    /// render.
    pub fn create() -> Result<Canvas, Error> {
        match create() {
            Ok(id) => Ok(Canvas { id: Some(id) }),
            Err(Error::Unsupported(_)) => Ok(Canvas { id: None }),
            Err(e) => Err(e),
        }
    }

    /// The canvas's number, as events name it; `None` when tessoa cannot
    /// paint canvases.
    pub fn id(&self) -> Option<u64> {
        self.id
    }

    /// Whether `canvas`, the number an event carries, is this canvas.
    pub fn is(&self, canvas: u64) -> bool {
        self.id == Some(canvas)
    }

    /// Whether tessoa paints this canvas.
    pub fn is_supported(&self) -> bool {
        self.id.is_some()
    }

    /// Replace what the canvas shows with what `paint` draws, on `width` by
    /// `height` canvas pixels (1 to 16384). The node scales it to fit as it
    /// would an image of that size. Shows without a render: after drawing
    /// in [`crate::pages::Page::canvas_event`], answer `Ok(false)` unless
    /// something else on the page changed. A drawing that breaks a rule is
    /// refused whole and the canvas keeps what it showed.
    pub fn draw(&self, width: f32, height: f32, paint: impl FnOnce(&mut Painter)) -> Result<(), Error> {
        if self.id.is_none() {
            return Ok(());
        }
        let mut painter = Painter::new();
        paint(&mut painter);
        self.show(width, height, &painter)
    }

    /// Replace what the canvas shows with a drawing made beforehand.
    pub fn show(&self, width: f32, height: f32, painter: &Painter) -> Result<(), Error> {
        match self.id {
            Some(id) => draw(id, width, height, painter.want_move, &painter.ops),
            None => Ok(()),
        }
    }

    /// The node that shows the canvas: an image node, sized, fitted and
    /// keyed like any other (`canvas.node().key("chart").w(SizeHint::Fill)`).
    /// When tessoa cannot paint canvases, a line of text that says so.
    pub fn node(&self) -> Node {
        match self.id {
            Some(id) => crate::pages::image(crate::pages::ImageSrc::added(id)),
            None => crate::pages::text(unsupported_line(&crate::ui::language())),
        }
    }
}

impl Drop for Canvas {
    fn drop(&mut self) {
        if let Some(id) = self.id.take() {
            remove(id);
        }
    }
}

// ---- Events -----------------------------------------------------------------

impl CanvasEvent {
    /// The hit area the event names: the one entered or left, or the
    /// topmost one under the pointer.
    pub fn hit(&self) -> Option<&str> {
        match self {
            CanvasEvent::Enter(id) | CanvasEvent::Leave(id) => Some(id),
            _ => self.pointer().and_then(|p| p.hit.as_deref()),
        }
    }

    /// Where the pointer is and what is held; `None` for `Enter` and
    /// `Leave`.
    pub fn pointer(&self) -> Option<&Pointer> {
        match self {
            CanvasEvent::Enter(_) | CanvasEvent::Leave(_) => None,
            CanvasEvent::Wheel(w) => Some(&w.at),
            CanvasEvent::Press(p)
            | CanvasEvent::Release(p)
            | CanvasEvent::Click(p)
            | CanvasEvent::DoubleClick(p)
            | CanvasEvent::Context(p)
            | CanvasEvent::DragStart(p)
            | CanvasEvent::DragMove(p)
            | CanvasEvent::DragEnd(p)
            | CanvasEvent::Move(p) => Some(p),
        }
    }

    /// The event's name as the interface writes it: `click`, `drag-move`
    /// and so on.
    pub fn name(&self) -> &'static str {
        match self {
            CanvasEvent::Enter(_) => "enter",
            CanvasEvent::Leave(_) => "leave",
            CanvasEvent::Press(_) => "press",
            CanvasEvent::Release(_) => "release",
            CanvasEvent::Click(_) => "click",
            CanvasEvent::DoubleClick(_) => "double-click",
            CanvasEvent::Context(_) => "context",
            CanvasEvent::DragStart(_) => "drag-start",
            CanvasEvent::DragMove(_) => "drag-move",
            CanvasEvent::DragEnd(_) => "drag-end",
            CanvasEvent::Wheel(_) => "wheel",
            CanvasEvent::Move(_) => "move",
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn point(x: f32, y: f32) -> PathSeg {
        PathSeg::MoveTo(Point { x, y })
    }

    #[test]
    fn colours_by_name_by_number_and_faint() {
        assert_eq!(token("accent"), Color::Token("accent".into()));
        assert_eq!(rgb(0x2f6fdf), Color::Rgba(0x2f6fdfff));
        assert_eq!(rgba(0x2f6fdf40), Color::Rgba(0x2f6fdf40));
        assert_eq!(rgb(0x2f6fdf).opacity(0.25), Color::Rgba(0x2f6fdf40));
        assert_eq!(token("accent").opacity(0.4), Color::TokenAlpha(("accent".into(), 102)));
        assert_eq!(
            Color::TokenAlpha(("text".into(), 9)).opacity(1.0),
            Color::TokenAlpha(("text".into(), 255))
        );
        assert_eq!(token("text").opacity(7.0), Color::TokenAlpha(("text".into(), 255)));
        assert_eq!(token("text").opacity(-1.0), Color::TokenAlpha(("text".into(), 0)));
        assert_eq!(token("text").opacity(f32::NAN), Color::TokenAlpha(("text".into(), 0)));
    }

    #[test]
    fn every_command_chains_into_what_the_interface_takes() {
        let mut g = Painter::new();
        g.rect(1.0, 2.0, 3.0, 4.0)
            .radius(2.0)
            .fill(token("surface"))
            .outline(1.0, token("border"))
            .shadow(2.0, 4.0, rgba(0x00000040));
        g.circle(5.0, 6.0, 7.0).fill(rgb(0xff0000));
        g.line(0.0, 0.0, 10.0, 0.0);
        g.line(0.0, 1.0, 10.0, 1.0).width(2.0).color(token("border"));
        g.arc(50.0, 50.0, 0.0, 40.0, 0.0, 1.5).color(token("accent"));
        g.path(Path::new().move_to(0.0, 0.0).quad_to(5.0, 5.0, 10.0, 0.0).close())
            .fill(token("accent"))
            .fill_rule(FillRule::EvenOdd)
            .stroke(2.0, token("text"))
            .round();
        g.text(10.0, 20.0, "9")
            .size(14.0)
            .align(AlignX::Center, AlignY::Top)
            .bold()
            .mono();
        g.image(0.0, 0.0, 16.0, 16.0, ImageSrc::File("images/a.png".into()));
        g.icon(0.0, 0.0, 16.0, "folder").color(token("accent"));
        g.clip(0.0, 0.0, 100.0, 50.0, |g| {
            g.rect(0.0, 0.0, 200.0, 200.0).fill(token("danger"));
        });
        g.hit_rect("bar", 0.0, 0.0, 10.0, 10.0)
            .tooltip("7")
            .cursor(Cursor::Pointer);
        g.hit_circle("dot", 5.0, 5.0, 3.0);
        g.hit_arc("slice", 50.0, 50.0, 10.0, 40.0, 0.0, 1.0);
        g.hit_line("edge", 0.0, 0.0, 10.0, 10.0, 8.0);
        g.hit_path("shape", &Path::polygon([(0.0, 0.0), (10.0, 0.0), (5.0, 8.0)]));
        assert!(!g.wants_move());

        let ops = g.into_ops();
        assert_eq!(ops.len(), 17);
        assert_eq!(
            ops[0],
            Op::Rect(RectOp {
                x: 1.0,
                y: 2.0,
                w: 3.0,
                h: 4.0,
                radius: 2.0,
                paint: Paint {
                    fill: Some(token("surface")),
                    outline: Some(Outline {
                        width: 1.0,
                        color: token("border")
                    }),
                    shadow: Some(Shadow {
                        offset: 2.0,
                        blur: 4.0,
                        color: Color::Rgba(0x40)
                    }),
                },
            })
        );
        // A line takes its defaults: 1 pixel, the theme's text.
        assert_eq!(
            ops[2],
            Op::Line(LineOp {
                x1: 0.0,
                y1: 0.0,
                x2: 10.0,
                y2: 0.0,
                width: 1.0,
                color: token("text"),
            })
        );
        assert_eq!(
            ops[5],
            Op::Path(PathOp {
                segs: vec![
                    point(0.0, 0.0),
                    PathSeg::QuadTo(QuadSeg {
                        cx: 5.0,
                        cy: 5.0,
                        x: 10.0,
                        y: 0.0
                    }),
                    PathSeg::Close
                ],
                fill: Some(token("accent")),
                fill_rule: FillRule::EvenOdd,
                stroke: Some(Stroke {
                    width: 2.0,
                    color: token("text"),
                    cap: LineCap::Round,
                    join: LineJoin::Round,
                }),
            })
        );
        assert_eq!(
            ops[6],
            Op::Text(TextOp {
                x: 10.0,
                y: 20.0,
                text: "9".into(),
                size: 14.0,
                color: token("text"),
                align_x: AlignX::Center,
                align_y: AlignY::Top,
                weight: FontWeight::Bold,
                mono: true,
            })
        );
        // The clip wraps what its closure draws.
        assert!(matches!(ops[9], Op::ClipPush(Area { w: 100.0, .. })));
        assert!(matches!(ops[10], Op::Rect(_)));
        assert!(matches!(ops[11], Op::ClipPop));
        assert_eq!(
            ops[12],
            Op::Hit(HitOp {
                id: "bar".into(),
                shape: HitShape::Rect(Area {
                    x: 0.0,
                    y: 0.0,
                    w: 10.0,
                    h: 10.0
                }),
                tooltip: Some("7".into()),
                cursor: Some(Cursor::Pointer),
            })
        );
        assert!(matches!(
            &ops[13],
            Op::Hit(HitOp {
                tooltip: None,
                cursor: None,
                ..
            })
        ));
        let Op::Hit(HitOp {
            shape: HitShape::Path(segs),
            ..
        }) = &ops[16]
        else {
            panic!("{:?}", ops[16]);
        };
        assert_eq!(segs.len(), 4);
        assert_eq!(segs[3], PathSeg::Close);
    }

    #[test]
    fn a_stroke_keeps_its_ends_and_corners_whatever_the_order() {
        let mut g = Painter::new();
        // Cap before stroke has nothing to set; stroke again keeps the cap.
        g.path(&Path::polyline([(0.0, 0.0), (1.0, 1.0)]))
            .cap(LineCap::Square)
            .stroke(1.0, token("text"))
            .cap(LineCap::Round)
            .stroke(3.0, token("accent"));
        let Op::Path(p) = &g.ops()[0] else { panic!() };
        let s = p.stroke.as_ref().unwrap();
        assert_eq!((s.width, s.cap, s.join), (3.0, LineCap::Round, LineJoin::Miter));
        assert_eq!(p.fill, None);
    }

    #[test]
    fn paths_from_points() {
        assert_eq!(Path::polyline([]).segs(), []);
        assert_eq!(Path::polygon([]).segs(), []);
        let p = Path::polyline([(0.0, 1.0), (2.0, 3.0), (4.0, 5.0)]);
        assert_eq!(
            p.segs(),
            [
                point(0.0, 1.0),
                PathSeg::LineTo(Point { x: 2.0, y: 3.0 }),
                PathSeg::LineTo(Point { x: 4.0, y: 5.0 })
            ]
        );
        let mut built = Path::new();
        built
            .move_to(0.0, 0.0)
            .cubic_to(1.0, 2.0, 3.0, 4.0, 5.0, 6.0)
            .arc_to(5.0, 3.0, 0.5, true, false, 9.0, 9.0);
        assert_eq!(
            built.segs()[2],
            PathSeg::ArcTo(ArcSeg {
                rx: 5.0,
                ry: 3.0,
                rotation: 0.5,
                large_arc: true,
                clockwise: false,
                x: 9.0,
                y: 9.0
            })
        );
    }

    #[test]
    fn want_move_is_the_painter_s() {
        let mut g = Painter::new();
        g.want_move();
        assert!(g.wants_move());
        g.push(Op::ClipPop);
        assert_eq!(g.ops(), [Op::ClipPop]);
    }

    #[test]
    fn events_name_their_area_and_pointer() {
        let at = Pointer {
            x: 3.0,
            y: 4.0,
            hit: Some("bar-1".into()),
            button: Some(MouseButton::Left),
            ctrl: false,
            shift: true,
            alt: false,
            meta: false,
        };
        let click = CanvasEvent::Click(at.clone());
        assert_eq!(click.hit(), Some("bar-1"));
        assert_eq!(click.pointer().map(|p| (p.x, p.y)), Some((3.0, 4.0)));
        assert_eq!(click.name(), "click");
        let enter = CanvasEvent::Enter("bar-2".into());
        assert_eq!(
            (enter.hit(), enter.pointer().is_none(), enter.name()),
            (Some("bar-2"), true, "enter")
        );
        let wheel = CanvasEvent::Wheel(WheelEvent {
            at: Pointer { hit: None, ..at },
            dx: 0.0,
            dy: 40.0,
        });
        assert_eq!((wheel.hit(), wheel.name()), (None, "wheel"));
        assert_eq!(wheel.pointer().map(|p| p.shift), Some(true));
        assert_eq!(
            CanvasEvent::DragMove(click.pointer().unwrap().clone()).name(),
            "drag-move"
        );
    }

    #[test]
    fn a_canvas_tessoa_cannot_paint_draws_nothing_and_says_why() {
        let c = Canvas { id: None };
        let mut ran = false;
        assert_eq!(c.draw(10.0, 10.0, |_| ran = true), Ok(()));
        assert!(!ran);
        assert!(!c.is_supported() && !c.is(0) && c.id().is_none());
        assert_eq!(c.show(10.0, 10.0, &Painter::new()), Ok(()));
        assert_eq!(unsupported_line("en"), "This drawing needs tessoa 0.33.2 or later.");
        assert_eq!(unsupported_line("fr"), unsupported_line("en"));
        assert!(unsupported_line("zh").contains("0.33.2"));
    }
}
