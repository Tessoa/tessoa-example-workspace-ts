<!-- Generated from wit/tessoa-plugin.wit by tessoa-witgen. Do not edit. -->

# API reference

Interface package `tessoa:plugin@0.2.3`. Every function exists in three forms that mean the same thing:

| Form | Where | Example |
|---|---|---|
| WIT | `wit/tessoa-plugin.wit`, the definition | `files.read: func(handle: handle, offset: u64, max-len: u32) -> result<list<u8>, error>` |
| Rust | `tessoa_plugin_sdk::<interface>::<function>` | `files::read(handle, 0, 4096)?` |
| TypeScript | `tessoa.<interface>.<function>` | `tessoa.files.read(handle, 0, 4096)` |

Rust functions return `Result` where WIT does; TypeScript functions throw instead. Dialogs in a command block the plugin in both languages; in TypeScript they are `async`. Pages never block: they ask with `pages-host.ask` and get the answer as an event, which in TypeScript resolves the promise of `await tessoa.ui.confirm(...)` in a page's handler.

## Interfaces a plugin imports

| Interface | Purpose |
|---|---|
| [log](log.md) | Plugin log. |
| [ui](ui.md) | Notifications and dialogs. |
| [files](files.md) | The files the user hands to the plugin: the ones selected for the current command, the ones picked in tessoa's file picker, and new files in a folder the user picked. |
| [refs](refs.md) | Files the host keeps for the plugin. |
| [storage](storage.md) | The plugin's own storage: keys and values that survive restarts, are shared by all of the plugin's pages and commands, and go with tessoa's settings backup. |
| [clipboard](clipboard.md) | The system clipboard. |
| [settings](settings.md) | The plugin's settings: the options `[[settings]]` in `plugin.toml` declares. |
| [images](images.md) | Images the plugin makes, for `image` nodes and image cells. |
| [net](net.md) | Connections to the websites `plugin.toml` lists under `[permissions] net`, which tessoa shows the user when the plugin is installed; nothing else can be reached. |
| [tasks](tasks.md) | Long tasks. |
| [task](task.md) | What a worker uses while it runs a task. |
| [host](host.md) | Check the runtime in use. |
| [recents](recents.md) | Recent documents the user explicitly allowed the plugin to reopen. |
| [locations](locations.md) | Observe the active location with no access to names, paths or contents. |
| [tags](tags.md) | Only the tags the host lets the plugin see. |
| [media](media.md) | Metadata for an authorized file. |

## Interfaces a plugin with pages imports as well

| Interface | Purpose |
|---|---|
| [pages-host](pages-host.md) | What the host does for a plugin's pages. |
| [canvas](canvas.md) | Canvases: pictures a page draws with commands, which tessoa paints with its own renderer, sharp at any scale and in the colours of the theme. |
| [web-host](web-host.md) | Web pages: what a plugin sends to the web content of its pages. |

## Interfaces a plugin exports

| Interface | Purpose |
|---|---|
| [plugin](plugin.md) | What every plugin exports. |
| [task-runner](task-runner.md) | What a worker runs. |
| [columns](columns.md) | Values for the columns `[[columns]]` in `plugin.toml` declares, which the user can add to tessoa's file list. |
| [pages](pages.md) | What a plugin with pages exports. |
| [canvas-events](canvas-events.md) | What a plugin with canvases exports: what the user does on them. |
| [web](web.md) | Web pages: what the web content of a page sends to the plugin. |
| [workspace-events](workspace-events.md) | Optional notifications. |
| [thumbnails](thumbnails.md) | A thumbnail provider receives bounded samples, without a path or a file handle. |

## Engine internals

Imported only by the JavaScript engine component; plugin authors never see these.

| Interface | Purpose |
|---|---|
| [script-source](script-source.md) | Used by the JavaScript engine component only. |

## Permissions

| Permission | Gates | Declared as |
|---|---|---|
| `files.read-selected` | [`files.read`](files.md#read), [`files.handoff`](files.md#handoff), [`files.expose`](files.md#expose), [`refs.read`](refs.md#read), [`refs.identity`](refs.md#identity), [`refs.revision`](refs.md#revision), [`refs.watch`](refs.md#watch), [`media.probe`](media.md#probe), [`media.probe-handle`](media.md#probe-handle) | `[permissions]` `files = ["read-selected"]` |
| `files.rename-selected` | [`files.rename`](files.md#rename) | `[permissions]` `files = ["rename-selected"]` |
| `files.keep` | [`files.keep`](files.md#keep) | `[permissions]` `files = ["keep"]` |
| `files.transfer` | [`refs.copy-to-picked`](refs.md#copy-to-picked), [`refs.move-to-picked`](refs.md#move-to-picked) | `[permissions]` `files = ["transfer"]` |
| `files.open` | [`refs.open`](refs.md#open), [`refs.reveal`](refs.md#reveal) | `[permissions]` `files = ["open"]` |
| `files.delete` | [`refs.trash`](refs.md#trash) | `[permissions]` `files = ["delete"]` |
| `clipboard.write` | [`clipboard.write-text`](clipboard.md#write-text) | `[permissions]` `clipboard = ["write"]` |
| `files.create` | [`files.create-file`](files.md#create-file), [`files.create-file-start`](files.md#create-file-start), [`files.create-folders`](files.md#create-folders), [`files.create-writer`](files.md#create-writer), [`files.append-writer`](files.md#append-writer), [`files.finish-writer`](files.md#finish-writer), [`files.cancel-writer`](files.md#cancel-writer) | `[permissions]` `files = ["create"]` |
| `files.read-listed` | [`files.read`](files.md#read) in [`columns.values`](columns.md#values) | `[permissions]` `files = ["read-listed"]` |
| `files.read-thumbnail` |  | `[permissions]` `files = ["read-thumbnail"]` |
| `files.read-folder` | [`files.pick-read-folder`](files.md#pick-read-folder), [`files.read-folders`](files.md#read-folders), [`files.list-folder`](files.md#list-folder), [`files.open-in-folder`](files.md#open-in-folder), [`files.read-in-folder`](files.md#read-in-folder), [`files.close-in-folder`](files.md#close-in-folder), [`files.watch-folder`](files.md#watch-folder), [`files.release-read-folder`](files.md#release-read-folder) | `[permissions]` `files = ["read-folder"]` |
| `files.index-folder` | [`files.start-index`](files.md#start-index), [`files.control-index`](files.md#control-index), [`files.index-page-at`](files.md#index-page-at) | `[permissions]` `files = ["index-folder"]` |
| `files.cache` | [`files.cache-enable`](files.md#cache-enable), [`files.cache-get`](files.md#cache-get), [`files.cache-put`](files.md#cache-put), [`files.cache-clear`](files.md#cache-clear) | `[permissions]` `files = ["cache"]` |
| `files.read-relative` | [`refs.resolve-related`](refs.md#resolve-related), [`refs.resolve-relative`](refs.md#resolve-relative) | `[permissions]` `files = ["read-relative"]` |
| `files.write-selected` | [`refs.authorize-write`](refs.md#authorize-write), [`refs.write`](refs.md#write) | `[permissions]` `files = ["write-selected"]` |
| `files.history` | [`recents.record`](recents.md#record), [`recents.reopen`](recents.md#reopen), [`recents.remove`](recents.md#remove), [`recents.clear`](recents.md#clear) | `[permissions]` `files = ["history"]` |
| `locations.observe` | [`locations.current`](locations.md#current), [`locations.subscribe`](locations.md#subscribe) | `[permissions]` `locations = ["observe"]` |
| `tags.read` | [`tags.pick-targets`](tags.md#pick-targets), [`tags.list`](tags.md#list), [`tags.for-files`](tags.md#for-files) | `[permissions]` `tags = ["read"]` |
| `tags.write` | [`tags.apply`](tags.md#apply) | `[permissions]` `tags = ["write"]` |
| `clipboard.write-image` | [`clipboard.write-image`](clipboard.md#write-image) | `[permissions]` `clipboard = ["write-image"]` |
| websites | [`net.fetch`](net.md#fetch), [`net.fetch-start`](net.md#fetch-start), [`net.cancel`](net.md#cancel) | `[permissions]` `net = ["https://api.example.com"]` |

Everything not listed here needs no permission. See [the permissions guide](../guide/permissions.md).
