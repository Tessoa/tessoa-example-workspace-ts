<!-- Generated from wit/tessoa-plugin.wit by tessoa-witgen. Do not edit. -->

# media

Metadata for an authorized file. No unrelated fields such as GPS data.

## Functions

### probe

```
wit  probe: func(file: file-ref, fields: list<string>) -> result<list<field>, string>
rust tessoa_plugin_sdk::media::probe(file: FileRef, fields: &[String]) -> Result<Vec<Field>, String>
ts   tessoa.media.probe(file: FileRef, fields: string[]): Field[]
```

Request width, height, durationMs or dateTaken. A missing value is
empty and its source explains why. Times retain their known offset.

Permission: `files.read-selected`.

### probe-handle

```
wit  probe-handle: func(handle: handle, fields: list<string>) -> result<list<field>, string>
rust tessoa_plugin_sdk::media::probe_handle(handle: Handle, fields: &[String]) -> Result<Vec<Field>, String>
ts   tessoa.media.probeHandle(handle: Handle, fields: string[]): Field[]
```

Use a command or column handle under that call's own permission.

Permission: `files.read-selected`.

## Types

### file-ref

Defined in [files](files.md#file-ref).

### handle

Defined in [files](files.md#handle).

### field

Record; Rust `Field`, TypeScript `Field`.

| Field | Type | Meaning |
|---|---|---|
| `name` | `string` |  |
| `value` | `string` |  |
| `source` | `string` |  |
| `time-zone` | `string` |  |
