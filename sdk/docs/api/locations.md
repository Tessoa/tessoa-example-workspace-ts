<!-- Generated from wit/tessoa-plugin.wit by tessoa-witgen. Do not edit. -->

# locations

Observe the active location with no access to names, paths or contents.

## Functions

### current

```
wit  current: func() -> result<snapshot, string>
rust tessoa_plugin_sdk::locations::current() -> Result<Snapshot, String>
ts   tessoa.locations.current(): Snapshot
```

Current snapshot while subscribed. Identifiers expire with the subscription.

Permission: `locations.observe`.

### subscribe

```
wit  subscribe: func(enabled: bool) -> result<snapshot, string>
rust tessoa_plugin_sdk::locations::subscribe(enabled: bool) -> Result<Snapshot, String>
ts   tessoa.locations.subscribe(enabled: boolean): Snapshot
```

Enable with consent, returning the first snapshot. Disable with false.

Permission: `locations.observe`.

## Types

### snapshot

Record; Rust `Snapshot`, TypeScript `Snapshot`.

| Field | Type | Meaning |
|---|---|---|
| `sequence` | `u64` |  |
| `window` | `u64` |  |
| `group` | `u64` |  |
| `tab` | `u64` |  |
| `location` | `u64` |  |
| `kind` | `string` |  |
| `reason` | `string` |  |
