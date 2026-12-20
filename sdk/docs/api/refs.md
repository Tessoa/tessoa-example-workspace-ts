<!-- Generated from wit/tessoa-plugin.wit by tessoa-witgen. Do not edit. -->

# refs

Files the host keeps for the plugin. Every function works on references
issued to this plugin; any other reference is refused.

## Functions

### info

```
wit  info: func(refs: list<file-ref>) -> list<ref-info>
rust tessoa_plugin_sdk::refs::info(refs: &[FileRef]) -> Vec<RefInfo>
ts   tessoa.refs.info(refs: FileRef[]): RefInfo[]
```

Describe references. References that were never issued to this plugin,
or were released, are left out of the result.

Permission: none.

### read

```
wit  read: func(ref: file-ref, offset: u64, max-len: u32) -> result<list<u8>, error>
rust tessoa_plugin_sdk::refs::read(ref: FileRef, offset: u64, max_len: u32) -> Result<Vec<u8>, Error>
ts   tessoa.refs.read(ref: FileRef, offset?: number, maxLen?: number): Uint8Array
```

Read up to `max-len` bytes of a referenced file, starting at `offset`:
a file the user dropped on a page or picked, or one the plugin kept or
created.
Requires the `files.read-selected` permission.

Permission: `files.read-selected`.

TypeScript also has:

```
tessoa.refs.readAll(ref: FileRef): Uint8Array
```

### release

```
wit  release: func(refs: list<file-ref>)
rust tessoa_plugin_sdk::refs::release(refs: &[FileRef])
ts   tessoa.refs.release(refs: FileRef[]): void
```

Forget references. The files themselves are not touched.

Permission: none.

### copy-to-picked

```
wit  copy-to-picked: func(refs: list<file-ref>) -> result<u64, error>
rust tessoa_plugin_sdk::refs::copy_to_picked(refs: &[FileRef]) -> Result<u64, Error>
ts   tessoa.refs.copyToPicked(refs: FileRef[]): number
```

Let the user pick a folder and copy the files there, with tessoa's
progress, conflict handling and undo. Returns at once with a transfer
id; the outcome arrives as a `transfer-done` event of the page that
made the call.
Requires the `files.transfer` permission.

Permission: `files.transfer`.

### move-to-picked

```
wit  move-to-picked: func(refs: list<file-ref>) -> result<u64, error>
rust tessoa_plugin_sdk::refs::move_to_picked(refs: &[FileRef]) -> Result<u64, Error>
ts   tessoa.refs.moveToPicked(refs: FileRef[]): number
```

Like `copy-to-picked`, moving instead of copying. The references
follow the files.
Requires the `files.transfer` permission.

Permission: `files.transfer`.

### open

```
wit  open: func(ref: file-ref) -> result<_, error>
rust tessoa_plugin_sdk::refs::open(ref: FileRef) -> Result<(), Error>
ts   tessoa.refs.open(ref: FileRef): void
```

Open the file the way a double click in tessoa would.
Requires the `files.open` permission.

Permission: `files.open`.

### reveal

```
wit  reveal: func(ref: file-ref) -> result<_, error>
rust tessoa_plugin_sdk::refs::reveal(ref: FileRef) -> Result<(), Error>
ts   tessoa.refs.reveal(ref: FileRef): void
```

Show the file in a new tessoa tab, selected.
Requires the `files.open` permission.

Permission: `files.open`.

### trash

```
wit  trash: func(refs: list<file-ref>) -> result<u64, error>
rust tessoa_plugin_sdk::refs::trash(refs: &[FileRef]) -> Result<u64, Error>
ts   tessoa.refs.trash(refs: FileRef[]): number
```

Move the files to the recycle bin (the Trash on macOS). tessoa always
asks the user first, in its own dialog that names the plugin; the
plugin cannot skip that. Returns at once with a transfer id; the
outcome arrives as a `transfer-done` event of the page that made the
call.
Requires the `files.delete` permission.

Permission: `files.delete`.

### resolve-related

```
wit  resolve-related: func(base: file-ref, paths: list<string>) -> result<list<related-file>, string>
rust tessoa_plugin_sdk::refs::resolve_related(base: FileRef, paths: &[String]) -> Result<Vec<RelatedFile>, String>
ts   tessoa.refs.resolveRelated(base: FileRef, paths: string[]): RelatedFile[]
```

Ask the user for named attachments under the original document's
directory. Approval of one path never approves another path.

Permission: `files.read-relative`.

### resolve-relative

```
wit  resolve-relative: func(base: file-ref, path: string) -> result<file-ref, string>
rust tessoa_plugin_sdk::refs::resolve_relative(base: FileRef, path: &str) -> Result<FileRef, String>
ts   tessoa.refs.resolveRelative(base: FileRef, path: string): FileRef
```

Resolve a single attachment, read-only, with the same rules.

Permission: `files.read-relative`.

### identity

```
wit  identity: func(file: file-ref) -> result<string, string>
rust tessoa_plugin_sdk::refs::identity(file: FileRef) -> Result<String, String>
ts   tessoa.refs.identity(file: FileRef): string
```

An opaque identity scoped to this plugin. Never a path or a grant.

Permission: `files.read-selected`.

### revision

```
wit  revision: func(file: file-ref) -> result<string, string>
rust tessoa_plugin_sdk::refs::revision(file: FileRef) -> Result<String, String>
ts   tessoa.refs.revision(file: FileRef): string
```

The current version, for comparison or a conditional save.

Permission: `files.read-selected`.

### watch

```
wit  watch: func(file: file-ref, enabled: bool) -> result<_, string>
rust tessoa_plugin_sdk::refs::watch(file: FileRef, enabled: bool) -> Result<(), String>
ts   tessoa.refs.watch(file: FileRef, enabled: boolean): void
```

Start or stop receiving changes while the reference is valid.

Permission: `files.read-selected`.

### authorize-write

```
wit  authorize-write: func(file: file-ref, persist: bool) -> result<string, string>
rust tessoa_plugin_sdk::refs::authorize_write(file: FileRef, persist: bool) -> Result<String, String>
ts   tessoa.refs.authorizeWrite(file: FileRef, persist: boolean): string
```

Ask for a separate grant to replace just this file. A persistent grant
requires explicit consent. A followed file or attachment is never writable.

Permission: `files.write-selected`.

### write

```
wit  write: func(file: file-ref, data: list<u8>, expected-revision: string) -> result<string, string>
rust tessoa_plugin_sdk::refs::write(file: FileRef, data: &[u8], expected_revision: &str) -> Result<String, String>
ts   tessoa.refs.write(file: FileRef, data: Uint8Array, expectedRevision: string): string
```

Replace the approved file only if the identity and version still match.
Returns the new revision. Preserve edits when the call reports a conflict.

Permission: `files.write-selected`.

### revoke-write

```
wit  revoke-write: func(file: file-ref) -> result<_, string>
rust tessoa_plugin_sdk::refs::revoke_write(file: FileRef) -> Result<(), String>
ts   tessoa.refs.revokeWrite(file: FileRef): void
```

Drop the permission to save this file, including across restarts.

Permission: none.

## Types

### file-ref

Defined in [files](files.md#file-ref).

### error

Defined in [files](files.md#error).

### ref-info

Record; Rust `RefInfo`, TypeScript `RefInfo`.

| Field | Type | Meaning |
|---|---|---|
| `ref` | `file-ref` |  |
| `name` | `string` | File name without the directory. |
| `size` | `u64` | Size in bytes; 0 for a folder or a file that is gone. |
| `modified-ms` | `s64` | Last modification time as Unix epoch milliseconds. |
| `is-dir` | `bool` |  |
| `exists` | `bool` | False when the file is no longer where the host last saw it. |

### transfer-outcome

Variant; Rust `TransferOutcome`, TypeScript `TransferOutcome`.

What happened to one file of a copy, a move or a delete.

| Case | Payload | Meaning |
|---|---|---|
| `done` | none | Copied, moved, or moved to the recycle bin. |
| `skipped` | `string` | Left alone, for example because the user cancelled. Carries the reason. |
| `failed` | `string` | Failed. Carries the reason. |

### related-file

Record; Rust `RelatedFile`, TypeScript `RelatedFile`.

| Field | Type | Meaning |
|---|---|---|
| `path` | `string` |  |
| `file` | `option<file-ref>` |  |
| `status` | `string` |  |
