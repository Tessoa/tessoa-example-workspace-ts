# Capability checks before building

This table lists plugin capabilities, host features and external tools.
Only plugin rows can be required by a plugin. A missing entry is unverified.
An id names a capability. Use the listed TypeScript function or the API reference
for a call. The machine-readable copy is `capabilities.json`.

Use `tessoa-plugin capabilities [words] --json` to search without a project.
Pass `--dir <project>` to include manifest declarations. With a build, run
`tessoa-plugin check --target target.json --require files.read-listed --optional columns.stream`.
Each option can be repeated for another id. A missing or unverified requirement
fails the check. An optional capability only reports its fallback.

A target is a JSON file of observed facts. Leave out anything unknown.
An empty features array means the runner advertised none. Omit it when the
handshake was not observed. The kit defaults to the project's `sdk/VERSION`.

```json
{ "host": "0.33.2", "runner": "0.2.3", "kit": "0.2.3",
  "platform": "windows", "backend": "dx12", "composition": true,
  "webview2": true, "development": false, "media_provider": false,
  "features": ["columns.stream", "columns.cancel"] }
```

Use `windows`, `macos` or `linux` for platform. A Windows web page needs
`d3d11` or `dx12` with a working composition tree and WebView2. A capability
check cannot grant access or know whether a particular file is authorised.
Handle refusal and revocation on the actual call. The runner supports earlier
interfaces on the same version line. The plugin's own min-host still applies.

## Releases and limits

| Id and scope | Operation | Earliest host / runner / kit | Requires | Fallback or limit |
|---|---|---|---|---|
| `files.selected` (plugin, command) | Selected names, sizes, modification times and handles `tessoa.files.selected` | 0.29.0 / 0.1.0 / 0.1.0 | - | With no selection ask the user to pick files. A name never gives a directory path. |
| `refs.info` (plugin, reference) | File reference metadata and existence `tessoa.refs.info` | 0.29.0 / 0.1.0 / 0.1.0 | - | Keep the original reference. Do not construct an absolute path from display names. |
| `files.read-selected` (plugin, command or its task) | Read selected file bytes by offset, including DWG or JPEG EXIF `tessoa.files.read` | 0.29.0 / 0.1.0 / 0.1.0 | files.read-selected | Ask for the file or skip it. Check DateTimeOriginal and label other dates by source. |
| `refs.read` (plugin, reference) | Read a picked, dropped, followed or kept file by offset `tessoa.refs.read` | 0.29.0 / 0.1.0 / 0.1.0 | files.read-selected | Ask the user to select it again if a temporary reference expires. |
| `files.keep` (plugin, command) | Keep a selected file beyond a command `tessoa.files.keep` | 0.29.0 / 0.1.0 / 0.1.0 | files.keep | Read within the command or its task. Never keep every preview automatically. |
| `pages-host.followed` (plugin, follow page) | Follow the selected file in a tab group `tessoa.pagesHost.followed` | 0.30.0 / 0.2.0 / 0.2.0 | follow | Offer a file picker. Empty, multiple and directory selections supply no file. This is not navigation. |
| `external.query-cwd` (external, external program) | Listary or another external program queries a Windows folder | 0.22.0 / - / - | windows | Use the existing integration. A query does not subscribe to changes. |
| `locations.absolute-path` (unavailable, plugin) | Read or publish the current tab's absolute path | - / - / - | - | Use the external Windows query for Listary. Do not reuse the last path on a non-file page. |
| `refs.open` (plugin, reference) | Open a file with its default application `tessoa.refs.open` | 0.29.0 / 0.1.0 / 0.1.0 | files.open | Let the user open it. Opening does not prove another application received a transfer. |
| `refs.reveal` (plugin, reference) | Show a file in a tessoa tab `tessoa.refs.reveal` | 0.29.0 / 0.1.0 / 0.1.0 | files.open | Ask the user to locate it. |
| `ui.open-url` (plugin, user action) | Ask to open an HTTP or HTTPS link `tessoa.ui.openUrl` | 0.29.0 / 0.1.0 / 0.1.0 | - | Show the link as text. This cannot start an arbitrary process. |
| `external.share` (unavailable, plugin) | Send to a named application or run a command | - / - / - | - | Check the recipient's integration separately. Do not report a successful send after opening. |
| `host.ocr` (unavailable, plugin) | Built-in OCR service | - / - / - | - | Test a bundled offline decoder on a sample within the memory and time limits. Never upload by default. |
| `files.create` (plugin, command or page) | Create a new file under a picked folder, making missing parents `tessoa.files.createFile` | 0.29.0 / 0.1.0 / 0.1.0 | files.create | Keep both names or skip a conflict. There is no implied right to overwrite. |
| `host.media-columns` (host, file list) | Resolution and duration columns supplied by a preview provider | 0.33.2 / - / - | media-provider | Check for a compatible provider. Missing values stay empty. |
| `tasks.start` (plugin, command or page) | Managed work with progress and cancellation `tessoa.tasks.start` | 0.29.0 / 0.1.0 / 0.1.0 | - | Use bounded synchronous work. A column or task cannot spawn a task or push arbitrary cells. |
| `files.read-listed` (plugin, column callback) | Read file bytes for a column `tessoa.files.read` | 0.29.0 / 0.1.0 / 0.1.0 | files.read-listed, column | Use the supplied metadata alone. A selection permission does not cover a column. |
| `columns.values` (plugin, column callback) | Compute a value for each listed file `tessoa.columns.define` | 0.29.0 / 0.1.0 / 0.1.0 | column | Return only final values. Empty values can be cached. Wait for all applicable values before sorting. |
| `columns.stream` (plugin, column scheduling) | Display early results while other files are being computed | 0.33.2 / 0.2.3 / 0.2.3 | column, columns.stream | Use the batch protocol. A plugin still computes one file at a time. |
| `columns.cancel` (plugin, column scheduling) | Cancel pending work for rows that left the screen | 0.33.2 / 0.2.3 / 0.2.3 | column, columns.cancel | Use the batch protocol. A plugin still computes one file at a time. |
| `pages.split` (plugin, page) | Native split layout with two children | 0.29.0 / 0.1.0 / 0.1.0 | page | Use a stack. Layout alone supplies no HTML renderer or rich editor. |
| `canvas.draw` (plugin, page) | Draw a chart, shape or scene in a native page `tessoa.canvas.draw` | 0.33.2 / 0.2.3 / 0.2.3 | page | Use native nodes. A .canvas file still needs a parser for its format. |
| `web-host.post` (plugin, web page) | Send JSON to an offline WebView2 page `tessoa.webHost.post` | 0.33.1 / 0.2.1 / 0.2.1 | web, windows, composition, webview2 | Offer a native page or explain the required platform. Package web roots with tool 0.2.2 or newer. |
| `web.package` (plugin, packaging) | Include all offline assets in an installed web page | 0.33.1 / 0.2.1 / 0.2.2 | web, windows, composition, webview2 | Upgrade the packaging tool. Tool 0.2.1 alone leaves out the web root. |
| `web.devtools` (plugin, development web page) | Inspect a web page in development | 0.33.1 / 0.2.1 / 0.2.1 | web, windows, composition, webview2, development | Open the project in development mode. An installed package has no developer tools menu. |

## Workspace and thumbnail providers

Interface 0.2.3 needs tessoa 0.34.0 and runner 0.2.4. Workspace calls require
`workspace.v1`. Record RunnerFeatures in `features`, WorkspaceReady in
`workspace_ready`, and the catalogue ids reported as supported and available by
`tessoa.host.capabilities` in `available`. All three fields are arrays of strings.
Use the catalogue id for each query. Both commands and columns call
`tessoa.media.probeHandle`. Commands query `media.probe-handle` (`files.read-selected`).
Columns query `media.probe-listed` (`files.read-listed`). For `tessoa.refs.resolveRelative`,
query `files.read-relative`. The older alias `refs.resolve-relative` also works.
Thumbnail renderers instead need a thumbnail provider and user selection.

| Id and scope | Operation | Host / runner / kit | Requires | Fallback or limit |
|---|---|---|---|---|
| `host.capabilities` (plugin, plugin) | Query support, availability, declaration and grant `tessoa.host.capabilities` | 0.34.0 / 0.2.4 / 0.2.4 | workspace.v1, workspace-ready | Use a compatible release of the plugin. Unknown names never grant a capability. |
| `pages-host.pin` (plugin, follow page) | Pin one file in a follow page `tessoa.pagesHost.pin` | 0.34.0 / 0.2.4 / 0.2.4 | follow, workspace.v1, workspace-ready | Keep the document on a separate page with a picker. |
| `pages-host.pause-follow` (plugin, follow page) | Pause following changes to the selection `tessoa.pagesHost.pauseFollow` | 0.34.0 / 0.2.4 / 0.2.4 | follow, workspace.v1, workspace-ready | Keep the document on a separate page with a picker. |
| `pages-host.resume-follow` (plugin, follow page) | Return to the current selection `tessoa.pagesHost.resumeFollow` | 0.34.0 / 0.2.4 / 0.2.4 | follow, workspace.v1, workspace-ready | Keep the document on a separate page with a picker. |
| `pages-host.open-request` (plugin, page) | Request a page open with acknowledgement `tessoa.pagesHost.openRequest` | 0.34.0 / 0.2.4 / 0.2.4 | workspace.v1, workspace-ready | Ask before discarding edits. Opening a page alone does not acknowledge a handoff. |
| `pages-host.answer-open` (plugin, page) | Accept or reject a pending open request `tessoa.pagesHost.answerOpen` | 0.34.0 / 0.2.4 / 0.2.4 | workspace.v1, workspace-ready | Ask before discarding edits. Opening a page alone does not acknowledge a handoff. |
| `locations.current` (plugin, active subscription) | Read a location token during a subscription `tessoa.locations.current` | 0.34.0 / 0.2.4 / 0.2.4 | locations.observe, workspace.v1, workspace-ready | Use the external Windows query for Listary. Neither token nor follow selection is a path. |
| `locations.subscribe` (plugin, active subscription) | Subscribe to changes of the active location `tessoa.locations.subscribe` | 0.34.0 / 0.2.4 / 0.2.4 | locations.observe, workspace.v1, workspace-ready | Use the external Windows query for Listary. Neither token nor follow selection is a path. |
| `files.read-folder` (plugin, user action) | Request a session-only read grant for a local folder `tessoa.files.pickReadFolder` | 0.34.0 / 0.2.4 / 0.2.4 | files.read-folder, workspace.v1, workspace-ready, windows | Ask for individual files. Creation targets cannot be scanned. |
| `files.read-folders` (plugin, granted folder) | List this instance's active roots `tessoa.files.readFolders` | 0.34.0 / 0.2.4 / 0.2.4 | files.read-folder, workspace.v1, workspace-ready, windows | Stop using the root or refresh it manually. |
| `files.list-folder` (plugin, granted folder) | List a folder one page at a time `tessoa.files.listFolder` | 0.34.0 / 0.2.4 / 0.2.4 | files.read-folder, workspace.v1, workspace-ready, windows | Stop using the root or refresh it manually. |
| `files.open-in-folder` (plugin, granted folder) | Open a version-bound read handle inside a root `tessoa.files.openInFolder` | 0.34.0 / 0.2.4 / 0.2.4 | files.read-folder, workspace.v1, workspace-ready, windows | Stop using the root or refresh it manually. |
| `files.read-in-folder` (plugin, granted folder) | Read at most 256 KiB from a folder handle `tessoa.files.readInFolder` | 0.34.0 / 0.2.4 / 0.2.4 | files.read-folder, workspace.v1, workspace-ready, windows | Stop using the root or refresh it manually. |
| `files.close-in-folder` (plugin, granted folder) | Release a read handle `tessoa.files.closeInFolder` | 0.34.0 / 0.2.4 / 0.2.4 | files.read-folder, workspace.v1, workspace-ready, windows | Stop using the root or refresh it manually. |
| `files.watch-folder` (plugin, granted folder) | Ask for notifications when the subtree changes `tessoa.files.watchFolder` | 0.34.0 / 0.2.4 / 0.2.4 | files.read-folder, workspace.v1, workspace-ready, windows | Stop using the root or refresh it manually. |
| `files.release-read-folder` (plugin, granted folder) | Release a root and discard its handles and index `tessoa.files.releaseReadFolder` | 0.34.0 / 0.2.4 / 0.2.4 | files.read-folder, workspace.v1, workspace-ready, windows | Stop using the root or refresh it manually. |
| `files.index-folder` (plugin, granted folder) | Start a visible background metadata scan `tessoa.files.startIndex` | 0.34.0 / 0.2.4 / 0.2.4 | files.index-folder, files.read-folder, workspace.v1, workspace-ready, windows | Offer manual listing without starting another job. |
| `files.control-index` (plugin, granted folder) | Pause, resume or cancel a scan `tessoa.files.controlIndex` | 0.34.0 / 0.2.4 / 0.2.4 | files.index-folder, files.read-folder, workspace.v1, workspace-ready, windows | Offer manual listing without starting another job. |
| `files.index-page-at` (plugin, granted folder) | Read one snapshot page or query progress `tessoa.files.indexPageAt` | 0.34.0 / 0.2.4 / 0.2.4 | files.index-folder, files.read-folder, workspace.v1, workspace-ready, windows | Offer manual listing without starting another job. |
| `files.cache` (plugin, durable file references) | Ask to enable a discardable local cache `tessoa.files.cacheEnable` | 0.34.0 / 0.2.4 / 0.2.4 | files.cache, workspace.v1, workspace-ready | Recompute from authorised inputs. |
| `files.cache-get` (plugin, durable file references) | Read a result for unchanged inputs `tessoa.files.cacheGet` | 0.34.0 / 0.2.4 / 0.2.4 | files.cache, files.read-selected, workspace.v1, workspace-ready | Recompute from authorised inputs. |
| `files.cache-put` (plugin, durable file references) | Store a reproducible result `tessoa.files.cachePut` | 0.34.0 / 0.2.4 / 0.2.4 | files.cache, files.read-selected, workspace.v1, workspace-ready | Recompute from authorised inputs. |
| `files.cache-clear` (plugin, durable file references) | Disable and clear this installation's cache `tessoa.files.cacheClear` | 0.34.0 / 0.2.4 / 0.2.4 | files.cache, workspace.v1, workspace-ready | Recompute from authorised inputs. |
| `task.checkpoint` (plugin, task) | Wait while paused and report cancellation `tessoa.task.checkpoint` | 0.34.0 / 0.2.4 / 0.2.4 | workspace.v1, workspace-ready | Use task.cancelled on older hosts. |
| `files.read-thumbnail` (plugin, thumbnail) | Render a bounded file sample in an isolated worker `tessoa.thumbnails.define` | 0.34.0 / 0.2.4 / 0.2.4 | files.read-thumbnail, thumbnail, thumbnail-provider, user-selection | Keep the normal file icon or host thumbnail. |
| `files.relative-path` (plugin, selected item) | Read the relative name supplied with a handle `tessoa.files.relativePath` | 0.34.0 / 0.2.4 / 0.2.4 | workspace.v1, workspace-ready | Keep the display name. A relative name gives no grant to other files. |
| `files.handoff` (plugin, command) | Deliver a selected file to a page `tessoa.files.handoff` | 0.34.0 / 0.2.4 / 0.2.4 | files.read-selected, workspace.v1, workspace-ready | Offer a file picker in the receiving page. |
| `files.expose` (plugin, web page) | Expose an authorised resource to one web page `tessoa.files.expose` | 0.34.0 / 0.2.4 / 0.2.4 | files.read-selected, web, workspace.v1, workspace-ready, windows, composition, webview2 | Read small bounded chunks in the plugin. Never give the web page a system path. |
| `files.cancel` (plugin, web page) | Cancel a resource transfer `tessoa.files.cancel` | 0.34.0 / 0.2.4 / 0.2.4 | web, workspace.v1, workspace-ready, windows, composition, webview2 | Discard late results and release the reference. |
| `files.read-relative` (plugin, document reference) | Resolve one named attachment of an approved document `tessoa.refs.resolveRelative` | 0.34.0 / 0.2.4 / 0.2.4 | files.read-relative, files.read-selected, workspace.v1, workspace-ready | Ask for the missing files or load the main document alone. Never scan a parent folder. |
| `refs.resolve-related` (plugin, document reference) | Resolve a list of named dependencies with per-file results `tessoa.refs.resolveRelated` | 0.34.0 / 0.2.4 / 0.2.4 | files.read-relative, files.read-selected, workspace.v1, workspace-ready | Ask for the missing files or load the main document alone. Never scan a parent folder. |
| `refs.identity` (plugin, reference) | Get an opaque identity scoped to this plugin `tessoa.refs.identity` | 0.34.0 / 0.2.4 / 0.2.4 | files.read-selected, workspace.v1, workspace-ready | Ask the user to reopen the document. Do not rely on its display name. |
| `refs.revision` (plugin, reference) | Read the file revision `tessoa.refs.revision` | 0.34.0 / 0.2.4 / 0.2.4 | files.read-selected, workspace.v1, workspace-ready | Ask the user to reopen the document. Do not rely on its display name. |
| `refs.watch` (plugin, reference) | Observe revision changes `tessoa.refs.watch` | 0.34.0 / 0.2.4 / 0.2.4 | files.read-selected, workspace.v1, workspace-ready | Ask the user to reopen the document. Do not rely on its display name. |
| `refs.authorize-write` (plugin, approved document) | Request a grant to replace one file `tessoa.refs.authorizeWrite` | 0.34.0 / 0.2.4 / 0.2.4 | files.write-selected, workspace.v1, workspace-ready, windows | Offer export as a new file and state the difference. A kept reference grants no overwrite right. |
| `refs.write` (plugin, approved document) | Replace an approved file after checking its revision `tessoa.refs.write` | 0.34.0 / 0.2.4 / 0.2.4 | files.write-selected, workspace.v1, workspace-ready, windows | Offer export as a new file and state the difference. A kept reference grants no overwrite right. |
| `refs.revoke-write` (plugin, document reference) | Revoke the grant to replace a file `tessoa.refs.revokeWrite` | 0.34.0 / 0.2.4 / 0.2.4 | workspace.v1, workspace-ready | Release the reference and stop issuing writes. |
| `recents.record` (plugin, recent documents) | Record a recent file with consent `tessoa.recents.record` | 0.34.0 / 0.2.4 / 0.2.4 | files.history, files.read-selected, workspace.v1, workspace-ready | Use a file picker. Never retain a temporary reference across restarts. |
| `recents.reopen` (plugin, recent documents) | Reopen a recent document read-only after revalidation `tessoa.recents.reopen` | 0.34.0 / 0.2.4 / 0.2.4 | files.history, files.read-selected, workspace.v1, workspace-ready | Use a file picker. Never retain a temporary reference across restarts. |
| `recents.remove` (plugin, recent documents) | Forget one recent document `tessoa.recents.remove` | 0.34.0 / 0.2.4 / 0.2.4 | files.history, workspace.v1, workspace-ready | Use a file picker. Never retain a temporary reference across restarts. |
| `recents.clear` (plugin, recent documents) | Clear this plugin's history `tessoa.recents.clear` | 0.34.0 / 0.2.4 / 0.2.4 | files.history, workspace.v1, workspace-ready | Use a file picker. Never retain a temporary reference across restarts. |
| `files.create-folders` (plugin, picked folder) | Create an empty directory tree `tessoa.files.createFolders` | 0.34.0 / 0.2.4 / 0.2.4 | files.create, workspace.v1, workspace-ready | Explain the limitation. Never create placeholder files. |
| `files.create-writer` (plugin, streaming export) | Start a new file `tessoa.files.createWriter` | 0.34.0 / 0.2.4 / 0.2.4 | files.create, workspace.v1, workspace-ready | Use createFile for a small file. Respect keep-both and skip outcomes. |
| `files.append-writer` (plugin, streaming export) | Append a bounded chunk `tessoa.files.appendWriter` | 0.34.0 / 0.2.4 / 0.2.4 | files.create, workspace.v1, workspace-ready | Use createFile for a small file. Respect keep-both and skip outcomes. |
| `files.finish-writer` (plugin, streaming export) | Finish creating a file `tessoa.files.finishWriter` | 0.34.0 / 0.2.4 / 0.2.4 | files.create, workspace.v1, workspace-ready | Use createFile for a small file. Respect keep-both and skip outcomes. |
| `files.cancel-writer` (plugin, streaming export) | Discard a partial export `tessoa.files.cancelWriter` | 0.34.0 / 0.2.4 / 0.2.4 | files.create, workspace.v1, workspace-ready | Use createFile for a small file. Respect keep-both and skip outcomes. |
| `web-host.post-binary` (plugin, web page) | Send a binary message to an offline page `tessoa.webHost.postBinary` | 0.34.0 / 0.2.4 / 0.2.4 | web, workspace.v1, workspace-ready, windows, composition, webview2 | Use bounded JSON messages or a native page. |
| `web-host.prepare-upload` (plugin, web page) | Prepare to receive a binary message `tessoa.webHost.prepareUpload` | 0.34.0 / 0.2.4 / 0.2.4 | web, workspace.v1, workspace-ready, windows, composition, webview2 | Use bounded JSON messages or a native page. |
| `web-host.take-binary` (plugin, web page) | Collect an incoming binary message `tessoa.webHost.takeBinary` | 0.34.0 / 0.2.4 / 0.2.4 | web, workspace.v1, workspace-ready, windows, composition, webview2 | Use bounded JSON messages or a native page. |
| `clipboard.write-image` (plugin, user action) | Copy PNG data to the clipboard `tessoa.clipboard.writeImage` | 0.34.0 / 0.2.4 / 0.2.4 | clipboard.write-image, workspace.v1, workspace-ready, windows | Offer export to a new file. A text permission does not cover images. |
| `tags.pick-targets` (plugin, authorised files) | Ask the host to confirm tag targets `tessoa.tags.pickTargets` | 0.34.0 / 0.2.4 / 0.2.4 | tags.read, workspace.v1, workspace-ready, windows | Use tessoa's tag controls. Equal colours do not identify a tag. Pasted paths give no permission. |
| `tags.list` (plugin, authorised files) | List tag names and ids `tessoa.tags.list` | 0.34.0 / 0.2.4 / 0.2.4 | tags.read, workspace.v1, workspace-ready | Use tessoa's tag controls. Equal colours do not identify a tag. Pasted paths give no permission. |
| `tags.for-files` (plugin, authorised files) | List tag ids for each file `tessoa.tags.forFiles` | 0.34.0 / 0.2.4 / 0.2.4 | tags.read, workspace.v1, workspace-ready | Use tessoa's tag controls. Equal colours do not identify a tag. Pasted paths give no permission. |
| `tags.apply` (plugin, authorised files) | Add or remove a tag by id with per-file results `tessoa.tags.apply` | 0.34.0 / 0.2.4 / 0.2.4 | tags.write, workspace.v1, workspace-ready | Use tessoa's tag controls. Equal colours do not identify a tag. Pasted paths give no permission. |
| `media.probe` (plugin, reference) | Query resolution, duration or capture time and source `tessoa.media.probe` | 0.34.0 / 0.2.4 / 0.2.4 | files.read-selected, workspace.v1, workspace-ready | Read authorised bytes with a format parser. Never label modification time as capture time. |
| `media.probe-handle` (plugin, command handle) | Query resolution, duration or capture time and source `tessoa.media.probeHandle` | 0.34.0 / 0.2.4 / 0.2.4 | files.read-selected, workspace.v1, workspace-ready | Read authorised bytes with a format parser. Never label modification time as capture time. |
| `media.probe-listed` (plugin, column handle) | Query resolution, duration or capture time and source `tessoa.media.probeHandle` | 0.34.0 / 0.2.4 / 0.2.4 | files.read-listed, column, workspace.v1, workspace-ready | Read authorised bytes with a format parser. Never label modification time as capture time. |
