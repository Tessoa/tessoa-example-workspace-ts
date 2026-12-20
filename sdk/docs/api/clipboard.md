<!-- Generated from wit/tessoa-plugin.wit by tessoa-witgen. Do not edit. -->

# clipboard

The system clipboard.

## Functions

### write-text

```
wit  write-text: func(text: string) -> result<_, error>
rust tessoa_plugin_sdk::clipboard::write_text(text: &str) -> Result<(), Error>
ts   tessoa.clipboard.writeText(text: string): void
```

Put text on the clipboard.
Requires the `clipboard.write` permission.

Permission: `clipboard.write`.

### write-image

```
wit  write-image: func(png: list<u8>) -> result<_, string>
rust tessoa_plugin_sdk::clipboard::write_image(png: &[u8]) -> Result<(), String>
ts   tessoa.clipboard.writeImage(png: Uint8Array): void
```

Copy a PNG after a user action. At most eight MiB of encoded data.

Permission: `clipboard.write-image`.

## Types

### error

Defined in [files](files.md#error).
