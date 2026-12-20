//! The Rust SDK for tessoa plugins.
//!
//! A plugin is a `cdylib` crate compiled for `wasm32-wasip2`. It implements
//! [`Plugin`] for a type and exports that type:
//!
//! ```ignore
//! use tessoa_plugin_sdk::prelude::*;
//!
//! struct MyPlugin;
//!
//! impl Plugin for MyPlugin {
//!     fn run_command(command_id: &str) -> Result<(), String> {
//!         match command_id {
//!             "say-hello" => {
//!                 ui::notify("Hello", "The plugin is running.");
//!                 Ok(())
//!             }
//!             other => Err(format!("unknown command {other}")),
//!         }
//!     }
//! }
//!
//! tessoa_plugin_sdk::export!(MyPlugin);
//! ```
//!
//! A plugin with pages (whole tabs it describes and tessoa draws) turns on
//! the SDK's `pages` feature in its `Cargo.toml`:
//!
//! ```toml
//! tessoa-plugin-sdk = { path = "...", features = ["pages"] }
//! ```
//!
//! implements `pages::Page` for each kind of page, and exports them with
//! `export_pages!` instead of `export!`; see the `pages` module.
//!
//! Work that takes longer than a second runs as a task: a type that
//! implements [`Task`], listed in `export!` (or `export_pages!`) and started
//! with [`tasks::start`]. The columns `[[columns]]` in `plugin.toml` adds to
//! tessoa's file list get their values from a type that implements
//! [`Columns`]:
//!
//! ```ignore
//! tessoa_plugin_sdk::export!(MyPlugin; tasks: [("hash", Hash)]; columns: Dims);
//! ```
//!
//! The modules [`log`], [`ui`], [`files`], [`refs`], [`storage`],
//! [`clipboard`], [`settings`], [`images`], [`net`], [`tasks`], [`task`],
//! [`host`], [`recents`], [`locations`], [`tags`] and [`media`], and
//! `pages_host` with the `pages` feature, are the host interface with
//! Rust-friendly signatures. The generated bindings they wrap are available
//! as [`raw`] for anything the wrappers do not cover.
//!
//! Rules the host enforces, so that the plugin does not have to:
//!
//! - Handles from [`files::selected`] are valid for the current command
//!   only, and in a task the command started until the task ends.
//! - [`files::read`] needs the `files.read-selected` permission and
//!   [`files::rename`] needs `files.rename-selected`; both are declared in
//!   `plugin.toml`. The other gated functions say which permission they
//!   need.
//! - File references from [`files::keep`] stay valid across commands and
//!   restarts; the plugin sees numbers, never paths.
//! - Dialogs, file pickers, new files and connections wait for their answer
//!   in a command or a task. The host keeps running meanwhile. Pages never
//!   wait: they ask with `pages::confirm`, and call the `_start` twin of a
//!   function that would wait, whose answer arrives as an event of the page.

/// Bindings generated from `wit/tessoa-plugin.wit`.
///
/// The `pages` feature picks the world with pages. Without it a plugin
/// exports no page functions at all: they would cost a plugin without pages
/// about 11 KB of component, the conversions of the page types, and the
/// runner could no longer tell a plugin that forgot its pages from one that
/// has none.
#[doc(hidden)]
pub mod bindings {
    #[cfg(not(feature = "pages"))]
    wit_bindgen::generate!({
        path: "../wit",
        world: "tessoa-plugin-events",
        pub_export_macro: true,
        default_bindings_module: "tessoa_plugin_sdk::bindings",
        export_macro_name: "export_plugin",
        additional_derives: [PartialEq],
    });

    #[cfg(all(feature = "pages", not(feature = "web")))]
    wit_bindgen::generate!({
        path: "../wit",
        world: "tessoa-plugin-pages-events",
        pub_export_macro: true,
        default_bindings_module: "tessoa_plugin_sdk::bindings",
        export_macro_name: "export_plugin",
        additional_derives: [PartialEq],
    });

    #[cfg(feature = "web")]
    wit_bindgen::generate!({
        path: "../wit",
        world: "tessoa-plugin-web-events",
        pub_export_macro: true,
        default_bindings_module: "tessoa_plugin_sdk::bindings",
        export_macro_name: "export_plugin",
        additional_derives: [PartialEq],
    });
}

/// The generated host interface, unchanged, the types of the interfaces
/// every plugin exports, and with the `pages` feature the types of the page
/// interface.
pub mod raw {
    #[cfg(feature = "pages")]
    pub use crate::bindings::exports::tessoa::plugin::canvas_events;
    #[cfg(feature = "pages")]
    pub use crate::bindings::exports::tessoa::plugin::pages;
    #[cfg(feature = "web")]
    pub use crate::bindings::exports::tessoa::plugin::web;
    pub use crate::bindings::exports::tessoa::plugin::{columns, plugin, task_runner, workspace_events};
    #[cfg(feature = "pages")]
    pub use crate::bindings::tessoa::plugin::canvas;
    #[cfg(feature = "pages")]
    pub use crate::bindings::tessoa::plugin::pages_host;
    #[cfg(feature = "web")]
    pub use crate::bindings::tessoa::plugin::web_host;
    pub use crate::bindings::tessoa::plugin::{
        clipboard, files, host, images, locations, log, media, net, recents, refs, settings, storage, tags, task,
        tasks, ui,
    };
}

#[cfg(feature = "pages")]
pub mod pages;
#[cfg(feature = "pages")]
mod tree_model;

pub use crate::bindings::exports::tessoa::plugin::columns::{ColumnFile, ColumnValue};
pub use crate::bindings::exports::tessoa::plugin::thumbnails::Image as Thumbnail;

/// What a plugin implements.
pub trait Plugin {
    /// Return straight RGBA for a visible file, or None for the normal thumbnail.
    /// The isolated worker receives at most the first 2 MiB and last 256 KiB.
    fn thumbnail(_extension: &str, _size: u64, _head: &[u8], _tail: &[u8], _max_side: u32) -> Option<Thumbnail> {
        None
    }

    /// Run the command with the given id, as declared in `plugin.toml`. An
    /// `Err` is written to the plugin log and shown to the user.
    fn run_command(command_id: &str) -> Result<(), String>;

    /// Something that concerns the plugin as a whole: a task reported how
    /// far it is or ended, or the user changed the plugin's settings. Called
    /// in the plugin's own instance, the one that runs its commands and
    /// pages, never in a worker. It does not wait: [`ui::confirm`] answers
    /// false here, and the functions that wait for the user or the network
    /// are refused, and so are their `_start` twins. It can start and cancel
    /// tasks, read settings, store, log and notify.
    ///
    /// With pages, every open page hears the same through
    /// `pages::Page::event`, after this, and every page renders again.
    fn on_event(event: PluginEvent) {
        let _ = event;
    }

    /// A workspace notification delivered through `workspace-events.notify`.
    /// For a plugin without pages, every notification arrives here; with
    /// pages, plugin-wide notifications (`page == 0`) arrive here and in
    /// every open page. By default open requests are declined and all
    /// other notifications are ignored.
    fn on_workspace_event(_page: u64, event: WorkspaceEvent) -> Result<(), String> {
        event.decline_open()
    }
}

/// A workspace notification delivered through `workspace-events.notify`.
#[derive(Debug, Clone, PartialEq)]
#[non_exhaustive]
pub enum WorkspaceEvent {
    /// The active location changed (`kind = "location"`).
    Location { snapshot: locations::Snapshot },
    /// A watched file changed (`kind = "file"`).
    File {
        file: files::FileRef,
        reason: String,
        revision: String,
    },
    /// A watched directory changed, its watch ended or its index completed.
    Folder { root: u64, sequence: u64, kind: String },
    /// A page's follow binding changed (`kind = "follow"`).
    Follow {
        file: Option<files::FileRef>,
        reason: String,
    },
    /// Answer with `pages_host::answer_open` before switching documents.
    Open { page: u64, request: u64, args: Vec<u8> },
    /// An open request completed or was rejected (`kind = "open-result"`).
    OpenResult { request: u64, status: String },
    /// A notification kind this SDK version does not recognize.
    Other {
        sequence: u64,
        kind: String,
        ids: Vec<u64>,
        text: Vec<String>,
        data: Vec<u8>,
    },
}

impl WorkspaceEvent {
    /// The default page handlers never silently accept a new document.
    fn decline_open(self) -> Result<(), String> {
        match self {
            #[cfg(feature = "pages")]
            Self::Open { page, request, .. } if page != 0 => pages_host::answer_open(page, request, false),
            _ => Ok(()),
        }
    }
}

/// What [`Plugin::on_event`] hears. A plugin with pages hears the same in
/// every open page, as the page events of the same names.
#[derive(Debug, Clone, PartialEq)]
#[non_exhaustive]
pub enum PluginEvent {
    /// A task reported how far it is: `done` of `total`, `total` 0 when the
    /// total is not known, and its line of text. At most 5 times a second
    /// per task; in between, only the newest report waits.
    TaskProgress {
        task: u64,
        done: f64,
        total: f64,
        text: String,
    },
    /// A task ended: with the bytes its [`Task::run`] returned, with the
    /// reason it failed, or cancelled. Every task the plugin started ends
    /// this way, except when the plugin stops or is reloaded.
    TaskDone { task: u64, outcome: tasks::TaskOutcome },
    /// The user changed settings of the plugin: their ids. The [`settings`]
    /// functions read the new values already.
    SettingsChanged { ids: Vec<String> },
}

/// Work that runs in a worker: another instance of the plugin, started for
/// the task, while the plugin's commands and pages go on working.
///
/// ```ignore
/// struct Hash;
///
/// impl Task for Hash {
///     fn run(&mut self, input: Vec<u8>, task: &TaskCtx) -> Result<Vec<u8>, String> {
///         let files = decode(&input)?;
///         for (i, file) in files.iter().enumerate() {
///             if task.cancelled() {
///                 // A cancelled task ends as cancelled, whatever it returns.
///                 return Ok(Vec::new());
///             }
///             hash_one(*file)?;
///             task.progress((i + 1) as f64, files.len() as f64, &format!("{} of {}", i + 1, files.len()));
///         }
///         Ok(Vec::new())
///     }
/// }
///
/// tessoa_plugin_sdk::export!(MyPlugin; tasks: [("hash", Hash)]);
/// ```
///
/// A command or a page starts it with [`tasks::start`], naming its kind;
/// the expression `export!` pairs with the kind makes a new value for every
/// run. What the worker has to know goes into the input: it shares the
/// plugin's storage, file references, settings, images and picked folders,
/// but not the variables of the page or the command that started it.
///
/// A worker may wait: [`files::pick_files`], [`files::pick_folder`],
/// [`files::create_file`], [`net::fetch`] and [`ui::confirm`] wait for their
/// answer here, and a task a command started reads the command's files with
/// [`files::read`]. It cannot touch pages, start other tasks, rename files or
/// offer web addresses. It has no time limit, but a worker that does not
/// call the host for 60 seconds is stopped: report progress after every
/// item.
pub trait Task {
    /// Run the task. The result, at most 1 MiB, or the error reaches the
    /// plugin as [`PluginEvent::TaskDone`]; a larger result fails the task.
    /// A task that was cancelled ends as cancelled, whatever this returns.
    fn run(&mut self, input: Vec<u8>, task: &TaskCtx) -> Result<Vec<u8>, String>;
}

/// What a running task reports through, and asks whether it was cancelled.
pub struct TaskCtx {
    _private: (),
}

impl TaskCtx {
    /// Make this worker pausable between batches. Wait while paused, return false on cancellation.
    /// On an older host the caller can fall back to `cancelled()`.
    pub fn checkpoint(&self) -> Result<bool, String> {
        task::checkpoint()
    }

    /// Report how far the task is: `done` of `total`, and a line of text for
    /// tessoa's transfer panel; `total` 0 means the total is not known.
    /// tessoa shows at most 10 reports a second and the plugin hears at most
    /// 5; text longer than 1 KiB is cut.
    pub fn progress(&self, done: f64, total: f64, text: &str) {
        task::progress(done, total, text)
    }

    /// Whether the task was cancelled: by the user in tessoa's transfer
    /// panel, or by the plugin with [`tasks::cancel`]. Look between items,
    /// clean up and return: a worker that has not returned 2 seconds after
    /// the task was cancelled is stopped.
    pub fn cancelled(&self) -> bool {
        task::cancelled()
    }

    #[doc(hidden)]
    pub fn __new() -> TaskCtx {
        TaskCtx { _private: () }
    }
}

/// The values of the columns `[[columns]]` in `plugin.toml` declares.
///
/// ```ignore
/// struct Dims;
///
/// impl Columns for Dims {
///     fn value(&mut self, column: &str, file: &ColumnFile) -> ColumnValue {
///         match (column, image_size(file.handle)) {
///             ("dims", Some((w, h))) => ColumnValue::sorted_text(format!("{w}×{h}"), f64::from(w * h)),
///             _ => ColumnValue::Empty,
///         }
///     }
/// }
///
/// tessoa_plugin_sdk::export!(MyPlugin; columns: Dims);
/// ```
///
/// tessoa asks only for the files on screen, at most 64 at a time, and
/// keeps the values until a file changes; the SDK asks [`Columns::value`]
/// for each file in turn. The values are computed in column workers,
/// instances of their own, up to four side by side, so a slow column never
/// holds up a page. The expression `export!` gives makes the value once per
/// worker, which can keep what it learnt for its next files; each worker
/// has its own, the first is let go after five minutes without work and the
/// others sooner, and after a crash the next one starts afresh.
///
/// Reading a file needs the `files.read-listed` permission: [`files::read`]
/// with `file.handle`, which is valid during the request only.
/// `files.read-selected` does not count here. A column cannot ask the user
/// anything: [`ui::confirm`] answers false. Each file has the limits of a
/// command: 15 seconds without calling the host, 120 seconds in all.
pub trait Columns {
    /// The value of `column` for `file`. Text longer than 1 KiB is cut, and
    /// a number that is not finite counts as empty.
    fn value(&mut self, column: &str, file: &ColumnFile) -> ColumnValue;
}

/// One field of a tuple column. Numbers come before text.
pub enum SortKey<'a> {
    Number(f64),
    Text(&'a str),
}

impl ColumnValue {
    /// One to eight independent sort keys. Invalid cells are empty.
    pub fn sort_keys(text: &str, keys: &[SortKey<'_>]) -> Self {
        use std::fmt::Write;
        if !(1..=8).contains(&keys.len()) || text.len() > 1024 || text.contains('\x1f') {
            return Self::Empty;
        }
        let mut raw = text.to_owned();
        for key in keys {
            match key {
                SortKey::Number(n) if n.is_finite() => write!(raw, "\x1fn{n}").unwrap(),
                SortKey::Text(s) if s.len() <= 1024 && !s.contains('\x1f') => {
                    raw.push_str("\x1fs");
                    raw.push_str(s);
                }
                _ => return Self::Empty,
            }
            if raw.len() > 1024 {
                return Self::Empty;
            }
        }
        Self::Text(raw)
    }

    /// Text, sorted the way tessoa sorts names.
    pub fn text(text: impl Into<String>) -> ColumnValue {
        ColumnValue::Text(text.into())
    }

    /// Text that sorts by a number, such as `1920×1080` by its pixel count.
    pub fn sorted_text(text: impl Into<String>, by: f64) -> ColumnValue {
        ColumnValue::SortedText((text.into(), by))
    }
}

/// Export a [`Plugin`] implementation as the plugin's entry point, with the
/// plugin's tasks and columns when it has them. A plugin with pages uses
/// `export_pages!` instead.
///
/// ```ignore
/// tessoa_plugin_sdk::export!(MyPlugin);
/// tessoa_plugin_sdk::export!(MyPlugin; tasks: [("hash", Hash), ("thumbs", Thumbs::new(64))]);
/// tessoa_plugin_sdk::export!(MyPlugin; columns: Dims);
/// tessoa_plugin_sdk::export!(MyPlugin; tasks: [("hash", Hash)]; columns: Dims);
/// ```
///
/// `tasks` pairs each kind [`tasks::start`] names with an expression that
/// makes a [`Task`], evaluated for every run; `columns` is an expression that
/// makes the [`Columns`]. A task of a kind that is not listed fails, and a
/// plugin without columns answers with empty values.
///
/// The export is made in the WebAssembly build only. A build for the computer
/// itself, which `cargo test` makes for unit tests, has no use for it, and on
/// macOS it would not link: the exported names contain `#`, which the macOS
/// linker reads as the start of a comment in its list of exports.
#[macro_export]
macro_rules! export {
    ($plugin:ty $(; $($section:tt)+)?) => {
        $crate::__export!(@plugin [$plugin] tasks [] columns [] ; $($($section)+)?);
    };
}

// Reads the sections of `export!` one at a time, in any order, then makes
// the exports.
#[doc(hidden)]
#[macro_export]
macro_rules! __export {
    (@plugin [$plugin:ty] tasks [$($tasks:tt)*] columns [$($columns:tt)*] ;) => {
        const _: () = {
            struct TessoaExportedPlugin;

            impl $crate::bindings::exports::tessoa::plugin::plugin::Guest for TessoaExportedPlugin {
                fn run_command(command_id: String) -> Result<(), String> {
                    <$plugin as $crate::Plugin>::run_command(&command_id)
                }

                fn on_event(ev: $crate::bindings::exports::tessoa::plugin::plugin::PluginEvent) {
                    <$plugin as $crate::Plugin>::on_event($crate::__exports::plugin_event(ev))
                }
            }

            impl $crate::bindings::exports::tessoa::plugin::workspace_events::Guest for TessoaExportedPlugin {
                fn notify(
                    page: u64,
                    sequence: u64,
                    kind: String,
                    ids: Vec<u64>,
                    text: Vec<String>,
                    data: Vec<u8>,
                ) -> Result<(), String> {
                    <$plugin as $crate::Plugin>::on_workspace_event(
                        page,
                        $crate::__exports::workspace_event(page, sequence, kind, ids, text, data),
                    )
                }
            }

            $crate::__tasks!(TessoaExportedPlugin; $($tasks)*);
            $crate::__thumbnails!(TessoaExportedPlugin, $plugin);
            $crate::__columns!(TessoaExportedPlugin; $($columns)*);
            $crate::__no_pages!(TessoaExportedPlugin);
            $crate::__no_web!(TessoaExportedPlugin);

            #[cfg(target_arch = "wasm32")]
            $crate::bindings::export_plugin!(TessoaExportedPlugin with_types_in $crate::bindings);

            // Without the export nothing would call the plugin, and its code
            // would be reported as unused.
            #[cfg(not(target_arch = "wasm32"))]
            let _ = (
                <TessoaExportedPlugin as $crate::bindings::exports::tessoa::plugin::plugin::Guest>::run_command,
                <TessoaExportedPlugin as $crate::bindings::exports::tessoa::plugin::plugin::Guest>::on_event,
                <TessoaExportedPlugin as $crate::bindings::exports::tessoa::plugin::workspace_events::Guest>::notify,
                <TessoaExportedPlugin as $crate::bindings::exports::tessoa::plugin::task_runner::Guest>::run,
                <TessoaExportedPlugin as $crate::bindings::exports::tessoa::plugin::columns::Guest>::values,
            );
        };
    };
    (@plugin [$plugin:ty] tasks [] columns [$($columns:tt)*] ; tasks: [$($task:tt)*] $(; $($rest:tt)*)?) => {
        $crate::__export!(@plugin [$plugin] tasks [$($task)*] columns [$($columns)*] ; $($($rest)*)?);
    };
    (@plugin [$plugin:ty] tasks [$($tasks:tt)*] columns [] ; columns: $columns:expr $(; $($rest:tt)*)?) => {
        $crate::__export!(@plugin [$plugin] tasks [$($tasks)*] columns [$columns] ; $($($rest)*)?);
    };
}

// The worker's entry point: the task of each listed kind, made anew for
// every run. A plugin without tasks says it has none.
#[doc(hidden)]
#[macro_export]
macro_rules! __thumbnails {
    ($component:ident, $plugin:ty) => {
        impl $crate::bindings::exports::tessoa::plugin::thumbnails::Guest for $component {
            fn render(
                extension: String,
                size: u64,
                head: Vec<u8>,
                tail: Vec<u8>,
                max_side: u32,
            ) -> Option<$crate::Thumbnail> {
                <$plugin as $crate::Plugin>::thumbnail(&extension, size, &head, &tail, max_side)
            }
        }
    };
}

#[doc(hidden)]
#[macro_export]
macro_rules! __tasks {
    ($exports:ident;) => {
        impl $crate::bindings::exports::tessoa::plugin::task_runner::Guest for $exports {
            fn run(kind: String, _input: Vec<u8>) -> Result<Vec<u8>, String> {
                Err($crate::__exports::no_task(&kind, &[]))
            }
        }
    };
    ($exports:ident; $(($kind:literal, $task:expr)),+ $(,)?) => {
        impl $crate::bindings::exports::tessoa::plugin::task_runner::Guest for $exports {
            fn run(kind: String, input: Vec<u8>) -> Result<Vec<u8>, String> {
                let ctx = $crate::TaskCtx::__new();
                match kind.as_str() {
                    $($kind => $crate::Task::run(&mut $task, input, &ctx),)+
                    _ => Err($crate::__exports::no_task(&kind, &[$($kind),+])),
                }
            }
        }
    };
}

// The column worker's entry point. A plugin without columns answers with an
// empty value for every file.
#[doc(hidden)]
#[macro_export]
macro_rules! __columns {
    ($exports:ident;) => {
        impl $crate::bindings::exports::tessoa::plugin::columns::Guest for $exports {
            fn values(_column: String, files: Vec<$crate::ColumnFile>) -> Vec<$crate::ColumnValue> {
                $crate::__exports::no_values(&files)
            }
        }
    };
    ($exports:ident; $columns:expr) => {
        impl $crate::bindings::exports::tessoa::plugin::columns::Guest for $exports {
            fn values(column: String, files: Vec<$crate::ColumnFile>) -> Vec<$crate::ColumnValue> {
                $crate::__exports::column_values(&column, &files, || $columns)
            }
        }
    };
}

/// The machinery behind the exports of tasks, columns and plugin events. Not
/// for plugins.
#[doc(hidden)]
pub mod __exports {
    use std::any::Any;
    use std::cell::RefCell;

    use crate::bindings::exports::tessoa::plugin::plugin::PluginEvent as WirePluginEvent;
    use crate::{ColumnFile, ColumnValue, Columns, PluginEvent, WorkspaceEvent, locations};

    /// `task-runner.run` for a kind of task the plugin does not list.
    pub fn no_task(kind: &str, known: &[&str]) -> String {
        if known.is_empty() {
            format!("no task named {kind:?}: this plugin defines no tasks")
        } else {
            format!("no task named {kind:?}: the export lists {known:?}")
        }
    }

    /// `columns.values` of a plugin without columns: one empty value per file.
    pub fn no_values(files: &[ColumnFile]) -> Vec<ColumnValue> {
        files.iter().map(|_| ColumnValue::Empty).collect()
    }

    thread_local! {
        /// The plugin's columns, made by the first request this worker
        /// answers.
        static COLUMNS: RefCell<Option<Box<dyn Any>>> = const { RefCell::new(None) };
    }

    /// `columns.values` of a plugin with columns: one value per file, in
    /// order, from the same value of the plugin's type for as long as the
    /// worker lives.
    pub fn column_values<C: Columns + 'static>(
        column: &str,
        files: &[ColumnFile],
        make: impl FnOnce() -> C,
    ) -> Vec<ColumnValue> {
        // Taken out while it works, so that the cell is never borrowed
        // across a call into the plugin's code.
        let kept = COLUMNS
            .with(|c| c.borrow_mut().take())
            .and_then(|b| b.downcast::<C>().ok());
        let mut columns = kept.unwrap_or_else(|| Box::new(make()));
        let values = files.iter().map(|f| columns.value(column, f)).collect();
        COLUMNS.with(|c| *c.borrow_mut() = Some(columns as Box<dyn Any>));
        values
    }

    /// The event as [`crate::Plugin::on_event`] hears it.
    pub fn plugin_event(ev: WirePluginEvent) -> PluginEvent {
        match ev {
            WirePluginEvent::TaskProgress(p) => PluginEvent::TaskProgress {
                task: p.task,
                done: p.done,
                total: p.total,
                text: p.text,
            },
            WirePluginEvent::TaskDone((task, outcome)) => PluginEvent::TaskDone { task, outcome },
            WirePluginEvent::SettingsChanged(ids) => PluginEvent::SettingsChanged { ids },
        }
    }

    /// Translate the wire payload of `workspace-events.notify` into a
    /// [`WorkspaceEvent`].
    pub fn workspace_event(
        page: u64,
        sequence: u64,
        kind: String,
        ids: Vec<u64>,
        text: Vec<String>,
        data: Vec<u8>,
    ) -> WorkspaceEvent {
        match kind.as_str() {
            "location" => WorkspaceEvent::Location {
                snapshot: locations::Snapshot {
                    sequence,
                    window: ids.first().copied().unwrap_or(0),
                    group: ids.get(1).copied().unwrap_or(0),
                    tab: ids.get(2).copied().unwrap_or(0),
                    location: ids.get(3).copied().unwrap_or(0),
                    kind: text.first().cloned().unwrap_or_default(),
                    reason: text.get(1).cloned().unwrap_or_default(),
                },
            },
            "file" => WorkspaceEvent::File {
                file: ids.first().copied().unwrap_or(0),
                reason: text.first().cloned().unwrap_or_default(),
                revision: text.get(1).cloned().unwrap_or_default(),
            },
            "folder-changed" | "folder-watch-ended" | "index-changed" => WorkspaceEvent::Folder {
                root: ids.first().copied().unwrap_or(0),
                sequence,
                kind,
            },
            "follow" => WorkspaceEvent::Follow {
                file: ids.first().copied().filter(|&id| id != 0),
                reason: text.first().cloned().unwrap_or_default(),
            },
            "open" => WorkspaceEvent::Open {
                page,
                request: sequence,
                args: data,
            },
            "open-result" => WorkspaceEvent::OpenResult {
                request: sequence,
                status: text.first().cloned().unwrap_or_default(),
            },
            _ => WorkspaceEvent::Other {
                sequence,
                kind,
                ids,
                text,
                data,
            },
        }
    }
}

// A plugin without pages, built where the `pages` feature is on: in a cargo
// workspace one member with pages turns the feature on for every member that
// is built with it. Its page functions answer that there are none.
#[cfg(feature = "pages")]
#[doc(hidden)]
#[macro_export]
macro_rules! __no_pages {
    ($exports:ident) => {
        impl $crate::bindings::exports::tessoa::plugin::pages::Guest for $exports {
            fn open(_page: u64, _kind: String, _state: Option<Vec<u8>>, _args: Option<Vec<u8>>) -> Result<(), String> {
                Err($crate::pages::__private::no_pages())
            }

            fn event(
                _page: u64,
                _ev: $crate::bindings::exports::tessoa::plugin::pages::PageEvent,
            ) -> Result<(), String> {
                Err($crate::pages::__private::no_pages())
            }

            fn render(_page: u64) -> Result<$crate::bindings::exports::tessoa::plugin::pages::Tree, String> {
                Err($crate::pages::__private::no_pages())
            }

            fn close(_page: u64) {}

            fn rows(
                _page: u64,
                _list: String,
                _start: u32,
                _count: u32,
            ) -> Result<Vec<$crate::bindings::exports::tessoa::plugin::pages::Row>, String> {
                Err($crate::pages::__private::no_pages())
            }

            fn row_ids(_page: u64, _list: String, _start: u32, _count: u32) -> Result<Vec<String>, String> {
                Err($crate::pages::__private::no_pages())
            }
        }

        impl $crate::bindings::exports::tessoa::plugin::canvas_events::Guest for $exports {
            fn event(
                _page: u64,
                _canvas: u64,
                _ev: $crate::bindings::exports::tessoa::plugin::canvas_events::CanvasEvent,
            ) -> Result<bool, String> {
                Err($crate::pages::__private::no_pages())
            }
        }
    };
}

#[cfg(not(feature = "pages"))]
#[doc(hidden)]
#[macro_export]
macro_rules! __no_pages {
    ($exports:ident) => {};
}

// A plugin without web pages, built where the `web` feature is on: its
// message function answers that it has none.
#[cfg(feature = "web")]
#[doc(hidden)]
#[macro_export]
macro_rules! __no_web {
    ($exports:ident) => {
        impl $crate::bindings::exports::tessoa::plugin::web::Guest for $exports {
            fn message(_page: u64, _data: String) -> Result<(), String> {
                Err($crate::pages::__private::no_pages())
            }
        }
    };
}

#[cfg(not(feature = "web"))]
#[doc(hidden)]
#[macro_export]
macro_rules! __no_web {
    ($exports:ident) => {};
}

// The message function of `export_pages!`: with the `web` feature, the
// message goes to the page it is for.
#[cfg(feature = "web")]
#[doc(hidden)]
#[macro_export]
macro_rules! __web_pages {
    ($exports:ident) => {
        impl $crate::bindings::exports::tessoa::plugin::web::Guest for $exports {
            fn message(page: u64, data: String) -> Result<(), String> {
                $crate::pages::__private::web_message(page, &data)
            }
        }
    };
}

#[cfg(not(feature = "web"))]
#[doc(hidden)]
#[macro_export]
macro_rules! __web_pages {
    ($exports:ident) => {};
}

// Without the `pages` feature, `export_pages!` says what is missing.
#[cfg(not(feature = "pages"))]
#[doc(hidden)]
#[macro_export]
macro_rules! export_pages {
    ($($anything:tt)*) => {
        compile_error!(
            "export_pages! needs the `pages` feature of the SDK: in Cargo.toml, tessoa-plugin-sdk = { path = \"...\", features = [\"pages\"] }"
        );
    };
}

/// The plugin log. Lines appear in the plugin log panel and the log file.
pub mod log {
    pub use crate::raw::log::Level;

    pub fn log(level: Level, message: &str) {
        crate::raw::log::log(level, message);
    }

    pub fn debug(message: &str) {
        log(Level::Debug, message);
    }

    pub fn info(message: &str) {
        log(Level::Info, message);
    }

    pub fn warn(message: &str) {
        log(Level::Warn, message);
    }

    pub fn error(message: &str) {
        log(Level::Error, message);
    }
}

/// Notifications, dialogs and web addresses, drawn by the host.
pub mod ui {
    /// Show a notification and return at once.
    pub fn notify(title: &str, body: &str) {
        crate::raw::ui::notify(title, body);
    }

    /// Ask a yes/no question with the default button labels, and wait for
    /// the answer. Returns `true` when the user confirmed.
    ///
    /// In a command or a task; a task's question names the plugin. A page,
    /// [`crate::Plugin::on_event`] and a column do not wait: there this
    /// returns false at once. Pages ask with `pages::confirm`.
    pub fn confirm(title: &str, body: &str) -> bool {
        confirm_with(title, body, "OK", "Cancel")
    }

    /// Ask a yes/no question with custom button labels, like [`confirm`].
    pub fn confirm_with(title: &str, body: &str, ok_label: &str, cancel_label: &str) -> bool {
        crate::raw::ui::confirm(title, body, ok_label, cancel_label)
    }

    /// Ask a yes/no question showing one line per item, with the default
    /// button labels, like [`confirm`].
    pub fn confirm_list(title: &str, body: &str, items: &[String]) -> bool {
        confirm_list_with(title, body, items, "OK", "Cancel")
    }

    /// Ask a yes/no question showing one line per item, with custom button
    /// labels, like [`confirm`].
    pub fn confirm_list_with(title: &str, body: &str, items: &[String], ok_label: &str, cancel_label: &str) -> bool {
        crate::raw::ui::confirm_list(title, body, items, ok_label, cancel_label)
    }

    /// The language of the tessoa interface as a short code such as `en`,
    /// `zh`, `ja` or `de`, to pick the plugin's own texts.
    pub fn language() -> String {
        crate::raw::ui::language()
    }

    /// Offer to open a web address in the user's browser. tessoa shows the
    /// whole address and opens it only when the user agrees; the address
    /// need not be declared anywhere. Only `http://` and `https://`
    /// addresses of at most 64 KiB, and only while the plugin handles
    /// something the user just did: a command, or one of the page events
    /// `Click`, `Submit`, `Key`, `Menu`, `Toggle`, `Choose`, `Date`, `Link`,
    /// `Activate`, `Expand`, `Sort`, `RowCheck`, `RowAction`, `DropFiles`,
    /// `DropItem` and `Dialog`. At other times (while the user types or
    /// drags, in a task, in a column) and while the plugin's previous offer
    /// is still on screen, it fails with the reason. `Ok` means the offer is
    /// on screen; whether the user opens the address is not reported. A link
    /// to a web address in rich text asks the same without the page's help.
    pub fn open_url(url: &str) -> Result<(), String> {
        crate::raw::ui::open_url(url)
    }

    /// Open the plugin's page in tessoa's settings, where the settings
    /// `[[settings]]` in `plugin.toml` declares are. Does nothing for a
    /// plugin without settings.
    pub fn open_settings() {
        crate::raw::ui::open_settings()
    }
}

/// The files the user hands to the plugin: the ones selected for the current
/// command, the ones picked in tessoa's file picker, and new files in a
/// folder the user picked.
pub mod files {
    pub use crate::raw::files::{
        CreateOutcome, Error, FileInfo, FileRef, Folder, FolderEntry, FolderFile, FolderPage, FolderResult, Handle,
        IndexPage, ReadFolder, RenameOutcome, RenameRequest,
    };

    /// Prompt for a local, read-only folder in the current session.
    pub fn pick_read_folder() -> Result<ReadFolder, String> {
        crate::raw::files::pick_read_folder()
    }

    /// Return this instance’s read-only grants.
    pub fn read_folders() -> Result<Vec<ReadFolder>, String> {
        crate::raw::files::read_folders()
    }

    /// Start at path "" and cursor 0. Pass the returned cursor with the same path to continue.
    pub fn list_folder(root: u64, path: &str, cursor: u64, limit: u32) -> Result<FolderPage, String> {
        crate::raw::files::list_folder(root, path, cursor, limit)
    }

    /// Open a file by its root-relative path. A changed revision requires a new handle.
    pub fn open_in_folder(root: u64, path: &str) -> Result<FolderFile, String> {
        crate::raw::files::open_in_folder(root, path)
    }

    /// Read up to 256 KiB from an open folder file.
    pub fn read_in_folder(file: u64, offset: u64, length: u32) -> Result<Vec<u8>, String> {
        crate::raw::files::read_in_folder(file, offset, length)
    }

    /// Release a folder file handle.
    pub fn close_in_folder(file: u64) -> Result<(), String> {
        crate::raw::files::close_in_folder(file)
    }

    /// Request or stop notifications. Handle WorkspaceEvent::Folder by refreshing the listing.
    pub fn watch_folder(root: u64, enable: bool) -> Result<(), String> {
        crate::raw::files::watch_folder(root, enable)
    }

    /// Revoke a read grant, including open files, cursors, watches and the index.
    pub fn release_read_folder(root: u64) -> Result<(), String> {
        crate::raw::files::release_read_folder(root)
    }

    /// Ask the user to start a background metadata scan.
    pub fn start_index(root: u64) -> Result<(), String> {
        crate::raw::files::start_index(root)
    }

    /// Use "pause", "resume" or "cancel" on an active scan.
    pub fn control_index(root: u64, action: &str) -> Result<(), String> {
        crate::raw::files::control_index(root, action)
    }

    /// Pass version and start 0 initially, then the returned version and next offset.
    pub fn index_page_at(root: u64, version: u64, start: u32, limit: u32) -> Result<IndexPage, String> {
        crate::raw::files::index_page_at(root, version, start, limit)
    }

    /// Ask the user to permit a discardable local cache for this installation.
    pub fn cache_enable() -> Result<(), String> {
        crate::raw::files::cache_enable()
    }

    /// Look up derived bytes against all input references and a versioned key.
    pub fn cache_get(sources: &[FileRef], key: &str) -> Result<Option<Vec<u8>>, String> {
        crate::raw::files::cache_get(sources, key)
    }

    /// Store at most 8 MiB of reproducible output. A record may be evicted at any time.
    pub fn cache_put(sources: &[FileRef], key: &str, data: &[u8]) -> Result<(), String> {
        crate::raw::files::cache_put(sources, key, data)
    }

    /// Disable the cache and request deletion of this installation’s derived data.
    pub fn cache_clear() -> Result<(), String> {
        crate::raw::files::cache_clear()
    }

    /// The files selected when the command was triggered. In a task the
    /// command started, the same files, until the task ends.
    pub fn selected() -> Vec<FileInfo> {
        crate::raw::files::selected()
    }

    /// Read up to `max_len` bytes starting at `offset`, at most 16 MiB at a
    /// time. Needs the `files.read-selected` permission; in a column, the
    /// `files.read-listed` permission.
    pub fn read(handle: Handle, offset: u64, max_len: u32) -> Result<Vec<u8>, Error> {
        crate::raw::files::read(handle, offset, max_len)
    }

    /// Read a whole file, with the permission [`read`] needs.
    pub fn read_all(handle: Handle) -> Result<Vec<u8>, Error> {
        const CHUNK: u32 = 4 << 20;
        let mut out = Vec::new();
        loop {
            let chunk = read(handle, out.len() as u64, CHUNK)?;
            let done = chunk.len() < CHUNK as usize;
            out.extend_from_slice(&chunk);
            if done {
                return Ok(out);
            }
        }
    }

    /// Ask the host to rename files. One outcome per request, in order.
    /// Needs the `files.rename-selected` permission. In a command only.
    pub fn rename(items: &[RenameRequest]) -> Result<Vec<RenameOutcome>, Error> {
        crate::raw::files::rename(items)
    }

    /// Keep a selected file beyond the command: the reference stays valid
    /// after the command returns and after tessoa restarts.
    /// Needs the `files.keep` permission.
    pub fn keep(handle: Handle) -> Result<FileRef, Error> {
        crate::raw::files::keep(handle)
    }

    /// Let the user pick files in tessoa's file picker, and wait for the
    /// choice. `extensions` limits the files offered, written without the
    /// dot, such as `"csv"`; empty offers every file. Returns references to
    /// the picked files, which [`crate::refs::read`] reads; empty when the
    /// user cancelled. With `multiple` false, at most one.
    ///
    /// In a command or a task. A page cannot wait: it calls
    /// [`pick_files_start`], and the choice arrives as the page event
    /// `PickedFiles`.
    pub fn pick_files(title: &str, extensions: &[&str], multiple: bool) -> Result<Vec<FileRef>, Error> {
        crate::raw::files::pick_files(title, &strings(extensions), multiple)
    }

    /// [`pick_files`] for a page: returns at once with a call id, and the
    /// choice arrives as the page event `PickedFiles` with that id. Only a
    /// page can call it.
    pub fn pick_files_start(title: &str, extensions: &[&str], multiple: bool) -> Result<u64, Error> {
        crate::raw::files::pick_files_start(title, &strings(extensions), multiple)
    }

    /// Let the user pick a folder, and wait for the choice; `None` when the
    /// user cancelled. The plugin can create files in it with
    /// [`create_file`], and nothing else, until the plugin stops or tessoa
    /// restarts, or until [`release_folder`]. It sees the folder's name
    /// ([`folder_name`]), never its path.
    ///
    /// In a command or a task. A page calls [`pick_folder_start`], and the
    /// choice arrives as the page event `PickedFolder`.
    pub fn pick_folder(title: &str) -> Result<Option<Folder>, Error> {
        crate::raw::files::pick_folder(title)
    }

    /// [`pick_folder`] for a page: returns at once with a call id, and the
    /// choice arrives as the page event `PickedFolder` with that id. Only a
    /// page can call it.
    pub fn pick_folder_start(title: &str) -> Result<u64, Error> {
        crate::raw::files::pick_folder_start(title)
    }

    /// The name of a picked folder, without the folders above it.
    pub fn folder_name(folder: Folder) -> Result<String, Error> {
        crate::raw::files::folder_name(folder)
    }

    /// Forget a picked folder; creating files in it fails afterwards.
    pub fn release_folder(folder: Folder) {
        crate::raw::files::release_folder(folder)
    }

    /// Create a file in a picked folder, and wait until it is written.
    /// `path` is relative to the folder and written with `/`, such as
    /// `"report.csv"` or `"2026/report.csv"`; missing folders on the way are
    /// created. A path with `..`, a drive, a backslash, a name Windows
    /// reserves (such as `con`) or a name that ends in a dot or a space is
    /// refused as [`Error::Invalid`]. At most 64 MiB. An existing file is
    /// never replaced: when the name is taken, tessoa asks the user whether
    /// to keep both, with a number added to the new name, or to skip the new
    /// file. The new file is in tessoa's undo and activity log, and
    /// [`CreateOutcome::Created`] carries a reference to it. Needs the
    /// `files.create` permission.
    ///
    /// In a command or a task. A page calls [`create_file_start`], and the
    /// outcome arrives as the page event `Created`.
    pub fn create_file(folder: Folder, path: &str, data: &[u8]) -> Result<CreateOutcome, Error> {
        crate::raw::files::create_file(folder, path, data)
    }

    /// [`create_file`] for a page: returns at once with a call id, and the
    /// outcome arrives as the page event `Created` with that id. Only a page
    /// can call it. Needs the `files.create` permission.
    pub fn create_file_start(folder: Folder, path: &str, data: &[u8]) -> Result<u64, Error> {
        crate::raw::files::create_file_start(folder, path, data)
    }

    /// Pass a command handle to an open page of this plugin. The returned
    /// read-only reference expires with the page and grants no directory access.
    pub fn handoff(page: u64, handle: Handle) -> Result<FileRef, String> {
        crate::raw::files::handoff(page, handle)
    }

    /// The file name relative to the common directory of an explicit selection,
    /// if the files were handed over together and the directory is unambiguous.
    pub fn relative_path(handle: Handle) -> Option<String> {
        crate::raw::files::relative_path(handle)
    }

    /// Expose a referenced file at a temporary URL in the web page's own origin.
    /// Use a fresh nonzero task number per load and cancel it when superseded.
    pub fn expose(page: u64, file: FileRef, task: u64) -> Result<String, String> {
        crate::raw::files::expose(page, file, task)
    }

    /// Cancel all resources and pending binary transfers for this page and task.
    pub fn cancel(page: u64, task: u64) -> Result<(), String> {
        crate::raw::files::cancel(page, task)
    }

    /// Preview the plan in tessoa, then create empty folders below the picked
    /// destination if the user agrees.
    pub fn create_folders(folder: Folder, paths: &[String]) -> Result<Vec<FolderResult>, String> {
        crate::raw::files::create_folders(folder, paths)
    }

    /// Start a new file under a picked destination. Never replaces an existing file.
    pub fn create_writer(folder: Folder, path: &str) -> Result<u64, String> {
        crate::raw::files::create_writer(folder, path)
    }

    /// Append one chunk of at most 1 MiB in order. Returns the total bytes written.
    pub fn append_writer(writer: u64, data: &[u8]) -> Result<u64, String> {
        crate::raw::files::append_writer(writer, data)
    }

    /// Publish the completed file and return its reference.
    pub fn finish_writer(writer: u64) -> Result<FileRef, String> {
        crate::raw::files::finish_writer(writer)
    }

    /// Drop an unfinished file, even if no chunks have arrived.
    pub fn cancel_writer(writer: u64) -> Result<(), String> {
        crate::raw::files::cancel_writer(writer)
    }

    /// Create a new file under a folder approved by [`pick_folder`] (or
    /// [`pick_folder_start`]) and write `data` (including empty slices) in
    /// 1 MiB chunks through [`create_writer`], [`append_writer`] and
    /// [`finish_writer`]. Never replaces an existing file. Cancels the
    /// unfinished file and returns the original error if any step fails.
    /// Use [`create_writer`], [`append_writer`], [`finish_writer`] and
    /// [`cancel_writer`] directly when streaming chunks incrementally.
    /// Needs the `files.create` permission.
    pub fn save_as(folder: Folder, path: &str, data: &[u8]) -> Result<FileRef, String> {
        const CHUNK: usize = 1 << 20;
        let writer = create_writer(folder, path)?;
        for chunk in data.chunks(CHUNK) {
            if let Err(err) = append_writer(writer, chunk) {
                let _ = cancel_writer(writer);
                return Err(err);
            }
        }
        match finish_writer(writer) {
            Ok(file) => Ok(file),
            Err(err) => {
                let _ = cancel_writer(writer);
                Err(err)
            }
        }
    }

    fn strings(list: &[&str]) -> Vec<String> {
        list.iter().map(|s| s.to_string()).collect()
    }
}

/// Files the host keeps for the plugin, by reference.
pub mod refs {
    pub use crate::raw::files::{Error, FileRef};
    pub use crate::raw::refs::{RefInfo, RelatedFile, TransferOutcome};

    /// Describe references. References not issued to this plugin are left out.
    pub fn info(refs: &[FileRef]) -> Vec<RefInfo> {
        crate::raw::refs::info(refs)
    }

    /// Read up to `max_len` bytes of a referenced file, starting at
    /// `offset`, at most 16 MiB at a time: a file the user dropped on a page
    /// or picked, or one the plugin kept or created. Needs the
    /// `files.read-selected` permission.
    pub fn read(file: FileRef, offset: u64, max_len: u32) -> Result<Vec<u8>, Error> {
        crate::raw::refs::read(file, offset, max_len)
    }

    /// Read a whole referenced file. Needs the `files.read-selected`
    /// permission.
    pub fn read_all(file: FileRef) -> Result<Vec<u8>, Error> {
        const CHUNK: u32 = 4 << 20;
        let mut out = Vec::new();
        loop {
            let chunk = read(file, out.len() as u64, CHUNK)?;
            let done = chunk.len() < CHUNK as usize;
            out.extend_from_slice(&chunk);
            if done {
                return Ok(out);
            }
        }
    }

    /// Forget references. The files are not touched.
    pub fn release(refs: &[FileRef]) {
        crate::raw::refs::release(refs)
    }

    /// Let the user pick a folder and copy the files there. Returns the
    /// transfer id; the outcome arrives as a `transfer-done` event of the
    /// page that made the call. Needs the `files.transfer` permission.
    pub fn copy_to_picked(refs: &[FileRef]) -> Result<u64, Error> {
        crate::raw::refs::copy_to_picked(refs)
    }

    /// Like [`copy_to_picked`], moving instead of copying. Needs the
    /// `files.transfer` permission.
    pub fn move_to_picked(refs: &[FileRef]) -> Result<u64, Error> {
        crate::raw::refs::move_to_picked(refs)
    }

    /// Open the file the way a double click in tessoa would. Needs the
    /// `files.open` permission.
    pub fn open(file: FileRef) -> Result<(), Error> {
        crate::raw::refs::open(file)
    }

    /// Show the file in a new tessoa tab. Needs the `files.open` permission.
    pub fn reveal(file: FileRef) -> Result<(), Error> {
        crate::raw::refs::reveal(file)
    }

    /// Move the files to the recycle bin after tessoa asks the user. Returns
    /// the transfer id; the outcome arrives as a `transfer-done` event of the
    /// page that made the call. Needs the `files.delete` permission.
    pub fn trash(refs: &[FileRef]) -> Result<u64, Error> {
        crate::raw::refs::trash(refs)
    }

    /// Ask the user for named attachments under the original document's
    /// directory. Approval of one path never approves another path.
    pub fn resolve_related(base: FileRef, paths: &[String]) -> Result<Vec<RelatedFile>, String> {
        crate::raw::refs::resolve_related(base, paths)
    }

    /// Resolve a single attachment, read-only, with the same rules as
    /// [`resolve_related`].
    pub fn resolve_relative(base: FileRef, path: &str) -> Result<FileRef, String> {
        crate::raw::refs::resolve_relative(base, path)
    }

    /// An opaque identity scoped to this plugin. Never a path or a grant.
    pub fn identity(file: FileRef) -> Result<String, String> {
        crate::raw::refs::identity(file)
    }

    /// The current version of the file, for comparison or a conditional save.
    pub fn revision(file: FileRef) -> Result<String, String> {
        crate::raw::refs::revision(file)
    }

    /// Start or stop receiving file change notifications while the reference is valid.
    pub fn watch(file: FileRef, enabled: bool) -> Result<(), String> {
        crate::raw::refs::watch(file, enabled)
    }

    /// Ask for a separate grant to replace just this file. A persistent grant
    /// requires explicit consent, expires after 30 days and does not renew
    /// automatically. A followed file or attachment is never writable.
    pub fn authorize_write(file: FileRef, persist: bool) -> Result<String, String> {
        crate::raw::refs::authorize_write(file, persist)
    }

    /// Replace the approved file only if the identity and version still match.
    /// Returns the new revision.
    pub fn write(file: FileRef, data: &[u8], expected_revision: &str) -> Result<String, String> {
        crate::raw::refs::write(file, data, expected_revision)
    }

    /// Drop the permission to save this file, including across restarts.
    pub fn revoke_write(file: FileRef) -> Result<(), String> {
        crate::raw::refs::revoke_write(file)
    }
}

/// The plugin's own storage: up to 1 MiB of keys and values that survive
/// restarts, shared by its commands, pages and workers. No permission needed.
pub mod storage {
    pub use crate::raw::storage::Error;

    /// The value stored under `key`, if any.
    pub fn get(key: &str) -> Option<Vec<u8>> {
        crate::raw::storage::get(key)
    }

    /// Store `value` under `key`, replacing what was there.
    pub fn set(key: &str, value: &[u8]) -> Result<(), Error> {
        crate::raw::storage::set(key, value)
    }

    /// Remove `key`.
    pub fn remove(key: &str) {
        crate::raw::storage::remove(key)
    }

    /// Every key, in byte order.
    pub fn keys() -> Vec<String> {
        crate::raw::storage::keys()
    }
}

/// The system clipboard.
pub mod clipboard {
    pub use crate::raw::files::Error;

    /// Put text on the clipboard. Needs the `clipboard.write` permission.
    pub fn write_text(text: &str) -> Result<(), Error> {
        crate::raw::clipboard::write_text(text)
    }

    /// Copy a PNG image after a user action. At most 8 MiB of encoded data.
    pub fn write_image(png: &[u8]) -> Result<(), String> {
        crate::raw::clipboard::write_image(png)
    }
}

/// The plugin's settings: the options `[[settings]]` in `plugin.toml`
/// declares, which tessoa shows in its settings and keeps. The plugin only
/// reads them, without a round trip, wherever it runs; a setting the user
/// never changed has the default the manifest gives. When the user changes
/// settings, [`crate::Plugin::on_event`] and every open page hear of it and
/// the pages render again, so a page that reads a setting while it renders
/// shows the new value. An id the manifest does not declare, or a setting of
/// another type, reads as the zero value and writes a line to the plugin
/// log. No permission needed.
pub mod settings {
    /// The type of a declared setting: `"flag"`, `"choice"`, `"number"` or
    /// `"text"`; `None` for an id the manifest does not declare.
    pub fn kind(id: &str) -> Option<String> {
        crate::raw::settings::kind(id)
    }

    /// The value of a `flag` setting; false for any other id.
    pub fn flag(id: &str) -> bool {
        crate::raw::settings::flag(id)
    }

    /// The value of a `number` setting, within its minimum and maximum and
    /// on its step; 0 for any other id.
    pub fn number(id: &str) -> f64 {
        crate::raw::settings::number(id)
    }

    /// The value of a `text` setting, or the id of the chosen option of a
    /// `choice` setting; empty for any other id.
    pub fn text(id: &str) -> String {
        crate::raw::settings::text(id)
    }
}

/// Images the plugin makes, for image nodes and image cells of its pages.
/// The bytes go to tessoa once, when the image is added; pages refer to it
/// by number. The numbers are valid until the plugin stops: a plugin that
/// starts again adds its images again, so a page's saved state should not
/// keep them. The plugin's images take at most 64 MiB once decoded. No
/// permission needed.
pub mod images {
    pub use crate::raw::images::Error;

    /// Add an image from the bytes of a PNG, JPEG, GIF (its first frame),
    /// WebP, BMP or SVG file: at most 8 MiB, and at most 4096 by 4096
    /// pixels. Returns its number.
    pub fn add(data: &[u8]) -> Result<u64, Error> {
        crate::raw::images::add(data)
    }

    /// Add an image from pixels: `width` times `height` times 4 bytes of
    /// red, green, blue and alpha, row by row from the top. At most 4096 by
    /// 4096 pixels. Returns its number.
    pub fn add_rgba(width: u32, height: u32, data: &[u8]) -> Result<u64, Error> {
        crate::raw::images::add_rgba(width, height, data)
    }

    /// Remove an image. Nodes and cells that still name it show an empty
    /// frame.
    pub fn remove(id: u64) {
        crate::raw::images::remove(id)
    }
}

/// Connections to the websites `plugin.toml` lists under `[permissions]
/// net`, which tessoa shows the user when the plugin is installed. Nothing
/// else can be reached, and a listed name that leads to this computer or the
/// local network is refused. The runner makes the requests: tessoa does not
/// see what is sent or received.
///
/// - Redirects are followed, at most 5, each to a listed website.
/// - At most 8 MiB out and 32 MiB in: more is [`Error::TooLarge`], never cut.
///   30 seconds unless the request says otherwise, at most 120.
/// - At most 8 requests of the plugin are under way at once; more wait their
///   turn.
/// - No cookies are kept and nothing is cached. The user agent is tessoa's,
///   whatever the request says. The plugin log gets a line per request: the
///   method, the website, the status and the size, never the query or the
///   content.
pub mod net {
    use std::time::Duration;

    pub use crate::raw::net::{Error, Request, Response};

    impl Request {
        /// A request with `method`: `GET`, `POST`, `PUT`, `PATCH`, `DELETE`
        /// or `HEAD`.
        pub fn new(method: &str, url: impl Into<String>) -> Request {
            Request {
                method: method.to_string(),
                url: url.into(),
                headers: Vec::new(),
                body: Vec::new(),
                timeout_ms: 0,
            }
        }

        /// A `GET` request. A `&str` or a `String` works as one too:
        /// `net::fetch("https://...")`.
        pub fn get(url: impl Into<String>) -> Request {
            Request::new("GET", url)
        }

        /// A `POST` request with a body.
        pub fn post(url: impl Into<String>, body: impl Into<Vec<u8>>) -> Request {
            Request::new("POST", url).body(body)
        }

        /// Add a header. At most 64; the ones the runner writes itself, such
        /// as `Host` and `Content-Length`, are refused.
        pub fn header(mut self, name: impl Into<String>, value: impl Into<String>) -> Request {
            self.headers.push((name.into(), value.into()));
            self
        }

        /// The body, at most 8 MiB.
        pub fn body(mut self, body: impl Into<Vec<u8>>) -> Request {
            self.body = body.into();
            self
        }

        /// How long to wait for the answer, from the moment the request is
        /// sent: 30 seconds without this, at most 120.
        pub fn timeout(mut self, timeout: Duration) -> Request {
            self.timeout_ms = u32::try_from(timeout.as_millis()).unwrap_or(u32::MAX).max(1);
            self
        }
    }

    impl From<&str> for Request {
        fn from(url: &str) -> Request {
            Request::get(url)
        }
    }

    impl From<String> for Request {
        fn from(url: String) -> Request {
            Request::get(url)
        }
    }

    impl From<&String> for Request {
        fn from(url: &String) -> Request {
            Request::get(url.as_str())
        }
    }

    impl Response {
        /// The body as text, with any bytes that are not UTF-8 replaced.
        pub fn text(&self) -> String {
            String::from_utf8_lossy(&self.body).into_owned()
        }

        /// The first value of a header, whatever the case of its name.
        pub fn header(&self, name: &str) -> Option<&str> {
            self.headers
                .iter()
                .find(|(n, _)| n.eq_ignore_ascii_case(name))
                .map(|(_, v)| v.as_str())
        }
    }

    /// Make a request and wait for the answer: `net::fetch(url)` for a
    /// `GET`, or a [`Request`]. A status such as 404 is an answer, not an
    /// error.
    ///
    /// In a command, a task or a column. A page cannot wait: it calls
    /// [`fetch_start`], and the answer arrives as the page event `Fetched`.
    pub fn fetch(req: impl Into<Request>) -> Result<Response, Error> {
        crate::raw::net::fetch(&req.into())
    }

    /// [`fetch`] for a page: returns at once with a request id, and the
    /// answer arrives as the page event `Fetched` with that id. Only a page
    /// can call it.
    pub fn fetch_start(req: impl Into<Request>) -> Result<u64, Error> {
        crate::raw::net::fetch_start(&req.into())
    }

    /// Abandon a request made with [`fetch_start`]; its `Fetched` event does
    /// not arrive.
    pub fn cancel(id: u64) {
        crate::raw::net::cancel(id)
    }
}

/// Long tasks: work that runs in a worker, another instance of the plugin,
/// while its commands and pages go on working. The kinds of task are the
/// [`crate::Task`] types the export lists. tessoa shows every task in its
/// transfer panel, where the user can cancel it. No permission needed.
pub mod tasks {
    pub use crate::raw::tasks::TaskOutcome;

    /// Start a task of the given kind: a worker's [`crate::Task::run`]
    /// receives `input`, at most 1 MiB. `title` is shown in tessoa's
    /// transfer panel after the plugin's name; `kind` and `title` take at
    /// most 1 KiB each. Returns the task id. How far the task is and how it
    /// ended arrive as [`crate::PluginEvent::TaskProgress`] and
    /// [`crate::PluginEvent::TaskDone`], and in every open page as the page
    /// events of the same names. At most 4 tasks of the plugin run at once
    /// and 64 more wait their turn; beyond that the call fails, so let one
    /// task work through many items. A task a command starts reads the
    /// command's files until it ends.
    ///
    /// In a command, a page or [`crate::Plugin::on_event`]; not in a worker.
    pub fn start(kind: &str, title: &str, input: &[u8]) -> Result<u64, String> {
        crate::raw::tasks::start(kind, title, input)
    }

    /// Cancel a task: [`crate::TaskCtx::cancelled`] turns true in its
    /// worker, and a worker that has not returned 2 seconds later is
    /// stopped. A task still waiting for its turn ends at once. A task that
    /// has ended, or that the plugin did not start, is left alone.
    pub fn cancel(task: u64) {
        crate::raw::tasks::cancel(task)
    }
}

/// What a running task reports through; [`crate::TaskCtx`] does the same.
/// Outside a worker these do nothing, and `cancelled` is false.
pub mod task {
    /// Wait while paused at a safe point. Returns false if the worker was cancelled.
    pub fn checkpoint() -> Result<bool, String> {
        crate::raw::task::checkpoint()
    }

    /// Report how far the task is; see [`crate::TaskCtx::progress`].
    pub fn progress(done: f64, total: f64, text: &str) {
        crate::raw::task::progress(done, total, text)
    }

    /// Whether the task was cancelled; see [`crate::TaskCtx::cancelled`].
    pub fn cancelled() -> bool {
        crate::raw::task::cancelled()
    }
}

/// Check the runtime in use. A positive answer never replaces authorization.
pub mod host {
    pub use crate::raw::host::Capability;

    /// Query runtime support, availability, declaration and grant flags for
    /// the named capabilities. Unknown names return four false flags.
    pub fn capabilities(names: &[String]) -> Vec<Capability> {
        crate::raw::host::capabilities(names)
    }
}

/// Recent documents the user explicitly allowed the plugin to reopen.
pub mod recents {
    pub use crate::raw::files::FileRef;

    /// Save a bounded, expiring record after confirmation in the host.
    pub fn record(file: FileRef) -> Result<String, String> {
        crate::raw::recents::record(file)
    }

    /// Recheck the grant and identity before issuing a new read-only reference.
    pub fn reopen(id: &str) -> Result<FileRef, String> {
        crate::raw::recents::reopen(id)
    }

    /// Forget one record and invalidate outstanding reopened references.
    pub fn remove(id: &str) -> Result<(), String> {
        crate::raw::recents::remove(id)
    }

    /// Forget this plugin's history.
    pub fn clear() -> Result<(), String> {
        crate::raw::recents::clear()
    }
}

/// Observe the active location with no access to names, paths or contents.
pub mod locations {
    pub use crate::raw::locations::Snapshot;

    /// Current location snapshot while subscribed. Identifiers expire with the
    /// subscription.
    pub fn current() -> Result<Snapshot, String> {
        crate::raw::locations::current()
    }

    /// Enable observation with consent, returning the first snapshot. Disable
    /// with `false`.
    pub fn subscribe(enabled: bool) -> Result<Snapshot, String> {
        crate::raw::locations::subscribe(enabled)
    }
}

/// Only the tags the host lets the plugin see. Equal colours can have different ids.
pub mod tags {
    pub use crate::raw::files::FileRef;
    pub use crate::raw::tags::{Outcome, Tag};

    /// Choose targets in the host. The host handles the clipboard and paths.
    pub fn pick_targets() -> Result<Vec<FileRef>, String> {
        crate::raw::tags::pick_targets()
    }

    /// Read the catalogue of tags by id.
    pub fn list() -> Result<Vec<Tag>, String> {
        crate::raw::tags::list()
    }

    /// Return the tag ids for each reference, in order.
    pub fn for_files(files: &[FileRef]) -> Result<Vec<Vec<String>>, String> {
        crate::raw::tags::for_files(files)
    }

    /// Show the change for approval. Never replaces unrelated tags.
    pub fn apply(files: &[FileRef], tag_id: &str, add: bool) -> Result<Vec<Outcome>, String> {
        crate::raw::tags::apply(files, tag_id, add)
    }
}

/// Metadata for an authorized file. No unrelated fields such as GPS data.
pub mod media {
    pub use crate::raw::files::{FileRef, Handle};
    pub use crate::raw::media::Field;

    /// Request `width`, `height`, `durationMs` or `dateTaken` for a referenced
    /// file. A missing value is empty and its source explains why.
    pub fn probe(file: FileRef, fields: &[String]) -> Result<Vec<Field>, String> {
        crate::raw::media::probe(file, fields)
    }

    /// Request metadata fields using a command or column handle under that
    /// call's own permission.
    pub fn probe_handle(handle: Handle, fields: &[String]) -> Result<Vec<Field>, String> {
        crate::raw::media::probe_handle(handle, fields)
    }
}

/// What the host does for a plugin's pages. Pages are rendered again after
/// every event without asking, so most plugins only need
/// [`open`](crate::pages_host::open) and
/// [`set_title`](crate::pages_host::set_title); questions are asked with
/// [`crate::pages::confirm`].
#[cfg(feature = "pages")]
pub mod pages_host {
    pub use crate::pages::{FileRef, FollowSource, FollowState, PageId};

    /// Ask for a page to be rendered again once the current call returns.
    pub fn invalidate(page: PageId) {
        crate::raw::pages_host::invalidate(page)
    }

    /// Open a page of this plugin, declared in `plugin.toml` under `kind`,
    /// with arguments for its [`crate::pages::Page::open`]. A page declared
    /// `single` that is already open in the window is focused instead. From
    /// a command, the page opens in the window the command ran in.
    pub fn open(kind: &str, args: Option<&[u8]>) -> Result<PageId, String> {
        crate::raw::pages_host::open(kind, args)
    }

    /// Change the title of the page's tab.
    pub fn set_title(page: PageId, title: &str) {
        crate::raw::pages_host::set_title(page, title)
    }

    /// Ask a yes/no question on behalf of a page; the answer arrives as
    /// [`crate::pages::Event::Dialog`]. With items, one line per item.
    /// [`crate::pages::confirm`] and its relatives are the usual way to call
    /// this.
    pub fn ask(page: PageId, title: &str, body: &str, items: &[String], ok_label: &str, cancel_label: &str) -> u64 {
        crate::raw::pages_host::ask(page, title, body, items, ok_label, cancel_label)
    }

    /// What a page declared with `follow = true` is bound to, and the one
    /// file selected there; `None` when the page does not follow, or tessoa
    /// has not said yet. tessoa draws the chip that shows the binding and
    /// the user changes it there; [`crate::pages::Page::follow`] hears of
    /// every change. Needs the SDK's `follow` feature.
    #[cfg(feature = "follow")]
    pub fn followed(page: PageId) -> Option<FollowState> {
        crate::raw::pages_host::followed(page)
    }

    /// Fix a following page on one file. The host chip can restore following.
    pub fn pin(page: PageId, file: FileRef) -> Result<(), String> {
        crate::raw::pages_host::pin(page, file)
    }

    /// Ignore follow changes until the next deliberate selection or an explicit
    /// resume.
    pub fn pause_follow(page: PageId, until_selection: bool) -> Result<(), String> {
        crate::raw::pages_host::pause_follow(page, until_selection)
    }

    /// Resume the current follow binding without changing its source.
    pub fn resume_follow(page: PageId) -> Result<(), String> {
        crate::raw::pages_host::resume_follow(page)
    }

    /// Send arguments to an already open page. The latest request wins.
    /// Returns the request id, not completion of loading.
    pub fn open_request(page: PageId, args: &[u8]) -> Result<u64, String> {
        crate::raw::pages_host::open_request(page, args)
    }

    /// Acknowledge or reject an open request. Stale requests report superseded.
    pub fn answer_open(page: PageId, request: u64, accepted: bool) -> Result<(), String> {
        crate::raw::pages_host::answer_open(page, request, accepted)
    }
}

/// Canvases: pictures a page draws with commands, which tessoa paints with
/// its own renderer: [`canvas::Canvas`], [`canvas::Painter`] and what the
/// user does on them, [`crate::pages::Page::canvas_event`]. Needs the SDK's
/// `pages` feature.
#[cfg(feature = "pages")]
pub mod canvas;

/// What a plugin sends to the web content of its web pages: pages whose
/// `[[pages]]` entry in `plugin.toml` names a `web` file. The content answers
/// through [`crate::pages::Page::message`]. Needs the SDK's `web` feature.
#[cfg(feature = "web")]
pub mod web_host {
    pub use crate::pages::PageId;

    /// Send a message, JSON text of at most 1 MiB, to the web content of a
    /// page. tessoa holds it until the content has loaded and delivers the
    /// messages in order. A page that is not open or not a web page, or a
    /// larger message, is dropped, and the plugin log says so.
    pub fn post(page: PageId, data: &str) {
        crate::raw::web_host::post(page, data)
    }

    /// Queue one binary block of at most 1 MiB for an open web page. Returns a
    /// temporary URL. Success means queued, not processed.
    pub fn post_binary(page: PageId, task: u64, data: &[u8]) -> Result<String, String> {
        crate::raw::web_host::post_binary(page, task, data)
    }

    /// Reserve a single upload. Pass the URL to the page for a same-origin PUT.
    pub fn prepare_upload(page: PageId, task: u64) -> Result<String, String> {
        crate::raw::web_host::prepare_upload(page, task)
    }

    /// Consume a block just once after the page reports a successful PUT.
    pub fn take_binary(page: PageId, task: u64) -> Result<Vec<u8>, String> {
        crate::raw::web_host::take_binary(page, task)
    }
}

#[cfg(feature = "web")]
pub mod web;

/// Everything a plugin usually needs. With the `pages` feature, the page
/// building blocks are in `pages`; `use tessoa_plugin_sdk::pages::*;` brings
/// them in.
pub mod prelude {
    #[cfg(feature = "web")]
    pub use crate::web_host;
    pub use crate::{
        ColumnFile, ColumnValue, Columns, Plugin, PluginEvent, SortKey, Task, TaskCtx, WorkspaceEvent, clipboard,
        export, export_pages, files, host, images, locations, log, media, net, recents, refs, settings, storage, tags,
        task, tasks, ui,
    };
    #[cfg(feature = "pages")]
    pub use crate::{canvas, pages, pages_host};
}

#[cfg(test)]
mod tests {
    use crate::__exports::{column_values, no_task, no_values, plugin_event, workspace_event};
    use crate::bindings::exports::tessoa::plugin::plugin::PluginEvent as WirePluginEvent;
    use crate::bindings::tessoa::plugin::locations::Snapshot;
    use crate::bindings::tessoa::plugin::tasks::{TaskOutcome, TaskProgress};
    use crate::{ColumnFile, ColumnValue, Columns, Plugin, PluginEvent, Task, TaskCtx, WorkspaceEvent};

    fn file(name: &str) -> ColumnFile {
        ColumnFile {
            handle: 1,
            name: name.into(),
            size: name.len() as u64,
            modified_ms: 0,
            is_dir: false,
        }
    }

    #[test]
    fn a_plugin_without_tasks_or_columns_says_so() {
        assert_eq!(
            no_task("hash", &[]),
            "no task named \"hash\": this plugin defines no tasks"
        );
        assert_eq!(
            no_task("hush", &["hash", "thumbs"]),
            "no task named \"hush\": the export lists [\"hash\", \"thumbs\"]"
        );
        assert_eq!(
            no_values(&[file("a"), file("b")]),
            [ColumnValue::Empty, ColumnValue::Empty]
        );
        assert!(no_values(&[]).is_empty());
    }

    /// Counts the files it saw, across requests.
    struct Counting {
        seen: u32,
    }

    impl Columns for Counting {
        fn value(&mut self, column: &str, file: &ColumnFile) -> ColumnValue {
            self.seen += 1;
            match column {
                "size" => ColumnValue::Size(file.size),
                _ => ColumnValue::sorted_text(file.name.clone(), f64::from(self.seen)),
            }
        }
    }

    #[test]
    fn sort_keys_preserve_label_and_order() {
        use crate::prelude::SortKey;
        let cell = ColumnValue::sort_keys("done", &[SortKey::Number(3.), SortKey::Text("v2")]);
        assert!(matches!(cell, ColumnValue::Text(s) if s == "done\x1fn3\x1fsv2"));
        assert!(matches!(ColumnValue::sort_keys("x", &[]), ColumnValue::Empty));
        assert!(matches!(
            ColumnValue::sort_keys("x", &[SortKey::Number(f64::NAN)]),
            ColumnValue::Empty
        ));
    }

    #[test]
    fn the_columns_value_lives_as_long_as_the_worker() {
        let made = std::cell::Cell::new(0);
        let make = || {
            made.set(made.get() + 1);
            Counting { seen: 0 }
        };
        assert_eq!(
            column_values("size", &[file("a"), file("bcd")], make),
            [ColumnValue::Size(1), ColumnValue::Size(3)]
        );
        assert_eq!(
            column_values("seen", &[file("x")], make),
            [ColumnValue::SortedText(("x".into(), 3.0))],
            "the value made for the first request answers the next"
        );
        assert_eq!(made.get(), 1);
        assert!(column_values("seen", &[], make).is_empty());
        assert_eq!(made.get(), 1);
    }

    #[test]
    fn plugin_events_are_translated() {
        let progress = WirePluginEvent::TaskProgress(TaskProgress {
            task: 3,
            done: 1.0,
            total: 4.0,
            text: "1 of 4".into(),
        });
        assert_eq!(
            plugin_event(progress),
            PluginEvent::TaskProgress {
                task: 3,
                done: 1.0,
                total: 4.0,
                text: "1 of 4".into()
            }
        );
        assert_eq!(
            plugin_event(WirePluginEvent::TaskDone((3, TaskOutcome::Done(b"ok".to_vec())))),
            PluginEvent::TaskDone {
                task: 3,
                outcome: TaskOutcome::Done(b"ok".to_vec())
            }
        );
        assert_eq!(
            plugin_event(WirePluginEvent::SettingsChanged(vec!["format".into()])),
            PluginEvent::SettingsChanged {
                ids: vec!["format".into()]
            }
        );
    }

    #[test]
    fn workspace_events_are_translated() {
        assert_eq!(
            workspace_event(
                0,
                9,
                "location".into(),
                vec![1, 2, 3, 4],
                vec!["folder".into(), "navigate".into()],
                Vec::new(),
            ),
            WorkspaceEvent::Location {
                snapshot: Snapshot {
                    sequence: 9,
                    window: 1,
                    group: 2,
                    tab: 3,
                    location: 4,
                    kind: "folder".into(),
                    reason: "navigate".into(),
                }
            }
        );
        assert_eq!(
            workspace_event(
                0,
                0,
                "file".into(),
                vec![42],
                vec!["modified".into(), "rev-2".into()],
                Vec::new(),
            ),
            WorkspaceEvent::File {
                file: 42,
                reason: "modified".into(),
                revision: "rev-2".into(),
            }
        );
        assert_eq!(
            workspace_event(3, 0, "follow".into(), vec![77], vec!["selected".into()], Vec::new()),
            WorkspaceEvent::Follow {
                file: Some(77),
                reason: "selected".into(),
            }
        );
        assert_eq!(
            workspace_event(3, 0, "follow".into(), vec![0], vec!["cleared".into()], Vec::new()),
            WorkspaceEvent::Follow {
                file: None,
                reason: "cleared".into(),
            }
        );
        assert_eq!(
            workspace_event(3, 12, "open".into(), Vec::new(), Vec::new(), vec![1, 2, 3]),
            WorkspaceEvent::Open {
                page: 3,
                request: 12,
                args: vec![1, 2, 3],
            }
        );
        assert_eq!(
            workspace_event(
                0,
                12,
                "open-result".into(),
                Vec::new(),
                vec!["accepted".into()],
                Vec::new()
            ),
            WorkspaceEvent::OpenResult {
                request: 12,
                status: "accepted".into(),
            }
        );
        assert_eq!(
            workspace_event(0, 5, "future".into(), vec![8], vec!["x".into()], vec![9]),
            WorkspaceEvent::Other {
                sequence: 5,
                kind: "future".into(),
                ids: vec![8],
                text: vec!["x".into()],
                data: vec![9],
            }
        );
    }

    // The sections of `export!`, in any order or none: what follows only has
    // to compile.
    struct Quiet;

    impl Plugin for Quiet {
        fn run_command(_command_id: &str) -> Result<(), String> {
            Ok(())
        }
    }

    struct Echo;

    impl Task for Echo {
        fn run(&mut self, input: Vec<u8>, _task: &TaskCtx) -> Result<Vec<u8>, String> {
            Ok(input)
        }
    }

    struct Times {
        by: u8,
    }

    impl Times {
        fn new(by: u8) -> Times {
            Times { by }
        }
    }

    impl Task for Times {
        fn run(&mut self, input: Vec<u8>, _task: &TaskCtx) -> Result<Vec<u8>, String> {
            Ok(input.iter().map(|b| b.wrapping_mul(self.by)).collect())
        }
    }

    crate::export!(Quiet);
    crate::export!(Quiet; tasks: [("echo", Echo), ("times", Times::new(2)),]);
    crate::export!(Quiet; columns: Counting { seen: 0 }; tasks: [("echo", Echo)]);
    crate::export!(Quiet; tasks: [("echo", Echo)]; columns: Counting { seen: 0 };);
}
