# Permissions and the sandbox

A plugin runs inside a WebAssembly sandbox. Out of the box it can compute,
keep memory, read the clock and draw random numbers. Everything else goes
through the host interface, and the parts of the interface that touch the
user's data or leave the computer are gated by permissions declared in the
manifest.

## Levels

| Level | How it is granted | What is in it |
|---|---|---|
| Automatic | Nothing to declare. | Logging, notifications, dialogs, the interface language, the metadata of the selected files (name, size, time, folder or not), the plugin's own storage, pages, describing and releasing kept files, the file and folder pickers, settings, images, tasks, offering a web address (tessoa asks the user every time). |
| Declared | Listed in `[permissions]`; shown to the user when the plugin is installed. | Reading the files the user hands to the plugin or that the file list shows; renaming the selected files; keeping files, copying, moving, opening and deleting kept files; creating files in a folder the user picks; writing to the clipboard; connecting to the websites the manifest lists. |
| Consented | Declared in `[permissions]` and confirmed by the user inside tessoa. An operation can require a further choice or confirmation. | Interface 0.2.3 adds related files, approved writes, recent documents, location changes, tags and clipboard images. |
| Official | Not available to third-party plugins. | Native plugins shipped by tessoa itself. |

Consent is given by clicking in tessoa. No command-line tool in this
repository can grant a permission, and the test host grants only what a test
author writes down for that test.

## Names

| Permission | Gates | What the plugin can then do |
|---|---|---|
| `files.read-selected` | `files.read`, `refs.read` | Read the content of the files the user hands to it: the ones selected for a command, dropped on a page, or picked in tessoa's file picker, and the files it kept or created. |
| `files.read-listed` | `files.read` in a column | Read the content of the files tessoa's file list shows, to compute its columns, only while the user shows such a column. See [columns.md](columns.md). |
| `files.rename-selected` | `files.rename` | Ask tessoa to rename the selected files. tessoa applies its conflict handling, the rename is undoable and appears in the activity log. |
| `files.keep` | `files.keep` | Keep a selected file as a reference that stays valid after the command and after tessoa restarts. tessoa keeps the path; the plugin sees a number. Files dropped on a page and files picked become references without this permission: the user handed them over. |
| `files.transfer` | `refs.copy-to-picked`, `refs.move-to-picked` | Copy or move kept files to a folder the user picks, with tessoa's progress, conflict handling and undo. |
| `files.open` | `refs.open`, `refs.reveal` | Open a kept file as a double click would, or show it in a new tab. |
| `files.delete` | `refs.trash` | Move kept files to the recycle bin. tessoa asks the user every time, in its own dialog that names the plugin. |
| `files.create` | `files.create-file`, `files.create-file-start` | Create new files in a folder the user picked, through tessoa, with undo; never replacing a file. See [files.md](files.md). |
| `clipboard.write` | `clipboard.write-text` | Put text on the clipboard. |

### Interface 0.2.3

These additions need runner 0.2.4 and tessoa 0.34.0 or later. Check [capabilities.md](capabilities.md)
before choosing a combination, and see [workspace.md](workspace.md) for call
semantics, limits and fallbacks. A declaration alone never authorises a file.

| Consented permission | Gates | Scope |
|---|---|---|
| `files.read-relative` | `refs.resolve-relative`, `refs.resolve-related` | Resolve named attachments under an approved document's directory. Also declare `files.read-selected`. `refs.resolve-related` asks once for the requested set, while each approved path stays isolated; this never grants directory listing. |
| `files.write-selected` | `refs.authorize-write`, `refs.write` | Ask for a separate per-file write grant to replace one existing file, then supply `expected-revision` to check. Stop on a conflict. A followed file, an attachment or a temporary handoff reference cannot be replaced. Distinct from `files.create`, which only creates new files. |
| `files.history` | `recents.record`, `recents.reopen`, `recents.remove`, `recents.clear` | Keep a bounded recent list for this plugin with consent. `recents.record` and `recents.reopen` also require `files.read-selected`; `recents.remove` and `recents.clear` only require `files.history`. Reopening checks identity and grants a temporary read-only reference, unlike `files.keep` which retains a durable reference. |
| `locations.observe` | `locations.subscribe`, `locations.current` | Observe opaque location identifiers during a subscription. No path, name or file access; distinct from `pages-host.followed`. |
| `tags.read` | `tags.pick-targets`, `tags.list`, `tags.for-files` | Ask the host for targets and read tags by id. The host handles paths and the clipboard. |
| `tags.write` | `tags.apply` | Ask to add or remove a particular tag. Check the result for each file. |
| `clipboard.write-image` | `clipboard.write-image` | Copy a PNG to the clipboard. Separate from `clipboard.write` (text); grants no clipboard reading. |

The following calls reuse existing permissions or need no extra permission:

- `files.read-selected` gates `files.handoff`, `files.expose`, `refs.identity`,
  `refs.revision`, `refs.watch`, `media.probe` and `media.probe-handle`. For a
  column handle, `media.probe-handle` needs `files.read-listed` instead.
- `files.create` gates `files.create-folders`, `files.create-writer`,
  `files.append-writer`, `files.finish-writer` and `files.cancel-writer`.
  Exporting or creating a new file gives no right to overwrite an existing one.
- `host.capabilities`, `files.relative-path`, `files.cancel`,
  `refs.revoke-write`, `pages-host.pin`, `pages-host.pause-follow`,
  `pages-host.resume-follow`, `pages-host.open-request`,
  `pages-host.answer-open`, `web-host.post-binary`, `web-host.prepare-upload`
  and `web-host.take-binary` need no extra permission. Only the issuing plugin
  can use its grants, pages and temporary resources.

In the manifest a permission is written as category and item:

```toml
[permissions]
files = ["read-selected", "rename-selected", "keep"]
clipboard = ["write"]
```

## Websites

`net` lists the websites the plugin connects to, rather than a permission
name; every function of `net` needs at least one. The installation shows the
user each website. See [network.md](network.md).

```toml
[permissions]
net = ["https://api.example.com"]
```

## What the user is told

The installation lists every permission and website in plain words. Two
lines more appear when they apply:

- A plugin with `[[columns]]` sees the names of the files in the folders the
  user opens, for its columns.
- A plugin that can read files (`files.read-selected` or
  `files.read-listed`) and connect to websites can send what it reads to
  those websites. Ask for both only when the plugin needs both.

## What the plugin never gets

- Absolute paths. The plugin receives handles that are valid for one command or one
  request of a column, and references to the files the user handed to it, as
  numbers.
- Files it was not given. A handle from an earlier command, or a guessed one,
  is refused with `not-granted`, and so is a reference or a picked folder
  that was not issued to the plugin.
- The file system or the network through WASI. The runner does not link those
  interfaces; a component that imports them is refused at installation and
  cannot be instantiated. Connections go through `net`, to the listed
  websites only.
- Environment variables, command-line arguments, a current directory.

## Checks, in order

1. **Installation.** The installer reads the component's import table. A call
   to a gated function without the matching declaration, or an import of an
   interface the runner does not provide, refuses the plugin before it runs.
2. **Call time.** The runner checks the handle and the permission on every
   call, the website of every request and every hop of its redirects, and
   validates every new file name. This is the only check that applies to
   script plugins, whose engine component necessarily imports the whole
   interface.
3. **Limits.** Memory, CPU time per burst and per call, read size, page size,
   storage, images, requests and tasks are capped; see
   [the runner design](../design/runner.md) and the guides of each.

Ask for the fewest permissions that work. The examples declare exactly what
they use, and the tests check it: a Rust example against what its calls
need, a TypeScript one by taking each permission away and seeing a scenario
fail.

## File integrations

- `files.read-thumbnail` allows bounded samples for formats listed in `[thumbnail]` after a user selects the provider. A separate worker receives neither a path nor normal file grants.
- `files.read-folder` allows asking for a local, read-only folder for this session. The folder picker for new files grants no read access.
- `files.index-folder` also needs `files.read-folder` and a distinct confirmation for each visible metadata scan. Watching a folder has its own prompt.
- `files.cache` allows asking to store reproducible derived data locally for up to 30 days. Get and put also require `files.read-selected` and current durable file references. Cache data is unencrypted and not exported.

See [file integrations](files.md#file-integrations) for limits, events and fallback behaviour.
