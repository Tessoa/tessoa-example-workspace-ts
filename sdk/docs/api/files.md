<!-- Generated from wit/tessoa-plugin.wit by tessoa-witgen. Do not edit. -->

# files

The files the user hands to the plugin: the ones selected for the current
command, the ones picked in tessoa's file picker, and new files in a folder
the user picked.

## Functions

### selected

```
wit  selected: func() -> list<file-info>
rust tessoa_plugin_sdk::files::selected() -> Vec<FileInfo>
ts   tessoa.files.selected(): FileInfo[]
```

The files that were selected when the command was triggered.

Permission: none.

### read

```
wit  read: func(handle: handle, offset: u64, max-len: u32) -> result<list<u8>, error>
rust tessoa_plugin_sdk::files::read(handle: Handle, offset: u64, max_len: u32) -> Result<Vec<u8>, Error>
ts   tessoa.files.read(handle: Handle, offset?: number, maxLen?: number): Uint8Array
```

Read up to `max-len` bytes starting at `offset`.
Requires the `files.read-selected` permission; in `columns.values`,
the `files.read-listed` permission.

Permission: `files.read-selected`.

TypeScript also has:

```
tessoa.files.readAll(handle: Handle): Uint8Array
```

### rename

```
wit  rename: func(items: list<rename-request>) -> result<list<rename-outcome>, error>
rust tessoa_plugin_sdk::files::rename(items: &[RenameRequest]) -> Result<Vec<RenameOutcome>, Error>
ts   tessoa.files.rename(items: RenameRequest[]): RenameOutcome[]
```

Ask the host to rename files. One outcome per request, in order; one
failure does not stop the others.
Requires the `files.rename-selected` permission.

Permission: `files.rename-selected`.

### keep

```
wit  keep: func(handle: handle) -> result<file-ref, error>
rust tessoa_plugin_sdk::files::keep(handle: Handle) -> Result<FileRef, Error>
ts   tessoa.files.keep(handle: Handle): FileRef
```

Turn a selected file into a reference that stays valid after the
command returns, and after tessoa restarts. The host follows the file
when tessoa moves or renames it.
Requires the `files.keep` permission.

Permission: `files.keep`.

### pick-files

```
wit  pick-files: func(title: string, extensions: list<string>, multiple: bool) -> result<list<file-ref>, error>
rust tessoa_plugin_sdk::files::pick_files(title: &str, extensions: &[&str], multiple: bool) -> Result<Vec<FileRef>, Error>
ts   tessoa.files.pickFiles(options?: PickFilesOptions): Promise<FileRef[]>
```

Let the user pick files in tessoa's file picker, and wait for the
choice. `extensions` limits the files offered, without the dot, such
as `csv`; empty offers every file. Returns references to the picked
files, read with `refs.read`; empty when the user cancelled. A page
cannot wait, and calls `pick-files-start` instead.

Permission: none.

TypeScript also has:

```
```

### pick-files-start

```
wit  pick-files-start: func(title: string, extensions: list<string>, multiple: bool) -> result<u64, error>
rust tessoa_plugin_sdk::files::pick_files_start(title: &str, extensions: &[&str], multiple: bool) -> Result<u64, Error>
ts   none: await tessoa.files.pickFiles(...) calls it in a page's handler
```

`pick-files` for a page: returns at once with a call id, and the
choice arrives as a `picked-files` event of the page. Only a page can
call it.

Permission: none.

### pick-folder

```
wit  pick-folder: func(title: string) -> result<option<folder>, error>
rust tessoa_plugin_sdk::files::pick_folder(title: &str) -> Result<Option<Folder>, Error>
ts   tessoa.files.pickFolder(options?: PickFolderOptions): Promise<Folder | undefined>
```

Let the user pick a folder, and wait for the choice; none when the
user cancelled. The plugin can create files in the folder with
`create-file`, and nothing else. A page calls `pick-folder-start`.

Permission: none.

TypeScript also has:

```
```

### pick-folder-start

```
wit  pick-folder-start: func(title: string) -> result<u64, error>
rust tessoa_plugin_sdk::files::pick_folder_start(title: &str) -> Result<u64, Error>
ts   none: await tessoa.files.pickFolder(...) calls it in a page's handler
```

`pick-folder` for a page: the choice arrives as a `picked-folder`
event. Only a page can call it.

Permission: none.

### folder-name

```
wit  folder-name: func(folder: folder) -> result<string, error>
rust tessoa_plugin_sdk::files::folder_name(folder: Folder) -> Result<String, Error>
ts   tessoa.files.folderName(folder: Folder): string
```

The name of a picked folder, without the directories above it.

Permission: none.

### release-folder

```
wit  release-folder: func(folder: folder)
rust tessoa_plugin_sdk::files::release_folder(folder: Folder)
ts   tessoa.files.releaseFolder(folder: Folder): void
```

Forget a picked folder; creating files in it fails afterwards.

Permission: none.

### create-file

```
wit  create-file: func(folder: folder, path: string, data: list<u8>) -> result<create-outcome, error>
rust tessoa_plugin_sdk::files::create_file(folder: Folder, path: &str, data: &[u8]) -> Result<CreateOutcome, Error>
ts   tessoa.files.createFile(folder: Folder, path: string, data: Uint8Array | string): Promise<CreateOutcome>
```

Create a file in a picked folder, and wait until it is written.
`path` is relative to the folder and written with `/`, such as
`report.csv` or `2026/report.csv`; missing folders on the way are
created. A path with `..`, a drive, a backslash, a name Windows
reserves (such as `con`) or a name that ends in a dot or a space is
refused as `invalid`. At most 64 MiB. An existing file is never
replaced: when the name is taken, tessoa asks the user whether to keep
both, with a number added to the new name, or to skip it. The new file
is in tessoa's undo and activity log. A page calls
`create-file-start`.
Requires the `files.create` permission.

Permission: `files.create`.

### create-file-start

```
wit  create-file-start: func(folder: folder, path: string, data: list<u8>) -> result<u64, error>
rust tessoa_plugin_sdk::files::create_file_start(folder: Folder, path: &str, data: &[u8]) -> Result<u64, Error>
ts   none: await tessoa.files.createFile(...) calls it in a page's handler
```

`create-file` for a page: returns at once with a call id, and the
outcome arrives as a `created` event of the page. Only a page can
call it.
Requires the `files.create` permission.

Permission: `files.create`.

### handoff

```
wit  handoff: func(page: u64, handle: handle) -> result<file-ref, string>
rust tessoa_plugin_sdk::files::handoff(page: u64, handle: Handle) -> Result<FileRef, String>
ts   tessoa.files.handoff(page: number, handle: Handle): FileRef
```

Pass a command handle to an open page of this plugin. The returned
read-only reference expires with the page. It grants no directory access.

Permission: `files.read-selected`.

### relative-path

```
wit  relative-path: func(handle: handle) -> option<string>
rust tessoa_plugin_sdk::files::relative_path(handle: Handle) -> Option<String>
ts   tessoa.files.relativePath(handle: Handle): string | undefined
```

The file name relative to the common directory of an explicit selection,
if the files were handed over together and the directory is unambiguous.

Permission: none.

### expose

```
wit  expose: func(page: u64, file: file-ref, task: u64) -> result<string, string>
rust tessoa_plugin_sdk::files::expose(page: u64, file: FileRef, task: u64) -> Result<String, String>
ts   tessoa.files.expose(page: number, file: FileRef, task: number): string
```

A temporary URL in the web page's own origin. Use a fresh nonzero task
number per load. Cancel it when superseded. Never store or log the URL.

Permission: `files.read-selected`.

### cancel

```
wit  cancel: func(page: u64, task: u64) -> result<_, string>
rust tessoa_plugin_sdk::files::cancel(page: u64, task: u64) -> Result<(), String>
ts   tessoa.files.cancel(page: number, task: number): void
```

Cancel all resources and pending binary transfers of this page and task.

Permission: none.

### pick-read-folder

```
wit  pick-read-folder: func() -> result<read-folder, string>
rust tessoa_plugin_sdk::files::pick_read_folder() -> Result<ReadFolder, String>
ts   tessoa.files.pickReadFolder(): ReadFolder
```

Ask the user to select and confirm a local folder. Requires files.read-folder.

Permission: `files.read-folder`.

### read-folders

```
wit  read-folders: func() -> result<list<read-folder>, string>
rust tessoa_plugin_sdk::files::read_folders() -> Result<Vec<ReadFolder>, String>
ts   tessoa.files.readFolders(): ReadFolder[]
```

Read grants belonging to this plugin instance in this session.

Permission: `files.read-folder`.

### list-folder

```
wit  list-folder: func(root: u64, path: string, cursor: u64, limit: u32) -> result<folder-page, string>
rust tessoa_plugin_sdk::files::list_folder(root: u64, path: &str, cursor: u64, limit: u32) -> Result<FolderPage, String>
ts   tessoa.files.listFolder(root: number, path: string, cursor: number, limit: number): FolderPage
```

Begin with path "" for the root, cursor 0. Limit 0 selects 200, maximum 500.

Permission: `files.read-folder`.

### open-in-folder

```
wit  open-in-folder: func(root: u64, path: string) -> result<folder-file, string>
rust tessoa_plugin_sdk::files::open_in_folder(root: u64, path: &str) -> Result<FolderFile, String>
ts   tessoa.files.openInFolder(root: number, path: string): FolderFile
```

Open an existing file beneath a granted root. The handle is bound to the current version.

Permission: `files.read-folder`.

### read-in-folder

```
wit  read-in-folder: func(file: u64, offset: u64, length: u32) -> result<list<u8>, string>
rust tessoa_plugin_sdk::files::read_in_folder(file: u64, offset: u64, length: u32) -> Result<Vec<u8>, String>
ts   tessoa.files.readInFolder(file: number, offset: number, length: number): Uint8Array
```

Read at most 256 KiB. Changed or revoked files fail closed.

Permission: `files.read-folder`.

### close-in-folder

```
wit  close-in-folder: func(file: u64) -> result<_, string>
rust tessoa_plugin_sdk::files::close_in_folder(file: u64) -> Result<(), String>
ts   tessoa.files.closeInFolder(file: number): void
```

Permission: `files.read-folder`.

### watch-folder

```
wit  watch-folder: func(root: u64, enable: bool) -> result<_, string>
rust tessoa_plugin_sdk::files::watch_folder(root: u64, enable: bool) -> Result<(), String>
ts   tessoa.files.watchFolder(root: number, enable: boolean): void
```

Ask for change notifications. A folder-changed event invalidates the whole listing.

Permission: `files.read-folder`.

### release-read-folder

```
wit  release-read-folder: func(root: u64) -> result<_, string>
rust tessoa_plugin_sdk::files::release_read_folder(root: u64) -> Result<(), String>
ts   tessoa.files.releaseReadFolder(root: number): void
```

Revoke the grant and discard its open files, cursors, watch and index.

Permission: `files.read-folder`.

### start-index

```
wit  start-index: func(root: u64) -> result<_, string>
rust tessoa_plugin_sdk::files::start_index(root: u64) -> Result<(), String>
ts   tessoa.files.startIndex(root: number): void
```

Start a user-visible background metadata scan. Also requires files.index-folder.

Permission: `files.index-folder`.

### control-index

```
wit  control-index: func(root: u64, action: string) -> result<_, string>
rust tessoa_plugin_sdk::files::control_index(root: u64, action: &str) -> Result<(), String>
ts   tessoa.files.controlIndex(root: number, action: string): void
```

Pause, resume or cancel this plugin's scan. Actions are "pause", "resume" and "cancel".

Permission: `files.index-folder`.

### index-page-at

```
wit  index-page-at: func(root: u64, version: u64, start: u32, limit: u32) -> result<index-page, string>
rust tessoa_plugin_sdk::files::index_page_at(root: u64, version: u64, start: u32, limit: u32) -> Result<IndexPage, String>
ts   tessoa.files.indexPageAt(root: number, version: number, start: number, limit: number): IndexPage
```

Request version 0 for the latest snapshot. Pass its version and next offset to continue.

Permission: `files.index-folder`.

### cache-enable

```
wit  cache-enable: func() -> result<_, string>
rust tessoa_plugin_sdk::files::cache_enable() -> Result<(), String>
ts   tessoa.files.cacheEnable(): void
```

Ask to enable a private, discardable cache for this installation. Requires files.cache.

Permission: `files.cache`.

### cache-get

```
wit  cache-get: func(sources: list<file-ref>, key: string) -> result<option<list<u8>>, string>
rust tessoa_plugin_sdk::files::cache_get(sources: &[FileRef], key: &str) -> Result<Option<Vec<u8>>, String>
ts   tessoa.files.cacheGet(sources: FileRef[], key: string): Uint8Array | undefined
```

Include all input file references and a parser version in the key. A miss returns none.

Permission: `files.cache`.

### cache-put

```
wit  cache-put: func(sources: list<file-ref>, key: string, data: list<u8>) -> result<_, string>
rust tessoa_plugin_sdk::files::cache_put(sources: &[FileRef], key: &str, data: &[u8]) -> Result<(), String>
ts   tessoa.files.cachePut(sources: FileRef[], key: string, data: Uint8Array): void
```

Only store reproducible results. Up to 8 MiB per entry, 256 MiB per plugin.

Permission: `files.cache`.

### cache-clear

```
wit  cache-clear: func() -> result<_, string>
rust tessoa_plugin_sdk::files::cache_clear() -> Result<(), String>
ts   tessoa.files.cacheClear(): void
```

Disable this plugin's cache and discard all its entries.

Permission: `files.cache`.

### create-folders

```
wit  create-folders: func(folder: folder, paths: list<string>) -> result<list<folder-result>, string>
rust tessoa_plugin_sdk::files::create_folders(folder: Folder, paths: &[String]) -> Result<Vec<FolderResult>, String>
ts   tessoa.files.createFolders(folder: Folder, paths: string[]): FolderResult[]
```

Preview the plan in tessoa, then create empty folders below the picked
destination if the user agrees. No files or placeholders are created.

Permission: `files.create`.

### create-writer

```
wit  create-writer: func(folder: folder, path: string) -> result<u64, string>
rust tessoa_plugin_sdk::files::create_writer(folder: Folder, path: &str) -> Result<u64, String>
ts   tessoa.files.createWriter(folder: Folder, path: string): number
```

Start a new file under a picked destination. This never replaces a file.

Permission: `files.create`.

### append-writer

```
wit  append-writer: func(writer: u64, data: list<u8>) -> result<u64, string>
rust tessoa_plugin_sdk::files::append_writer(writer: u64, data: &[u8]) -> Result<u64, String>
ts   tessoa.files.appendWriter(writer: number, data: Uint8Array): number
```

Append one chunk of at most one MiB in order. Returns the total bytes.

Permission: `files.create`.

### finish-writer

```
wit  finish-writer: func(writer: u64) -> result<file-ref, string>
rust tessoa_plugin_sdk::files::finish_writer(writer: u64) -> Result<FileRef, String>
ts   tessoa.files.finishWriter(writer: number): FileRef
```

Publish the completed file and return its reference.

Permission: `files.create`.

### cancel-writer

```
wit  cancel-writer: func(writer: u64) -> result<_, string>
rust tessoa_plugin_sdk::files::cancel_writer(writer: u64) -> Result<(), String>
ts   tessoa.files.cancelWriter(writer: number): void
```

Drop an unfinished file, even if no chunks have arrived.

Permission: `files.create`.

TypeScript also has:

```
tessoa.files.saveAs(folder: Folder, path: string, data: Uint8Array | string): FileRef
```

## Types

### handle

`handle` is `u32` (Rust `u32`, TypeScript `number`).

Identifies one selected file for the duration of the current command.
Handles are issued by the host when the command starts and are invalid
after it returns.

### file-ref

`file-ref` is `u64` (Rust `u64`, TypeScript `number`).

Identifies a file the host keeps for the plugin, across commands and
across restarts. References come from the user: a file kept with
`keep`, a file dropped on a page, a file picked with `pick-files`, or
a file the plugin created with `create-file`. The plugin sees the
number only.

### folder

`folder` is `u64` (Rust `u64`, TypeScript `number`).

Identifies a folder the user picked for the plugin to create files
in. It is valid until the plugin stops or tessoa restarts, or until
`release-folder`; the plugin sees its name, never its path.

### file-info

Record; Rust `FileInfo`, TypeScript `FileInfo`.

| Field | Type | Meaning |
|---|---|---|
| `handle` | `handle` |  |
| `name` | `string` | File name without the directory. Plugins never see the directory. |
| `size` | `u64` | Size in bytes. |
| `modified-ms` | `s64` | Last modification time as Unix epoch milliseconds. |
| `is-dir` | `bool` |  |

### error

Variant; Rust `Error`, TypeScript `FilesError` (thrown) with `kind: ErrorKind`.

| Case | Payload | Meaning |
|---|---|---|
| `not-granted` | `string` | The handle or reference was not issued to this plugin, or is no longer valid. |
| `permission-denied` | `string` | The manifest does not declare the permission this call needs. |
| `io` | `string` | The file system or the host reported an error. |
| `invalid` | `string` | The request cannot be carried out as made, for example a path with `..` in it, or a call a page cannot make. Carries the reason. |

### rename-request

Record; Rust `RenameRequest`, TypeScript `RenameRequest`.

| Field | Type | Meaning |
|---|---|---|
| `handle` | `handle` |  |
| `new-name` | `string` | New file name without the directory. Names that contain a path separator or `..` are rejected. |

### rename-outcome

Variant; Rust `RenameOutcome`, TypeScript `RenameOutcome`.

| Case | Payload | Meaning |
|---|---|---|
| `renamed` | `string` | Renamed. Carries the final name; the host may have changed it to resolve a conflict. |
| `skipped` | `string` | Nothing to do, for example because the name did not change. Carries the reason. |
| `failed` | `string` | Failed. Carries the reason. |

### create-outcome

Variant; Rust `CreateOutcome`, TypeScript `CreateOutcome`.

What `create-file` did.

| Case | Payload | Meaning |
|---|---|---|
| `created` | `file-ref` | Created. Carries a reference to the new file, whose name has a number added when the user chose to keep both. |
| `skipped` | `string` | Not created: the user chose to skip it because a file of that name exists. Carries the reason. |

### read-folder

Record; Rust `ReadFolder`, TypeScript `ReadFolder`.

A separate, session-only, read-only folder chosen in the host.
Its id cannot be used for creation, or in place of a file reference.

| Field | Type | Meaning |
|---|---|---|
| `id` | `u64` |  |
| `name` | `string` |  |

### folder-entry

Record; Rust `FolderEntry`, TypeScript `FolderEntry`.

| Field | Type | Meaning |
|---|---|---|
| `path` | `string` | Relative to the chosen root, with forward slashes. |
| `is-dir` | `bool` |  |
| `size` | `u64` |  |
| `modified-ms` | `s64` |  |

### folder-page

Record; Rust `FolderPage`, TypeScript `FolderPage`.

| Field | Type | Meaning |
|---|---|---|
| `entries` | `list<folder-entry>` |  |
| `next` | `u64` | Opaque cursor. Zero means there is no next page. |
| `skipped` | `u32` |  |

### folder-file

Record; Rust `FolderFile`, TypeScript `FolderFile`.

| Field | Type | Meaning |
|---|---|---|
| `id` | `u64` | Only read-in-folder and close-in-folder accept this id. |
| `size` | `u64` |  |
| `revision` | `string` |  |

### index-page

Record; Rust `IndexPage`, TypeScript `IndexPage`.

| Field | Type | Meaning |
|---|---|---|
| `status` | `string` |  |
| `version` | `u64` |  |
| `scanned` | `u32` |  |
| `skipped` | `u32` |  |
| `failed` | `u32` |  |
| `entries` | `list<folder-entry>` |  |
| `next` | `u32` | Offset for the next page, zero at the end. |

### folder-result

Record; Rust `FolderResult`, TypeScript `FolderResult`.

| Field | Type | Meaning |
|---|---|---|
| `path` | `string` |  |
| `status` | `string` |  |
