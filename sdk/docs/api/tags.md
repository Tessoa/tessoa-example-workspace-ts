<!-- Generated from wit/tessoa-plugin.wit by tessoa-witgen. Do not edit. -->

# tags

Only the tags the host lets the plugin see. Equal colours can have different ids.

## Functions

### pick-targets

```
wit  pick-targets: func() -> result<list<file-ref>, string>
rust tessoa_plugin_sdk::tags::pick_targets() -> Result<Vec<FileRef>, String>
ts   tessoa.tags.pickTargets(): FileRef[]
```

Choose targets in the host. The host handles the clipboard and paths.

Permission: `tags.read`.

### list

```
wit  list: func() -> result<list<tag>, string>
rust tessoa_plugin_sdk::tags::list() -> Result<Vec<Tag>, String>
ts   tessoa.tags.list(): Tag[]
```

Read the catalogue of tags by id.

Permission: `tags.read`.

### for-files

```
wit  for-files: func(files: list<file-ref>) -> result<list<list<string>>, string>
rust tessoa_plugin_sdk::tags::for_files(files: &[FileRef]) -> Result<Vec<Vec<String>>, String>
ts   tessoa.tags.forFiles(files: FileRef[]): string[][]
```

Return the ids for each reference, in order.

Permission: `tags.read`.

### apply

```
wit  apply: func(files: list<file-ref>, tag-id: string, add: bool) -> result<list<outcome>, string>
rust tessoa_plugin_sdk::tags::apply(files: &[FileRef], tag_id: &str, add: bool) -> Result<Vec<Outcome>, String>
ts   tessoa.tags.apply(files: FileRef[], tagId: string, add: boolean): Outcome[]
```

Show the change for approval. Never replaces unrelated tags.

Permission: `tags.write`.

## Types

### file-ref

Defined in [files](files.md#file-ref).

### tag

Record; Rust `Tag`, TypeScript `Tag`.

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` |  |
| `name` | `string` |  |
| `color` | `string` |  |

### outcome

Record; Rust `Outcome`, TypeScript `Outcome`.

| Field | Type | Meaning |
|---|---|---|
| `file` | `file-ref` |  |
| `status` | `string` |  |
