# Workspace capabilities (0.2.3)

Interface `tessoa:plugin@0.2.3` adds workspace capabilities for temporary file
handoff, per-item document attachments, bounded web binary transfers, follow
control, open-request acknowledgement, file watching, controlled in-place
writes, streaming export, empty folder creation, recent documents, opaque
location observation, tags, clipboard images and media metadata.

Use tessoa 0.34.0 with the 0.2.4 kit, runner and CLI or later. For plugins that
depend on the new calls, set `min-host = "0.34.0"` in `plugin.toml`. Plugins built for
`0.2.0`, `0.2.1` and `0.2.2` continue to load without changes.

A host version number such as `0.33.2` does not indicate workspace support.
Both peers must confirm the `workspace.v1` feature during the runner handshake:
the runner advertises `workspace.v1` in `RunnerFeatures`, and the host confirms
it in `WorkspaceReady`.

| Example | What it shows |
|---|---|
| `examples/workspace-ts` | Capability probing with `tessoa.host.capabilities`, `files.relativePath`, `files.handoff`, `refs.identity` and `refs.revision`, per-item `refs.resolveRelative` / `refs.resolveRelated`, and reference release. The native inspector simulates `files.expose` / `files.cancel` in local scenarios. Real resource URLs require a web page. |

See [capabilities.md](capabilities.md) for the capability catalogue and
[permissions.md](permissions.md) for the full permission list.

## Checking support and falling back

Always check runtime support before calling a 0.2.3 workspace function, and
still handle errors on the call itself:

```ts
const [handoff, write] = tessoa.host.capabilities([
  "files.handoff",
  "refs.write",
]);

if (handoff.supported && handoff.available && handoff.granted) {
  // Safe to attempt files.handoff; still catch call-time refusals.
} else {
  // Fall back to a file picker or a 0.2.0 workflow.
}
```

- `tessoa.host.capabilities(names)` is synchronous and accepts up to 256 names
  (each at most 96 bytes). Exceeding either limit returns `[]`. Pass the
  [catalogue id](capabilities.md) and record the same id in the CLI target's
  `available` list when the host reports support and availability. For
  `tessoa.refs.resolveRelative`, query `files.read-relative`. The older alias
  `refs.resolve-relative` works in both places. Each entry returns
  `{ name, supported, available, declared, granted }`.
- Unknown names return all four flags as `false`. If the host and runner did
  not negotiate `workspace.v1`, `supported`, `available` and `granted` are
  `false` (`declared` still reflects whether a known permission or
  permission-gated function is declared in `plugin.toml`).
- For `web.package` and other web operations, `available` means the calling
  window currently meets the conditions for trying to open a web page.
  Before the first page opens, the host checks the runtime installation
  without starting a browser. A missing composition surface, disabled web
  support or a known environment failure rules out that attempt. Creation
  can still fail. Wait for `onWebReady` before posting to the page.
  `web.devtools` also requires a development installation.
- A positive capability result never authorizes a specific file. Per-file
  grants, consent prompts and revision checks still run on every call.
- On older hosts or runners, a plugin that targets released versions should
  keep `api = "tessoa:plugin@0.2.0"` (or `0.2.1` / `0.2.2`) and avoid calling
  0.2.3 functions, or fall back to pickers (`tessoa.files.pickFiles`),
  new-file export (`tessoa.files.createFile`), bounded JSON messages or native
  pages.

## Temporary references, handoff and attachments

Workspace operations distinguish **durable references** (from `files.keep`,
file pickers, page drops, `files.createFile` or `files.finishWriter`) from
**temporary session references** (from `files.handoff`, `refs.resolveRelative`,
`refs.resolveRelated`, `recents.reopen` or a followed selection).

- Temporary references are read-only and scoped to the session or owning page.
  They expire when their owning page closes, when a recent entry is removed,
  when a followed selection changes, or when tessoa restarts.
- Temporary references cannot be passed to durable-only operations
  (`refs.open`, `refs.reveal`, `refs.copyToPicked`, `refs.moveToPicked`,
  `refs.trash`) and can never be written to.
- The Windows host implementation accepts local regular files only.

### Handing off a command selection

```ts
// Uses the inspect-pair command from the manifest guide.
const pendingOpen = new Map<number, number[]>();

// Register this callback on the inspector page.
export function onOpenResult(_state: unknown, request: number, status: string): void {
  const refs = pendingOpen.get(request);
  pendingOpen.delete(request);
  if (refs && status !== "accepted") tessoa.refs.release(refs);
}

export function run(commandId: string): void {
  if (commandId !== "inspect-pair") return;
  const files = tessoa.files.selected();
  if (files.some(f => f.isDir || !/\.(dng|raw|jpg|xmp)$/i.test(f.name))) return;
  const primary = files.filter(f => !f.isDir && /\.(dng|raw)$/i.test(f.name));
  if (primary.length !== 1) return;
  const page = tessoa.pagesHost.open("inspector");
  const refs: number[] = [];
  try {
    const items = files.map(f => {
      const ref = tessoa.files.handoff(page, f.handle);
      refs.push(ref);
      return {
        primary: f.handle === primary[0].handle,
        ref,
        relativePath: tessoa.files.relativePath(f.handle),
      };
    });
    const args = new TextEncoder().encode(JSON.stringify({ items }));
    const request = tessoa.pagesHost.openRequest(page, args);
    pendingOpen.set(request, refs);
  } catch (error) {
    tessoa.refs.release(refs);
    throw error;
  }
}
```

Declare a single page called `inspector` and handle its
[open requests](#following-pinning-and-open-requests). Register the
`onOpenResult` callback shown above to release references when a request
is declined, cancelled or superseded. The page owns accepted references
and should release them when it discards the document.

- Declare [primary and companion extensions](manifest.md#primary-and-companion-extensions)
  for a command that needs one document and its selected attachments. If
  several primary files match, the host asks the user to choose one before
  handing over any files. The original selection order is preserved, so
  identify the primary by extension.
- `tessoa.files.handoff(page, handle)` is synchronous and command-only. It
  requires `files.read-selected`. Only the issuing command and the
  destination page can use the temporary reference. Pass it to that page
  before returning. Its workers inherit the page's scope.
- `tessoa.files.relativePath(handle)` is synchronous and requires no extra
  permission. It works in commands with at least two explicitly selected
  files. A paired command uses the chosen primary file's own directory as
  the root. Other commands need the immediate parent of a selected file
  to contain the whole selection. The runner never climbs the directory
  tree in search of a common ancestor and never exposes the root itself.
- A single selected file, mixed roots, a directory, a drive root, a UNC path
  or an unusable name yields `undefined`. For a document called `scene.gltf`
  with two selected textures, match `body/color.png` and `wheel/color.png`
  separately. If their relative names are unavailable, let the user
  choose the mapping. A relative name never grants access to a file.
- `tessoa.refs.identity(file)` and `tessoa.refs.revision(file)` are synchronous
  and require `files.read-selected`. The former returns a plugin-scoped
  identifier or `"unknown"` when the identity is unreliable. Do not compare
  two unknown identities as if they represented the same file. Use the
  revision token to check for changes before a conditional write.

### Resolving document attachments

```ts
const one = tessoa.refs.resolveRelative(docRef, "assets/note.txt");
const batch = tessoa.refs.resolveRelated(docRef, [
  "assets/note.txt",
  "assets/missing.txt",
]);
// Each item is { path, file: FileRef | undefined, status }.
```

- Both functions are synchronous and require `files.read-relative` (consented)
  **and** `files.read-selected`. Neither may be called during render or in a
  worker.
- Use paths relative to the original document's directory and separate
  components with `/`. The host decodes percent escapes once and normalizes
  separators before asking for approval. It rejects absolute paths, drive
  prefixes, `..`, links outside the root and files with more than one hard
  link. Directory enumeration is unavailable.
- `refs.resolveRelated(base, paths)` asks the user to approve the new paths
  together and returns one `{ path, file, status }` per input.
  `refs.resolveRelative(base, path)` resolves a single named attachment.
  A refusal does not disclose whether the candidate exists.
- Each grant covers only the approved file. If an attachment names another
  file, resolve the new name from the **original document's root**. Passing
  an attachment as the base keeps that same root. A new path still needs
  separate approval. For example, if `parts/model.mtl` refers to
  `paint.png`, request `parts/paint.png`.
- When denied or missing, fall back to asking the user with `files.pickFiles`
  or loading the main document alone.

## Following, pinning and open requests

For pages declared with `follow = true`, `tessoa.pagesHost` adds synchronous
controls (main instance only, not in workers, no extra permission):

- `tessoa.pagesHost.pin(page, file)` fixes the page on one file. Pinning
  the current temporary selection lasts for the session and grants no
  permission to reopen the file after a restart.
- `tessoa.pagesHost.pauseFollow(page, untilSelection)` pauses updates. Pass
  `true` to resume on the next deliberate selection. An explicit rebind
  in the host control also resumes following, even for the same file.
- `tessoa.pagesHost.resumeFollow(page)` resumes following without changing
  the binding source.

To send arguments to a page that is already open, use `openRequest`.
It needs no extra permission.

```ts
const reqId = tessoa.pagesHost.openRequest(pageId, new TextEncoder().encode(JSON.stringify({ ref })));
```

The returned number identifies the request. The destination page receives
its outcome separately. A receipt confirms a decision about which document
to open. Loading and drawing can still fail after acceptance.

The runner queues requests behind the page's initial open. It can call the
page handler before the web content has sent its ready message. An open
request that goes unanswered for 120 seconds expires with `cancelled`.
Validate the main file and decide whether to accept it promptly. Keep the
accepted selection in page state. Do expensive parsing, optional attachment
prompts and web presentation afterwards. Wait for web readiness before
posting the selection to the web content.

A request can carry up to 1 MiB. Each plugin instance can have up to 256
requests and 4 MiB of arguments outstanding, including requests whose
receipts are still waiting for dispatch. Beyond either limit the call fails
with `busy` before a request is sent. Yield to the event loop and wait for
a receipt before retrying. A synchronous retry loop prevents the receipts
from running.

On a TypeScript page defined with `tessoa.pages.define` or `defineWebPage`, use the following hooks.

- `onFollowChanged(stateOrPage, change)` receives `{ selectionId, reason, file }`.
- `onOpenRequest(stateOrPage, args, request)` receives the decoded arguments
  and request number. Return a boolean or a promise of one to answer
  automatically. The engine declines the request when this handler is
  absent, throws or rejects.
- `onOpenResult(stateOrPage, request, status)` receives `"accepted"`,
  `"rejected"`, `"superseded"` or `"cancelled"`. A newer request supersedes
  an unanswered one. Closing the page cancels a pending request and the
  host sends the receipt before the close notification.

If accepting a request changes the current document, first validate its
references. Call `tessoa.pagesHost.answerOpen(pageId, request, true)`
before replacing the document and return `void` to avoid a second answer.
If the call fails with `superseded`, discard the stale work and keep the
current document. Check the request number again before applying a delayed
load result.

Rust pages receive `WorkspaceEvent::Open { page, request, args }` in
`workspace_event`. Call `pages_host::answer_open(page, request, accepted)`
and handle `WorkspaceEvent::OpenResult { request, status }`. The default
handlers for both native and web pages decline open requests.

## Web page resources, binary transfers and lifecycle

Web pages on Windows (WebView2 with composition) can stream authorized files
and exchange binary blocks over temporary **same-origin** URLs without
base64-encoding them into JSON messages or exposing system paths. Every
temporary URL is bound to the web page's own origin, to `(page, task)` and to
the plugin's authorization. On hosts or platforms without WebView2 composition,
fall back to bounded JSON messages (`webHost.post`, up to 1 MiB) or a native
page.

**Never store temporary resource URLs in `tessoa.page.setState`, `save()`,
`tessoa.storage` or logs.** They expire on reload, cancellation, page close or
restart. Always allocate a fresh nonzero `task` number per load and call
`tessoa.files.cancel(page, task)` when a load is superseded.

### Managed binary messages in both directions

Use this pair with `defineWebPage` and the web library from the same kit.
Wait for the page's hello before sending. The SDK uses temporary resources
for the bytes and the existing JSON bridge for acknowledgements. These
messages need no file permissions. A page can send binary data to the
plugin only when its definition supplies `onBinary`.

```ts
// Plugin side
import { defineWebPage } from "@tessoa/plugin-sdk";

defineWebPage("editor", {
  onBinary(page, { data, signal }) {
    if (signal.aborted) return;
    // Validate untrusted input here. Throw to report a failed delivery.
    if (data.byteLength !== 3) throw new Error("Expected three bytes");
  },
  async onWebReady(page) {
    const bytes = new Uint8Array([1, 2, 3]);
    await page.waitBinaryWritable(bytes.byteLength);
    await page.postBinary(bytes, { timeoutMs: 10000 });
  },
});
```

```ts
// Web page side
import { tessoa } from "@tessoa/plugin-sdk/web";

const unsubscribe = tessoa.onBinary(({ data }) => {
  const bytes = new Uint8Array(data);
  if (bytes.length !== 3) throw new Error("Unexpected message");
}, { managed: true });

async function send() {
  await tessoa.ready;
  const bytes = new Uint8Array([4, 5, 6]);
  await tessoa.waitBinaryWritable(bytes.byteLength);
  return tessoa.postBinary(bytes);
}
```

- Both senders accept an `ArrayBuffer` or a view. Each snapshots the view's
  bytes at enqueue time. A page can queue four messages totaling **8 MiB**
  per direction, including the active one. There is one active message per
  direction. Each chunk is at most **1 MiB** and uses a fresh host task.
  Use `files.expose` for large source files.
- `waitBinaryWritable(size, signal?)` waits for local queue space. It does
  not reserve it. Up to eight callers can wait per direction. An oversized
  message fails with `error.kind === "too-large"`. A full queue or waiter
  list reports `busy`. A separate host resource quota failure reports
  `quota`; release other resources before trying again.
- The optional `onProgress({ status, loaded, total })` on `postBinary`
  reports `received` after the peer has copied each chunk. The promise
  resolves to `{ status: "processed", bytes }` only after the receiver
  returns or its promise resolves. To include Worker processing in that
  receipt, transfer the standalone `data` buffer to the Worker and return
  a promise that waits for its reply. A thrown error or rejected handler
  reports `failed`. Install just one managed listener per web page.
- `timeoutMs` defaults to 30000 and accepts 1000 through 120000. A fresh
  deadline starts for each active chunk. The final deadline includes
  processing. The desktop host enforces it even when the plugin has no JS
  timers. A stalled transfer reports `timeout`. A missing peer or listener
  reports `unsupported`. Handle rejections at the call site.
- Pass `{ signal }` to cancel one send. Call `page.cancelBinary()` or
  `tessoa.cancelBinary()` to stop both directions and reject writable
  waits on this page. Unsubscribing stops the active incoming transfer.
  Closing or rebuilding releases old tasks. Check `delivery.signal.aborted`
  after asynchronous work. Cancellation cannot undo an already committed
  change. The public low-level APIs remain available below. Keep their
  task numbers separate from managed tasks, which count down from
  `Number.MAX_SAFE_INTEGER`.

### Exposing a file or posting binary to a web page

- `tessoa.files.expose(page, file, task)` (sync, requires `files.read-selected`,
  not in workers): returns a temporary same-origin URL for `file`.
- `tessoa.webHost.postBinary(page, task, data)` (sync, no extra permission, not
  in workers): queues at most **1 MiB** of bytes and returns a temporary
  same-origin URL. Success means queued, not processed by the page.
- `tessoa.files.cancel(page, task)` (sync, no extra permission): revokes all
  exposed resources and pending binary transfers for `(page, task)`.

In the web page (`@tessoa/plugin-sdk/web`):

- `window.tessoaHost.resources.read(url, { offset, length, signal })` (or
  `tessoa.resources.read(target, options)`) resolves to an `ArrayBuffer`. Each
  Range read is capped at **8 MiB**.
- `tessoa.onBinary(handler, options)` listens for plugin JSON envelopes
  (default `type: "tessoa.binary"` with `{ type, url, task?, size?, mime?, meta? }`).
  `delivery.read({ signal, chunkSize, maxBytes, onProgress })` reads bounded
  segments (up to 8 MiB each) into a transferable `ArrayBuffer`, and
  `delivery.ack(status, details)` sends a receipt (`"received"`, `"processed"`,
  `"failed"` or `"cancelled"`) back to the plugin.

### Uploading binary from a web page to the plugin

Each upload PUT goes to the temporary same-origin URL returned by
`tessoa.webHost.prepareUpload(page, task)` (no extra permission), is capped at
**1 MiB**, and is consumed once by `tessoa.webHost.takeBinary(page, task)` (no
extra permission):

```ts
// Plugin side (src/plugin.ts)
defineWebPage("editor", {
  onMessage(page, msg) {
    if (msg.type === "start-upload") {
      const task = nextTask++;
      const url = tessoa.webHost.prepareUpload(page.id, task);
      page.post({ type: "upload-slot", task, url });
    } else if (msg.type === "upload-done") {
      const bytes = tessoa.webHost.takeBinary(page.id, msg.task);
      // Use bytes (Uint8Array); takeBinary consumes the slot once.
    }
  },
});
```

```ts
// Web page side (web/app.ts)
import { tessoa } from "@tessoa/plugin-sdk/web";

tessoa.onMessage(async (msg) => {
  if (msg.type === "upload-slot") {
    await window.tessoaHost.resources.upload(msg.url, payloadBytes);
    // Equivalent SDK helper: await tessoa.resources.upload(msg.url, payloadBytes);
    tessoa.send({ type: "upload-done", task: msg.task });
  }
});
```

### Web page lifecycle events

The host exposes lifecycle transitions via `window.tessoaHost.lifecycle` and
the `window` event `tessoa:lifecycle`, wrapped by `@tessoa/plugin-sdk/web`:

- `tessoa.lifecycle`: latest `{ reason, cause, instance }` snapshot, or `null`.
- `tessoa.onLifecycle(listener, { immediate, signal })` or
  `tessoa.on("lifecycle", listener)`: subscribes to transitions.
- `reason` is `"ready" | "visible" | "hidden" | "suspending" | "resumed" | "pressure"`.
- `cause` is `"initial" | "reload" | "capacity" | "browser-crash" | "renderer-crash"`.

Abort active reads and drop cached resource URLs when `reason` is `"hidden"`,
`"suspending"` or `"pressure"`, or when `instance` changes after a reload or
crash.

## Controlled writes, folders and streaming export

Exporting new files (`files.create`) and replacing an existing file in place
(`files.write-selected`) are separate permissions with different guarantees.
`files.create` only creates new files or empty folders under a user-picked
folder and never overwrites an existing file; `files.write-selected` is a
consented permission that additionally requires a per-file write grant and an
expected revision on every write.

### In-place replacement (`files.write-selected`)

Replacing an existing file requires the consented `files.write-selected`
permission plus a separate per-file write grant:

```ts
const rev = tessoa.refs.revision(ref);
const grant = tessoa.refs.authorizeWrite(ref, false); // persist = true requires explicit consent on a retained user-selected ref
const nextRev = tessoa.refs.write(ref, encodedBytes, rev);
```

- `tessoa.refs.authorizeWrite(file, persist)` (sync, not during render, not in
  workers): asks the user for a write grant on that specific file and returns a
  status string.
  - Followed files, attachments and temporary handoff references are **never**
    writable.
  - A persistent write grant (`persist = true`) requires explicit user consent
    and a retained formal reference from a user-selected file. It expires after
    **30 days** and does not renew automatically.
- `tessoa.refs.write(file, data, expectedRevision)` (sync, not during render,
  not in workers): replaces the file only if both identity and
  `expectedRevision` still match, and returns the new revision. If the call
  reports a conflict, preserve the user's edits and ask how to proceed instead
  of retrying blindly.
- `tessoa.refs.revokeWrite(file)` (sync, no extra permission, not in workers):
  drops the write grant, including across restarts.
- Fallback: when writes are unsupported or refused, export a new file into a
  user-picked folder (`files.pickFolder` + `files.createFile`) and tell the
  user that a copy was created.

### Creating empty folders and streaming new files (`files.create`)

Under a folder returned by `tessoa.files.pickFolder` (requires `files.create`):

- `tessoa.files.createFolders(folder, paths)` (sync, not during render, not in
  workers): previews the directory plan in tessoa and creates empty folders if
  the user agrees. Returns `{ path, status }[]`. Never create placeholder files
  as a workaround if unsupported.
- Convenience helper for whole buffers (`tessoa.files.saveAs(folder, path, data)`
  in TypeScript, `files::save_as(folder, path, data)` in Rust; sync, allowed in
  tasks/workers; never replaces an existing file):

  ```ts
  const folder = await tessoa.files.pickFolder({ title: "Choose export folder" });
  if (folder !== undefined) {
    const newRef = tessoa.files.saveAs(folder, "exports/report.txt", content);
  }
  ```

  `saveAs` / `save_as` takes an approved `Folder` token from `pickFolder`,
  writes `data` (`Uint8Array` or UTF-8 `string` in TypeScript, `&[u8]` in Rust;
  empty content is allowed) in **1 MiB** chunks through `createWriter`,
  `appendWriter` and `finishWriter`, and returns a durable `FileRef`. If any
  step throws or fails, it cancels the temporary file (`cancelWriter`) and
  rethrows or returns the original error.
- Low-level streaming export (sync, allowed in tasks/workers; never replaces an
  existing file):
  1. `const writer = tessoa.files.createWriter(folder, path)`
  2. `tessoa.files.appendWriter(writer, chunk)` — append chunks of at most
     **1 MiB** in order; returns total bytes written.
  3. `const newRef = tessoa.files.finishWriter(writer)` — publishes the file
     and returns a durable `FileRef`.
  4. `tessoa.files.cancelWriter(writer)` — discards an unfinished file on error
     or cancellation.
- Choosing between `saveAs` and the writer primitives: use `saveAs` / `save_as`
  when the full payload is already in memory (including payloads larger than
  1 MiB); use `createWriter` / `appendWriter` / `finishWriter` / `cancelWriter`
  directly when producing or transforming data incrementally in chunks, or when
  checking cancellation and reporting progress between chunks.

## Watching files, history, locations, tags, clipboard images and media

Every call below is synchronous in JavaScript and throws an `Error` on refusal.

### File watching (`files.read-selected`)

- `tessoa.refs.watch(file, enabled)` (not in workers): starts or stops watching
  a valid reference.
- `tessoa.refs.onChanged(listener)`: registers a plugin-wide listener receiving
  `{ file, reason, revision, sequence }` and returns an unsubscribe function.
- Fails with `not-granted` if the reference expired or was released, or
  `unsupported` when unavailable. Fall back to checking `refs.revision` on user
  action or reopening via a picker.

### Recent documents (`files.history`)

- `tessoa.recents.record(file)` (`files.history` (consented) **and**
  `files.read-selected`, not during render, not in workers): asks to store a
  bounded recent entry and returns its string id. Attachments cannot be
  recorded (`not-allowed`).
- `tessoa.recents.reopen(id)` (`files.history` **and** `files.read-selected`,
  not in workers): rechecks the grant and file identity and returns a temporary
  read-only `FileRef`.
- `tessoa.recents.remove(id)` and `tessoa.recents.clear()` (`files.history`
  only, not in workers): forget one entry or all entries for this plugin and
  invalidate outstanding reopened references.
- Host limits: at most **64 entries per plugin**, retained for at most
  **30 days**. Distinct from `files.keep`, which retains durable references.
- Fails with `permission-denied`, `denied`, `not-allowed`, `not-found` or
  `unsupported`. Fall back to `tessoa.files.pickFiles`.

### Active location observation (`locations.observe`)

- `tessoa.locations.subscribe(enabled)` (consented, not during render, not in
  workers): enables or disables observation and returns a `Snapshot`:
  `{ sequence, window, group, tab, location, kind, reason }`.
- `tessoa.locations.current()` (not in workers): returns the current snapshot
  while subscribed; fails with `not-subscribed` otherwise.
- `tessoa.locations.onChanged(listener)`: subscribes to location updates and
  returns an unsubscribe function.
- Identifiers are opaque numbers that expire when unsubscribed or restarted.
  They provide **no path, name or file access**, and are distinct from
  `pages-host.followed` (which follows a single selected file in a bound tab
  group).

### Tags (`tags.read` and `tags.write`)

- `tessoa.tags.pickTargets()` (`tags.read`, consented, not during render, not
  in workers, Windows): asks the host to confirm target files and returns
  `FileRef[]`. The host handles paths and clipboard input; pasted paths never
  grant access directly. Limit each batch to 1,024 non-empty lines and
  256 KiB of UTF-8 text. Split larger lists before asking for approval. A page's
  target tokens expire when the page closes and cannot be used on another
  page. They allow tag operations only.
- `tessoa.tags.list()` (`tags.read`, not in workers): returns `{ id, name, color }[]`.
  Always identify tags by `id`; equal colours can belong to different tags.
- `tessoa.tags.forFiles(files)` (`tags.read`, not in workers): returns
  `string[][]` of tag ids in the same order as `files`.
- `tessoa.tags.apply(files, tagId, add)` (`tags.write`, consented, not during
  render, not in workers): shows the change for approval and returns
  `{ file, status }[]`. Never replaces unrelated tags. Check every item's
  `status` for partial failures or refusals.

### Image clipboard (`clipboard.write-image`)

- `tessoa.clipboard.writeImage(png)` (consented, not during render, not in
  workers, Windows): copies encoded PNG bytes (at most **8 MiB**) to the system
  clipboard after a user action.
- `clipboard.write` (text) does not grant image writes, and
  `clipboard.write-image` grants no clipboard reading.
- Fails with `permission-denied`, `too-large`, `not-during-render`,
  `not-in-worker` or `unsupported`. Fall back to exporting a new PNG file.

### Media metadata (`files.read-selected` or `files.read-listed`)

- `tessoa.media.probe(file, fields)` (`files.read-selected`, allowed in
  workers) and `tessoa.media.probeHandle(handle, fields)` (`files.read-selected`
  in a command or task; `files.read-listed` in a column, allowed in workers).
  Query `media.probe-handle` for command or task handles and
  `media.probe-listed` for column handles in `tessoa.host.capabilities` and
  CLI target `available` lists.
- Supported field names: `"width"`, `"height"`, `"durationMs"`, `"dateTaken"`.
  Unrelated metadata such as GPS coordinates is excluded.
- Each returned `Field` is `{ name, value, source, timeZone }`. A missing
  property has an empty `value` and a `source` explaining why; timestamps
  retain their known offset in `timeZone`. Never present file modification time
  as capture time.

## Call contexts, error lifecycle and boundaries

### Synchronous vs asynchronous calls

- All `tessoa.host`, `tessoa.files` (0.2.3 additions), `tessoa.refs` (0.2.3
  additions), `tessoa.pagesHost` (0.2.3 additions), `tessoa.webHost`,
  `tessoa.recents`, `tessoa.locations`, `tessoa.tags`, `tessoa.media` and
  `tessoa.clipboard.writeImage` functions are **synchronous** in the plugin
  script and throw `Error` on refusal.
- Web-page helpers (`window.tessoaHost.resources.read`,
  `window.tessoaHost.resources.upload`, `tessoa.resources.*`, `delivery.read`)
  are **asynchronous** and return `Promise`s.

### Runner and host refusal reasons

| Error | When it happens |
|---|---|
| `unsupported` | Host and runner did not negotiate `workspace.v1`, or the operation is unavailable on this platform or in the local test simulator. |
| `permission-denied` | Manifest does not declare the required permission, or the user has not granted it. |
| `not-in-worker` | Called from a task or column worker when only the main instance may call it. Workers may call `host.capabilities`, `media.probe`, `media.probeHandle`, `refs.read`, `refs.info`, `refs.identity`, `refs.revision`, `files.saveAs` and the `files.*Writer` functions. |
| `not-during-render` | Interactive or mutating call made during `render`, `rows` or `rowIds`. |
| `command-only` | `files.handoff` called outside a command. |
| `not-granted` / `not-allowed` / `denied` | Expired or foreign reference, disallowed target (such as writing a followed file or recording an attachment), or user refusal. |
| `invalid-path` / `not-found` / `no-such-page` / `invalid-task` / `superseded` / `not-subscribed` | Invalid relative path, missing file or upload slot, closed page, zero task id, stale `answerOpen` or calling `locations.current` while unsubscribed. |
| `busy` | A previous operation is still pending or the queue is full. Let the current callback finish before retrying. |
| `too-large` | Request exceeds runner limits (4096 ids, 4096 strings, 1 MiB total text, 8 MiB payload) or transfer limits (1 MiB `openRequest` / `postBinary` / upload PUT / writer chunk, 8 MiB Range read / clipboard PNG). |
| `host-disconnected` / `invalid-reply` | Host pipe closed or returned an unexpected reply. |

### What workspace 0.2.3 does not provide

- **Arbitrary directory scanning or tree indexing**: neither a picked creation
  folder nor `files.read-relative` lists directories. Ask for individual files
  or named attachments under the document root.
- **External program launch or sharing**: plugins cannot start arbitrary
  processes or send files to named external applications.
- **Built-in background OCR**: tessoa provides no host OCR service.
- **Default viewer replacement**: plugins do not replace tessoa's built-in
  viewers or file associations.

### Local test simulator (`testhost`) vs real host (`test-web --host real`)

In `tessoa-plugin test` (and `tessoa-plugin test-web` with the default
`--host mock`), the headless CLI scripted simulator (`testhost`) exercises the
`workspace.v1` protocol deterministically without a browser or desktop host:

- `files.expose`, `files.cancel`, `web-host.post-binary`,
  `web-host.prepare-upload` and `web-host.take-binary` can be simulated
  (returning `tessoa-sim://` URLs), **but** in headless scenarios
  `host.capabilities` reports `available = false` for them because no real
  WebView2 view is present. Use `tessoa-plugin test-web --host real` on Windows
  to verify real same-origin WebView2 resource reads, uploads, composition and
  lifecycle recovery (see
  [Testing in the real Windows host](web-pages.md#testing-in-the-real-windows-host)).
- Relative attachments are denied by default; approve exact normalized relative
  paths with `allow-relative` at the scenario top level or on a step (see
  [testing.md](testing.md)).
- In-place writes (`refs.authorize-write`, `refs.write`, `refs.revoke-write`),
  `files.create-folders`, streaming writers (`files.create-writer`,
  `files.append-writer`, `files.finish-writer`, `files.cancel-writer`),
  `clipboard.write-image`, `tags.pick-targets`, `tags.apply` and unknown
  operations return `unsupported` in the simulator.

## Local file integrations

Kit 0.2.4 adds session-scoped read-only folders, opt-in
notifications and indexing, and a separate quota-limited cache for
derived file data. They use distinct permissions. See
[file integrations](files.md#file-integrations)
and [scenario fixtures](testing.md#file-integration-fixtures).
