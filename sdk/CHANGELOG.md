# Changes

What changed in each release of the SDK kit, newest first. The kit version is
the one in `sdk/VERSION`; the interface version is the `api` a plugin names in
`plugin.toml`. `tessoa-plugin upgrade` prints the sections between the kit it
replaces and the one it installs.

Each release lists its changes in up to three groups: Interface (what a plugin
can call or export), Tool (the `tessoa-plugin` command-line tool and the
runner it tests with) and Kit (the manual, the guides, the reference and the
examples).

## 0.2.4 (2026-12-20)

Use tessoa 0.34.0 with runner 0.2.4 for the new integrations. Set
`min-host = "0.34.0"` in plugins that depend on them.

### Interface

- Users can independently choose an in-app opener and a thumbnail
  renderer per format. Scripts and Rust plugins can render small RGBA
  images from a bounded sample in an isolated worker.
- Added revocable local folder reads, change notifications, pausable
  metadata scans, a quota-limited derived data cache and cooperative
  task checkpoints. Scenarios can supply synthetic folders and opt
  into an in-memory cache.
- Real web tests can open preview-only providers with a sample file.

- Native page and canvas actions now support rebinding, key repeat,
  release and cancellation. Test a held action with `hold-key`.
- Web pages can opt a media element into player shortcuts with
  `tessoa.media.bindKeys`. Preview pages can use `tessoa.preview.setToolbar`
  and `tessoa.preview.onAction` to show buttons and status in the host.

- Columns may declare `sortable = "tuple"` and return a label with multiple
  independent sort keys using `sortKeys` or `ColumnValue::sort_keys`.
- Page scenarios reject desktop-reserved shortcuts and unsupported key names.
- Web preview providers can decline a single file using `tessoa.preview.unsupported()`.

- 0.2.3 adds workspace interfaces and functions:
  `host.capabilities`, `files.handoff`, `files.relative-path`, `files.expose`,
  `files.cancel`, `files.create-folders`, `files.create-writer` /
  `append-writer` / `finish-writer` / `cancel-writer`, `refs.resolve-relative`
  / `resolve-related`, `refs.identity`, `refs.revision`, `refs.watch`,
  `refs.authorize-write` / `write` / `revoke-write`, `pages-host.pin` /
  `pause-follow` / `resume-follow` / `open-request` / `answer-open`,
  `web-host.post-binary` / `prepare-upload` / `take-binary`, `recents`,
  `locations`, `tags`, `media`, `clipboard.write-image` and the export
  `workspace-events.notify`. Plugins built for 0.2.0, 0.2.1 and 0.2.2 load as
  before. For workspace calls, both host and
  runner must confirm `workspace.v1` (`RunnerFeatures` and `WorkspaceReady`).

### Tool

- The runner negotiates `workspace.v1` with the host (`WorkspaceReady`),
  isolates temporary session references from durable references, enforces
  permission, worker and render-context checks on workspace calls, and routes
  `workspace-events.notify` notifications (`location`, `file`, `follow`,
  `open`, `open-result`).
- The local test host (`testhost`) simulates `workspace.v1` operations
  deterministically with `tessoa-sim://` URLs and default-denied relative
  attachments, returning `unsupported` for in-place writes, streaming writers,
  clipboard images and tag mutations.
- The JavaScript engine prelude and TypeScript declarations expose the 0.2.3
  synchronous host calls, `tessoa.refs.onChanged`, `tessoa.locations.onChanged`,
  and page callbacks `onOpenRequest`, `onFollowChanged` and `onOpenResult`.
- `capabilities` and `check` compare a project's required and optional calls
  with the target environment. `verify-package` checks a package against the
  expected plugin identity, version and archive digest.
- On Windows, `shot-web`, `test-web --host real` and `profile` exercise a web
  page in an isolated host. Reports identify the backend and leave unavailable
  measurements empty.
- Commands can match one primary file with companions. The host asks the user
  to resolve ambiguous selections before a command receives file handles.
- Open requests have a bounded queue and a 120-second timeout. Pages may
  accept or decline a request. Closing the page cancels outstanding delivery.

### Kit

- `@tessoa/plugin-sdk/web` adds `tessoa.resources` (`read` up to 8 MiB per
  Range, `upload` up to 1 MiB per PUT over `window.tessoaHost.resources`),
  `tessoa.onBinary` with bounded segment reads and receipts, and
  `tessoa.lifecycle` / `tessoa.onLifecycle` for `tessoa:lifecycle` events.
- `docs/guide/workspace.md` covers 0.2.3 workspace development, capability
  probing, fallbacks, temporary references, web binary transfers, permissions,
  error lifecycles and host boundaries, linked from `docs/guide/web-pages.md`.
- `examples/workspace-ts` demonstrates capability checks, temporary handoff
  references, controlled relative attachments and resource cancellation.

## 0.2.3 (2026-12-14)

### Interface

- 0.2.2 adds canvases: `canvas.create`, `canvas.draw` and `canvas.remove`
  in the world `tessoa-plugin-pages` draw pictures from commands (shapes,
  paths, text, images, icons, clips) that tessoa paints at the resolution of
  the screen, in colours of the theme by name, and show them in `image`
  nodes by number. `hit` commands mark areas with a tooltip and a cursor;
  what the user does on them reaches the new export `canvas-events.event`,
  whose answer says whether the page renders again. Plugins built for 0.2.0
  and 0.2.1 load as before; 0.2.1 and 0.2.2 are now frozen as well.

### Tool

- The runner checks every drawing whole before tessoa sees it and sends
  canvases only to tessoa 0.33.2 and later; with an older tessoa
  `canvas.create` and `canvas.draw` answer `unsupported`. Waiting pointer
  moves, drags and wheel turns of a busy plugin are merged.
- The Rust SDK has the `canvas` module and `Page::canvas_event`; a script
  page draws with `tessoa.canvas` and hears events in `onCanvas(state,
  canvas, event)`.
- Page scenarios act on canvases with `canvas-event` and check them with
  `expect-canvas` and `expect-rendered`; `expect-canvas` also checks the
  tooltips of the hit areas.
- Column values are computed one file at a time on up to four column
  workers per plugin, side by side on threads of their own, so a column
  that reads files keeps the disk busy and a slow disk holds up no other
  plugin. tessoa 0.33.2 and later shows each value as soon as it is there
  and drops the files that scrolled away before they start; with an older
  tessoa the values of a request still come together. A plugin writes its
  column as before. Each worker keeps variables of its own. A file that
  crashes a worker or runs out of time shows nothing and the log says why;
  three in a row stop the column, where one used to.
- `expect-column` asks the column for one file at a time too, the way
  tessoa's runner does.

### Kit

- Painters for canvases. TypeScript: `@tessoa/plugin-sdk/canvas` makes a
  canvas with `canvas()`, draws it with one object per command
  (`g.rect({ x, y, w, h, fill: "accent" })`), colours by theme name,
  `"#rrggbb"` or `token(name, opacity)`, paths with `Path`, and shows it
  with `<CanvasView>`. Rust: `canvas::Canvas` and `canvas::Painter`, one
  method per command with its options chained
  (`g.rect(x, y, w, h).fill(token("accent"))`); a `Canvas` removes itself
  when the page closes. With a tessoa older than 0.33.2 a canvas draws
  nothing and its node is a line asking for a newer tessoa. `onCanvas` and
  its events are declared for TypeScript.
- The guide `docs/guide/canvas.md` and a section of the manual: drawing, the
  theme's colours, how `fit` places a canvas, hit areas, the events and how
  tessoa merges them, the right button, the wheel, the keyboard, the limits
  and the scenarios.
- Examples: `bar-chart-ts` and `bar-chart-rs`, a chart with tooltips and a
  selection, the same in both languages; `node-graph-ts`, nodes to drag,
  zoom and put back.

## 0.2.2 (2026-12-09)

### Tool

- `package` takes in the web root of every web page, the directory of its
  `web` file, whole but for hidden entries and `node_modules`. 0.2.1 left it
  out, so a packaged web page showed nothing once installed. `package` also
  refuses web pages that `check` fails: script inside the HTML, an `on...=`
  attribute, a `javascript:` address or more than 2000 files in a web root.

## 0.2.1 (2026-12-08)

### Interface

- 0.2.1 adds web pages: a page whose `[[pages]]` entry names a `web` file
  shows that file, offline, instead of its tree. `web-host.post` sends JSON
  text to the page's web content and `web.message` receives what it sends,
  in the new world `tessoa-plugin-web`. Plugins built for 0.2.0 load as
  before; one built for 0.2.1 that imports `web-host` needs a runner that
  knows it.

### Tool

- The manifest's `web` key on a page names its HTML file. A path that leaves
  the plugin directory, is not an `.html` file or does not exist leaves the
  page out with a problem; a component that declares a web page without
  exporting `web` fails the audit (`audit.web-not-exported`). A web page
  with a `min-host` older than 0.33.1 is reported.
- The runner tells tessoa 0.33.1 and later which pages are web pages, in a
  frame after `Loaded`, and passes messages between the web content and the
  plugin, at most 1 MiB each and 256 waiting per page.
- The Rust SDK's `web` feature adds `web_host::post` and `Page::message`; a
  script page answers in `onMessage(state, data)` and sends with
  `tessoa.webHost.post`.
- What a plugin posts to its web content is dropped, with one line in its
  log, when tessoa is older than 0.33.1: such a tessoa knows neither web
  pages nor the frame, and took it for a broken connection.
- `init --web` and `new --web` start a TypeScript project from the skeleton
  of a web page.
- `check` reads the files of web pages: script written inside the HTML, an
  `on...=` attribute, a `javascript:` address or more than 2000 files in a web
  root is a problem; a select element, a title attribute, a date, time or
  colour input or a datalist, whose pop-ups cover tessoa's menus, is a
  warning. `build` prints both as warnings.
- Page scenarios stand in for the web content of a web page: `web-hello`,
  `web-send` and `web-drop-files` act, `expect-web-post` checks what the
  plugin posted.
- `defineWebPage` in the TypeScript SDK and `web::Web` in the Rust SDK define
  a web page: the hello the page says when it has loaded (`onWebReady`), the
  page's state kept with the session, files dropped on the page passed on as
  references, the common errands (storage, websites, picking and reading
  files, questions, opening a web address after tessoa asks, the clipboard)
  carried out with the plugin's permissions, and one line in place of the
  page where tessoa or the runner does not know web pages.
- `@tessoa/plugin-sdk/web` is the library a web page imports: `tessoa.send`,
  `onMessage`, `page.state`, the errands, `<t-select>` and `data-tip`, whose
  pop-ups tessoa draws. `@tessoa/plugin-sdk/kit.css` styles a page from the
  variables tessoa sets, and `@tessoa/plugin-sdk/web-mock` stands in for
  tessoa in a plain browser.
- Commands can name `"toolbar"` in `where`: tessoa offers them as buttons the
  user puts on its bars, run on the selection of the bar's tab group. The
  runner reports the place to tessoa as written.
- A place in a command's `where` that the runner does not know no longer
  rejects the whole manifest: it is left out and reported as a problem, so a
  plugin written for a later tessoa still loads with the places it shares.
- A command can name its own `icon` for its toolbar button, written like a
  page icon; without one the button keeps the icon of the plugin's first
  page that has one.
- A command can name a key of the plugin's storage in `toggle`: its toolbar
  button looks pressed while the storage holds the key. tessoa reads its own
  copy of the storage, so the button is drawn without starting the plugin.
  The runner sends both to tessoa 0.33.1 and later in a frame that follows
  `Loaded`; an older tessoa is not sent it and shows the button as before.

### Kit

- A guide to web pages, a section of the manual on when to write one, and
  the Markdown notes example, a web page in TypeScript.
- The manual describes toolbar buttons, and the hash files example offers
  its command on the toolbar as well as in the context menu.
- The manual describes command icons and toolbar buttons that stay pressed.
- The calculator examples work out a whole expression, with brackets and
  multiplication before addition, and keep the last 50 results in a history;
  a click on one starts again from it.
- The calculator examples keep their history out of the way: the keys have
  the whole page, with the last calculation in a quiet line above the number.
  A button on that line, or Ctrl+H, opens the history beside the keys in a
  split whose bar the user can drag; whether it is open and where the bar is
  survive a restart. A click on an entry's expression puts it back to be
  changed, a click on its result starts again from that number. A state saved
  by the previous version keeps its history.

## 0.2.0 (2026-11-10)

### Interface

- `pages-host.followed(page)`: a page declared with `follow = true` in
  `[[pages]]` shows what the user selects in one tab group, the way tessoa's
  own preview tabs do. tessoa draws the chip above the page that names what it
  follows, and the user changes it there. TypeScript pages get
  `follow(state, followed)`; Rust pages get `Page::follow` behind the SDK's
  `follow` feature. The function needs no permission, and the interface stays
  `tessoa:plugin@0.2.0`: it only grew. A tessoa before 0.30.0 opens such a page
  as a plain one.

### Tool

- Scenarios can play tessoa telling a page what it follows:
  `follow = { group = 2, file = "b.json" }`, told again after `restart`.
- A list without rows shows its `empty` text to `expect-text`.
- A list that gets shorter while its last rows are on screen no longer shows
  empty rows for a frame.
- `--json` on every command: stdout carries one JSON document at the end
  with the result and the problems, and what is printed for a person goes to
  stderr. Each problem has a stable code and a hint on how to fix it, also
  printed as a `hint:` line without `--json`. The codes are listed in
  `docs/guide/cli.md`.
- Exit statuses are the same in every command: 1 when the plugin, its build,
  its tests or the kit fail, 2 when the command cannot start (wrong
  arguments, no project, `skeleton/` left, a missing tool or tessoa). `doctor`
  now exits 2 for a missing toolchain, and a folder that is not a project
  exits 2 everywhere, where it was 1 before.
- `new <folder> --lang ts|rust --id <id>` creates a project without the
  template: the skeleton carried by the tool with the id and name filled in,
  the manual and its pointer files, the skill for coding tools, and the kit in
  `sdk/`, downloaded through the signed manifest `upgrade` reads, or taken
  from `--kit`.
- `dev` builds, audits and installs the plugin, then builds and audits again
  after every change to its sources, with `--test` running the scenarios too,
  until Ctrl+C.
- `skill install` writes the skill for coding tools into the user's own
  skills, or with `--project` into the project; `--check` only reports.
- `upgrade` prints the sections of `sdk/CHANGELOG.md` between the kit it
  replaces and the one it installs.
- `mcp` serves the commands to a coding tool as an MCP server on stdin and
  stdout: `new_project`, `doctor`, `check`, `build`, `test`, `render`,
  `package` and `install` return the `--json` document as their result, and
  `api_reference`, `manifest_reference`, `guide`, `list_examples` and
  `example_source` serve the reference, the guides and the examples built
  into the tool, which are offered as resources as well.
- `install` and `dev` on Windows no longer keep a caller waiting that reads
  their output through a pipe when they start tessoa: the tessoa they start
  gets none of their handles and is not stopped by their Ctrl+C.
- When `TESSOA_EXE` is set, `install` uses only that path and reports a
  wrong one, instead of handing the plugin to another tessoa on the PATH.

### Kit

- The JSON viewer and the CSV table examples follow the selection.
- This file, `CHANGELOG.md`, is part of the kit.
- `docs/guide/ai-tools.md`: where a coding tool finds the manual, before and
  after the project exists.
- A skill for coding tools, made from the manual word for word behind a
  short preface. The template carries it; `new` and `skill install` write it.
- `llms.txt` and `llms-full.txt`, an index and the full text of the manual,
  the guides, the API reference and the examples, are generated with each
  release, to be published under tessoa.cn/plugins/.

## 0.1.0 (2026-10-20)

The first release.

### Interface

- `tessoa:plugin@0.2.0`, frozen: plugins built for it keep working with every
  later runner. Commands on the selected files, pages (a tab or a sidebar
  section that tessoa draws with its own widgets), columns in tessoa's file
  list, settings tessoa shows and keeps, tasks for long work, connections to
  the websites a plugin lists, storage, the clipboard, images, dialogs and
  files the user picks or creates.

### Tool

- `tessoa-plugin` with `init`, `upgrade`, `doctor`, `check`, `build`, `test`,
  `render`, `run`, `package` and `install`. `test` runs scenarios against the
  plugin in the real sandbox; page scenarios play the user step by step.
  `install` hands the project to the running tessoa, which asks the user to
  confirm the permissions.
- `upgrade` updates the tool itself and replaces `sdk/` from a signed manifest.

### Kit

- The manual `AGENTS.md`, the guides, the API reference generated from the
  interface, the interface definition, the TypeScript declarations with the
  JSX runtime, and the Rust SDK.
- Examples in TypeScript and in Rust, each a project of its own under the MIT
  licence.
