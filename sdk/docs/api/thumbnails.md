<!-- Generated from wit/tessoa-plugin.wit by tessoa-witgen. Do not edit. -->

# thumbnails

A thumbnail provider receives bounded samples, without a path or a file handle.
The host only requests a thumbnail after the user chooses a provider.

## Functions

### render

```
wit  render: func(extension: string, size: u64, head: list<u8>, tail: list<u8>, max-side: u32) -> option<image>
rust fn thumbnail(extension: &str, size: u64, head: &[u8], tail: &[u8], max_side: u32) -> Option<Thumbnail>   (in impl Plugin)
ts   tessoa.thumbnails.define(({extension, size, head, tail, maxSide}) => ({width, height, rgba}))
```

Return none for an unsupported or incomplete file. The head contains
up to 2 MiB. The tail contains up to 256 KiB that did not fit in the head.

## Types

### image

Record; Rust `Image`, TypeScript `Image`.

| Field | Type | Meaning |
|---|---|---|
| `width` | `u32` |  |
| `height` | `u32` |  |
| `rgba` | `list<u8>` | Straight RGBA, row major, four bytes per pixel. |
