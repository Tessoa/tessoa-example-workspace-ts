<!-- Generated from wit/tessoa-plugin.wit by tessoa-witgen. Do not edit. -->

# web-host

Web pages: what a plugin sends to the web content of its pages. A page
whose manifest entry names a `web` file shows that file, and the files
beside it, in a browser view instead of a tree of nodes. The page still
opens, renders, takes events and closes through `pages`; tessoa only
reads the title and the state of its trees.

Messages go to the web content of a web page once it has loaded, in order. The web content cannot reach the network or the user's files itself; it asks the plugin, which has the permissions. In Rust this needs the SDK's `web` feature.

## Functions

### post

```
wit  post: func(page: page-id, data: string)
rust tessoa_plugin_sdk::web_host::post(page: PageId, data: &str)
ts   tessoa.webHost.post(page: PageId, data: string): void
```

Send a message to the web content of a page: JSON text, at most
1 MiB. tessoa delivers it once the content has loaded, in order. A
page that is not open, or is not a web page, drops it, and so does a
larger message; the plugin log says so.

Permission: none.

### post-binary

```
wit  post-binary: func(page: page-id, task: u64, data: list<u8>) -> result<string, string>
rust tessoa_plugin_sdk::web_host::post_binary(page: PageId, task: u64, data: &[u8]) -> Result<String, String>
ts   tessoa.webHost.postBinary(page: PageId, task: number, data: Uint8Array): string
```

Queue one binary block of at most one MiB for an open web page.
Returns a temporary URL. Success means queued, not processed.

Permission: none.

### prepare-upload

```
wit  prepare-upload: func(page: page-id, task: u64) -> result<string, string>
rust tessoa_plugin_sdk::web_host::prepare_upload(page: PageId, task: u64) -> Result<String, String>
ts   tessoa.webHost.prepareUpload(page: PageId, task: number): string
```

Reserve a single upload. Pass the URL to the page for a same-origin PUT.

Permission: none.

### take-binary

```
wit  take-binary: func(page: page-id, task: u64) -> result<list<u8>, string>
rust tessoa_plugin_sdk::web_host::take_binary(page: PageId, task: u64) -> Result<Vec<u8>, String>
ts   tessoa.webHost.takeBinary(page: PageId, task: number): Uint8Array
```

Consume a block just once after the page reports a successful PUT.

Permission: none.

## Types

### page-id

Defined in [pages-host](pages-host.md#page-id).
