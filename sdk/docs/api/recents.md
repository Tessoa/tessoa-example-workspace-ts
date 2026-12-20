<!-- Generated from wit/tessoa-plugin.wit by tessoa-witgen. Do not edit. -->

# recents

Recent documents the user explicitly allowed the plugin to reopen.

## Functions

### record

```
wit  record: func(file: file-ref) -> result<string, string>
rust tessoa_plugin_sdk::recents::record(file: FileRef) -> Result<String, String>
ts   tessoa.recents.record(file: FileRef): string
```

Save a bounded, expiring record after confirmation in the host.

Permission: `files.history`.

### reopen

```
wit  reopen: func(id: string) -> result<file-ref, string>
rust tessoa_plugin_sdk::recents::reopen(id: &str) -> Result<FileRef, String>
ts   tessoa.recents.reopen(id: string): FileRef
```

Recheck the grant and identity before issuing a new read-only reference.

Permission: `files.history`.

### remove

```
wit  remove: func(id: string) -> result<_, string>
rust tessoa_plugin_sdk::recents::remove(id: &str) -> Result<(), String>
ts   tessoa.recents.remove(id: string): void
```

Forget one record and invalidate outstanding reopened references.

Permission: `files.history`.

### clear

```
wit  clear: func() -> result<_, string>
rust tessoa_plugin_sdk::recents::clear() -> Result<(), String>
ts   tessoa.recents.clear(): void
```

Forget this plugin's history.

Permission: `files.history`.

## Types

### file-ref

Defined in [files](files.md#file-ref).
