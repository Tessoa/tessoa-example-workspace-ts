<!-- Generated from wit/tessoa-plugin.wit by tessoa-witgen. Do not edit. -->

# host

Check the runtime in use. A positive answer never replaces authorization.

## Functions

### capabilities

```
wit  capabilities: func(names: list<string>) -> list<capability>
rust tessoa_plugin_sdk::host::capabilities(names: &[String]) -> Vec<Capability>
ts   tessoa.host.capabilities(names: string[]): Capability[]
```

Unknown names return four false flags. Per-file access is checked again
on every operation, including when a feature is available.

Permission: none.

## Types

### capability

Record; Rust `Capability`, TypeScript `Capability`.

| Field | Type | Meaning |
|---|---|---|
| `name` | `string` |  |
| `supported` | `bool` |  |
| `available` | `bool` |  |
| `declared` | `bool` |  |
| `granted` | `bool` |  |
