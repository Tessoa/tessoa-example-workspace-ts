# Files

A plugin never sees a path and has no file system of its own. Every file it
works with is one the user handed to it, and every change is a request that
tessoa carries out with its own conflict handling, undo and activity log.
This page lists the ways files reach a plugin, and covers the two that let a
plugin ask: picking files, and creating files in a folder the user picks.

| How the file comes | What the plugin gets | Valid | Reading it | See |
|---|---|---|---|---|
| Selected for a command | a handle, `files.selected()` | during the command, and in a task it starts | `files.read`, with `files.read-selected` | [manifest.md](manifest.md) |
| Kept by a command, `files.keep(handle)` | a file reference | across restarts, until released | `refs.read`, with `files.read-selected` | [pages.md](pages.md#files) |
| Dropped on a page's drop zone | file references | across restarts, until released | `refs.read`, with `files.read-selected` | [pages.md](pages.md#files) |
| Picked in tessoa's file picker | file references | across restarts, until released | `refs.read`, with `files.read-selected` | below |
| Created in a folder the user picked | a file reference | across restarts, until released | `refs.read`, with `files.read-selected` | below |
| Shown in tessoa's file list, for a column | a handle | during the request | `files.read`, with `files.read-listed` | [columns.md](columns.md) |

A file reference follows the file when tessoa moves or renames it. Keep the
numbers in the storage or the page's saved state to remember files, and
release the ones the plugin forgets.

## Picking files

```ts
const files = await tessoa.files.pickFiles({ title: "Open a CSV file", extensions: ["csv"], multiple: false });
if (files.length > 0) {
  const text = new TextDecoder().decode(tessoa.refs.readAll(files[0]));
}
```

tessoa shows its own file picker with the title, followed by the plugin's
name. `extensions` (without the dot) limits the files offered; without it
every file shows. With `multiple` the user may pick several. The promise
resolves to references to the picked files, empty when the user cancelled.
Reading them needs `files.read-selected`: the user handed them over, as with
a selection.

`pickFiles` is the same in a page's handler, a command and a task: in a
handler the page keeps working while the picker is open. In Rust a command
or a task waits for the choice, and a page asks and hears it later:

```rust
// In a command or a task:
let files = files::pick_files("Open a CSV file", &["csv"], false).map_err(|e| format!("{e:?}"))?;

// In a page:
self.picking = Some(files::pick_files_start("Open a CSV file", &["csv"], false).map_err(|e| format!("{e:?}"))?);
// ...and in event:
Event::PickedFiles { id, files } if Some(id) == self.picking => self.open(files),
```

`examples/csv-table-ts` and `examples/json-tree-ts` open the file they show
this way.

## Creating files

A plugin cannot write anywhere it likes. It asks the user for a folder, then
creates new files in it; it can never change or delete a file that exists.

```ts
const folder = await tessoa.files.pickFolder({ title: "Export to" });
if (folder !== undefined) {
  const outcome = await tessoa.files.createFile(folder, "report.csv", csvText);
  if ("created" in outcome) tessoa.refs.reveal(outcome.created); // reveal needs files.open
}
```

- `pickFolder` shows tessoa's folder picker and resolves to the folder,
  `undefined` when the user cancelled. The plugin sees its name
  (`folderName(folder)`), never its path, and can create files in it until
  the plugin stops, tessoa restarts or `releaseFolder(folder)`; then it asks
  again. The folder number is not a file reference and does not survive a
  restart.
- `createFile(folder, path, data)` writes a new file and resolves once it is
  written. `path` is relative to the folder and written with `/`, such as
  `report.csv` or `2026/report.csv`; missing folders on the way are created.
  A path with `..`, a drive, a backslash, a name Windows reserves (such as
  `con`) or a name that ends in a dot or a space is refused as `invalid`.
  `data` is bytes or text (written as UTF-8), at most 64 MiB.
- **A name that is taken** is never replaced: tessoa asks the user whether
  to keep both, the new file numbered (`report (2).csv`), or to skip it. The
  outcome is `{ created: ref }`, a reference to the new file whatever its
  final name, or `{ skipped: why }`.
- The new file is in tessoa's undo and activity log under the plugin's name.
- Creating needs the `files.create` permission; picking a folder needs none.

In Rust, `files::pick_folder` and `files::create_file` wait in a command or a
task; a page calls `pick_folder_start` and `create_file_start`, and hears
`Event::PickedFolder { id, folder }` and `Event::Created { id, outcome }`.
`CreateOutcome::Created(file)` and `CreateOutcome::Skipped(why)` are the two
outcomes.

Exporting is a good use for a task ([tasks.md](tasks.md)): the task picks the
folder, writes the files with its progress, and the user can cancel it. A
page's handler that awaits a task's end cannot pick a folder afterwards.
`examples/hash-files-rs` saves its report this way.

## File integrations

Use tessoa 0.34.0 with runner and SDK 0.2.4 or later. Test support
with `tessoa.host.capabilities` and still handle a declined or revoked
grant. A permission in the manifest only allows asking. Prompt from a
command or a page in response to the user's action. Tasks can work with
existing grants. Keep ordinary file picking available on older hosts.

### Viewing and thumbnails

The user selects preview, default open and thumbnail providers separately
for each file extension. Default open creates a pinned tab in tessoa.
See [manifest.md](manifest.md) for the declarations.

A script registers one synchronous renderer. This example handles files
whose first three bytes are an RGB colour.

```ts
tessoa.thumbnails.define(({ head }) => {
  if (head.length < 3) return
  const rgba = new Uint8Array([head[0], head[1], head[2], 255])
  return { width: 1, height: 1, rgba }
})
```

In Rust implement `Plugin::thumbnail` returning `Option<Thumbnail>`.
A fresh worker receives `extension`, file `size`, `head` (up to 2 MiB),
`tail` (up to 256 KiB without overlap) and `maxSide` (256). Return exactly
four straight RGBA bytes per pixel in row order, or no image if the sample
is insufficient. The worker has no file path or interactive grants. Keep
module initialization and rendering self-contained. Only settled, visible
icons are requested. A failure or timeout uses the host fallback.

### Folder grants and notifications

```ts
const root = tessoa.files.pickReadFolder()
try {
  let cursor = 0
  do {
    const page = tessoa.files.listFolder(root.id, "", cursor, 100)
    for (const entry of page.entries) {
      if (entry.isDir || !entry.path.endsWith(".swatch")) continue
      const file = tessoa.files.openInFolder(root.id, entry.path)
      try {
        const header = tessoa.files.readInFolder(file.id, 0, 256)
        // Inspect header here.
      } finally {
        tessoa.files.closeInFolder(file.id)
      }
    }
    cursor = page.next
  } while (cursor)
} finally {
  tessoa.files.releaseReadFolder(root.id)
}
```

- Declare `files.read-folder`. The user picks and confirms an ordinary
  local folder on a fixed Windows NTFS or ReFS volume. The host rejects
  drive roots, protected locations, redirected paths, hard-linked files
  and online-only placeholders. Never build a filesystem path from a name.
- `readFolders()` lists up to eight grants for this plugin instance. The
  root is `""`. Use the returned root-relative paths unchanged, with `/`
  separators and at most 32 components and 1,024 characters. A folder
  token cannot create files. A folder file handle cannot serve as a ref.
- Request up to 500 entries (0 chooses 200). A nonzero `next` is a
  single-use cursor for the same directory. Keep at most two cursors,
  resume within 60 seconds and restart on `folder-changed` or
  `cursor-expired`. Check `skipped` even for an empty page.
- Up to 256 open handles per instance. Read at most 256 KiB at a time.
  If the file changes, reopen it. Releasing a root discards all of its
  handles, cursors, watches and index. Unload, restart or user revocation
  can invalidate them at any point.
- To keep a listing fresh, subscribe to `tessoa.files.onFolderChanged`
  and request `watchFolder(root.id, true)` with separate consent. Events
  contain `root`, `sequence` and `kind`. Refresh the listing on
  `folder-changed`. Handle `folder-watch-ended` by offering manual
  refresh. Stop via `watchFolder(root.id, false)` and call the unsubscribe
  function returned by the listener registration. Rust receives
  `WorkspaceEvent::Folder`.

### Background metadata index

Also declare `files.index-folder` and call `startIndex(root.id)`. After
confirmation the scan appears in the transfer panel. It reads names,
sizes and timestamps, without parsing file contents. Only one scan per
instance can run at once. The session holds up to 100,000 entries or
32 MiB per instance. Use `controlIndex(root.id, action)` with `"pause"`,
`"resume"` or `"cancel"`. Resume may re-read the current directory.

Call `indexPageAt(root.id, 0, 0, 200)` to see the latest status. Refresh
on `index-changed`. While `running` or `paused`, use `scanned`, `skipped`
and `failed` for progress. A `complete` or `partial` snapshot is sorted
by relative path. Continue with the returned `version` and `next` until
`next` is zero. A watched change can make the snapshot `stale`. If the
version changed or the scan failed or was cancelled, discard the old
pages. Ask before starting another scan. A scan is never resumed across
a host restart.

### Derived data cache

Declare `files.cache`. Call `cacheEnable()` on an explicit action to ask
for up to 30 days of local storage. Reads and writes additionally need
`files.read-selected` and 1 to 16 durable, currently readable file refs.
Use the same ordered list of sources and a nonempty versioned key
(up to 128 UTF-8 bytes) for `cacheGet([ref], "palette/v1")` and
`cachePut([ref], "palette/v1", bytes)`. Include all parser options in
the key. A changed input causes a miss. Treat `undefined` (Rust `None`)
as a miss and handle permission errors separately.

Limit each value to 8 MiB. The host charges at least 64 KiB per record
and evicts entries under the 256 MiB per-plugin and 1 GiB shared limits.
Save only reproducible data. Files are unencrypted and excluded from
settings export. `cacheClear()` disables access immediately and requests
background deletion. Users can also revoke grants in the plugin settings.

The host cannot track every byte that contributed to a result. For
safety, releasing a durable input ref, revoking a read folder or
removing a history grant invalidates the plugin's entire cache. Expect
a new approval before writing again. Keep normal file access working
even when the cache is disabled.

## What the plugin cannot do

- Read a file or list a folder outside an explicit grant.
- Change, overwrite or delete a file, except by asking tessoa: renaming the
  selected files in a command (`files.rename`), moving references to the
  recycle bin after tessoa asks the user (`refs.trash`), copying or moving
  references to a folder the user picks (`refs.copyToPicked`,
  `refs.moveToPicked`). See [permissions.md](permissions.md).
- Remember a picked folder across restarts.

## Testing

A scenario answers the pickers and the name conflicts in the step whose
action leads to them: `pick-files = ["a.csv"]` picks files of the scenario's
folder (`[]` cancels), `pick-folder = "out"` picks a folder in it (`false`
cancels), `answer-conflict = "keep-both"` or `"skip"` answers a name that is
taken. `expect-created` checks the files the plugin created. A page's picker
may be answered by a later step; a command's and a task's must be answered in
the same step. See [testing.md](testing.md#answers).

```toml
[[steps]]
click = "export"
pick-folder = "out"
expect-created = ["out/report.csv"]
```
