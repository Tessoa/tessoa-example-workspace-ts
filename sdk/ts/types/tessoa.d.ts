// Generated from wit/tessoa-plugin.wit (tessoa:plugin@0.2.3). Do not edit.

/// <reference path="pages.d.ts" />

/**
 * The host interface as a plugin script sees it. Each namespace mirrors one
 * interface of the plugin definition.
 */
declare namespace tessoa {
  /**
   * Plugin log. Lines go to the plugin log panel and the plugin log file.
   * Available without declaring a permission.
   */
  namespace log {
    type Level = "debug" | "info" | "warn" | "error";

    /** Write one line to the plugin log. */
    function log(level: Level, message: string): void;

    /** Write one line at level `debug`. */
    function debug(message: string): void;

    /** Write one line at level `info`. */
    function info(message: string): void;

    /** Write one line at level `warn`. */
    function warn(message: string): void;

    /** Write one line at level `error`. */
    function error(message: string): void;
  }

  /**
   * Notifications and dialogs. The host draws them with its own widgets, so they
   * follow the theme, the UI scale and the language.
   * Available without declaring a permission.
   */
  namespace ui {
    /** Show a notification and return immediately. */
    function notify(title: string, body: string): void;

    /**
     * Ask a yes/no question and resolve to the answer: true when the user
     * pressed the `okLabel` button. In a command the plugin waits for the
     * answer. In a page's handler the question is asked for that page through
     * `tessoa.pagesHost.ask`, and the page keeps working while it waits.
     * The labels default to "OK" and "Cancel".
     */
    function confirm(title: string, body: string, okLabel?: string, cancelLabel?: string): Promise<boolean>;

    /**
     * Like `confirm`, with one line per item shown between the body and the
     * buttons. Use it to preview a batch change before applying it.
     * The labels default to "OK" and "Cancel".
     */
    function confirmList(title: string, body: string, items: string[], okLabel?: string, cancelLabel?: string): Promise<boolean>;

    /**
     * The language tessoa shows its interface in, as a short code such as
     * `en`, `zh`, `ja` or `de`. Use it to pick the plugin's own texts.
     */
    function language(): string;

    /**
     * Offer to open a web address in the user's browser. tessoa shows the
     * whole address and opens it only when the user agrees; the address
     * need not be declared anywhere. Only `http` and `https` addresses are
     * accepted, and only while the plugin handles something the user just
     * did: a command, or a click, a key or a menu choice on a page. At
     * other times, and while the plugin's previous offer is still on
     * screen, the call fails with the reason.
     * Throws an `Error` with the reason when the offer is not made.
     */
    function openUrl(url: string): void;

    /**
     * Open the plugin's page in tessoa's settings, where the settings the
     * manifest declares are. Does nothing for a plugin without settings.
     */
    function openSettings(): void;
  }

  /**
   * The files the user hands to the plugin: the ones selected for the current
   * command, the ones picked in tessoa's file picker, and new files in a folder
   * the user picked.
   */
  namespace files {
    /**
     * Identifies one selected file for the duration of the current command.
     * Handles are issued by the host when the command starts and are invalid
     * after it returns.
     */
    type Handle = number;

    /**
     * Identifies a file the host keeps for the plugin, across commands and
     * across restarts. References come from the user: a file kept with
     * `keep`, a file dropped on a page, a file picked with `pick-files`, or
     * a file the plugin created with `create-file`. The plugin sees the
     * number only.
     */
    type FileRef = number;

    /**
     * Identifies a folder the user picked for the plugin to create files
     * in. It is valid until the plugin stops or tessoa restarts, or until
     * `release-folder`; the plugin sees its name, never its path.
     */
    type Folder = number;

    interface FileInfo {
      handle: Handle;
      /** File name without the directory. Plugins never see the directory. */
      name: string;
      /** Size in bytes. */
      size: number;
      /** Last modification time as Unix epoch milliseconds. */
      modifiedMs: number;
      isDir: boolean;
    }

    /**
     * Why a call was refused:
     * `not-granted`: the handle or reference was not issued to this plugin, or is no longer valid;
     * `permission-denied`: the manifest does not declare the permission this call needs;
     * `io`: the file system or the host reported an error;
     * `invalid`: the request cannot be carried out as made, for example a path with `..` in it, or a call a page cannot make. Carries the reason.
     */
    type ErrorKind = "not-granted" | "permission-denied" | "io" | "invalid";

    /** Thrown by `read`, `rename`, `keep`, `pickFiles`, `pickFolder`, `folderName` and `createFile` when the host refuses the call. */
    interface FilesError extends Error {
      name: "FilesError";
      kind: ErrorKind;
    }

    interface RenameRequest {
      handle: Handle;
      /**
       * New file name without the directory. Names that contain a path
       * separator or `..` are rejected.
       */
      newName: string;
    }

    /**
     * One of:
     * `renamed`: renamed. Carries the final name; the host may have changed it to resolve a conflict.
     * `skipped`: nothing to do, for example because the name did not change. Carries the reason.
     * `failed`: failed. Carries the reason.
     */
    type RenameOutcome = { renamed: string } | { skipped: string } | { failed: string };

    /**
     * One of:
     * `created`: created. Carries a reference to the new file, whose name has a number added when the user chose to keep both.
     * `skipped`: not created: the user chose to skip it because a file of that name exists. Carries the reason.
     */
    type CreateOutcome = { created: FileRef } | { skipped: string };

    /**
     * A separate, session-only, read-only folder chosen in the host.
     * Its id cannot be used for creation, or in place of a file reference.
     */
    interface ReadFolder {
      id: number;
      name: string;
    }

    interface FolderEntry {
      /** Relative to the chosen root, with forward slashes. */
      path: string;
      isDir: boolean;
      size: number;
      modifiedMs: number;
    }

    interface FolderPage {
      entries: FolderEntry[];
      /** Opaque cursor. Zero means there is no next page. */
      next: number;
      skipped: number;
    }

    interface FolderFile {
      /** Only read-in-folder and close-in-folder accept this id. */
      id: number;
      size: number;
      revision: string;
    }

    interface IndexPage {
      status: string;
      version: number;
      scanned: number;
      skipped: number;
      failed: number;
      entries: FolderEntry[];
      /** Offset for the next page, zero at the end. */
      next: number;
    }

    interface FolderResult {
      path: string;
      status: string;
    }

    /** The files that were selected when the command was triggered. */
    function selected(): FileInfo[];

    /**
     * Read up to `maxLen` bytes starting at `offset`.
     * Requires the `files.read-selected` permission; in `columns.values`,
     * the `files.read-listed` permission.
     * `offset` defaults to 0 and `maxLen` to one megabyte.
     */
    function read(handle: Handle, offset?: number, maxLen?: number): Uint8Array;

    /**
     * Read a whole file.
     * Requires the `files.read-selected` permission.
     */
    function readAll(handle: Handle): Uint8Array;

    /**
     * Ask the host to rename files. One outcome per request, in order; one
     * failure does not stop the others.
     * Requires the `files.rename-selected` permission.
     */
    function rename(items: RenameRequest[]): RenameOutcome[];

    /**
     * Turn a selected file into a reference that stays valid after the
     * command returns, and after tessoa restarts. The host follows the file
     * when tessoa moves or renames it.
     * Requires the `files.keep` permission.
     */
    function keep(handle: Handle): FileRef;

    /**
     * Let the user pick files in tessoa's file picker, and resolve to references
     * to them, which `tessoa.refs.read` reads; empty when the user cancelled.
     * `extensions` limits the files offered, written without the dot, such as
     * `csv`; without it every file shows. With `multiple` the user may pick
     * several. The same in a command, a task and a page's handler: in a handler
     * the page keeps working while the picker is open.
     */
    function pickFiles(options?: PickFilesOptions): Promise<FileRef[]>;

    /** What `pickFiles` shows and takes; every field may be left out. */
    interface PickFilesOptions {
      /** The picker's title, after which tessoa shows the plugin's name. */
      title?: string;
      /** The extensions offered, without the dot, such as `csv`; every file without it. */
      extensions?: string[];
      /** The user may pick several files; one without it. */
      multiple?: boolean;
    }

    /**
     * Let the user pick a folder, and resolve to it; undefined when the user
     * cancelled. The plugin can create files in it with `createFile`,
     * `saveAs` or `createWriter`, and nothing else, until the plugin stops or
     * tessoa restarts, or until `releaseFolder`; it sees the folder's name
     * (`folderName`), never its path. The same in a command, a task and a
     * page's handler.
     */
    function pickFolder(options?: PickFolderOptions): Promise<Folder | undefined>;

    /** What `pickFolder` shows. */
    interface PickFolderOptions {
      /** The picker's title, after which tessoa shows the plugin's name. */
      title?: string;
    }

    /** The name of a picked folder, without the directories above it. */
    function folderName(folder: Folder): string;

    /** Forget a picked folder; creating files in it fails afterwards. */
    function releaseFolder(folder: Folder): void;

    /**
     * Create a file in a picked folder, and resolve to what happened once it is
     * written. `path` is relative to the folder and written with `/`, such as
     * `report.csv` or `2026/report.csv`; missing folders on the way are created.
     * A path with `..`, a drive, a backslash, a name Windows reserves (such as
     * `con`) or a name that ends in a dot or a space is refused as `invalid`.
     * Text is written as UTF-8; at most 64 MiB. An existing file is never
     * replaced: when the name is taken, tessoa asks the user whether to keep
     * both, with a number added to the new name, or to skip it. The new file is
     * in tessoa's undo and activity log. The same in a command, a task and a
     * page's handler.
     * Requires the `files.create` permission.
     */
    function createFile(folder: Folder, path: string, data: Uint8Array | string): Promise<CreateOutcome>;

    /**
     * Pass a command handle to an open page of this plugin. The returned
     * read-only reference expires with the page. It grants no directory access.
     */
    function handoff(page: number, handle: Handle): FileRef;

    /**
     * The file name relative to the common directory of an explicit selection,
     * if the files were handed over together and the directory is unambiguous.
     */
    function relativePath(handle: Handle): string | undefined;

    /**
     * A temporary URL in the web page's own origin. Use a fresh nonzero task
     * number per load. Cancel it when superseded. Never store or log the URL.
     */
    function expose(page: number, file: FileRef, task: number): string;

    /** Cancel all resources and pending binary transfers of this page and task. */
    function cancel(page: number, task: number): void;

    /** Ask the user to select and confirm a local folder. Requires files.read-folder. */
    function pickReadFolder(): ReadFolder;

    /** Read grants belonging to this plugin instance in this session. */
    function readFolders(): ReadFolder[];

    /** Begin with path "" for the root, cursor 0. Limit 0 selects 200, maximum 500. */
    function listFolder(root: number, path: string, cursor: number, limit: number): FolderPage;

    /** Open an existing file beneath a granted root. The handle is bound to the current version. */
    function openInFolder(root: number, path: string): FolderFile;

    /** Read at most 256 KiB. Changed or revoked files fail closed. */
    function readInFolder(file: number, offset: number, length: number): Uint8Array;

    function closeInFolder(file: number): void;

    /** Ask for change notifications. A folder-changed event invalidates the whole listing. */
    function watchFolder(root: number, enable: boolean): void;

    /** Revoke the grant and discard its open files, cursors, watch and index. */
    function releaseReadFolder(root: number): void;

    /** Start a user-visible background metadata scan. Also requires files.index-folder. */
    function startIndex(root: number): void;

    /** Pause, resume or cancel this plugin's scan. Actions are "pause", "resume" and "cancel". */
    function controlIndex(root: number, action: string): void;

    /** Request version 0 for the latest snapshot. Pass its version and next offset to continue. */
    function indexPageAt(root: number, version: number, start: number, limit: number): IndexPage;

    /** Ask to enable a private, discardable cache for this installation. Requires files.cache. */
    function cacheEnable(): void;

    /** Include all input file references and a parser version in the key. A miss returns none. */
    function cacheGet(sources: FileRef[], key: string): Uint8Array | undefined;

    /** Only store reproducible results. Up to 8 MiB per entry, 256 MiB per plugin. */
    function cachePut(sources: FileRef[], key: string, data: Uint8Array): void;

    /** Disable this plugin's cache and discard all its entries. */
    function cacheClear(): void;

    /**
     * Preview the plan in tessoa, then create empty folders below the picked
     * destination if the user agrees. No files or placeholders are created.
     */
    function createFolders(folder: Folder, paths: string[]): FolderResult[];

    /** Start a new file under a picked destination. This never replaces a file. */
    function createWriter(folder: Folder, path: string): number;

    /** Append one chunk of at most one MiB in order. Returns the total bytes. */
    function appendWriter(writer: number, data: Uint8Array): number;

    /** Publish the completed file and return its reference. */
    function finishWriter(writer: number): FileRef;

    /** Drop an unfinished file, even if no chunks have arrived. */
    function cancelWriter(writer: number): void;

    /**
     * Create a new file under a folder approved by `pickFolder` and write
     * `data` (bytes or UTF-8 text, including empty content) in 1 MiB chunks
     * through `createWriter`, `appendWriter` and `finishWriter`. Never
     * overwrites an existing file. Cancels the temporary file and rethrows
     * the original error on failure. Use `createWriter` / `appendWriter` /
     * `finishWriter` / `cancelWriter` directly when streaming chunks
     * incrementally.
     * Requires the `files.create` permission.
     */
    function saveAs(folder: Folder, path: string, data: Uint8Array | string): FileRef;
  }

  /**
   * Files the host keeps for the plugin. Every function works on references
   * issued to this plugin; any other reference is refused.
   */
  namespace refs {
    /** See `tessoa.files.FileRef`. */
    type FileRef = files.FileRef;

    interface RefInfo {
      ref: FileRef;
      /** File name without the directory. */
      name: string;
      /** Size in bytes; 0 for a folder or a file that is gone. */
      size: number;
      /** Last modification time as Unix epoch milliseconds. */
      modifiedMs: number;
      isDir: boolean;
      /** False when the file is no longer where the host last saw it. */
      exists: boolean;
    }

    /**
     * One of:
     * `done`: copied, moved, or moved to the recycle bin.
     * `skipped`: left alone, for example because the user cancelled. Carries the reason.
     * `failed`: failed. Carries the reason.
     */
    type TransferOutcome = { done: true } | { skipped: string } | { failed: string };

    interface RelatedFile {
      path: string;
      file: FileRef | undefined;
      status: string;
    }

    /**
     * Describe references. References that were never issued to this plugin,
     * or were released, are left out of the result.
     */
    function info(refs: FileRef[]): RefInfo[];

    /**
     * Read up to `maxLen` bytes of a referenced file, starting at `offset`:
     * a file the user dropped on a page or picked, or one the plugin kept or
     * created.
     * Requires the `files.read-selected` permission.
     * `offset` defaults to 0 and `maxLen` to one megabyte.
     * Throws `tessoa.files.FilesError` when the host refuses the call.
     */
    function read(ref: FileRef, offset?: number, maxLen?: number): Uint8Array;

    /**
     * Read a whole referenced file.
     * Requires the `files.read-selected` permission.
     */
    function readAll(ref: FileRef): Uint8Array;

    /** Forget references. The files themselves are not touched. */
    function release(refs: FileRef[]): void;

    /**
     * Let the user pick a folder and copy the files there, with tessoa's
     * progress, conflict handling and undo. Returns at once with a transfer
     * id; the outcome arrives as a `transfer-done` event of the page that
     * made the call.
     * Requires the `files.transfer` permission.
     * Throws `tessoa.files.FilesError` when the host refuses the call.
     */
    function copyToPicked(refs: FileRef[]): number;

    /**
     * Like `copy-to-picked`, moving instead of copying. The references
     * follow the files.
     * Requires the `files.transfer` permission.
     * Throws `tessoa.files.FilesError` when the host refuses the call.
     */
    function moveToPicked(refs: FileRef[]): number;

    /**
     * Open the file the way a double click in tessoa would.
     * Requires the `files.open` permission.
     * Throws `tessoa.files.FilesError` when the host refuses the call.
     */
    function open(ref: FileRef): void;

    /**
     * Show the file in a new tessoa tab, selected.
     * Requires the `files.open` permission.
     * Throws `tessoa.files.FilesError` when the host refuses the call.
     */
    function reveal(ref: FileRef): void;

    /**
     * Move the files to the recycle bin (the Trash on macOS). tessoa always
     * asks the user first, in its own dialog that names the plugin; the
     * plugin cannot skip that. Returns at once with a transfer id; the
     * outcome arrives as a `transfer-done` event of the page that made the
     * call.
     * Requires the `files.delete` permission.
     * Throws `tessoa.files.FilesError` when the host refuses the call.
     */
    function trash(refs: FileRef[]): number;

    /**
     * Ask the user for named attachments under the original document's
     * directory. Approval of one path never approves another path.
     */
    function resolveRelated(base: FileRef, paths: string[]): RelatedFile[];

    /** Resolve a single attachment, read-only, with the same rules. */
    function resolveRelative(base: FileRef, path: string): FileRef;

    /** An opaque identity scoped to this plugin. Never a path or a grant. */
    function identity(file: FileRef): string;

    /** The current version, for comparison or a conditional save. */
    function revision(file: FileRef): string;

    /** Start or stop receiving changes while the reference is valid. */
    function watch(file: FileRef, enabled: boolean): void;

    /**
     * Ask for a separate grant to replace just this file. A persistent grant
     * requires explicit consent. A followed file or attachment is never writable.
     * A persistent grant (`persist = true`) expires after 30 days and does not renew automatically.
     */
    function authorizeWrite(file: FileRef, persist: boolean): string;

    /**
     * Replace the approved file only if the identity and version still match.
     * Returns the new revision. Preserve edits when the call reports a conflict.
     */
    function write(file: FileRef, data: Uint8Array, expectedRevision: string): string;

    /** Drop the permission to save this file, including across restarts. */
    function revokeWrite(file: FileRef): void;
  }

  /**
   * The plugin's own storage: keys and values that survive restarts, are
   * shared by all of the plugin's pages and commands, and go with tessoa's
   * settings backup. At most 1 MiB in total, keys and values counted; one
   * value at most 256 KiB, one key at most 128 bytes.
   * Available without declaring a permission.
   */
  namespace storage {
    /**
     * Why a call was refused:
     * `quota`: the value, or the storage as a whole, would exceed its limit;
     * `key-too-long`: the key is longer than 128 bytes.
     */
    type ErrorKind = "quota" | "key-too-long";

    /** Thrown by `set` when the host refuses the call. */
    interface StorageError extends Error {
      name: "StorageError";
      kind: ErrorKind;
    }

    /** The value stored under `key`, if any. */
    function get(key: string): Uint8Array | undefined;

    /** Store `value` under `key`, replacing what was there. */
    function set(key: string, value: Uint8Array): void;

    /** Remove `key`. Removing a key that does not exist does nothing. */
    function remove(key: string): void;

    /** Every key, in byte order. */
    function keys(): string[];
  }

  /** The system clipboard. */
  namespace clipboard {
    /**
     * Put text on the clipboard.
     * Requires the `clipboard.write` permission.
     * Throws `tessoa.files.FilesError` when the host refuses the call.
     */
    function writeText(text: string): void;

    /** Copy a PNG after a user action. At most eight MiB of encoded data. */
    function writeImage(png: Uint8Array): void;
  }

  /**
   * The plugin's settings: the options `[[settings]]` in `plugin.toml`
   * declares. tessoa shows them in its settings, checks and keeps the values;
   * the plugin only reads them, without a round trip. A setting the user never
   * changed has the default the manifest gives. When the user changes
   * settings, `plugin.on-event` hears of it.
   * Available without declaring a permission.
   */
  namespace settings {
    /**
     * The type of a declared setting: `flag`, `choice`, `number` or `text`;
     * none for an id the manifest does not declare.
     */
    function kind(id: string): string | undefined;

    /**
     * The value of a `flag` setting. False for any other id; an id the
     * manifest does not declare also writes a line to the plugin log.
     */
    function flag(id: string): boolean;

    /**
     * The value of a `number` setting, within its minimum and maximum and
     * on its step. 0 for any other id, as with `flag`.
     */
    function number(id: string): number;

    /**
     * The value of a `text` setting, or the id of the chosen option of a
     * `choice` setting. Empty for any other id, as with `flag`.
     */
    function text(id: string): string;

    /**
     * The value of a setting as its type has it: a `flag` is a boolean, a
     * `number` a number, a `choice` the id of the chosen option and a `text`
     * text. Undefined for an id the manifest does not declare, which also
     * writes a line to the plugin log. Read settings where they are used,
     * in a page's render for example: every page renders again when the
     * user changes them.
     */
    function get(id: string): boolean | number | string | undefined;
  }

  /**
   * Images the plugin makes, for `image` nodes and image cells. The bytes go
   * to tessoa once, when the image is added; pages refer to it by number. The
   * numbers are valid until the plugin stops: a plugin that starts again adds
   * its images again, so a page's state should not keep them.
   * Available without declaring a permission.
   */
  namespace images {
    /**
     * Why a call was refused:
     * `quota`: the plugin's images would take more than 64 MiB once decoded; remove some first;
     * `invalid`: the data is not an image tessoa reads, or it is too large. Carries the reason.
     */
    type ErrorKind = "quota" | "invalid";

    /** Thrown by `add` and `addRgba` when the host refuses the call. */
    interface ImagesError extends Error {
      name: "ImagesError";
      kind: ErrorKind;
    }

    /**
     * Add an image from the bytes of a PNG, JPEG, GIF (its first frame),
     * WebP, BMP or SVG file: at most 8 MiB, and at most 4096 by 4096 pixels.
     * Returns its number.
     * Text is the source of an SVG image.
     */
    function add(data: Uint8Array | string): number;

    /**
     * Add an image from pixels: `width` times `height` times 4 bytes of
     * red, green, blue and alpha, row by row from the top. At most 4096 by
     * 4096 pixels. Returns its number.
     */
    function addRgba(width: number, height: number, data: Uint8Array): number;

    /**
     * Remove an image. Nodes and cells that still name it show an empty
     * frame.
     */
    function remove(id: number): void;
  }

  /**
   * Connections to the websites `plugin.toml` lists under `[permissions] net`,
   * which tessoa shows the user when the plugin is installed; nothing else can
   * be reached. The runner makes the requests: tessoa does not see what is
   * sent or received.
   * Available only to a plugin that lists websites under `[permissions] net`.
   */
  namespace net {
    interface Request {
      /** `GET`, `POST`, `PUT`, `PATCH`, `DELETE` or `HEAD`. */
      method: string;
      /**
       * An `https` address on a listed website, or an `http` address on
       * this computer when the manifest lists it.
       */
      url: string;
      headers: [string, string][];
      /** At most 8 MiB. */
      body: Uint8Array;
      /** 0 for the default of 30 seconds; at most 120 seconds. */
      timeoutMs: number;
    }

    interface Response {
      status: number;
      headers: [string, string][];
      /** At most 32 MiB. */
      body: Uint8Array;
      /** The address that answered, after redirects. */
      url: string;
    }

    /**
     * Why a call was refused:
     * `not-allowed`: the address is not on a listed website, or a redirect left them, or a listed name leads to an address on this computer or the local network. Carries the reason;
     * `timeout`: no answer within the time limit;
     * `too-large`: the answer is larger than 32 MiB, or the request larger than 8 MiB;
     * `failed`: the connection or the request failed. Carries the reason.
     */
    type ErrorKind = "not-allowed" | "timeout" | "too-large" | "failed";

    /** Thrown by `fetch` when the host refuses the call. */
    interface NetError extends Error {
      name: "NetError";
      kind: ErrorKind;
    }

    /**
     * Make a request to a website plugin.toml lists under `[permissions] net`,
     * and resolve to the answer: `fetch(url)` for a GET, or `fetch(url, { method,
     * headers, body, timeoutMs })`, as in a web page. A status such as 404 is an
     * answer, not an error: look at `ok` or `status`. The body is text or bytes;
     * `text()` and `json()` read the answer's. Redirects are followed, at most 5,
     * each to a listed website. No cookies are kept and nothing is cached. At
     * most 8 requests of a plugin are under way at once; more wait their turn.
     * The same in a command, a task, a column and a page's handler.
     */
    function fetch(input: string | FetchRequest, init?: RequestInit): Promise<Response>;

    /** How a request differs from a plain GET; every field may be left out. */
    interface RequestInit {
      /** `GET` unless it says otherwise: `POST`, `PUT`, `PATCH`, `DELETE` or `HEAD`. */
      method?: string;
      /** `{ name: value }` or `[[name, value], ...]`. */
      headers?: Record<string, string> | [string, string][];
      /** Text, sent as UTF-8, or bytes; for JSON, `JSON.stringify(value)`. At most 8 MiB. */
      body?: string | Uint8Array | ArrayBuffer;
      /** How long to wait for the answer; 30 seconds without it, at most 120. */
      timeoutMs?: number;
    }

    /** A request as one object, the address in it. */
    interface FetchRequest extends RequestInit {
      url: string;
    }

    /** What a web page's fetch answers with, besides the fields above. */
    interface Response {
      /** Whether the status is from 200 to 299. */
      readonly ok: boolean;
      /** The body as text, with any bytes that are not UTF-8 replaced. */
      text(): Promise<string>;
      /** The body parsed as JSON. */
      json(): Promise<any>;
      /** The first value of a header, whatever the case of its name. */
      header(name: string): string | undefined;
    }

    /**
     * Abandon a request a page's handler made: pass the promise `fetch`
     * returned. The promise never settles, and the handler that awaits it does
     * not go on. A request of a command, a task or a column has its answer
     * before `fetch` returns.
     */
    function cancel(request: Promise<Response> | number): void;
  }

  /**
   * Long tasks. A task runs in a second instance of the plugin, a worker,
   * while the plugin's pages keep working; the worker's `task-runner.run`
   * receives the input and returns the result. The worker shares the plugin's
   * storage, file references, settings, images and picked folders, but not its
   * variables: whatever it needs goes into the input. tessoa shows every task
   * in its transfer panel, where the user can cancel it.
   * Available without declaring a permission.
   */
  namespace tasks {
    /** How far a task is, as the worker reported it with `task.progress`. */
    interface TaskProgress {
      task: number;
      done: number;
      /** 0 when the total is not known. */
      total: number;
      text: string;
    }

    /**
     * One of:
     * `done`: `run` returned these bytes.
     * `failed`: `run` returned an error, or the worker stopped. Carries the reason.
     * `cancelled`: the user or the plugin cancelled the task.
     */
    type TaskOutcome = { done: Uint8Array } | { failed: string } | { cancelled: true };

    /**
     * Start a task of a kind `define` named: a worker runs it with `input`,
     * which goes as JSON (at most 1 MiB). `title` is shown in tessoa's transfer
     * panel after the plugin's name. Returns the task's handle, which follows its
     * progress and its end; every page renders again whenever the task moves on.
     * At most 4 tasks of a plugin run at once, and 64 more wait their turn. A
     * task a command starts can use the command's files until it ends. Not in a
     * task or a column. Throws an `Error` with the reason when the task cannot
     * start.
     */
    function start(kind: string, title: string, input?: unknown): Task;

    /**
     * Cancel a task, by its handle or its id: `task.cancelled` turns true in
     * its worker, and a worker that has not returned 2 seconds later is stopped.
     * A task still waiting for its turn ends at once. A task that has ended, or
     * that the plugin did not start, is left alone.
     */
    function cancel(task: Task | number): void;

    /**
     * A task the plugin started, as `start` returns it. It follows the task:
     * read `state` and `progress` in a page's render, which runs again
     * whenever the task moves on, and await `done` for the result.
     */
    interface Task<R = any> {
      /** The task's id, as `cancel` knows it. */
      readonly id: number;
      /** The kind `start` named. */
      readonly kind: string;
      /** The title `start` gave. */
      readonly title: string;
      /** `running` until the task ends; then `done`, `failed` or `cancelled`. */
      readonly state: "running" | "done" | "failed" | "cancelled";
      /**
       * How far, from 0 to 1, as the worker last reported; undefined while
       * the total is not known, which `<progress value>` shows as a moving
       * bar; 1 once the task is done.
       */
      readonly progress: number | undefined;
      /** The last report: `done` of `total`, and the line of text. */
      readonly report: { readonly done: number; readonly total: number; readonly text: string };
      /** What the task's run returned, once it is done. */
      readonly result: R | undefined;
      /** Why the task failed, once it has. */
      readonly error: string | undefined;
      /**
       * Resolves to the result. Rejects with a `TaskError` whose kind is
       * `failed` or `cancelled`; a handler that awaits a task the user
       * cancels ends there, without a line in the log. After the await the
       * handler goes on outside the page's call: it can change the state
       * and start tasks, but not wait for the user or the network. A
       * command cannot await it: the task ends after the command returns.
       */
      readonly done: Promise<R>;
      /** Cancel the task, as `tessoa.tasks.cancel` does. */
      cancel(): void;
    }

    /** What a task's run receives besides its input. */
    interface TaskContext {
      /**
       * Report how far the task is: `done` of `total`, and a line of text for
       * tessoa's transfer panel; `total` 0 means the total is not known.
       * Report after every item: a worker that does not call the host for
       * 60 seconds is stopped.
       */
      progress(done: number, total: number, text?: string): void;
      /**
       * Whether the task was cancelled: look between items, clean up and
       * return. A property, not a call.
       */
      readonly cancelled: boolean;
    }

    /** How a task ended without a result, as its `done` rejects. */
    interface TaskError extends Error {
      name: "TaskError";
      kind: "failed" | "cancelled";
    }

    /**
     * Define a kind of task, which `start` names. Call it when the script
     * loads, once per kind. `run` receives the input `start` gave, parsed
     * from JSON, and runs in a worker: another instance of the plugin, which
     * does not see the variables of the pages and the commands. It may be
     * async; in it, `await` on tessoa's dialogs, pickers, new files and
     * `net.fetch` waits for the answer. What it returns, written as JSON (at
     * most 1 MiB), is the task's result; what it throws, the reason it
     * failed. A task that was cancelled ends as cancelled, whatever it
     * returns.
     */
    function define(kind: string, run: (input: any, task: TaskContext) => unknown): void;
  }

  /**
   * What a worker uses while it runs a task. Outside a worker the functions do
   * nothing, and `cancelled` is false.
   * Available without declaring a permission.
   */
  namespace task {
    /**
     * Report progress: `done` of `total`, and a line of text for tessoa's
     * transfer panel; `total` 0 means the total is not known. Report after
     * every item: a worker that does not call the host for 60 seconds is
     * stopped. tessoa shows at most 10 reports a second.
     * `text` defaults to none. In a task's run, `task.progress` does the same.
     */
    function progress(done: number, total: number, text?: string): void;

    /**
     * Whether the task was cancelled. A worker checks between items, cleans
     * up and returns.
     * In a task's run, `task.cancelled` says the same.
     */
    function cancelled(): boolean;

    /**
     * Cooperate with the task island's pause and resume controls. Call between
     * chunks, after releasing resources. Returns false if the task was cancelled.
     */
    function checkpoint(): boolean;
  }

  /** Check the runtime in use. A positive answer never replaces authorization. */
  namespace host {
    interface Capability {
      name: string;
      supported: boolean;
      available: boolean;
      declared: boolean;
      granted: boolean;
    }

    /**
     * Unknown names return four false flags. Per-file access is checked again
     * on every operation, including when a feature is available.
     */
    function capabilities(names: string[]): Capability[];
  }

  /** Recent documents the user explicitly allowed the plugin to reopen. */
  namespace recents {
    /** See `tessoa.files.FileRef`. */
    type FileRef = files.FileRef;

    /** Save a bounded, expiring record after confirmation in the host. */
    function record(file: FileRef): string;

    /** Recheck the grant and identity before issuing a new read-only reference. */
    function reopen(id: string): FileRef;

    /** Forget one record and invalidate outstanding reopened references. */
    function remove(id: string): void;

    /** Forget this plugin's history. */
    function clear(): void;
  }

  /** Observe the active location with no access to names, paths or contents. */
  namespace locations {
    interface Snapshot {
      sequence: number;
      window: number;
      group: number;
      tab: number;
      location: number;
      kind: string;
      reason: string;
    }

    /** Current snapshot while subscribed. Identifiers expire with the subscription. */
    function current(): Snapshot;

    /** Enable with consent, returning the first snapshot. Disable with false. */
    function subscribe(enabled: boolean): Snapshot;
  }

  /** Only the tags the host lets the plugin see. Equal colours can have different ids. */
  namespace tags {
    /** See `tessoa.files.FileRef`. */
    type FileRef = files.FileRef;

    interface Tag {
      id: string;
      name: string;
      color: string;
    }

    interface Outcome {
      file: FileRef;
      status: string;
    }

    /** Choose targets in the host. The host handles the clipboard and paths. */
    function pickTargets(): FileRef[];

    /** Read the catalogue of tags by id. */
    function list(): Tag[];

    /** Return the ids for each reference, in order. */
    function forFiles(files: FileRef[]): string[][];

    /** Show the change for approval. Never replaces unrelated tags. */
    function apply(files: FileRef[], tagId: string, add: boolean): Outcome[];
  }

  /** Metadata for an authorized file. No unrelated fields such as GPS data. */
  namespace media {
    /** See `tessoa.files.FileRef`. */
    type FileRef = files.FileRef;

    /** See `tessoa.files.Handle`. */
    type Handle = files.Handle;

    interface Field {
      name: string;
      value: string;
      source: string;
      timeZone: string;
    }

    /**
     * Request width, height, durationMs or dateTaken. A missing value is
     * empty and its source explains why. Times retain their known offset.
     */
    function probe(file: FileRef, fields: string[]): Field[];

    /** Use a command or column handle under that call's own permission. */
    function probeHandle(handle: Handle, fields: string[]): Field[];
  }

  /**
   * What the host does for a plugin's pages.
   * Available without declaring a permission.
   */
  namespace pagesHost {
    /** See `tessoa.files.FileRef`. */
    type FileRef = files.FileRef;

    /**
     * Identifies one open page. The host issues it when the page opens; it
     * is unique among all open pages of all plugins.
     */
    type PageId = number;

    /**
     * One of:
     * `group`: a tab group of the page's window, by its number.
     * `window-group`: a tab group of another window: (window number, group number).
     * `focus`: whichever group has the focus.
     * `tab`: one tab, wherever the user moves it.
     * `pinned`: the file that was shown when the user pinned it; the page no longer follows anything.
     * `lost`: the group or the tab it followed has closed.
     */
    type FollowSource = { group: number } | { windowGroup: [number, number] } | { focus: true } | { tab: true } | { pinned: true } | { lost: true };

    /** The binding of a page that follows the selection, and its file. */
    interface FollowState {
      source: FollowSource;
      /**
       * The one file selected in the followed group, as a reference
       * issued to this plugin; none while there is no single file: no
       * selection, several files, a folder. The reference may stop
       * working once the file leaves the selection, so a page reads the
       * file when it arrives.
       */
      file: FileRef | undefined;
    }

    /**
     * Ask for the page to be rendered again. The host calls `render` once
     * the current call into the plugin returns, at most 20 times a second
     * per page; several requests in between are one render.
     */
    function invalidate(page: PageId): void;

    /**
     * Open a page of this plugin, declared in the manifest under `kind`,
     * where the first place of its `where` says: a new tab, or a new
     * section of the sidebar. A page declared `single` that is already
     * open in the window is focused instead, and its id returned; `args`
     * then reach no page. From a command, the page opens in the window the
     * command ran in.
     * In TypeScript, `args` is any value JSON can hold; the page's `open`
     * receives it parsed. Throws an `Error` with the host's reason when the
     * page does not open.
     */
    function open(kind: string, args?: unknown): PageId;

    /** Change the page's title, shown on its tab or its sidebar section. */
    function setTitle(page: PageId, title: string): void;

    /**
     * Ask a yes/no question on behalf of a page and resolve to the answer:
     * true for the ok button. The page keeps working while the question waits.
     * With items, the dialog shows one line per item, like `ui.confirmList`.
     * Resolves to false at once when the page is not open. `tessoa.ui.confirm`
     * and `confirmList` in a page's handler ask this way for that page.
     * The labels default to "OK" and "Cancel".
     */
    function ask(page: PageId, title: string, body: string, items: string[], okLabel?: string, cancelLabel?: string): Promise<boolean>;

    /**
     * The binding and the file of a page that follows the selection; none
     * when the page does not follow, or tessoa has not said yet. When it
     * changes, tessoa renders the page again.
     */
    function followed(page: PageId): FollowState | undefined;

    /** Fix a following page on one file. The host chip can restore following. */
    function pin(page: PageId, file: FileRef): void;

    /** Ignore changes until the next deliberate selection or an explicit resume. */
    function pauseFollow(page: PageId, untilSelection: boolean): void;

    /** Resume the current binding without changing its source. */
    function resumeFollow(page: PageId): void;

    /**
     * Send arguments to an already open page. The latest request wins.
     * The result identifies the request, not completion of loading.
     */
    function openRequest(page: PageId, args: Uint8Array): number;

    /** Acknowledge or reject an open request. Stale requests report superseded. */
    function answerOpen(page: PageId, request: number, accepted: boolean): void;
  }

  /**
   * Canvases: pictures a page draws with commands, which tessoa paints with
   * its own renderer, sharp at any scale and in the colours of the theme. A
   * canvas shows in an `image` node, as `image-src::added` with the canvas's
   * number; the node's size and `fit` place it as they place an image. The
   * numbers come from the same series as those of `images` and, like them,
   * are valid until the plugin stops.
   *
   * Coordinates are canvas pixels from the top left corner, `y` growing
   * down; angles are radians, 0 pointing right and growing clockwise.
   * Commands are painted in their order, later ones on top. `hit` commands
   * paint nothing: they mark areas where tessoa shows a tooltip and a
   * pointer of the plugin's choice, and which events name (`canvas-events`).
   * Available without declaring a permission.
   */
  namespace canvas {
    /**
     * Why a call was refused:
     * `too-large`: the drawing goes beyond a limit of `draw`, or the plugin has 64 canvases already. Carries the reason;
     * `unknown`: the number is not a canvas of this plugin, or it was removed;
     * `invalid`: a command holds something tessoa cannot paint: a number that is not finite or is beyond 100,000, a colour name it does not know, a path that does not start with `move-to`. Carries the reason;
     * `unsupported`: this tessoa is too old to paint canvases, or the call was made where there are none. Carries the reason;
     * `other`: any other reason. Carries it.
     */
    type ErrorKind = "too-large" | "unknown" | "invalid" | "unsupported" | "other";

    /** Thrown by `create` and `draw` when the host refuses the call. */
    interface CanvasError extends Error {
      name: "CanvasError";
      kind: ErrorKind;
    }

    /**
     * One of:
     * `rgba`: `0xrrggbbaa`: red, green, blue and opacity, so `0x2f6fdfff` is an opaque blue and `0x2f6fdf40` the same blue, faint.
     * `token`: a colour of the page's theme, by name: `background`, `surface`, `border`, `text`, `text-dim`, `accent` or `danger`. tessoa looks it up when it paints, so the canvas follows a change of theme without being drawn again.
     * `token-alpha`: a colour of the theme, named as for `token`, at an opacity from 0 (none) to 255 (opaque).
     */
    type Color = { rgba: number } | { token: string } | { tokenAlpha: [string, number] };

    /**
     * A line along the inside of the edge of a rectangle or a circle, as
     * a CSS `border`.
     */
    interface Outline {
      /** Greater than 0. */
      width: number;
      color: Color;
    }

    /** A soft shadow under a rectangle or a circle, falling straight down. */
    interface Shadow {
      /** How far below the shape. */
      offset: number;
      /** How far it fades out; 0 for a sharp edge. */
      blur: number;
      color: Color;
    }

    /** How a rectangle or a circle is painted. */
    interface Paint {
      /** None leaves the inside empty. */
      fill: Color | undefined;
      outline: Outline | undefined;
      shadow: Shadow | undefined;
    }

    interface RectOp {
      x: number;
      y: number;
      w: number;
      h: number;
      /**
       * The radius of the corners, at most half the shorter side; 0 for
       * square corners.
       */
      radius: number;
      paint: Paint;
    }

    /** A straight line with round ends. */
    interface LineOp {
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      /** Greater than 0. */
      width: number;
      color: Color;
    }

    /**
     * A ring, or a part of one: what lies between `inner` and `outer`
     * from the centre, from the angle `start` through `sweep` (negative
     * goes counter-clockwise). A pie slice has `inner` 0; a whole ring
     * sweeps `2π`.
     */
    interface ArcOp {
      cx: number;
      cy: number;
      inner: number;
      outer: number;
      start: number;
      sweep: number;
      color: Color;
    }

    interface CircleOp {
      cx: number;
      cy: number;
      r: number;
      paint: Paint;
    }

    interface Point {
      x: number;
      y: number;
    }

    /** A curve with one control point. */
    interface QuadSeg {
      cx: number;
      cy: number;
      x: number;
      y: number;
    }

    /** A curve with two control points. */
    interface CubicSeg {
      c1x: number;
      c1y: number;
      c2x: number;
      c2y: number;
      x: number;
      y: number;
    }

    /** Part of an ellipse, as SVG's `A` command draws it. */
    interface ArcSeg {
      rx: number;
      ry: number;
      /** The turn of the ellipse's x axis. */
      rotation: number;
      /** The longer of the two arcs that join the points. */
      largeArc: boolean;
      /** The arc that turns clockwise from the start, SVG's sweep flag. */
      clockwise: boolean;
      x: number;
      y: number;
    }

    /**
     * One of:
     * `move-to`: start a figure at the point, without drawing.
     * `line-to`: a straight line to the point.
     * `quad-to`: a curve to `x`, `y` bent towards one control point.
     * `cubic-to`: a curve to `x`, `y` bent towards two control points.
     * `arc-to`: part of an ellipse to `x`, `y`.
     * `close`: close the figure with a straight line back to its start.
     */
    type PathSeg = { moveTo: Point } | { lineTo: Point } | { quadTo: QuadSeg } | { cubicTo: CubicSeg } | { arcTo: ArcSeg } | { close: true };

    /**
     * Which parts of a path are inside where its figures overlap, as in
     * SVG.
     */
    type FillRule = "nonzero" | "even-odd";

    type LineCap = "butt" | "round" | "square";

    type LineJoin = "miter" | "round" | "bevel";

    /** A line along a path, centred on it. */
    interface Stroke {
      /** Greater than 0. */
      width: number;
      color: Color;
      /** The ends of figures that are not closed. */
      cap: LineCap;
      /** The corners. */
      join: LineJoin;
    }

    /** A shape of lines and curves. */
    interface PathOp {
      /** At most 10,000. */
      segs: PathSeg[];
      /** None leaves the inside empty. */
      fill: Color | undefined;
      fillRule: FillRule;
      /** None draws no line. */
      stroke: Stroke | undefined;
    }

    /** Where `x` is on a line of text. */
    type AlignX = "left" | "center" | "right";

    /** Where `y` is on a line of text. */
    type AlignY = "top" | "middle" | "baseline" | "bottom";

    type FontWeight = "normal" | "medium" | "bold";

    /** One line of text in tessoa's font. */
    interface TextOp {
      x: number;
      y: number;
      /** One line, at most 4 KiB. */
      text: string;
      /** The font size, greater than 0 and at most 1000. */
      size: number;
      color: Color;
      alignX: AlignX;
      alignY: AlignY;
      weight: FontWeight;
      /**
       * In a font whose digits all have the same width, so that numbers
       * in a column line up.
       */
      mono: boolean;
    }

    /**
     * One of:
     * `file`: a PNG, JPEG, GIF, WebP, BMP or SVG file in the plugin's directory, written with `/`, such as `images/logo.png`.
     * `added`: an image the plugin added with `images.add` or `images.add-rgba`.
     */
    type ImageSrc = { file: string } | { added: number };

    /**
     * An image, whole and keeping its shape, as large as fits the
     * rectangle and centred in it.
     */
    interface ImageOp {
      x: number;
      y: number;
      w: number;
      h: number;
      src: ImageSrc;
    }

    /**
     * An icon of tessoa's icon set, in a square of `size` from its top
     * left corner. The names are those of `button-props.icon`; a name
     * tessoa does not know shows the puzzle piece.
     */
    interface IconOp {
      x: number;
      y: number;
      size: number;
      name: string;
      color: Color;
    }

    /** A rectangle. */
    interface Area {
      x: number;
      y: number;
      w: number;
      h: number;
    }

    /** The pointer's shape. */
    type Cursor = "default" | "pointer" | "text" | "crosshair" | "move" | "grab" | "grabbing" | "not-allowed" | "ew-resize" | "ns-resize" | "nesw-resize" | "nwse-resize" | "help";

    interface CircleArea {
      cx: number;
      cy: number;
      r: number;
    }

    /** A part of a ring, as `arc-op` draws it. */
    interface ArcArea {
      cx: number;
      cy: number;
      inner: number;
      outer: number;
      start: number;
      sweep: number;
    }

    /**
     * The points less than half of `width` away from a straight line,
     * such as a thin line drawn with a wider area to aim at.
     */
    interface LineArea {
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      width: number;
    }

    /**
     * One of:
     * `rect`: a rectangle.
     * `circle`: a disc.
     * `arc`: a part of a ring.
     * `path`: inside the path by the `nonzero` rule. At most 10,000 segments.
     * `line`: near a straight line.
     */
    type HitShape = { rect: Area } | { circle: CircleArea } | { arc: ArcArea } | { path: PathSeg[] } | { line: LineArea };

    /**
     * An area the pointer can be over. Where areas overlap, the one
     * written later is on top. `clip-push` does not limit them.
     */
    interface HitOp {
      /**
       * Names the area in events, at most 128 bytes. Several areas may
       * share one.
       */
      id: string;
      shape: HitShape;
      /**
       * A line tessoa shows while the pointer rests on the area, at most
       * 1 KiB.
       */
      tooltip: string | undefined;
      /** The pointer's shape over the area; none keeps the arrow. */
      cursor: Cursor | undefined;
    }

    /**
     * One of:
     * `rect`: a rectangle, with or without round corners.
     * `line`: a straight line.
     * `arc`: a ring or a part of one: a pie slice, a gauge.
     * `circle`: a circle.
     * `path`: lines and curves, filled, stroked or both.
     * `text`: one line of text.
     * `image`: an image.
     * `icon`: an icon of tessoa's icon set.
     * `clip-push`: paint only inside the rectangle until the matching `clip-pop`. Clips nest: each one is also within the ones before it.
     * `clip-pop`: end the latest `clip-push`.
     * `hit`: an area that answers the pointer; paints nothing.
     */
    type Op = { rect: RectOp } | { line: LineOp } | { arc: ArcOp } | { circle: CircleOp } | { path: PathOp } | { text: TextOp } | { image: ImageOp } | { icon: IconOp } | { clipPush: Area } | { clipPop: true } | { hit: HitOp };

    /**
     * Make a canvas and return its number, for an `image` node and for
     * `draw`. It shows nothing until it is drawn. A plugin has at most 64
     * canvases at a time.
     */
    function create(): number;

    /**
     * Replace what a canvas shows. `width` and `height` are its size in
     * canvas pixels, from 1 to 16384; the `image` node scales it to fit,
     * as it would an image of that size. With `wantMove`, the canvas
     * sends `move` events while the pointer moves over it; most do not
     * need them. At most 20,000 commands, of them at most 2,000 `text` and
     * 5,000 `hit`, and at most 1 MiB in all. A drawing that breaks a rule
     * is refused whole, and the canvas keeps what it showed.
     */
    function draw(id: number, width: number, height: number, wantMove: boolean, ops: Op[]): void;

    /** Remove a canvas. Nodes that still name it show an empty frame. */
    function remove(id: number): void;
  }

  /**
   * Web pages: what a plugin sends to the web content of its pages. A page
   * whose manifest entry names a `web` file shows that file, and the files
   * beside it, in a browser view instead of a tree of nodes. The page still
   * opens, renders, takes events and closes through `pages`; tessoa only
   * reads the title and the state of its trees.
   */
  namespace webHost {
    /** See `tessoa.pagesHost.PageId`. */
    type PageId = pagesHost.PageId;

    /**
     * Send a message to the web content of a page: JSON text, at most
     * 1 MiB. tessoa delivers it once the content has loaded, in order. A
     * page that is not open, or is not a web page, drops it, and so does a
     * larger message; the plugin log says so.
     */
    function post(page: PageId, data: string): void;

    /**
     * Queue one binary block of at most one MiB for an open web page.
     * Returns a temporary URL. Success means queued, not processed.
     */
    function postBinary(page: PageId, task: number, data: Uint8Array): string;

    /** Reserve a single upload. Pass the URL to the page for a same-origin PUT. */
    function prepareUpload(page: PageId, task: number): string;

    /** Consume a block just once after the page reports a successful PUT. */
    function takeBinary(page: PageId, task: number): Uint8Array;
  }

  /**
   * Values for the columns `[[columns]]` in `plugin.toml` declares, which the
   * user can add to tessoa's file list. tessoa asks only for the files on
   * screen, at most 64 at a time, keeps the answers, and asks again when a
   * file changes. The values are computed in a worker, as for a task. Every
   * plugin exports it; a plugin without columns answers with empty values.
   */
  namespace columns {
    /** See `tessoa.files.Handle`. */
    type Handle = files.Handle;

    /**
     * One file of the file list. The handle is valid during this call
     * only; reading the file needs the `files.read-listed` permission.
     */
    interface ColumnFile {
      handle: Handle;
      /** File name without the directory. */
      name: string;
      /** Size in bytes; 0 for a folder. */
      size: number;
      /** Last modification time as Unix epoch milliseconds. */
      modifiedMs: number;
      isDir: boolean;
    }

    /**
     * One of:
     * `empty`: nothing to show; sorts last.
     * `text`: text; sorts the way tessoa sorts names.
     * `number`: 
     * `size`: a size in bytes.
     * `date`: a time as Unix epoch milliseconds.
     * `sorted-text`: text that sorts by a number, such as `1920×1080` by the pixel count.
     */
    type ColumnValue = { empty: true } | { text: string } | { number: number } | { size: number } | { date: number } | { sortedText: [string, number] };

    /**
     * What a column's value may be: one of `ColumnValue`, or text (sorted as
     * names), a number, a `Date`, or nothing (`null` or `undefined`).
     */
    type ColumnResult = ColumnValue | string | number | Date | null | undefined;

    /**
     * Define how a column `[[columns]]` in plugin.toml declares gets its
     * values. Call it when the script loads, once per column. `value` runs in
     * a column worker, another instance of the plugin, once per file on
     * screen, and may be async; up to four workers run side by side, each
     * with variables of its own. Read the file with
     * `tessoa.files.read(file.handle)`, which needs the `files.read-listed`
     * permission. A file whose value throws shows none, and the plugin log
     * says why. A column cannot ask the user anything.
     */
    function define(column: string, value: (file: ColumnFile) => ColumnResult | Promise<ColumnResult>): void;
  }

  /**
   * Pages: whole tabs, or sections of the sidebar, that the plugin describes
   * and tessoa draws. A kind of page is defined with `tessoa.pages.define`;
   * types/pages.d.ts declares it and the elements a page renders.
   */
  namespace pages {
    type Space = "none" | "xs" | "s" | "m" | "l";

    type Align = "start" | "center" | "end" | "stretch";

    type Justify = "start" | "center" | "end" | "between";

    type TextSize = "caption" | "body" | "title" | "display";

    type TextAlign = "start" | "center" | "end";

    type Tone = "normal" | "dim" | "accent" | "danger" | "success";

    type ButtonKind = "normal" | "primary" | "danger" | "quiet";

    /** What a drop zone takes. */
    type Accepts = "files" | "items" | "both";

    /** How an image fills its node, as CSS `object-fit`. */
    type Fit = "contain" | "cover" | "fill" | "none";

    /** How rows of a list, a table or a tree can be selected. */
    type Selection = "none" | "single" | "multi";

    /** Whether a row of a tree has children, and whether they show. */
    type Expander = "none" | "collapsed" | "expanded";

    interface KeyPress {
      /** The key, written as the page declared it. */
      key: string;
      ctrl: boolean;
      shift: boolean;
      alt: boolean;
      /** The Command key on macOS, the Windows key on Windows. */
      meta: boolean;
    }

    /**
     * A name from tessoa's icon set, for `icon` on a button or an icon
     * button. tessoa draws it in the user's theme. Later versions only add
     * names.
     */
    type IconName =
      | "plus"
      | "close"
      | "arrow-left"
      | "arrow-right"
      | "arrow-up"
      | "arrow-down"
      | "chevron-down"
      | "chevron-right"
      | "check"
      | "search"
      | "menu"
      | "more"
      | "reload"
      | "undo"
      | "copy"
      | "cut"
      | "paste"
      | "new-folder"
      | "rename"
      | "delete"
      | "play"
      | "note"
      | "sliders"
      | "eye"
      | "sun"
      | "gear"
      | "image"
      | "keyboard"
      | "monitor"
      | "info"
      | "pin"
      | "question"
      | "tag"
      | "filter"
      | "puzzle";
  }
}

/**
 * `console.log`, `info` and `debug` write to the plugin log at the matching
 * level; `warn` and `error` likewise.
 */
declare var console: {
  log(...args: unknown[]): void;
  info(...args: unknown[]): void;
  debug(...args: unknown[]): void;
  warn(...args: unknown[]): void;
  error(...args: unknown[]): void;
};

/**
 * Decodes UTF-8 bytes into a string, as in browsers and Node.js. Only UTF-8
 * is supported: any other label throws a RangeError. Invalid bytes become
 * U+FFFD unless `fatal` is set, which makes `decode` throw a TypeError. A
 * leading byte order mark is dropped unless `ignoreBOM` is set. Pass
 * `{ stream: true }` while feeding chunks, so that a character split between
 * two chunks is decoded whole.
 */
declare class TextDecoder {
  constructor(label?: "utf-8" | "utf8", options?: { fatal?: boolean; ignoreBOM?: boolean });
  readonly encoding: "utf-8";
  readonly fatal: boolean;
  readonly ignoreBOM: boolean;
  decode(input?: ArrayBuffer | ArrayBufferView, options?: { stream?: boolean }): string;
}

/** Encodes a string as UTF-8 bytes, as in browsers and Node.js. */
declare class TextEncoder {
  readonly encoding: "utf-8";
  encode(input?: string): Uint8Array;
  /** Writes as much of `source` as fits; `read` counts UTF-16 code units. */
  encodeInto(source: string, destination: Uint8Array): { read: number; written: number };
}
